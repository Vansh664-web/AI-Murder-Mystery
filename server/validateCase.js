"use strict";

const { getDifficulty } = require("./config");

const FORBIDDEN_PUBLIC_KEYS = new Set([
  "isKiller",
  "is_killer",
  "secret",
  "alibiTruth",
  "killerMotive",
  "killerId",
  "killerName",
  "motiveKeywords",
  "solutionExplanation",
  "reasoningKeywords",
  "evidenceChain",
  "redHerringExplanation",
  "redHerringExplanations",
  "hiddenRelationships",
  "misleadingStatements",
  "hints",
  "pointsTo",
  "isRedHerring",
  "hidden",
  "motive",
  "suspectSecrets",
  "suspectAlibis",
  "solution",
]);

function isNonEmptyString(value, min = 1) {
  return typeof value === "string" && value.trim().length >= min;
}

function validateCase(caseData, difficultyInput) {
  const errors = [];
  const warnings = [];
  const difficulty = getDifficulty(difficultyInput || caseData?.difficulty);

  if (!difficulty) {
    return { ok: false, errors: ["Unknown difficulty"], warnings };
  }
  if (!caseData || typeof caseData !== "object") {
    return { ok: false, errors: ["Case data is missing"], warnings };
  }
  if (caseData.difficulty !== difficulty.id) {
    errors.push(`Case difficulty "${caseData.difficulty}" does not match "${difficulty.id}"`);
  }
  if (!isNonEmptyString(caseData.title, 3)) errors.push("Case title is missing");
  if (!isNonEmptyString(caseData.setting, 20)) errors.push("Case setting is too short");
  if (!caseData.victim || !isNonEmptyString(caseData.victim.name, 2)) {
    errors.push("Victim details are missing");
  } else {
    for (const field of ["description", "timeOfDeath", "causeOfDeath", "locationOfBody"]) {
      if (!isNonEmptyString(caseData.victim[field], 3)) {
        errors.push(`Victim field "${field}" is missing`);
      }
    }
  }
  if (!Array.isArray(caseData.timeline) || caseData.timeline.length < 3) {
    errors.push("Timeline must contain at least three events");
  }

  const suspects = Array.isArray(caseData.suspects) ? caseData.suspects : [];
  if (suspects.length < difficulty.suspects.min || suspects.length > difficulty.suspects.max) {
    errors.push(
      `Expected ${difficulty.suspects.min}-${difficulty.suspects.max} suspects, got ${suspects.length}`
    );
  }
  const suspectIds = new Set();
  const suspectNames = new Set();
  for (const suspect of suspects) {
    if (!isNonEmptyString(suspect.id)) errors.push("A suspect is missing an id");
    if (suspectIds.has(suspect.id)) errors.push(`Duplicate suspect id: ${suspect.id}`);
    suspectIds.add(suspect.id);
    if (!isNonEmptyString(suspect.name, 2)) errors.push("A suspect is missing a name");
    if (suspectNames.has(String(suspect.name).toLowerCase())) {
      errors.push(`Duplicate suspect name: ${suspect.name}`);
    }
    suspectNames.add(String(suspect.name).toLowerCase());
    for (const field of [
      "role",
      "personality",
      "relationshipToVictim",
      "publicAlibi",
      "possibleMotive",
      "residence",
    ]) {
      if (!isNonEmptyString(suspect[field], 3)) {
        errors.push(`${suspect.name || "A suspect"} is missing "${field}"`);
      }
    }
    if (!isNonEmptyString(suspect.secret, 8)) {
      errors.push(`${suspect.name || "A suspect"} is missing a secret`);
    }
    if (!isNonEmptyString(suspect.alibiTruth, 8)) {
      errors.push(`${suspect.name || "A suspect"} is missing a true alibi`);
    }
    if (typeof suspect.isKiller !== "boolean") {
      errors.push(`${suspect.name || "A suspect"} is missing isKiller`);
    }
  }

  const killers = suspects.filter((suspect) => suspect.isKiller === true);
  if (killers.length !== 1) {
    errors.push(`Exactly one killer is required, found ${killers.length}`);
  }
  const killer = killers[0] || null;
  if (killer && !isNonEmptyString(killer.killerMotive, 12)) {
    errors.push("The killer is missing a canonical motive");
  }

  const clues = Array.isArray(caseData.clues) ? caseData.clues : [];
  if (clues.length !== difficulty.clues) {
    errors.push(`Expected exactly ${difficulty.clues} clues, got ${clues.length}`);
  }
  const clueIds = new Set();
  let killerClueCount = 0;
  let redHerringCount = 0;
  let neutralCount = 0;
  for (const clue of clues) {
    if (!isNonEmptyString(clue.id)) errors.push("A clue is missing an id");
    if (clueIds.has(clue.id)) errors.push(`Duplicate clue id: ${clue.id}`);
    clueIds.add(clue.id);
    for (const field of ["title", "description", "location"]) {
      if (!isNonEmptyString(clue[field], 3)) {
        errors.push(`Clue ${clue.id || "?"} is missing "${field}"`);
      }
    }
    if (clue.pointsTo !== null && !suspectIds.has(clue.pointsTo)) {
      errors.push(`Clue ${clue.id || "?"} points to an unknown suspect`);
    }
    if (typeof clue.isRedHerring !== "boolean") {
      errors.push(`Clue ${clue.id || "?"} is missing isRedHerring`);
    }
    if (clue.isRedHerring) {
      redHerringCount += 1;
      if (clue.pointsTo === killer?.id) {
        errors.push(`Red herring ${clue.id} points at the killer`);
      }
    } else if (clue.pointsTo === killer?.id) {
      killerClueCount += 1;
    } else if (!clue.pointsTo) {
      neutralCount += 1;
    }
  }
  if (killerClueCount < Math.min(2, difficulty.killerClues)) {
    errors.push(`Expected at least ${Math.min(2, difficulty.killerClues)} clues pointing to the killer`);
  }
  if (redHerringCount !== difficulty.redHerrings) {
    errors.push(`Expected ${difficulty.redHerrings} red herrings, got ${redHerringCount}`);
  }
  if (neutralCount !== difficulty.neutralClues) {
    errors.push(`Expected ${difficulty.neutralClues} neutral clues, got ${neutralCount}`);
  }

  const hidden = caseData.hidden || {};
  if (!killer || hidden.killerId !== killer.id) {
    errors.push("Hidden killer id does not match the suspect marked as killer");
  }
  if (!isNonEmptyString(hidden.motive, 12)) errors.push("Hidden motive is missing");
  if (!isNonEmptyString(hidden.solutionExplanation, 80)) {
    errors.push("Hidden solution explanation is too short");
  }
  if (!Array.isArray(hidden.evidenceChain) || hidden.evidenceChain.length < 2) {
    errors.push("Evidence chain is missing");
  } else {
    for (const link of hidden.evidenceChain) {
      if (!clueIds.has(link.clueId)) {
        errors.push(`Evidence chain references unknown clue ${link.clueId}`);
      }
      if (!isNonEmptyString(link.proves, 5)) {
        errors.push(`Evidence chain entry ${link.clueId} is missing an explanation`);
      }
    }
  }
  if (!Array.isArray(hidden.hints) || hidden.hints.length !== difficulty.hints) {
    errors.push(
      `Expected ${difficulty.hints} hints, got ${Array.isArray(hidden.hints) ? hidden.hints.length : 0}`
    );
  }
  if (!Array.isArray(hidden.hiddenRelationships) ||
      hidden.hiddenRelationships.length < Math.min(1, difficulty.hiddenRelationships)) {
    if (difficulty.hiddenRelationships > 0) errors.push("Hidden relationships are missing");
  }
  if (!Array.isArray(hidden.redHerringExplanations)) {
    errors.push("Red herring explanations are missing");
  }

  if (caseData.resources?.maxQuestions !== difficulty.maxQuestions) {
    errors.push("Question resource limit does not match difficulty");
  }
  if (caseData.resources?.hintsAllowed !== difficulty.hints) {
    errors.push("Hint resource limit does not match difficulty");
  }

  // Soft checks: a clue should never state the solution outright.
  for (const clue of clues) {
    if (/\b(killer is|the killer was)\b/i.test(clue.description || "")) {
      warnings.push(`Clue ${clue.id} may state the solution too directly`);
    }
  }

  return { ok: errors.length === 0, errors, warnings };
}

