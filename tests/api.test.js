"use strict";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

const DATA_DIR = path.join(os.tmpdir(), `mm-api-test-${process.pid}-${Date.now()}`);
process.env.CASE_DATA_DIR = DATA_DIR;
process.env.NODE_ENV = "test";
process.env.GEMINI_API_KEY = ""; // keep tests deterministic/local and fast

const { app, store } = require("../server/index");

let server;
let base;

const FORBIDDEN_KEYS = [
  "isKiller",
  "is_killer",
  "secret",
  "alibiTruth",
  "killerMotive",
  "killerId",
  "killerName",
  "pointsTo",
  "isRedHerring",
  "solution",
  "evidenceChain",
  "redHerringExplanations",
  "hidden",
  "hints",
  "motiveKeywords",
  "reasoningKeywords",
  "misleadingStatements",
  "hiddenRelationships",
  "statementLie",
];

function collectKeys(value, trail = "case") {
  const found = [];
  if (Array.isArray(value)) {
    value.forEach((entry, index) => found.push(...collectKeys(entry, `${trail}[${index}]`)));
    return found;
  }
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.includes(key)) found.push(`${trail}.${key}`);
      found.push(...collectKeys(child, `${trail}.${key}`));
    }
  }
  return found;
}

async function api(pathname, options = {}) {
  const headers = Object.assign({}, options.headers);
  let body = options.body;
  if (body && typeof body !== "string") {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  const response = await fetch(`${base}${pathname}`, { ...options, headers, body });
  const type = response.headers.get("content-type") || "";
  const data = type.includes("application/json") ? await response.json() : await response.text();
  return { status: response.status, data, headers: response.headers };
}

async function createCase(difficulty) {
  const { status, data } = await api("/api/cases", { method: "POST", body: { difficulty } });
  assert.equal(status, 201, `creating ${difficulty} case: ${JSON.stringify(data)}`);
  return data.case;
}

before(async () => {
  await fs.rm(DATA_DIR, { recursive: true, force: true });
  await store.init();
  server = await new Promise((resolve) => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await fs.rm(DATA_DIR, { recursive: true, force: true });
});

test("health and difficulty catalogue", async () => {
  const health = await api("/api/health");
  assert.equal(health.status, 200);
  assert.equal(health.data.ok, true);
  assert.ok(health.data.ai, "ai status is exposed");
  assert.equal(typeof health.data.ai.configured, "boolean");

  const levels = await api("/api/difficulties");
  assert.equal(levels.status, 200);
  assert.deepEqual(
    levels.data.difficulties.map((entry) => entry.id),
    ["rookie", "junior", "senior", "master"]
  );
  for (const level of levels.data.difficulties) {
    assert.ok(level.suspects.min <= level.suspects.max);
    assert.ok(level.clues >= 5);
    assert.ok(level.maxQuestions > 0);
    assert.ok(!("hints" in level), "difficulty payload must not use the hidden hints key");
  }
});

test("all four levels generate valid, secret-free public cases", async () => {
  const expectations = {
    rookie: { suspects: [3, 3], clues: 5, hints: 3, questions: 24 },
    junior: { suspects: [4, 5], clues: 8, hints: 2, questions: 20 },
    senior: { suspects: [6, 7], clues: 12, hints: 1, questions: 16 },
    master: { suspects: [8, 10], clues: 15, hints: 0, questions: 12 },
  };

  for (const [difficulty, expected] of Object.entries(expectations)) {
    const publicCase = await createCase(difficulty);
    assert.equal(publicCase.difficulty.id, difficulty);
    assert.ok(publicCase.suspects.length >= expected.suspects[0]);
    assert.ok(publicCase.suspects.length <= expected.suspects[1]);
    assert.equal(publicCase.clues.length, expected.clues);
    assert.equal(publicCase.resources.hintsAllowed, expected.hints);
    assert.equal(publicCase.resources.hintsLeft, expected.hints);
    assert.equal(publicCase.resources.maxQuestions, expected.questions);
    assert.equal(publicCase.status, "active");
    assert.equal(publicCase.result, null);
    assert.ok(publicCase.title && publicCase.victim.name && publicCase.timeline.length >= 6);

    const keys = collectKeys(publicCase);
    assert.deepEqual(keys, [], `${difficulty} public case leaked fields: ${keys.join(", ")}`);

    const serialized = JSON.stringify(publicCase);
    assert.ok(!/is_killer/i.test(serialized));
    assert.ok(!/"killer"\s*:/i.test(serialized), "no killer identity before the accusation");
    assert.ok(!/"solution"\s*:/i.test(serialized));

    for (const suspect of publicCase.suspects) {
      assert.deepEqual(
        Object.keys(suspect).sort(),
        ["id", "name", "personality", "possibleMotive", "publicAlibi", "relationshipToVictim", "residence", "role", "voice"].sort()
      );
      assert.ok(suspect.publicAlibi.length > 20);
    }
    for (const clue of publicCase.clues) {
      assert.deepEqual(Object.keys(clue).sort(), ["description", "id", "location", "title"].sort());
      assert.ok(clue.description.length > 20);
    }

    // The server knows the hidden solution; the browser never receives it.
    const stored = await store.get(publicCase.id);
    assert.ok(stored.hidden.killerId);
    assert.ok(stored.hidden.motive);
    assert.equal(stored.progress.status, "active");
    for (const suspect of stored.suspects) {
      assert.ok(!serialized.includes(suspect.secret), "suspect secret leaked verbatim");
      assert.ok(!serialized.includes(suspect.alibiTruth), "alibi truth leaked verbatim");
      if (suspect.killerMotive) assert.ok(!serialized.includes(suspect.killerMotive));
    }
    assert.ok(!serialized.includes(stored.hidden.solutionExplanation));
  }
});

test("interrogation stays in character, decrements questions and enforces limits", async () => {
  const publicCase = await createCase("rookie");
  const suspect = publicCase.suspects[0];

  const first = await api(`/api/cases/${publicCase.id}/interrogate`, {
    method: "POST",
    body: { suspectId: suspect.id, question: "Where were you at the time of death?" },
  });
  assert.equal(first.status, 200);
  assert.ok(first.data.reply.length > 10);
  assert.equal(first.data.questionsUsed, 1);
  assert.equal(first.data.questionsLeft, 23);
  assert.ok(["local", "gemini"].includes(first.data.engine));
  assert.ok(!/\b(i am the killer|i killed)\b/i.test(first.data.reply), "no confession leak");

  const empty = await api(`/api/cases/${publicCase.id}/interrogate`, {
    method: "POST",
    body: { suspectId: suspect.id, question: "" },
  });
  assert.equal(empty.status, 400);
  assert.equal(empty.data.error.code, "EMPTY_QUESTION");

  const unknown = await api(`/api/cases/${publicCase.id}/interrogate`, {
    method: "POST",
    body: { suspectId: "s-999", question: "Where were you?" },
  });
  assert.equal(unknown.status, 404);
  assert.equal(unknown.data.error.code, "SUSPECT_NOT_FOUND");

  const transcript = await api(`/api/cases/${publicCase.id}/transcript/${suspect.id}`);
  assert.equal(transcript.status, 200);
  assert.ok(transcript.data.messages.length >= 2);
  assert.equal(transcript.data.messages[0].role, "user");

  // Exhaust a master case's smaller question budget.
  const masterCase = await createCase("master");
  const masterSuspect = masterCase.suspects[0];
  for (let i = 0; i < masterCase.resources.maxQuestions; i += 1) {
    const result = await api(`/api/cases/${masterCase.id}/interrogate`, {
      method: "POST",
      body: { suspectId: masterSuspect.id, question: `Question number ${i + 1} about your movements.` },
    });
    assert.equal(result.status, 200);
  }
  const blocked = await api(`/api/cases/${masterCase.id}/interrogate`, {
    method: "POST",
    body: { suspectId: masterSuspect.id, question: "One question too many?" },
  });
  assert.equal(blocked.status, 409);
  assert.equal(blocked.data.error.code, "NO_QUESTIONS_LEFT");
});

test("hint gating matches every level", async () => {
  const rookie = await createCase("rookie");
  for (let i = 0; i < 3; i += 1) {
    const result = await api(`/api/cases/${rookie.id}/hint`, { method: "POST" });
    assert.equal(result.status, 200);
    assert.ok(result.data.hint.length > 10);
    assert.equal(result.data.hintsUsed, i + 1);
  }
  const extra = await api(`/api/cases/${rookie.id}/hint`, { method: "POST" });
  assert.equal(extra.status, 409);
  assert.equal(extra.data.error.code, "NO_HINTS_LEFT");

  const senior = await createCase("senior");
  const one = await api(`/api/cases/${senior.id}/hint`, { method: "POST" });
  assert.equal(one.status, 200);
  const none = await api(`/api/cases/${senior.id}/hint`, { method: "POST" });
  assert.equal(none.status, 409);

  const master = await createCase("master");
  const disabled = await api(`/api/cases/${master.id}/hint`, { method: "POST" });
  assert.equal(disabled.status, 403);
  assert.equal(disabled.data.error.code, "HINTS_DISABLED");
});

test("accusation validation, scoring and post-solve reveal", async () => {
  const publicCase = await createCase("junior");
  const stored = await store.get(publicCase.id);
  const killer = publicCase.suspects.find((suspect) => suspect.id === stored.hidden.killerId);
  const innocent = publicCase.suspects.find((suspect) => suspect.id !== stored.hidden.killerId);
  assert.ok(killer && innocent);

  const noSuspect = await api(`/api/cases/${publicCase.id}/accuse`, {
    method: "POST",
    body: { motive: "Money", reasoning: "Because of the timeline.", clueIds: [publicCase.clues[0].id] },
  });
  assert.equal(noSuspect.status, 400);
  assert.equal(noSuspect.data.error.code, "NO_SUSPECT");

  const noMotive = await api(`/api/cases/${publicCase.id}/accuse`, {
    method: "POST",
    body: { suspectId: killer.id, motive: "", reasoning: "Because of the timeline.", clueIds: [publicCase.clues[0].id] },
  });
  assert.equal(noMotive.status, 400);
  assert.equal(noMotive.data.error.code, "NO_MOTIVE");

  const noClues = await api(`/api/cases/${publicCase.id}/accuse`, {
    method: "POST",
    body: { suspectId: killer.id, motive: "They were being blackmailed.", reasoning: "The alibi breaks.", clueIds: [] },
  });
  assert.equal(noClues.status, 400);
  assert.equal(noClues.data.error.code, "NO_CLUES");

  const badClue = await api(`/api/cases/${publicCase.id}/accuse`, {
    method: "POST",
    body: { suspectId: killer.id, motive: "They were being blackmailed.", reasoning: "The alibi breaks.", clueIds: ["nope"] },
  });
  assert.equal(badClue.status, 400);
  assert.equal(badClue.data.error.code, "BAD_CLUE");

  const wrong = await api(`/api/cases/${publicCase.id}/accuse`, {
    method: "POST",
    body: {
      suspectId: innocent.id,
      motive: "They wanted the victim's money.",
      reasoning: "They argued with the victim and had access to the room.",
      clueIds: [publicCase.clues[0].id],
    },
  });
  assert.equal(wrong.status, 200);
  assert.equal(wrong.data.result.correct, false);
  assert.equal(wrong.data.result.solution.killer.id, killer.id);
  assert.ok(wrong.data.result.score <= 55);
  assert.ok(wrong.data.result.solution.accusedExplanation.length > 20);

  const afterSolve = await api(`/api/cases/${publicCase.id}`);
  assert.equal(afterSolve.status, 200);
  assert.equal(afterSolve.data.case.status, "solved");
  assert.ok(afterSolve.data.case.result);
  assert.equal(afterSolve.data.case.result.solution.killer.id, killer.id);
  assert.equal(afterSolve.data.case.suspects.some((suspect) => "secret" in suspect), false);

  const closedInterrogation = await api(`/api/cases/${publicCase.id}/interrogate`, {
    method: "POST",
    body: { suspectId: killer.id, question: "Did you do it?" },
  });
  assert.equal(closedInterrogation.status, 409);
  assert.equal(closedInterrogation.data.error.code, "CASE_CLOSED");

  const closedAccusation = await api(`/api/cases/${publicCase.id}/accuse`, {
    method: "POST",
    body: { suspectId: killer.id, motive: "Motive", reasoning: "Reasoning goes here.", clueIds: [publicCase.clues[0].id] },
  });
  assert.equal(closedAccusation.status, 409);

  // A fresh case can still be solved correctly.
  const fresh = await createCase("rookie");
  const freshStored = await store.get(fresh.id);
  const freshKiller = fresh.suspects.find((suspect) => suspect.id === freshStored.hidden.killerId);
  const correct = await api(`/api/cases/${fresh.id}/accuse`, {
    method: "POST",
    body: {
      suspectId: freshKiller.id,
      motive: "The victim was about to expose their secret and ruin them.",
      reasoning:
        "The hidden motive document proves the victim knew the secret. The broken alibi places them at the scene inside the murder window, and the physical trace links them to the poison.",
      clueIds: fresh.clues.slice(0, 3).map((clue) => clue.id),
    },
  });
  assert.equal(correct.status, 200);
  assert.equal(correct.data.result.correct, true);
  assert.ok(correct.data.result.score >= 40);
  assert.ok(correct.data.result.breakdown.suspect.score === 40);
  assert.equal(correct.data.result.breakdown.evidence.max, 25);
  assert.equal(correct.data.result.breakdown.motive.max, 20);
  assert.equal(correct.data.result.breakdown.reasoning.max, 15);
  assert.ok(correct.data.result.solution.evidenceChain.length >= 3);
  assert.ok(correct.data.result.solution.redHerrings.length >= 1);
});

test("language selection and encrypted case tokens survive a cold instance", async () => {
  const levels = await api("/api/difficulties?lang=hi");
  assert.equal(levels.status, 200);
  assert.equal(levels.data.language, "hi");
  assert.match(levels.data.difficulties[0].name, /[\u0900-\u097F]/);

  const created = await api("/api/cases", {
    method: "POST",
    headers: { "x-language": "hi" },
    body: { difficulty: "rookie" },
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.case.language, "hi");
  const publicCase = created.data.case;
  const token = created.data.token;
  assert.match(token, /^mmcase1\./);
  assert.ok(!token.includes(publicCase.id), "token is not a plain case id");

  // Pretend Vercel recycled the instance: the filesystem copy is gone.
  await fs.rm(path.join(DATA_DIR, `${publicCase.id}.json`), { force: true });
  store.cache.delete(publicCase.id);

  const missing = await api(`/api/cases/${publicCase.id}`);
  assert.equal(missing.status, 404);

  const reopened = await api(`/api/cases/${publicCase.id}/open`, {
    method: "POST",
    body: { token },
  });
  assert.equal(reopened.status, 200);
  assert.equal(reopened.data.case.id, publicCase.id);
  assert.match(reopened.data.token, /^mmcase1\./);

  const question = await api(`/api/cases/${publicCase.id}/interrogate`, {
    method: "POST",
    body: {
      token: reopened.data.token,
      suspectId: publicCase.suspects[0].id,
      question: "आप उस रात कहाँ थे?",
    },
  });
  assert.equal(question.status, 200);
  assert.match(question.data.reply, /[\u0900-\u097F]/, "Hindi local replies use Devanagari");

  const transcript = await api(`/api/cases/${publicCase.id}/transcript/${publicCase.suspects[0].id}`, {
    method: "POST",
    body: { token: question.data.token },
  });
  assert.equal(transcript.status, 200);
  assert.ok(transcript.data.messages.length >= 2);

  store.cache.delete(publicCase.id);
  await fs.rm(path.join(DATA_DIR, `${publicCase.id}.json`), { force: true });
  const storedAgain = await store.get(publicCase.id);
  assert.equal(storedAgain, null);

  const hint = await api(`/api/cases/${publicCase.id}/hint`, {
    method: "POST",
    body: { token: transcript.data.token },
  });
  assert.equal(hint.status, 200);
  assert.ok(hint.data.hint.length > 5);
});

test("security: originals are not served, API errors are clean and headers are set", async () => {
  const home = await api("/");
  assert.equal(home.status, 200);
  assert.match(home.headers.get("content-type"), /text\/html/);
  assert.match(home.headers.get("content-security-policy") || "", /default-src 'self'/);
  assert.equal(home.headers.get("x-content-type-options"), "nosniff");
  assert.equal(home.headers.get("x-frame-options"), "DENY");
  assert.equal(home.headers.get("x-powered-by"), null);

  for (const asset of ["/styles.css", "/js/app.js", "/js/core.js", "/js/i18n.js", "/favicon.svg"]) {
    const response = await api(asset);
    assert.equal(response.status, 200, `${asset} should be served`);
  }

  // Root originals contain spoilers and must never be served as their real content.
  for (const spoiler of ["/case.json", "/index.html", "/murder_mystery_fixed.ipynb", "/server/index.js"]) {
    const response = await api(spoiler);
    assert.equal(response.status, 200, `${spoiler} falls back to the SPA shell`);
    assert.match(response.headers.get("content-type"), /text\/html/, `${spoiler} must not expose its real type`);
    assert.ok(!String(response.data).includes("is_killer"));
    assert.ok(!String(response.data).includes("killerId"));
  }

  const unknownApi = await api("/api/does-not-exist");
  assert.equal(unknownApi.status, 404);
  assert.equal(unknownApi.data.error.code, "NOT_FOUND");

  const badJson = await fetch(`${base}/api/cases`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{not json",
  });
  assert.equal(badJson.status, 400);
  const badJsonBody = await badJson.json();
  assert.equal(badJsonBody.error.code, "BAD_JSON");

  const badDifficulty = await api("/api/cases", { method: "POST", body: { difficulty: "impossible" } });
  assert.equal(badDifficulty.status, 400);
  assert.equal(badDifficulty.data.error.code, "BAD_DIFFICULTY");

  const missingCase = await api("/api/cases/case_00000000-0000-4000-8000-000000000000");
  assert.equal(missingCase.status, 404);

  const invalidId = await api("/api/cases/not-a-valid-id");
  assert.equal(invalidId.status, 400);
  assert.equal(invalidId.data.error.code, "INVALID_CASE_ID");
});
