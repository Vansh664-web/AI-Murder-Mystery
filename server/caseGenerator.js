"use strict";

const crypto = require("node:crypto");
const { makeRng, tokenize, uniqueBy, clamp } = require("./utils");
const { getDifficulty, pickSuspectCount } = require("./config");
const { generateLocalCase, completeCaseWithLocalClues, shiftClock } = require("./localCaseGenerator");
const { validateCase } = require("./validateCase");
const { normalizeLanguage, languageDirective } = require("./i18n");
const gemini = require("./gemini");

const RELATIONSHIP_TEMPLATES = [
  "Former spouses who have kept the marriage secret for years.",
  "Siblings who have not spoken since a family inheritance dispute.",
  "Business partners in a failed venture that neither wants discussed.",
  "Former lovers whose affair ended badly and quietly.",
  "Debt holder and debtor, bound by an arrangement neither can admit.",
  "Old rivals from a forgotten scandal that could still damage them both.",
];

let aiCooldownUntil = 0;
let lastAiError = null;

function noteAiFailure(error, cooldownMs = 120000) {
  lastAiError = gemini.safeErrorMessage(error);
  aiCooldownUntil = Date.now() + cooldownMs;
}

function aiAvailable() {
  return gemini.isConfigured() && Date.now() >= aiCooldownUntil;
}

function aiStatus() {
  return {
    configured: gemini.isConfigured(),
    available: aiAvailable(),
    cooldownUntil: aiCooldownUntil || null,
    lastError: lastAiError,
  };
}

function caseGenerationOptions(deadline) {
  const preferred = String(process.env.GEMINI_CASE_MODEL || "gemini-2.5-flash-lite").trim();
  const models = preferred ? [preferred, ...gemini.getModels()] : undefined;
  // 2.5 Flash spends a lot of time thinking before it writes JSON. Case files
  // are structured, so disabling that budget keeps generation inside the
  // serverless request window. Flash Lite writes a full case in about half the
  // time; GEMINI_CASE_MODEL can override this choice. The deadline is shared by
  // both stages so a slow first call cannot leave the clue stage no time.
  return { models, thinkingBudget: 0, timeoutMs: 50000, deadline };
}

function difficultyBrief(difficulty) {
  return `${difficulty.name} (${difficulty.difficulty}). ${difficulty.description}
- Suspects: exactly ${difficulty.suspects.min === difficulty.suspects.max ? difficulty.suspects.min : `${difficulty.suspects.min} to ${difficulty.suspects.max}`}
- Clues: exactly ${difficulty.clues}
- Hint budget: ${difficulty.hints}
- Question budget: ${difficulty.maxQuestions}
- Motive complexity: ${difficulty.motiveComplexity}
- Alibi complexity: ${difficulty.alibiComplexity}
- Hidden relationships: ${difficulty.hiddenRelationships}
- Misleading statements: ${difficulty.misleadingStatements}
- Evidence interconnection: ${difficulty.evidenceInterconnection}/4`;
}

function suspectSkeleton() {
  return `{
  "name": "Full Name",
  "role": "Role at the venue",
  "personality": "Two or three revealing traits",
  "relationshipToVictim": "Specific history with the victim",
  "publicAlibi": "Claims to have been ... from ... until ...",
  "possibleMotive": "A plausible motive the police would consider",
  "secret": "A private secret that is not the murder",
  "alibiTruth": "What they were actually doing; the killer's truth must place them at the crime scene at the time of death",
  "isKiller": false,
  "killerMotive": null,
  "residence": "A room or suite from locations",
  "voice": "How they speak",
  "alibiCorroborated": true,
  "statementLie": false,
  "motiveTags": ["three", "short", "keywords"]
}`;
}

