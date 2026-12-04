"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const puppeteer = require("puppeteer-core");

const ROOT = path.resolve(__dirname, "..");
const SHOTS = path.join(__dirname, "screenshots");
const DATA_DIR = path.join(os.tmpdir(), `mm-ui-test-${process.pid}-${Date.now()}`);

process.env.CASE_DATA_DIR = DATA_DIR;
process.env.NODE_ENV = "test";
process.env.PORT = "0";
process.env.HOST = "127.0.0.1";
process.env.GEMINI_API_KEY = ""; // deterministic UI tests

const { app, store } = require("../server/index");

const FORBIDDEN = [
  "isKiller",
  "is_killer",
  "killerId",
  "killerMotive",
  "alibiTruth",
  "solutionExplanation",
  "evidenceChain",
  "redHerringExplanations",
  "motiveKeywords",
  "reasoningKeywords",
];

let server;
let base;
let browser;
let page;
const consoleErrors = [];
const pageErrors = [];

async function shot(name) {
  await fs.mkdir(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: false });
}

async function waitForText(selector, timeout = 15000) {
  await page.waitForSelector(selector, { timeout });
  return page.$eval(selector, (el) => el.textContent.trim());
}

async function startCase(difficulty) {
  await page.goto(`${base}/#/levels`, { waitUntil: "networkidle0", timeout: 30000 });
  await page.waitForSelector(`[data-action="start-case"][data-difficulty="${difficulty}"]`, { timeout: 15000 });
  await page.click(`[data-action="start-case"][data-difficulty="${difficulty}"]`);
  await page.waitForSelector(".case-shell .victim-name", { timeout: 45000 });
  await page.waitForSelector(".case-identity h1", { timeout: 15000 });
}

async function getCaseFromApi() {
  const id = await page.evaluate(() => (window.MM && window.MM.state.caseData ? window.MM.state.caseData.id : null));
  const res = await fetch(`${base}/api/cases/${id}`);
  const data = await res.json();
  return data.case;
}

async function assertNoSecretsInDom() {
  const html = await page.content();
  for (const token of FORBIDDEN) {
    assert.ok(!html.includes(`"${token}"`), `DOM contains forbidden token ${token}`);
    assert.ok(!html.includes(token + ":"), `DOM contains forbidden key-like token ${token}`);
  }
  assert.ok(!/is_killer/i.test(html), "DOM contains is_killer");
}