function walkPublic(value, path, forbidden, leaks) {
  if (value === null || value === undefined) return;
  if (Array.isArray(value)) {
    value.forEach((item, index) => walkPublic(item, `${path}[${index}]`, forbidden, leaks));
    return;
  }
  if (typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    if (forbidden.has(key)) {
      leaks.push(`${path}.${key}`);
    }
    walkPublic(child, `${path}.${key}`, forbidden, leaks);
  }
}

/**
 * Ensures the browser payload contains no hidden solution fields.
 * Pass allowSolution=true only for a finished case.
 */
function assertPublicCaseSafe(publicCase, internalCase, { allowSolution = false } = {}) {
  const forbidden = new Set(FORBIDDEN_PUBLIC_KEYS);
  if (allowSolution) {
    for (const key of ["solution", "motive", "evidenceChain", "redHerringExplanations", "killerId", "killerName"]) {
      forbidden.delete(key);
    }
  }
  const leaks = [];
  walkPublic(publicCase, "case", forbidden, leaks);

  if (!allowSolution && internalCase) {
    const serialized = JSON.stringify(publicCase);
    const secretStrings = [
      internalCase.hidden?.motive,
      internalCase.hidden?.solutionExplanation,
      ...Object.values(internalCase.hidden?.suspectSecrets || {}),
    ].filter((text) => typeof text === "string" && text.length >= 40);
    for (const text of secretStrings) {
      if (serialized.includes(text)) {
        leaks.push("a hidden solution string appears verbatim in the public payload");
        break;
      }
    }
  }

  return { ok: leaks.length === 0, leaks };
}

module.exports = {
  validateCase,
  assertPublicCaseSafe,
  FORBIDDEN_PUBLIC_KEYS,
};
