"use strict";

const { getDifficulty, publicDifficulty } = require("./config");

function caseNumber(id) {
  const tail = String(id || "").replace(/[^a-z0-9]/gi, "").slice(-6).toUpperCase();
  return tail || "000000";
}

/**
 * The only shape of a case that is allowed to reach the browser.
 * Hidden fields are deliberately reconstructed instead of spread, so adding a
 * new secret to the internal model cannot accidentally leak it.
 */
function toPublicCase(caseData, options = {}) {
  if (!caseData) return null;
  const difficulty = getDifficulty(caseData.difficulty);
  const includeSolution =
    options.includeSolution === true || caseData.progress?.status === "solved";
  const accusation = caseData.progress?.accusation || null;
  const result = includeSolution ? accusation?.result || null : null;

  return {
    id: caseData.id,
    caseNumber: caseNumber(caseData.id),
    difficulty: publicDifficulty(difficulty),
    source: caseData.source,
    createdAt: caseData.createdAt,
    title: caseData.title,
    setting: caseData.setting,
    victim: {
      name: caseData.victim?.name,
      description: caseData.victim?.description,
      timeOfDeath: caseData.victim?.timeOfDeath,
      causeOfDeath: caseData.victim?.causeOfDeath,
      locationOfBody: caseData.victim?.locationOfBody,
    },
    crimeWindow: {
      start: caseData.crimeWindow?.start,
      end: caseData.crimeWindow?.end,
    },
    timeline: (caseData.timeline || []).map((entry) => ({
      time: entry.time,
      event: entry.event,
    })),
    suspects: (caseData.suspects || []).map((suspect) => ({
      id: suspect.id,
      name: suspect.name,
      role: suspect.role,
      personality: suspect.personality,
      relationshipToVictim: suspect.relationshipToVictim,
      publicAlibi: suspect.publicAlibi,
      possibleMotive: suspect.possibleMotive,
      residence: suspect.residence,
      voice: suspect.voice,
    })),
    clues: (caseData.clues || []).map((clue) => ({
      id: clue.id,
      title: clue.title,
      description: clue.description,
      location: clue.location,
    })),
    resources: {
      maxQuestions: caseData.resources?.maxQuestions ?? difficulty.maxQuestions,
      questionsUsed: caseData.progress?.questionsUsed ?? 0,
      questionsLeft: Math.max(
        0,
        (caseData.resources?.maxQuestions ?? difficulty.maxQuestions) -
          (caseData.progress?.questionsUsed ?? 0)
      ),
      hintsAllowed: caseData.resources?.hintsAllowed ?? difficulty.hints,
      hintsUsed: caseData.progress?.hintsUsed ?? 0,
      hintsLeft: Math.max(
        0,
        (caseData.resources?.hintsAllowed ?? difficulty.hints) -
          (caseData.progress?.hintsUsed ?? 0)
      ),
    },
    guidance: difficulty.guidance || [],
    suggestedQuestions: difficulty.questionPrompts || [],
    status: caseData.progress?.status || "active",
    result,
  };
}

module.exports = { toPublicCase, caseNumber };