async function runLevel(level, expected) {
  console.log(`\n[ui] level ${level}`);
  await startCase(level);
  await shot(`${level}-briefing`);

  const title = await page.$eval(".case-identity h1", (el) => el.textContent.trim());
  assert.ok(title.length > 3, "case title missing");
  const suspectCount = await page.$$eval(".suspect-card, .suspect-row", (els) => els.length);
  // briefing shows suspect cards in summary; check via API/state for exact count
  const publicCase = await getCaseFromApi();
  assert.equal(publicCase.difficulty.id, level);
  assert.ok(publicCase.suspects.length >= expected.suspects[0] && publicCase.suspects.length <= expected.suspects[1], `${level} suspect count`);
  assert.equal(publicCase.clues.length, expected.clues, `${level} clue count`);
  assert.equal(publicCase.resources.hintsAllowed, expected.hints, `${level} hints`);
  assert.equal(publicCase.resources.maxQuestions, expected.questions, `${level} questions`);
  assert.equal(publicCase.status, "active");
  await assertNoSecretsInDom();

  // Suspects tab
  await page.click('[data-tab="suspects"]');
  await page.waitForSelector(".suspect-card h3", { timeout: 10000 });
  const uiSuspects = await page.$$eval(".suspect-card h3", (els) => els.map((e) => e.textContent.trim()));
  assert.equal(uiSuspects.length, publicCase.suspects.length, `${level} suspect cards`);
  await shot(`${level}-suspects`);

  // Evidence tab via the topbar clue chip
  await page.click('[data-chip="clues"]');
  await page.waitForSelector(".evidence-card", { timeout: 10000 });
  const uiClues = await page.$$eval(".evidence-card", (els) => els.length);
  assert.equal(uiClues, expected.clues, `${level} evidence cards`);
  await page.click('.evidence-card input[type="checkbox"]');
  await page.waitForSelector(".evidence-card.reviewed", { timeout: 5000 });
  await shot(`${level}-evidence`);

  // Interrogation via the topbar questions chip
  await page.click('[data-chip="questions"]');
  await page.waitForSelector("[data-chat-form]", { timeout: 10000 });
  await page.type("#question-input", "Where were you at the time of death?");
  await page.click('[data-chat-form] button[type="submit"]');
  await page.waitForFunction(() => {
    const bubbles = [...document.querySelectorAll(".msg.suspect:not(.typing) .bubble")];
    return bubbles.some((bubble) => bubble.textContent.trim().length > 15);
  }, { timeout: 20000 });
  const reply = await page.$eval(".msg.suspect:not(.typing) .bubble", (el) => el.textContent.trim());
  assert.ok(reply.length > 15, "interrogation reply too short");
  assert.ok(!/i am the killer|i killed/i.test(reply.toLowerCase()), "confession leak");
  await shot(`${level}-chat`);

  // Hint behavior via the topbar hints chip
  await page.click('[data-chip="hints"]');
  await page.waitForSelector("#hint-box", { timeout: 10000 });
  if (expected.hints === 0) {
    const hintText = await page.$eval(".hint-box", (el) => el.textContent);
    assert.match(hintText, /no hints|Hints disabled/i, `${level} should show hints disabled`);
    const btn = await page.$('[data-action="request-hint"]');
    assert.equal(btn, null, `${level} should not render hint request button`);
  } else {
    await page.waitForSelector('[data-action="request-hint"]', { timeout: 10000 });
    const hintBtnDisabled = await page.$eval('[data-action="request-hint"]', (el) => el.disabled);
    assert.equal(hintBtnDisabled, false, `${level} should allow hint`);
    await page.click('[data-action="request-hint"]');
    await page.waitForFunction(() => {
      const box = document.querySelector(".hint-box p");
      return box && box.textContent.length > 20 && !/Ask for a nudge/.test(box.textContent);
    }, { timeout: 10000 });
  }
  await shot(`${level}-hint`);

  // Accusation requires fields and does not reveal killer on selection
  await page.click('[data-tab="accuse"]');
  await page.waitForSelector("[data-accuse-form]", { timeout: 10000 });
  await page.click('input[name="suspectId"]'); // select first, should not reveal
  await assertNoSecretsInDom();
  const beforeSubmit = await page.content();
  assert.ok(!beforeSubmit.includes("The killer is"), "killer revealed before submit");

  await page.type("#motive-input", "They were being blackmailed and feared exposure, so they silenced the victim.");
  await page.type("#reasoning-input", "The timeline puts them near the scene, their alibi breaks against the evidence, and the selected clues connect access, motive and opportunity.");
  const clueBoxes = await page.$$('input[name="clueIds"]');
  assert.ok(clueBoxes.length >= 2);
  await clueBoxes[0].click();
  await clueBoxes[1].click();
  await shot(`${level}-accuse`);
  await page.click('[data-accuse-form] button[type="submit"]');
  await page.waitForSelector(".result-hero", { timeout: 30000 });
  const verdict = await page.$eval(".result-title", (el) => el.textContent.trim());
  const score = await page.$eval(".score-text strong", (el) => el.textContent.trim());
  assert.ok(verdict.length > 3, "verdict missing");
  assert.ok(Number(score) >= 0 && Number(score) <= 100, "score out of range");
  await page.waitForSelector(".evidence-chain li", { timeout: 10000 });
  const chainCount = await page.$$eval(".evidence-chain li", (els) => els.length);
  assert.ok(chainCount >= 3, "evidence chain missing");
  const chainTextWidth = await page.$eval(".evidence-chain li > div", (el) => el.getBoundingClientRect().width);
  assert.ok(
    chainTextWidth > 200,
    `clue chain text should use the full row, got ${Math.round(chainTextWidth)}px (vertical wrap bug)`
  );
  await shot(`${level}-verdict`);

  // After solve, solution is visible in verdict but secrets are not leaked as raw hidden keys
  const solvedHtml = await page.content();
  assert.ok(!solvedHtml.includes('"isKiller"'));
  assert.ok(!solvedHtml.includes('"alibiTruth"'));
  assert.ok(!solvedHtml.includes('"killerMotive"'));

  // Resume/review solved case
  const caseId = publicCase.id;
  await page.goto(`${base}/#/case/${encodeURIComponent(caseId)}`, { waitUntil: "networkidle0", timeout: 30000 });
  await page.waitForSelector(".result-hero", { timeout: 15000 });
  const verdictAgain = await page.$eval(".result-title", (el) => el.textContent.trim());
  assert.equal(verdictAgain, verdict, "solved case verdict should persist");
  assert.equal(await page.$('[data-chip="questions"]'), null, "solved case should hide the questions chip");
  assert.equal(await page.$('[data-chip="hints"]'), null, "solved case should hide the hints chip");
  await page.click('[data-chip="clues"]');
  await page.waitForSelector(".evidence-card", { timeout: 10000 });
  console.log(`[ui] ${level} ok - suspects ${publicCase.suspects.length}, clues ${publicCase.clues.length}, verdict "${verdict}", score ${score}`);
}