async function generateAiSuspects(difficulty, seed, language, deadline) {
  const rng = makeRng(`${seed}:cast`);
  const target = pickSuspectCount(difficulty, () => rng.next());
  const lang = normalizeLanguage(language);
  const system = `You are a meticulous, fair-play murder mystery architect. You build closed-circle cases that can be solved by evidence, not coincidence. You return only valid JSON. Never mention that you are an AI. Keep everything PG-13: no gore, no graphic violence, no real people or brands. ${languageDirective(lang)}`;

  const prompt = `Build the premise and cast for an original detective game case.

${difficultyBrief(difficulty)}

${languageDirective(lang)}

Return ONLY valid JSON with this exact shape:
{
  "title": "A short evocative case title",
  "setting": "A rich 2-3 sentence description of the sealed location and atmosphere",
  "locations": ["six to ten distinct rooms or areas, each a short noun phrase"],
  "crimeScene": "one of the locations",
  "victim": {
    "name": "Full Name",
    "description": "Who they were and why people feared or resented them",
    "timeOfDeath": "e.g. 10:15 PM",
    "causeOfDeath": "A PG-13 cause, preferably poisoning or a staged accident",
    "locationOfBody": "Exactly where and how the body was found, without gore"
  },
  "murderMethod": {
    "name": "short method name, e.g. poisoned vintage brandy",
    "cause": "same as victim.causeOfDeath",
    "vehicle": "the item that carried the poison, e.g. crystal brandy snifter",
    "container": "the larger container, e.g. brandy decanter",
    "trace": "a physical residue or trace",
    "precursor": "the poison or precursor used",
    "object": "the object found beside the body",
    "lockedObject": "a locked container or door involved",
    "timekeepingDevice": "a log, clock or record that can place someone",
    "bodyDetail": "a short PG-13 description of the body's position",
    "windowMinutes": 8
  },
  "crimeWindow": { "start": "e.g. 10:07 PM", "end": "e.g. 10:18 PM" },
  "timeline": [
    { "time": "e.g. 8:40 PM", "event": "A public, verifiable event" }
  ],
  "suspects": [ ${suspectSkeleton()} ],
  "hiddenRelationships": [
    { "between": ["Suspect Name", "Suspect Name"], "description": "A secret relationship" }
  ],
  "misleadingStatements": [
    { "suspectName": "Innocent Suspect", "claim": "What they claim", "truth": "What they are hiding", "reason": "Why they lie" }
  ]
}

HARD RULES:
1. Create exactly ${target} suspects. Exactly ONE suspect has "isKiller": true.
2. The killer is chosen before any clues are written. Lock that choice. Do not make the killer obvious in the title, setting or cast descriptions.
3. Every suspect, including every innocent, must have a secret and a plausible possibleMotive. Innocents are not saints.
4. The killer's publicAlibi must be false. The killer's alibiTruth must state that they were at the crime scene at the time of death. At least one later clue will contradict the alibi.
5. Every innocent's alibiTruth must NOT place them at the crime scene at the time of death. They may lie about a private secret, but they did not commit the murder.
6. Give the killer a specific, strong killerMotive. Set killerMotive to null for every innocent.
7. At least two innocents must have alibiCorroborated: true so the case is solvable.
8. Use exactly the people in the suspect list. Do not invent unknown killers, servants, or outsiders.
9. The timeline must be internally consistent with the time of death and the alibis.
10. Locations must support clues: include the crime scene, each suspect's residence, and at least two shared areas.
11. For ${difficulty.name}, ${difficulty.motiveComplexity.toLowerCase()} and ${difficulty.alibiComplexity.toLowerCase()} are required.
12. Include exactly ${difficulty.hiddenRelationships} hidden relationships and exactly ${difficulty.misleadingStatements} misleading statements (empty arrays when the number is 0).
13. The case must be solvable later from physical, documentary and timeline evidence. Do not rely on a confession or a guess.
14. Do not use the words "red herring" in the case. Do not reveal the killer in any public field except "isKiller" and "killerMotive", which are hidden from players.
15. Return JSON only, with no markdown fences and no commentary.`;

  const { data, model } = await gemini.generateJson({
    system,
    prompt,
    temperature: 0.9,
    maxOutputTokens: 8192,
    ...caseGenerationOptions(deadline),
  });
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Gemini suspect stage did not return a JSON object");
  }
  data.__model = model;
  data.__targetSuspects = target;
  return data;
}

