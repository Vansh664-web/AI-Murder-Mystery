"use strict";

const { localized, normalizeLanguage } = require("./i18n");

/**
 * Single source of truth for the four investigation levels.
 * The server uses these values to generate and validate cases; the browser
 * only receives the public fields below.
 */
const DIFFICULTIES = {
  rookie: {
    id: "rookie",
    level: 1,
    name: "Rookie Detective",
    difficulty: "Easy",
    tagline: "A simple case to start your detective journey.",
    description:
      "A small case with clear clues. You get hints and guidance, so you can learn how to spot lies and find the killer.",
    suspects: { min: 3, max: 3 },
    clues: 5,
    killerClues: 3,
    redHerrings: 1,
    neutralClues: 1,
    hints: 3,
    maxQuestions: 24,
    guided: true,
    suggestedQuestions: 4,
    complexity: 1,
    complexityLabel: "Guided",
    motiveComplexity: "Simple motives",
    alibiComplexity: "Simple alibis",
    hiddenRelationships: 0,
    misleadingStatements: 0,
    evidenceInterconnection: 1,
    accent: "#d6b25e",
    icon: "magnifier",
    features: [
      "Step-by-step guidance",
      "3 helpful hints",
      "1 clear fake clue",
      "Easy to follow evidence",
    ],
    guidance: [
      "Read the case file and note the time of death.",
      "Ask every suspect where they were and how they knew the victim.",
      "Look at all 5 clues and see who they point to.",
      "Check each alibi against the timeline. One story will not match.",
      "Make your accusation with a suspect, motive, clues, and your reason.",
    ],
    questionPrompts: [
      "Where were you when the murder happened?",
      "How did you know the victim?",
      "Did you see anything strange?",
      "What were you doing before the body was found?",
    ],
  },
  junior: {
    id: "junior",
    level: 2,
    name: "Junior Detective",
    difficulty: "Medium",
    tagline: "More suspects, more lies, more thinking.",
    description:
      "This case has more people and mixed-up stories. Some clues will trick you, and you must compare what everyone says.",
    suspects: { min: 4, max: 5 },
    clues: 8,
    killerClues: 5,
    redHerrings: 2,
    neutralClues: 1,
    hints: 2,
    maxQuestions: 20,
    guided: true,
    suggestedQuestions: 3,
    complexity: 2,
    complexityLabel: "Medium",
    motiveComplexity: "More than one possible motive",
    alibiComplexity: "Some stories do not match",
    hiddenRelationships: 1,
    misleadingStatements: 1,
    evidenceInterconnection: 2,
    accent: "#d18a4a",
    icon: "notebook",
    features: [
      "Light guidance and question ideas",
      "2 hints only",
      "2 fake clues",
      "Some suspects hide the truth",
    ],
    guidance: [
      "Talk to every suspect and write down what they say.",
      "Look for stories that do not match. Not every lie means murder.",
      "Use your hints only when you really need them.",
    ],
    questionPrompts: [
      "Your story does not match someone else. What really happened?",
      "What are you hiding?",
      "Who was close to the victim before the murder?",
    ],
  },
  senior: {
    id: "senior",
    level: 3,
    name: "Senior Detective",
    difficulty: "Hard",
    tagline: "The clues connect in tricky ways.",
    description:
      "A harder case with many suspects and hidden links. You will need to connect clues together and watch for smart lies.",
    suspects: { min: 6, max: 7 },
    clues: 12,
    killerClues: 7,
    redHerrings: 3,
    neutralClues: 2,
    hints: 1,
    maxQuestions: 16,
    guided: false,
    suggestedQuestions: 1,
    complexity: 3,
    complexityLabel: "Hard",
    motiveComplexity: "Deep and connected motives",
    alibiComplexity: "Tricky overlapping alibis",
    hiddenRelationships: 2,
    misleadingStatements: 2,
    evidenceInterconnection: 3,
    accent: "#c05a45",
    icon: "fingerprint",
    features: [
      "Almost no guidance",
      "Only 1 hint",
      "3 fake clues",
      "Clues make sense only when combined",
    ],
    guidance: [],
    questionPrompts: [
      "Tell me exactly where you were, minute by minute.",
    ],
  },
  master: {
    id: "master",
    level: 4,
    name: "Master Detective",
    difficulty: "Expert",
    tagline: "Only the sharpest detective can solve this.",
    description:
      "The hardest case. Many suspects, many clues, and many lies. You get no hints and very few questions. Every clue matters.",
    suspects: { min: 8, max: 10 },
    clues: 15,
    killerClues: 9,
    redHerrings: 4,
    neutralClues: 2,
    hints: 0,
    maxQuestions: 12,
    guided: false,
    suggestedQuestions: 0,
    complexity: 4,
    complexityLabel: "Expert",
    motiveComplexity: "Hidden motives",
    alibiComplexity: "Complex timelines",
    hiddenRelationships: 3,
    misleadingStatements: 3,
    evidenceInterconnection: 4,
    accent: "#a92f36",
    icon: "chess",
    features: [
      "15+ clues to connect",
      "No hints and no checklist",
      "Only 12 questions",
      "4 fake clues and hidden relationships",
    ],
    guidance: [],
    questionPrompts: [],
  },
};

const DIFFICULTY_ORDER = ["rookie", "junior", "senior", "master"];

function getDifficulty(id) {
  return DIFFICULTIES[String(id || "").toLowerCase()] || null;
}

function publicDifficulty(d, language) {
  const lang = normalizeLanguage(language);
  const local = localized(d, lang);
  return {
    id: local.id,
    level: local.level,
    name: local.name,
    difficulty: local.difficulty,
    tagline: local.tagline,
    description: local.description,
    suspects: local.suspects,
    suspectsLabel:
      local.suspects.min === local.suspects.max
        ? String(local.suspects.min)
        : `${local.suspects.min}\u2013${local.suspects.max}`,
    clues: local.clues,
    hintsAvailable: local.hints,
    hintsLabel: local.hints === 0 ? (lang === "hi" ? "कोई नहीं" : lang === "hinglish" ? "Koi nahi" : "None") : String(local.hints),
    maxQuestions: local.maxQuestions,
    guided: local.guided,
    suggestedQuestions: local.suggestedQuestions,
    complexity: local.complexity,
    complexityLabel: local.complexityLabel,
    motiveComplexity: local.motiveComplexity,
    alibiComplexity: local.alibiComplexity,
    hiddenRelationshipCount: local.hiddenRelationships,
    misleadingStatementCount: local.misleadingStatements,
    evidenceInterconnection: local.evidenceInterconnection,
    accent: local.accent,
    icon: local.icon,
    features: local.features,
    guidance: local.guidance,
    questionPrompts: local.questionPrompts,
  };
}

function allPublicDifficulties(language) {
  return DIFFICULTY_ORDER.map((id) => publicDifficulty(DIFFICULTIES[id], language));
}

function pickSuspectCount(d, random = Math.random) {
  const { min, max } = d.suspects;
  if (min === max) return min;
  return min + Math.floor(random() * (max - min + 1));
}

module.exports = {
  DIFFICULTIES,
  DIFFICULTY_ORDER,
  getDifficulty,
  publicDifficulty,
  allPublicDifficulties,
  pickSuspectCount,
};