async function main() {
  await fs.rm(DATA_DIR, { recursive: true, force: true });
  await fs.mkdir(SHOTS, { recursive: true });
  await store.init();
  server = await new Promise((resolve) => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
  });
  base = `http://127.0.0.1:${server.address().port}`;
  console.log(`[ui] server ${base}`);

  browser = await puppeteer.launch({
    executablePath: "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("requestfailed", (req) => {
    const err = req.failure();
    if (err) consoleErrors.push(`request failed: ${req.url()} ${err.errorText}`);
  });

  // Home
  await page.goto(`${base}/`, { waitUntil: "networkidle0", timeout: 30000 });
  await page.waitForSelector(".hero-title", { timeout: 15000 });
  await shot("home-desktop");
  await page.click('[data-go="#/levels"]');
  await page.waitForSelector(".difficulty-card", { timeout: 15000 });
  const names = await page.$$eval(".difficulty-card .diff-name", (els) => els.map((e) => e.textContent.trim()));
  assert.deepEqual(names, ["Rookie Detective", "Junior Detective", "Senior Detective", "Master Detective"]);
  await shot("levels-desktop");

  // Mobile viewport sanity
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await page.goto(`${base}/#/levels`, { waitUntil: "networkidle0", timeout: 30000 });
  await page.waitForSelector(".difficulty-card", { timeout: 15000 });
  await shot("levels-mobile");
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });

  const matrix = {
    rookie: { suspects: [3, 3], clues: 5, hints: 3, questions: 24 },
    junior: { suspects: [4, 5], clues: 8, hints: 2, questions: 20 },
    senior: { suspects: [6, 7], clues: 12, hints: 1, questions: 16 },
    master: { suspects: [8, 10], clues: 15, hints: 0, questions: 12 },
  };

  for (const [level, expected] of Object.entries(matrix)) {
    await runLevel(level, expected);
  }

  // Archive
  await page.goto(`${base}/#/archive`, { waitUntil: "networkidle0", timeout: 30000 });
  await page.waitForSelector(".archive-row", { timeout: 15000 });
  const archived = await page.$$eval(".archive-row", (els) => els.length);
  assert.ok(archived >= 4, "archive should contain generated cases");
  await shot("archive");

  const benign = [/favicon/i, /DevTools/i, /Failed to load resource/i];
  const badConsole = consoleErrors.filter((msg) => !benign.some((re) => re.test(msg)));
  const badPage = pageErrors.filter((msg) => !benign.some((re) => re.test(msg)));
  assert.deepEqual(badPage, [], `page errors: ${badPage.join(" | ")}`);
  // console errors can include noisy browser messages; fail only on obvious app errors
  const appConsole = badConsole.filter((m) => /TypeError|ReferenceError|SyntaxError|Uncaught/i.test(m));
  assert.deepEqual(appConsole, [], `console app errors: ${appConsole.join(" | ")}`);

  console.log(`\n[ui] PASS - screenshots in ${SHOTS}`);
}

main()
  .catch((error) => {
    console.error("\n[ui] FAIL", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (browser) await browser.close().catch(() => {});
    if (server) await new Promise((resolve) => server.close(resolve));
    await fs.rm(DATA_DIR, { recursive: true, force: true }).catch(() => {});
  });