function asString(value, fallback = "") {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function findByName(suspects, name) {
  const target = String(name || "").trim().toLowerCase();
  return suspects.find((suspect) => suspect.name.toLowerCase() === target) || null;
}

function normalizeMethod(raw, victim) {
  const method = raw && typeof raw === "object" ? raw : {};
  const cause = asString(method.cause, asString(victim?.causeOfDeath, "Poisoning via a spiked drink"));
  const name = asString(method.name, cause.replace(/^Poisoning via /i, "").toLowerCase() || "a poisoned drink");
  return {
    name,
    cause,
    vehicle: asString(method.vehicle, "the victim's glass"),
    container: asString(method.container, "a serving tray"),
    trace: asString(method.trace, "a bitter residue"),
    precursor: asString(method.precursor, "a concentrated toxin"),
    object: asString(method.object, "the victim's glass"),
    lockedObject: asString(method.lockedObject, "the service cabinet"),
    timekeepingDevice: asString(method.timekeepingDevice, "security log"),
    bodyDetail: asString(method.bodyDetail, "found beside an overturned chair"),
    windowMinutes: clamp(Number(method.windowMinutes) || 10, 3, 30),
  };
}

function normalizeAiBase(raw, difficulty, seed) {
  const rng = makeRng(`${seed}:normalize-cast`);
  const locations = uniqueBy(
    asArray(raw.locations)
      .map((location) => asString(location))
      .filter((location) => location.length > 2),
    (location) => location.toLowerCase()
  );
  const fallbackLocations = [
    "the grand parlor", "the library", "the east suite", "the west suite",
    "the service kitchen", "the terrace", "the wine cellar", "the study",
  ];
  for (const location of fallbackLocations) {
    if (locations.length >= 8) break;
    if (!locations.some((item) => item.toLowerCase() === location.toLowerCase())) {
      locations.push(location);
    }
  }
  const crimeScene = locations.includes(asString(raw.crimeScene))
    ? asString(raw.crimeScene)
    : locations[0];

  const victimRaw = raw.victim && typeof raw.victim === "object" ? raw.victim : {};
  const murderTime = asString(victimRaw.timeOfDeath, asString(raw.crimeWindow?.start, "10:00 PM"));
  const method = normalizeMethod(raw.murderMethod, victimRaw);
  const windowMinutes = method.windowMinutes;
  const crimeWindow = {
    start: asString(raw.crimeWindow?.start, shiftClock(murderTime, -windowMinutes)),
    end: asString(raw.crimeWindow?.end, shiftClock(murderTime, 3)),
  };

  const victim = {
    name: asString(victimRaw.name, "The Victim"),
    description: asString(victimRaw.description, "A powerful figure with a gift for making enemies."),
    timeOfDeath: murderTime,
    causeOfDeath: asString(victimRaw.causeOfDeath, method.cause),
    locationOfBody: asString(victimRaw.locationOfBody, `In ${crimeScene}, ${method.bodyDetail}.`),
  };

  const timeline = asArray(raw.timeline)
    .map((entry) => ({
      time: asString(entry?.time),
      event: asString(entry?.event),
    }))
    .filter((entry) => entry.time && entry.event);
  if (timeline.length < 3) {
    timeline.push(
      { time: shiftClock(murderTime, -60), event: `${victim.name} withdraws from the company.` },
      { time: shiftClock(murderTime, -20), event: `Raised voices are heard near ${crimeScene}.` },
      { time: murderTime, event: "Estimated time of death." },
      { time: shiftClock(murderTime, 20), event: `${victim.name} is found in ${crimeScene}. The building is sealed.` }
    );
  }

  const rawSuspects = asArray(raw.suspects);
  if (rawSuspects.length === 0) throw new Error("Gemini returned no suspects");
  const seenNames = new Set();
  const suspects = rawSuspects.map((entry, index) => {
    const name = asString(entry?.name);
    if (!name) throw new Error("Gemini returned a suspect without a name");
    if (seenNames.has(name.toLowerCase())) throw new Error(`Duplicate suspect name: ${name}`);
    seenNames.add(name.toLowerCase());
    const isKiller = entry?.isKiller === true;
    const residence = asString(
      entry?.residence,
      locations.filter((location) => location !== crimeScene)[index % Math.max(1, locations.length - 1)] || crimeScene
    );
    const publicAlibi = asString(
      entry?.publicAlibi,
      `Claims to have been in ${residence} from ${shiftClock(murderTime, -45)} until ${shiftClock(murderTime, 15)}.`
    );
    const secret = asString(entry?.secret, "A private embarrassment they refuse to discuss.");
    const alibiTruth = asString(
      entry?.alibiTruth,
      isKiller
        ? `Was in ${crimeScene} at ${murderTime}. The public alibi is false.`
        : `Was exactly where they claimed to be: ${publicAlibi}`
    );
    const possibleMotive = asString(entry?.possibleMotive, "The victim threatened their career.");
    const killerMotive = isKiller
      ? asString(
          entry?.killerMotive,
          `${possibleMotive} The victim had proof of their secret and was about to expose it.`
        )
      : null;
    const motiveTags = asArray(entry?.motiveTags)
      .map((tag) => asString(tag))
      .filter(Boolean)
      .slice(0, 8);

    return {
      id: `s-${index + 1}`,
      name,
      role: asString(entry?.role, "Member of the household"),
      personality: asString(entry?.personality, "Guarded, watchful, and difficult to read."),
      relationshipToVictim: asString(entry?.relationshipToVictim, "Knew the victim socially."),
      publicAlibi,
      possibleMotive,
      residence,
      voice: asString(entry?.voice, "measured and guarded"),
      isKiller,
      secret,
      alibiTruth,
      killerMotive,
      motiveTags: motiveTags.length ? motiveTags : tokenize(`${possibleMotive} ${secret}`).slice(0, 8),
      alibiCorroborated: isKiller ? false : entry?.alibiCorroborated !== false,
      statementLie: entry?.statementLie === true,
      initials: name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase(),
    };
  });

  const killers = suspects.filter((suspect) => suspect.isKiller);
  if (killers.length !== 1) {
    throw new Error(`Gemini cast must contain exactly one killer, got ${killers.length}`);
  }

  const setting = asString(
    raw.setting,
    `A sealed location where ${victim.name} has gathered a closed circle of suspects.`
  );
  if (setting.length < 20) throw new Error("Gemini setting is too short");

  const base = {
    title: asString(raw.title, "An Unfinished Case"),
    setting,
    venue: {
      venue: asString(raw.venue, "the sealed estate"),
      short: asString(raw.venue, "the estate"),
      city: asString(raw.city, "an isolated corner of the country"),
      setting,
      rooms: locations,
      staff: asArray(raw.staff).map((item) => asString(item)).filter(Boolean).slice(0, 8),
    },
    method,
    victim,
    crimeScene,
    murderTime,
    crimeWindow,
    timeline,
    suspects,
    rawHiddenRelationships: asArray(raw.hiddenRelationships),
    rawMisleadingStatements: asArray(raw.misleadingStatements),
    aiModel: raw.__model,
  };
  if (!base.venue.staff.length) {
    base.venue.staff = ["a member of staff", "a servant", "a watchman"];
  }
  return base;
}

async function generateAiClues(base, difficulty, seed, language, deadline) {
  const lang = normalizeLanguage(language);
  const killer = base.suspects.find((suspect) => suspect.isKiller);
  const publicSuspects = base.suspects.map((suspect) => ({
    name: suspect.name,
    role: suspect.role,
    publicAlibi: suspect.publicAlibi,
    possibleMotive: suspect.possibleMotive,
    secret: suspect.secret,
    isKiller: suspect.isKiller,
    killerMotive: suspect.killerMotive,
  }));

  const system = `You are a fair-play clue designer for a detective game. Every clue must be consistent with the locked solution. You return only valid JSON. Keep everything PG-13. Never state "X is the killer" in a clue; provide evidence that supports a deduction. ${languageDirective(lang)}`;

  const prompt = `The solution is LOCKED. Do not change the killer, the method, or the timeline.

${languageDirective(lang)}

Difficulty: ${difficultyBrief(difficulty)}

CASE PREMISE:
${JSON.stringify({
    title: base.title,
    setting: base.setting,
    victim: base.victim,
    crimeScene: base.crimeScene,
    locations: base.venue.rooms,
    murderMethod: base.method,
    crimeWindow: base.crimeWindow,
    timeline: base.timeline,
  }, null, 2)}

SUSPECTS (the killer is ${killer.name}):
${JSON.stringify(publicSuspects, null, 2)}

Generate exactly ${difficulty.clues} clues:
- ${difficulty.killerClues} KILLER clues: each pointsTo "${killer.name}", isRedHerring false, and helps prove means, opportunity or motive. At least one must contradict the killer's public alibi. At least two must only become conclusive when combined with another clue.
- ${difficulty.redHerrings} RED HERRINGS: each pointsTo a specific innocent suspect, isRedHerring true, and has a redHerringExplanation that clears that innocent with an ordinary explanation.
- ${difficulty.neutralClues} NEUTRAL clues: pointsTo null, isRedHerring false, establishing the time window, the method, or the closed circle.

Every clue must have a purpose. No clue may contradict the locked solution. All locations must come from the locations list. Do not use unknown outsiders.

Return ONLY valid JSON:
{
  "clues": [
    {
      "title": "Short evidence label",
      "description": "What was found and what it shows, 1-3 sentences",
      "location": "One of the locations",
      "pointsTo": "Suspect Name or null",
      "isRedHerring": false,
      "strength": 3,
      "purpose": "What this clue proves or helps prove",
      "redHerringExplanation": "Only for red herrings; otherwise empty string"
    }
  ],
  "evidenceChain": [
    { "clueTitle": "Exact title of a killer clue", "proves": "What it establishes" }
  ],
  "solution": {
    "killerName": "${killer.name}",
    "motive": "The canonical motive, 1-3 sentences",
    "explanation": "3-5 sentences explaining how the evidence proves the killer, referencing at least three clues",
    "motiveKeywords": ["6-12 keywords or short phrases"],
    "reasoningKeywords": ["10-20 keywords or short phrases"]
  },
  "hints": ["Exactly ${difficulty.hints} hints; empty array if 0"],
  "redHerringExplanations": [
    { "clueTitle": "Exact title of a red herring", "explanation": "Why it is innocent" }
  ]
}

HINTS: ${difficulty.hints === 0 ? "Return an empty array. This level has no hints." : `Return exactly ${difficulty.hints} hints. Hints must guide without naming the killer outright.`}
The solution.explanation must be supported by the clues. The evidenceChain must include at least three killer clues. Return JSON only.`;

  const { data, model } = await gemini.generateJson({
    system,
    prompt,
    temperature: 0.75,
    maxOutputTokens: 8192,
    ...caseGenerationOptions(deadline),
  });
  if (!data || typeof data !== "object" || !Array.isArray(data.clues)) {
    throw new Error("Gemini clue stage did not return a clues array");
  }
  data.__model = model;
  return data;
}

function deriveKeywords(text, extra = [], limit = 24) {
  return uniqueBy(
    [...tokenize(text), ...extra.flatMap((item) => tokenize(item))],
    (word) => word
  ).slice(0, limit);
}

function deriveExplanation(base, killer, clues) {
  const evidence = clues
    .slice(0, 5)
    .map((clue) => clue.purpose || clue.title)
    .join(" ");
  return `${killer.name}, the ${killer.role}, killed ${base.victim.name} with ${base.method.name}. ${killer.killerMotive} The evidence places ${killer.name} at ${base.crimeScene} during the ${base.crimeWindow.start}\u2013${base.crimeWindow.end} window. ${evidence} The claimed alibi\u2014${killer.publicAlibi.replace(/^Claims to have been /, "")}\u2014is contradicted by the physical and documentary evidence. The other suspicious objects are explained by the other suspects' private secrets; they are red herrings, not murder evidence. Means, opportunity and motive all converge on ${killer.name}.`;
}

function normalizeRelationships(base, difficulty, seed) {
  const rng = makeRng(`${seed}:relationships`);
  const suspects = base.suspects;
  const killer = suspects.find((suspect) => suspect.isKiller);
  const innocents = suspects.filter((suspect) => !suspect.isKiller);
  const out = [];
  const used = new Set();

  for (const raw of base.rawHiddenRelationships || []) {
    const names = asArray(raw?.between).map((name) => asString(name));
    if (names.length !== 2) continue;
    const a = findByName(suspects, names[0]);
    const b = findByName(suspects, names[1]);
    if (!a || !b || a.id === b.id) continue;
    const key = [a.id, b.id].sort().join("|");
    if (used.has(key)) continue;
    used.add(key);
    out.push({
      between: [a.id, b.id],
      description: asString(raw?.description, rng.pick(RELATIONSHIP_TEMPLATES)),
    });
  }

  const candidates = [...suspects].sort(() => rng.next() - 0.5);
  while (out.length < difficulty.hiddenRelationships && candidates.length >= 2) {
    const a = rng.pick(candidates);
    const b = rng.pick(candidates.filter((suspect) => suspect.id !== a.id));
    if (!a || !b) break;
    const key = [a.id, b.id].sort().join("|");
    if (used.has(key)) {
      if (used.size >= (candidates.length * (candidates.length - 1)) / 2) break;
      continue;
    }
    used.add(key);
    out.push({
      between: [a.id, b.id],
      description: rng.pick(RELATIONSHIP_TEMPLATES),
    });
  }

  // A relationship should connect two distinct people, not the killer to
  // themselves. If the filler accidentally used the killer twice, that is fine:
  // it is still a relationship between two people.
  return out.slice(0, difficulty.hiddenRelationships);
}

function normalizeMisleading(base, difficulty, seed) {
  const rng = makeRng(`${seed}:misleading`);
  const suspects = base.suspects;
  const killer = suspects.find((suspect) => suspect.isKiller);
  const innocents = suspects.filter((suspect) => !suspect.isKiller);
  const out = [];
  const used = new Set();

  for (const raw of base.rawMisleadingStatements || []) {
    const suspect = findByName(suspects, asString(raw?.suspectName));
    if (!suspect || suspect.isKiller || used.has(suspect.id)) continue;
    used.add(suspect.id);
    suspect.statementLie = true;
    out.push({
      suspectId: suspect.id,
      publicClaim: asString(raw?.claim, suspect.publicAlibi),
      truth: asString(raw?.truth, suspect.alibiTruth),
      reason: asString(raw?.reason, "Protecting a private secret, not covering for the murder."),
    });
  }

  const pool = innocents.filter((suspect) => !used.has(suspect.id));
  while (out.length < difficulty.misleadingStatements && pool.length > 0) {
    const suspect = pool.splice(rng.int(0, pool.length - 1), 1)[0];
    used.add(suspect.id);
    out.push({
      suspectId: suspect.id,
      publicClaim: suspect.publicAlibi,
      truth: suspect.alibiTruth,
      reason: "Protecting a private secret, not covering for the murder.",
    });
  }

  return out.slice(0, difficulty.misleadingStatements);
}

function buildAiCase(base, clueStage, difficulty, source) {
  const killer = base.suspects.find((suspect) => suspect.isKiller);
  if (!killer) throw new Error("AI case has no killer");

  const rawClues = asArray(clueStage.clues);
  if (rawClues.length !== difficulty.clues) {
    throw new Error(`Expected ${difficulty.clues} clues, got ${rawClues.length}`);
  }

  const clues = rawClues.map((raw, index) => {
    const pointsToName = raw?.pointsTo;
    let pointsTo = null;
    if (pointsToName && String(pointsToName).toLowerCase() !== "null" && String(pointsToName).toLowerCase() !== "none") {
      const suspect = findByName(base.suspects, pointsToName);
      if (!suspect) throw new Error(`Clue points to unknown suspect: ${pointsToName}`);
      pointsTo = suspect.id;
    }
    return {
      id: `c-${index + 1}`,
      title: asString(raw?.title, `Evidence ${index + 1}`),
      description: asString(raw?.description),
      location: asString(raw?.location, base.crimeScene),
      pointsTo,
      isRedHerring: raw?.isRedHerring === true,
      strength: clamp(Number(raw?.strength) || 3, 1, 5),
      purpose: asString(raw?.purpose, "Relevant evidence."),
      redHerringExplanation: asString(raw?.redHerringExplanation),
      template: "ai",
    };
  });

  for (const clue of clues) {
    if (!clue.description || clue.description.length < 10) {
      throw new Error(`Clue ${clue.id} has no usable description`);
    }
  }

  const killerClues = clues.filter((clue) => clue.pointsTo === killer.id && !clue.isRedHerring);
  const redHerrings = clues.filter((clue) => clue.isRedHerring);
  const neutral = clues.filter((clue) => !clue.pointsTo && !clue.isRedHerring);
  if (killerClues.length !== difficulty.killerClues) {
    throw new Error(`Expected ${difficulty.killerClues} killer clues, got ${killerClues.length}`);
  }
  if (redHerrings.length !== difficulty.redHerrings) {
    throw new Error(`Expected ${difficulty.redHerrings} red herrings, got ${redHerrings.length}`);
  }
  if (neutral.length !== difficulty.neutralClues) {
    throw new Error(`Expected ${difficulty.neutralClues} neutral clues, got ${neutral.length}`);
  }
  for (const clue of redHerrings) {
    if (clue.pointsTo === killer.id) throw new Error("A red herring points at the killer");
    if (!clue.pointsTo) throw new Error("A red herring does not point at an innocent suspect");
  }

  const hints = asArray(clueStage.hints).map((hint) => asString(hint)).filter(Boolean);
  if (hints.length !== difficulty.hints) {
    throw new Error(`Expected ${difficulty.hints} hints, got ${hints.length}`);
  }

  const solutionRaw = clueStage.solution && typeof clueStage.solution === "object" ? clueStage.solution : {};
  const solutionKiller = findByName(base.suspects, asString(solutionRaw.killerName));
  if (solutionKiller && solutionKiller.id !== killer.id) {
    throw new Error("AI solution changed the locked killer");
  }

  const motive = asString(solutionRaw.motive, killer.killerMotive);
  if (!motive || motive.length < 12) throw new Error("AI solution motive is missing");

  const explanation = asString(solutionRaw.explanation);
  const finalExplanation = explanation.length >= 80
    ? explanation
    : deriveExplanation(base, killer, killerClues);

  const titleToClue = new Map(clues.map((clue) => [clue.title.toLowerCase(), clue]));
  const evidenceChainRaw = asArray(clueStage.evidenceChain);
  const evidenceChain = [];
  for (const link of evidenceChainRaw) {
    const clue = titleToClue.get(asString(link?.clueTitle).toLowerCase());
    if (!clue || clue.pointsTo !== killer.id || clue.isRedHerring) continue;
    evidenceChain.push({
      clueId: clue.id,
      title: clue.title,
      proves: asString(link?.proves, clue.purpose),
    });
  }
  if (evidenceChain.length < 2) {
    for (const clue of killerClues) {
      if (evidenceChain.length >= Math.min(5, killerClues.length)) break;
      evidenceChain.push({ clueId: clue.id, title: clue.title, proves: clue.purpose });
    }
  }

  const redHerringExplanations = [];
  for (const clue of redHerrings) {
    const match = asArray(clueStage.redHerringExplanations).find(
      (entry) => asString(entry?.clueTitle).toLowerCase() === clue.title.toLowerCase()
    );
    redHerringExplanations.push({
      clueId: clue.id,
      title: clue.title,
      explanation: asString(match?.explanation, clue.redHerringExplanation || "An innocent explanation accounts for this object."),
    });
  }

  const motiveKeywords = uniqueBy(
    [
      ...asArray(solutionRaw.motiveKeywords).map((word) => asString(word)).filter(Boolean),
      ...tokenize(`${motive} ${killer.secret} ${killer.possibleMotive}`),
    ],
    (word) => word
  ).slice(0, 24);

  const reasoningKeywords = uniqueBy(
    [
      ...asArray(solutionRaw.reasoningKeywords).map((word) => asString(word)).filter(Boolean),
      ...tokenize(finalExplanation),
      ...killerClues.flatMap((clue) => tokenize(`${clue.title} ${clue.description}`)),
    ],
    (word) => word
  ).slice(0, 40);

  const hiddenRelationships = normalizeRelationships(base, difficulty, `${base.title}:rel`);
  const misleadingStatements = normalizeMisleading(base, difficulty, `${base.title}:mis`);

  return {
    id: `case_${crypto.randomUUID()}`,
    difficulty: difficulty.id,
    source,
    createdAt: new Date().toISOString(),
    title: base.title,
    setting: base.setting,
    victim: base.victim,
    crimeWindow: base.crimeWindow,
    timeline: base.timeline,
    suspects: base.suspects,
    clues,
    resources: {
      maxQuestions: difficulty.maxQuestions,
      hintsAllowed: difficulty.hints,
    },
    progress: {
      status: "active",
      questionsUsed: 0,
      hintsUsed: 0,
      transcripts: Object.fromEntries(base.suspects.map((suspect) => [suspect.id, []])),
      accusation: null,
    },
    hidden: {
      killerId: killer.id,
      killerName: killer.name,
      motive,
      motiveKeywords,
      solutionExplanation: finalExplanation,
      reasoningKeywords,
      evidenceChain,
      redHerringExplanations,
      suspectSecrets: Object.fromEntries(base.suspects.map((suspect) => [suspect.id, suspect.secret])),
      suspectAlibis: Object.fromEntries(base.suspects.map((suspect) => [suspect.id, suspect.alibiTruth])),
      hints,
      hiddenRelationships,
      misleadingStatements,
      publicTimeline: base.timeline,
      method: base.method,
      crimeScene: base.crimeScene,
      murderTime: base.murderTime,
      aiModel: clueStage.__model || base.aiModel || null,
    },
  };
}

async function generateAiCase(difficulty, seed, language, deadline) {
  const lang = normalizeLanguage(language);
  const cast = await generateAiSuspects(difficulty, seed, lang, deadline);
  const base = normalizeAiBase(cast, difficulty, seed);

  try {
    const clueStage = await generateAiClues(base, difficulty, seed, lang, deadline);
    const caseData = buildAiCase(base, clueStage, difficulty, "gemini");
    caseData.language = lang;
    caseData.contentLanguage = lang;
    const check = validateCase(caseData, difficulty.id);
    if (!check.ok) {
      throw new Error(`AI case failed validation: ${check.errors.slice(0, 3).join("; ")}`);
    }
    return caseData;
  } catch (error) {
    noteAiFailure(error, 120000);
    console.warn("[case] AI clue stage failed, using local clue engine:", gemini.safeErrorMessage(error));
    const hybrid = completeCaseWithLocalClues({ base, difficulty, seed });
    const check = validateCase(hybrid, difficulty.id);
    if (!check.ok) {
      throw new Error(`Hybrid case failed validation: ${check.errors.slice(0, 3).join("; ")}`);
    }
    hybrid.language = lang;
    hybrid.contentLanguage = "mixed";
    hybrid.hidden.aiModel = cast.__model || null;
    return hybrid;
  }
}

async function withTimeout(promise, ms, label) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          const err = new Error(`${label} timed out after ${ms}ms`);
          err.status = 504;
          reject(err);
        }, ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function generateCase(difficulty, options = {}) {
  const seed = options.seed || `${Date.now()}-${crypto.randomUUID()}`;
  const language = normalizeLanguage(options.language);
  if (aiAvailable()) {
    try {
      const aiTimeout = Math.max(15000, Number(process.env.AI_CASE_TIMEOUT_MS) || 120000);
      const deadline = Date.now() + aiTimeout - 5000;
      const caseData = await withTimeout(
        generateAiCase(difficulty, `${seed}:0`, language, deadline),
        aiTimeout,
        "AI case generation"
      );
      caseData.language = language;
      caseData.contentLanguage = caseData.contentLanguage || language;
      return caseData;
    } catch (error) {
      noteAiFailure(error, error?.status === 401 || error?.status === 403 ? 600000 : 120000);
      console.warn("[case] Gemini generation failed, falling back:", gemini.safeErrorMessage(error));
    }
  }
  const local = generateLocalCase(difficulty, { seed });
  local.language = language;
  local.contentLanguage = "en";
  return local;
}

module.exports = {
  generateCase,
  aiStatus,
  aiAvailable,
  __test: {
    normalizeAiBase,
    buildAiCase,
    normalizeRelationships,
    normalizeMisleading,
    deriveExplanation,
  },
};
