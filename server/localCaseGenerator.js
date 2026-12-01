"use strict";

const crypto = require("node:crypto");
const { makeRng, uniqueBy, tokenize } = require("./utils");
const { pickSuspectCount } = require("./config");

/* ------------------------------------------------------------------------- */
/* Story material                                                            */
/* ------------------------------------------------------------------------- */

const FIRST_NAMES = [
  "Adeline", "Ambrose", "Anika", "Aurelio", "Beatrix", "Benedict", "Camille",
  "Caspar", "Cecily", "Cormac", "Dalia", "Dorian", "Edwina", "Elias", "Esme",
  "Fabian", "Freya", "Gideon", "Helena", "Hugo", "Imogen", "Isidore", "Jasper",
  "Juliet", "Lavinia", "Leopold", "Lucia", "Marius", "Mira", "Nadia", "Nestor",
  "Odette", "Orson", "Philippa", "Quentin", "Rosalind", "Rowan", "Sabine",
  "Silas", "Thea", "Thaddeus", "Vivienne", "Willa", "Xavier", "Yvette", "Zane",
];

const LAST_NAMES = [
  "Ashcombe", "Bellamy", "Blackwood", "Carrow", "Chastain", "Crane", "Devereux",
  "Dunmore", "Ellery", "Falk", "Fenwick", "Galloway", "Grimshaw", "Hale",
  "Harrow", "Hawthorne", "Ives", "Kessler", "Larkin", "Lockhart", "Marchetti",
  "Marlowe", "Merrick", "Montrose", "Nightingale", "Orlov", "Pemberton",
  "Quill", "Ravenwood", "Reyes", "Sinclair", "Strand", "Thorne", "Valenti",
  "Voss", "Wainwright", "Whitlock", "Wilde", "Winterbourne", "Yarrow",
];

const VENUES = [
  {
    venue: "the Meridian Opera House",
    short: "the Meridian",
    city: "Vienna",
    setting:
      "A gilded opera house sealed by a once-in-a-decade blizzard. Snow presses against the glass dome, and every corridor carries the smell of cold stone and old velvet.",
    rooms: [
      "the star dressing room", "the orchestra pit", "the props store",
      "the conductor's office", "the costume loft", "the stage-door corridor",
      "the green room", "the royal box", "the music library", "the scene dock",
    ],
    staff: ["a stagehand", "a dresser", "an usher", "a lighting technician", "a bartender"],
  },
  {
    venue: "Blackthorn Manor",
    short: "Blackthorn",
    city: "the Yorkshire moors",
    setting:
      "A remote Victorian manor hosting a private musical salon. The roads are buried, the telephone line is down, and the guests are snowed in with a killer.",
    rooms: [
      "the grand parlor", "the wine cellar", "the library", "the east suite",
      "the west suite", "the service kitchen", "the conservatory", "the gun room",
      "the servants' hall", "the terrace",
    ],
    staff: ["a footman", "a maid", "the butler", "a gardener", "a chauffeur"],
  },
  {
    venue: "the Hotel Nocturne",
    short: "the Nocturne",
    city: "Monte Carlo",
    setting:
      "An Art Deco hotel on a private stretch of coast. A storm has cut the power, and the guests are lit by candles while the sea hammers the windows.",
    rooms: [
      "the penthouse salon", "the casino bar", "the service stair", "the east suite",
      "the west suite", "the hotel kitchen", "the records room", "the terrace",
      "the ballroom", "the manager's office",
    ],
    staff: ["a bellhop", "a bartender", "a chambermaid", "the concierge", "a security guard"],
  },
  {
    venue: "the Varga Theatre",
    short: "the Varga",
    city: "Budapest",
    setting:
      "A decaying belle-époque theatre due for demolition. The last performance is over, the doors are chained, and the empty stage waits under a single work light.",
    rooms: [
      "the star dressing room", "the fly tower", "the props store", "the orchestra pit",
      "the green room", "the box office", "the costume loft", "the stage-door corridor",
      "the rehearsal room", "the scene dock",
    ],
    staff: ["a stagehand", "a dresser", "a watchman", "an usher", "a lighting technician"],
  },
  {
    venue: "the Silver Lake Lodge",
    short: "Silver Lake",
    city: "the Adirondacks",
    setting:
      "A snowbound lodge at the edge of a frozen lake. The generator is failing, the road is impassable, and the only telephone is in the manager's office.",
    rooms: [
      "the great room", "the study", "the wine cellar", "the east cabin",
      "the west cabin", "the kitchen", "the boathouse", "the manager's office",
      "the library", "the terrace",
    ],
    staff: ["a lodge hand", "a cook", "a housekeeper", "a guide", "a bartender"],
  },
  {
    venue: "the Aria, a private yacht",
    short: "the Aria",
    city: "the Adriatic",
    setting:
      "A luxury yacht anchored off a deserted island. The radio is dead, the tender is locked, and the guests cannot leave until morning.",
    rooms: [
      "the owner's suite", "the main salon", "the galley", "the engine room",
      "the aft deck", "the bridge", "the guest cabin", "the wine store",
      "the crew quarters", "the foredeck",
    ],
    staff: ["a deckhand", "a steward", "the chef", "a security officer", "a radio operator"],
  },
];

const VICTIM_PROFILES = [
  {
    title: "celebrated impresario",
    description: "built the venue into a legend and never let anyone forget it",
    flaw: "generous with applause, merciless with people who disappointed them",
  },
  {
    title: "legendary soprano",
    description: "could fill a hall with a single note and empty it with a single remark",
    flaw: "treated every compliment as a debt and every rival as an enemy",
  },
  {
    title: "feared theatre critic",
    description: "could make a career with one paragraph and end it with another",
    flaw: "kept a private ledger of every favor and every slight",
  },
  {
    title: "wealthy season patron",
    description: "treated the company as a private collection and its artists as acquisitions",
    flaw: "believed every loyalty could be purchased and every silence could be extended",
  },
  {
    title: "resident conductor",
    description: "heard mistakes no one else could hear and forgave none of them",
    flaw: "demanded absolute control over the orchestra, the season, and the people around them",
  },
  {
    title: "visionary stage director",
    description: "made unforgettable productions and unforgettable enemies",
    flaw: "expected devotion from everyone and offered none in return",
  },
];

const METHODS = [
  {
    name: "poisoned vintage brandy",
    cause: "Poisoning via a spiked vintage brandy",
    vehicle: "crystal brandy snifter",
    container: "brandy decanter",
    trace: "a bitter-almond residue",
    precursor: "concentrated bitter-almond essence",
    object: "brandy glass",
    lockedObject: "wine cabinet",
    timekeepingDevice: "cellar log",
    bodyDetail: "seated in a velvet chair, the empty snifter still balanced on one knee",
    windowMinutes: 8,
  },
  {
    name: "a poisoned throat lozenge",
    cause: "Poisoning via a spiked throat lozenge",
    vehicle: "silver lozenge case",
    container: "lozenge case",
    trace: "a faint medicinal residue",
    precursor: "crushed sedative ampoules",
    object: "lozenge case",
    lockedObject: "medicine cabinet",
    timekeepingDevice: "corridor clock",
    bodyDetail: "slumped in a high-backed chair, the silver lozenge case open on the carpet",
    windowMinutes: 6,
  },
  {
    name: "sedative-laced midnight tea",
    cause: "Poisoning via a sedative-laced midnight tea",
    vehicle: "porcelain teacup",
    container: "tea tray",
    trace: "a chalky white sediment",
    precursor: "crushed sleeping tablets",
    object: "teacup",
    lockedObject: "service pantry",
    timekeepingDevice: "service bell log",
    bodyDetail: "found in a wing chair, the teacup still warm beside the body",
    windowMinutes: 12,
  },
  {
    name: "poisoned champagne",
    cause: "Poisoning via a doctored glass of champagne",
    vehicle: "champagne flute",
    container: "champagne bucket",
    trace: "an oily film on the glass",
    precursor: "industrial-grade sedative",
    object: "champagne flute",
    lockedObject: "cellar cage",
    timekeepingDevice: "service log",
    bodyDetail: "collapsed beside the piano, a shattered flute glittering on the floor",
    windowMinutes: 7,
  },
  {
    name: "a tainted medication capsule",
    cause: "Poisoning via a tainted medication capsule",
    vehicle: "pill bottle",
    container: "medicine tray",
    trace: "a fine crystalline dust",
    precursor: "ground digitalis tablets",
    object: "pill bottle",
    lockedObject: "dispensary cabinet",
    timekeepingDevice: "dispensary log",
    bodyDetail: "found in a dressing chair, the pill bottle clutched in one hand",
    windowMinutes: 10,
  },
  {
    name: "a poisoned chocolate truffle",
    cause: "Poisoning via a poisoned chocolate truffle",
    vehicle: "bonbon dish",
    container: "confectionery box",
    trace: "a bitter dark-chocolate smear",
    precursor: "a concentrated plant alkaloid",
    object: "bonbon dish",
    lockedObject: "pantry safe",
    timekeepingDevice: "kitchen log",
    bodyDetail: "found beside the fireplace, an overturned bonbon dish at their feet",
    windowMinutes: 9,
  },
];

const TITLES = [
  "The Final Encore",
  "A Curtain Call in Crimson",
  "The Silent Overture",
  "The Last Note",
  "Midnight at the Meridian",
  "The Snowbound Soprano",
  "The Poisoned Overture",
  "The Gilded Cage",
  "A Requiem in Winter",
  "The Unfinished Aria",
  "The Hollow Ovation",
  "The Velvet Trap",
  "The Candlelit Coda",
  "The Broken Cadence",
  "The Seventh Bell",
  "The Masked Finale",
];

const RELATIONSHIP_TEMPLATES = [
  "Former spouses who have kept the marriage secret for years.",
  "Siblings who have not spoken since a family inheritance dispute.",
  "Business partners in a failed venture that neither wants discussed.",
  "Former lovers whose affair ended badly and quietly.",
  "Debt holder and debtor, bound by an arrangement neither can admit.",
  "Old rivals from a forgotten scandal that could still damage them both.",
];

const ARCHETYPES = [
  {
    key: "understudy",
    role: "Understudy and Principal Soprano",
    personality: "Precise, watchful, and quietly furious about being overlooked.",
    relationship: "Spent a decade as the victim's understudy and never received a leading role.",
    secret: "Secretly recorded the victim's private rehearsals and sold the files to a collector.",
    possibleMotive: "The victim blocked every promotion and threatened to ruin their career.",
    darkMotive:
      "The victim found out about the recordings and was going to tell the police.",
    motiveTags: ["recordings", "career", "police", "expose", "blackmail"],
    redHerring:
      "A sheet of annotated rehearsal notes in the understudy's handwriting was found beneath the victim's chair.",
    redHerringExplanation:
      "The notes were from an earlier rehearsal; the understudy had left them there that afternoon.",
    alibiActivity: "rehearsing lines alone",
    alibiLocation: "the rehearsal studio",
    personalItem: "a silk rehearsal scarf",
    trace: "a smear of stage makeup",
    accessItem: "rehearsal-studio key",
    accessSystem: "studio keypad",
    knowledgeDetail: "the victim's habit of taking a throat lozenge before every entrance",
    witnessRole: "a stagehand",
    purchaseItem: "a box of imported throat lozenges",
    motiveDoc: "a folded letter from the victim's solicitor",
    digitalTrace: "voice message",
    costume: "a burgundy velvet rehearsal coat",
    voice: "clipped, musical sentences",
  },
  {
    key: "impresario",
    role: "General Manager of the Company",
    personality: "Polished, impatient, and always calculating the cost of everything.",
    relationship: "Managed the victim's career and resented being treated as staff.",
    secret: "Diverted company funds into a private account to cover gambling losses.",
    possibleMotive: "The victim ordered a forensic audit of the company books.",
    darkMotive:
      "The audit would have exposed years of embezzlement and ended in criminal charges.",
    motiveTags: ["embezzlement", "audit", "fraud", "prison", "money"],
    redHerring:
      "A ledger with the manager's initials was found open in the box office, one page torn out.",
    redHerringExplanation:
      "The ledger was from an old production; the missing page had been removed by the victim herself.",
    alibiActivity: "reviewing receipts",
    alibiLocation: "the box office",
    personalItem: "a silver fountain pen",
    trace: "black ink",
    accessItem: "master key to the administrative corridor",
    accessSystem: "security keypad",
    knowledgeDetail: "the victim's habit of leaving a glass unattended between arias",
    witnessRole: "a bartender",
    purchaseItem: "a bottle of rare vintage brandy",
    motiveDoc: "a draft audit report",
    digitalTrace: "email",
    costume: "a charcoal tailcoat",
    voice: "brisk and over-friendly",
  },
  {
    key: "rival",
    role: "Rival Leading Lady",
    personality: "Radiant in public, razor-sharp in private, and addicted to being watched.",
    relationship: "Lost the role of a lifetime to the victim and never forgave them.",
    secret: "Paid a critic for a favorable review and has been blackmailed ever since.",
    possibleMotive: "The victim publicly humiliated them at the season gala.",
    darkMotive:
      "The victim had proof of the paid review and planned to destroy their reputation.",
    motiveTags: ["review", "reputation", "blackmail", "critic", "humiliation"],
    redHerring:
      "A torn page from a gossip column, circled in the rival's red ink, was found in the green room.",
    redHerringExplanation:
      "The rival kept the page as a reminder of a review they were proud of; it had nothing to do with the murder.",
    alibiActivity: "taking a telephone call",
    alibiLocation: "the green room",
    personalItem: "a gold powder compact",
    trace: "gold face powder",
    accessItem: "guest pass to the private wing",
    accessSystem: "guest-pass log",
    knowledgeDetail: "the victim's allergy to certain sedatives",
    witnessRole: "a dresser",
    purchaseItem: "a box of expensive chocolates",
    motiveDoc: "a threatening note",
    digitalTrace: "text message",
    costume: "a gold-beaded gown",
    voice: "theatrical, with long pauses",
  },
  {
    key: "physician",
    role: "Personal Physician to the Victim",
    personality: "Soft-spoken, methodical, and visibly worn down by old secrets.",
    relationship: "Treated the victim's fragile health for years and knew every private weakness.",
    secret: "Lost a medical license in another state under a different name.",
    possibleMotive: "The victim threatened to report them for prescribing outside their authority.",
    darkMotive:
      "The victim had found their real identity and was about to expose their past.",
    motiveTags: ["license", "identity", "expose", "medical", "past"],
    redHerring:
      "A prescription pad with the physician's signature was found outside the victim's room.",
    redHerringExplanation:
      "The pad was dropped during an earlier house call; the prescription was for the victim's insomnia.",
    alibiActivity: "mixing a sedative draught",
    alibiLocation: "the medical dispensary",
    personalItem: "a leather medical bag",
    trace: "a trace of sedative powder",
    accessItem: "key to the medical dispensary",
    accessSystem: "dispensary lock log",
    knowledgeDetail: "the exact dosage that would be undetectable in the victim's medication",
    witnessRole: "a maid",
    purchaseItem: "a vial of concentrated sedative",
    motiveDoc: "an old newspaper clipping",
    digitalTrace: "pharmacy order",
    costume: "a black medical coat",
    voice: "quiet, precise, reluctant",
  },
  {
    key: "housekeeper",
    role: "Housekeeper and Personal Attendant",
    personality: "Stoic, observant, and deeply resentful of the way the artists treat the staff.",
    relationship: "Served the victim for years and endured constant humiliation.",
    secret: "Has been stealing antique silver and hiding it under the floorboards.",
    possibleMotive: "The victim threatened to dismiss them without a reference.",
    darkMotive:
      "The victim had discovered the stolen silver and was going to call the police.",
    motiveTags: ["silver", "theft", "police", "dismissal", "reference"],
    redHerring:
      "A silver spoon from the victim's collection was found in the housekeeper's apron pocket.",
    redHerringExplanation:
      "She had polished it that evening and simply forgotten to return it; the rest of the stolen silver was hidden elsewhere.",
    alibiActivity: "cleaning up after the late supper",
    alibiLocation: "the service kitchen",
    personalItem: "a ring of household keys",
    trace: "silver polish",
    accessItem: "master key to every guest room",
    accessSystem: "service-door log",
    knowledgeDetail: "the victim's evening routine and which door was left unlocked",
    witnessRole: "a footman",
    purchaseItem: "a tin of silver polish",
    motiveDoc: "a letter of dismissal",
    digitalTrace: "message to a pawnbroker",
    costume: "a grey housekeeping apron",
    voice: "flat, careful, economical",
  },
  {
    key: "critic",
    role: "Feared Theatre Critic",
    personality: "Witty, cruel, and always collecting material for the next review.",
    relationship: "Built a career on mocking the victim's performances.",
    secret: "Accepted money from a rival producer to write a damaging review.",
    possibleMotive: "The victim was preparing a public exposé of their paid reviews.",
    darkMotive:
      "The exposé would have ended their career and revealed the payments.",
    motiveTags: ["review", "payment", "expose", "career", "producer"],
    redHerring:
      "A notebook filled with vicious notes about the victim was found in the critic's coat.",
    redHerringExplanation:
      "The notebook was research for an upcoming profile; the notes were harsh but not a murder plan.",
    alibiActivity: "writing",
    alibiLocation: "the library",
    personalItem: "a fountain pen with a cracked nib",
    trace: "a smear of red ink",
    accessItem: "press pass to the backstage area",
    accessSystem: "press-pass log",
    knowledgeDetail: "the victim's schedule and the exact time of the private supper",
    witnessRole: "a waiter",
    purchaseItem: "a rare bottle of wine",
    motiveDoc: "a threatening letter from the victim",
    digitalTrace: "email to an editor",
    costume: "a wine-red waistcoat",
    voice: "dry, sardonic, precise",
  },
  {
    key: "composer",
    role: "Resident Composer",
    personality: "Brilliant, fragile, and convinced the world has stolen their best ideas.",
    relationship: "Wrote the victim's final aria and was fighting them for credit.",
    secret: "Plagiarized a dead composer's unpublished score.",
    possibleMotive: "The victim claimed sole credit for their music.",
    darkMotive:
      "The victim had found the original manuscript and was about to expose the plagiarism.",
    motiveTags: ["plagiarism", "manuscript", "credit", "expose", "music"],
    redHerring:
      "A sheaf of handwritten music in the composer's hand was found in the victim's study.",
    redHerringExplanation:
      "The pages were the victim's copy of the score, left there during rehearsal.",
    alibiActivity: "working alone",
    alibiLocation: "the music room",
    personalItem: "a silver conductor's pencil",
    trace: "graphite dust",
    accessItem: "a key to the music room",
    accessSystem: "music-room lock log",
    knowledgeDetail: "the victim's habit of humming before taking medication",
    witnessRole: "an usher",
    purchaseItem: "a rare manuscript",
    motiveDoc: "a letter from the publisher",
    digitalTrace: "recording",
    costume: "a loose black jacket",
    voice: "rapid, intense, elliptical",
  },
  {
    key: "patron",
    role: "Wealthy Season Patron",
    personality: "Gracious in public, controlling in private, and used to buying silence.",
    relationship: "Funded the victim's career and expected absolute loyalty.",
    secret: "Made their fortune through a fraudulent investment scheme.",
    possibleMotive: "The victim refused to repay a large personal loan.",
    darkMotive:
      "The victim had evidence of the fraud and was demanding control of the company in exchange for silence.",
    motiveTags: ["fraud", "investment", "loan", "control", "silence"],
    redHerring:
      "A cheque from the patron made out to the victim was found in the study.",
    redHerringExplanation:
      "It was a legitimate repayment of an old loan, signed that afternoon.",
    alibiActivity: "taking a cigar",
    alibiLocation: "the terrace",
    personalItem: "a gold cigar cutter",
    trace: "cigar ash",
    accessItem: "a private entrance key",
    accessSystem: "terrace-door log",
    knowledgeDetail: "the victim's investment portfolio and evening habits",
    witnessRole: "a security guard",
    purchaseItem: "a case of vintage champagne",
    motiveDoc: "a share-transfer agreement",
    digitalTrace: "bank transfer",
    costume: "a camel overcoat",
    voice: "smooth, avuncular, menacing",
  },
  {
    key: "stage_manager",
    role: "Stage Manager",
    personality: "Unflappable, overworked, and aware of every secret that passes backstage.",
    relationship: "Kept the victim's productions running while being treated as invisible.",
    secret: "Sold backstage access to a tabloid journalist.",
    possibleMotive: "The victim blamed them for a disastrous opening night.",
    darkMotive:
      "The victim had proof they sold access and was about to have them blacklisted.",
    motiveTags: ["access", "journalist", "blacklist", "opening", "blame"],
    redHerring:
      "A backstage pass with the stage manager's signature was found near the victim's room.",
    redHerringExplanation:
      "They signed passes for the whole crew; this one belonged to a dresser.",
    alibiActivity: "checking the stage cues",
    alibiLocation: "the wings",
    personalItem: "a headset with a cracked earpiece",
    trace: "black gaffer tape",
    accessItem: "a master backstage key",
    accessSystem: "stage-door log",
    knowledgeDetail: "the exact cue when the stage would be empty",
    witnessRole: "a lighting technician",
    purchaseItem: "a roll of gaffer tape",
    motiveDoc: "a termination notice",
    digitalTrace: "text to a journalist",
    costume: "a black utility jacket",
    voice: "clipped, practical, impatient",
  },
  {
    key: "pianist",
    role: "Accompanist",
    personality: "Self-effacing, observant, and quietly desperate.",
    relationship: "Played for the victim for years and was never credited on recordings.",
    secret: "Owes a dangerous amount of money to a private card game.",
    possibleMotive: "The victim refused to pay them for years of uncredited work.",
    darkMotive:
      "The victim had discovered their debts and threatened to tell the company.",
    motiveTags: ["debt", "gambling", "credit", "money", "company"],
    redHerring:
      "A stack of unpaid invoices in the pianist's bag was found in the green room.",
    redHerringExplanation:
      "The invoices were for session work and had nothing to do with the murder.",
    alibiActivity: "practicing",
    alibiLocation: "the rehearsal room",
    personalItem: "a worn leather music folio",
    trace: "rosin dust",
    accessItem: "a key to the rehearsal room",
    accessSystem: "rehearsal-room log",
    knowledgeDetail: "the victim's warm-up routine and when they were alone",
    witnessRole: "a page turner",
    purchaseItem: "a bottle of cheap gin",
    motiveDoc: "an IOU",
    digitalTrace: "betting message",
    costume: "a faded dinner jacket",
    voice: "hesitant, apologetic, then sharp",
  },
  {
    key: "costumer",
    role: "Costume Mistress",
    personality: "Meticulous, gossipy, and fiercely protective of the wardrobe.",
    relationship: "Dressed the victim for twenty years and knew every physical vulnerability.",
    secret: "Has been stealing jewels from the costume safe and replacing them with paste.",
    possibleMotive: "The victim accused them of ruining a couture gown.",
    darkMotive:
      "The victim found the paste jewels and was going to prosecute.",
    motiveTags: ["jewels", "theft", "costume", "prosecute", "safe"],
    redHerring:
      "A pearl earring from the victim's costume was found in the costumer's sewing box.",
    redHerringExplanation:
      "It was a loose earring she had been asked to repair that afternoon.",
    alibiActivity: "mending a costume",
    alibiLocation: "the wardrobe room",
    personalItem: "a pincushion bracelet",
    trace: "gold thread",
    accessItem: "a key to the costume safe",
    accessSystem: "wardrobe log",
    knowledgeDetail: "which costume the victim would wear and what was carried in its pockets",
    witnessRole: "a dresser",
    purchaseItem: "a set of false pearls",
    motiveDoc: "an insurance claim",
    digitalTrace: "message to a jeweler",
    costume: "a plum-colored work apron",
    voice: "fast, gossipy, then guarded",
  },
  {
    key: "journalist",
    role: "Investigative Journalist",
    personality: "Charming, relentless, and always halfway through a story.",
    relationship: "Had been digging into the victim's past for months.",
    secret: "Fabricated a key source in a career-making exposé.",
    possibleMotive: "The victim was about to sue for defamation.",
    darkMotive:
      "The victim had proof of the fabricated source and was going to end their career.",
    motiveTags: ["source", "defamation", "lawsuit", "expose", "career"],
    redHerring:
      "A press notebook with the journalist's shorthand was found in the victim's study.",
    redHerringExplanation:
      "They had interviewed the victim that afternoon; the notes were for a profile.",
    alibiActivity: "making calls",
    alibiLocation: "the press room",
    personalItem: "a silver voice recorder",
    trace: "a faint recording light",
    accessItem: "a press pass to the private wing",
    accessSystem: "press-pass log",
    knowledgeDetail: "the victim's legal threats and private meeting schedule",
    witnessRole: "a telephone operator",
    purchaseItem: "a burner phone",
    motiveDoc: "a legal notice",
    digitalTrace: "audio file",
    costume: "a brown trench coat",
    voice: "warm, probing, evasive",
  },
];

/* ------------------------------------------------------------------------- */
/* Helpers                                                                   */
/* ------------------------------------------------------------------------- */

function clockToMinutes(clock) {
  const match = String(clock).match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!match) return 21 * 60;
  let hours = Number(match[1]) % 12;
  const minutes = Number(match[2]);
  if (match[3].toUpperCase() === "PM") hours += 12;
  return hours * 60 + minutes;
}

function minutesToClock(total) {
  const normalized = ((total % 1440) + 1440) % 1440;
  const hours24 = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  const suffix = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

function shiftClock(clock, minutes) {
  return minutesToClock(clockToMinutes(clock) + minutes);
}

function initials(name) {
  return String(name)
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function uniqueNames(rng, count, exclude = []) {
  const used = new Set(exclude.map((name) => String(name).toLowerCase()));
  const names = [];
  let guard = 0;
  while (names.length < count && guard < 500) {
    guard += 1;
    const name = `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`;
    if (!used.has(name.toLowerCase())) {
      used.add(name.toLowerCase());
      names.push(name);
    }
  }
  return names;
}

function subjectFor(suspect, tier) {
  if (tier <= 1) return suspect.name;
  if (tier === 2) return `${suspect.role} staying in ${suspect.residence}`;
  return `the ${suspect.role.toLowerCase()}`;
}

function evidenceStrength(difficultyId, index) {
  const base = { rookie: 5, junior: 4, senior: 3, master: 2 }[difficultyId] || 3;
  return Math.max(1, Math.min(5, base - (index % 2)));
}

/* ------------------------------------------------------------------------- */
/* Premise + suspects                                                        */
/* ------------------------------------------------------------------------- */

function buildPremise(rng) {
  const venue = rng.pick(VENUES);
  const victimProfile = rng.pick(VICTIM_PROFILES);
  const method = rng.pick(METHODS);
  const [victimName] = uniqueNames(rng, 1);
  const murderTime = rng.pick(["9:40 PM", "10:15 PM", "11:05 PM", "11:45 PM", "12:10 AM"]);
  const crimeScene = rng.pick(venue.rooms);
  const victim = {
    name: victimName,
    description: `A ${victimProfile.title} who ${victimProfile.description}. ${victimProfile.flaw.charAt(0).toUpperCase()}${victimProfile.flaw.slice(1)}.`,
    timeOfDeath: murderTime,
    causeOfDeath: method.cause,
    locationOfBody: `In ${crimeScene} \u2014 ${method.bodyDetail}.`,
  };
  return {
    title: rng.pick(TITLES),
    setting: `${venue.setting}`,
    venue,
    method,
    victim,
    crimeScene,
    murderTime,
    crimeWindow: {
      start: shiftClock(murderTime, -method.windowMinutes),
      end: shiftClock(murderTime, 3),
    },
    timeline: buildTimeline(rng, venue, victim, crimeScene, murderTime),
  };
}

function buildTimeline(rng, venue, victim, crimeScene, murderTime) {
  const events = [
    { time: shiftClock(murderTime, -95), event: `The evening's performance ends. Guests gather for a late supper in ${rng.pick(venue.rooms)}.` },
    { time: shiftClock(murderTime, -65), event: `${victim.name} withdraws from the company.` },
    { time: shiftClock(murderTime, -40), event: `A staff member saw ${victim.name} alive near ${crimeScene}.` },
    { time: shiftClock(murderTime, -18), event: `People heard angry voices from ${crimeScene}. The second voice cannot be identified.` },
    { time: murderTime, event: `This is the likely time of death.` },
    { time: shiftClock(murderTime, 22), event: `${victim.name} is found in ${crimeScene}. The building was locked right away.` },
    { time: shiftClock(murderTime, 35), event: `Everyone was gathered. No one left.` },
  ];
  if (rng.chance(0.6)) {
    events.splice(4, 0, {
      time: shiftClock(murderTime, -8),
      event: `A service door is heard closing in the corridor outside ${crimeScene}.`,
    });
  }
  return events;
}

function buildSuspects(rng, premise, difficulty) {
  const count = pickSuspectCount(difficulty, () => rng.next());
  const archetypes = rng.sample(ARCHETYPES, count);
  const names = uniqueNames(rng, count, [premise.victim.name]);
  const rooms = rng.shuffle(
    premise.venue.rooms.filter((room) => room !== premise.crimeScene)
  );
  const killerIndex = rng.int(0, count - 1);
  const suspectCount = archetypes.length;

  const suspects = archetypes.map((archetype, index) => {
    const name = names[index];
    const residence = rooms[index % rooms.length] || `the ${index + 1} suite`;
    const isKiller = index === killerIndex;
    const alibiLocation = rooms[index % rooms.length] || `the ${index + 1} suite`;
    const alibiStart = shiftClock(premise.murderTime, -50);
    const alibiEnd = shiftClock(premise.murderTime, 15);

    return {
      id: `s-${index + 1}`,
      name,
      role: archetype.role,
      personality: archetype.personality,
      relationshipToVictim: archetype.relationship,
      publicAlibi: `Claims to have been ${archetype.alibiActivity} in ${alibiLocation} from ${alibiStart} until ${alibiEnd}.`,
      possibleMotive: archetype.possibleMotive,
      residence,
      voice: archetype.voice,
      isKiller,
      secret: archetype.secret,
      alibiTruth: isKiller
        ? `Was in ${premise.crimeScene} at ${premise.murderTime}, administering the poison. The claimed alibi is false.`
        : `Was ${archetype.alibiActivity} in ${alibiLocation}, exactly as claimed.`,
      alibiLocation,
      alibiActivity: archetype.alibiActivity,
      alibiStart,
      alibiEnd,
      alibiCorroborated: !isKiller,
      killerMotive: isKiller ? archetype.darkMotive : null,
      motiveTags: archetype.motiveTags,
      archetype: archetype.key,
      personalItem: archetype.personalItem,
      trace: archetype.trace,
      accessItem: archetype.accessItem,
      accessSystem: archetype.accessSystem,
      knowledgeDetail: archetype.knowledgeDetail,
      witnessRole: archetype.witnessRole,
      purchaseItem: archetype.purchaseItem,
      motiveDoc: archetype.motiveDoc,
      digitalTrace: archetype.digitalTrace,
      costume: archetype.costume,
      redHerring: archetype.redHerring,
      redHerringExplanation: archetype.redHerringExplanation,
      initials: initials(name),
    };
  });

  // Higher levels contain innocents who lie about something private. The lie is
  // never the murder, but it gives the player a real contradiction to untangle.
  const innocents = suspects.filter((s) => !s.isKiller);
  const liars = rng.sample(innocents, Math.min(difficulty.misleadingStatements, innocents.length));
  for (const liar of liars) {
    liar.alibiTruth = `Was not where they claimed. They were ${rng.pick([
      "meeting a journalist",
      "arguing with a creditor",
      "retrieving a hidden package",
      "drinking alone in a locked office",
      "covering for a friend's absence",
    ])}. They lied to protect their secret, not to hide a murder.`;
    liar.alibiCorroborated = false;
    liar.statementLie = true;
  }

  // Guarantee at least two corroborated innocents so the case is solvable.
  const corroborated = innocents.filter((s) => s.alibiCorroborated);
  if (corroborated.length < Math.min(2, innocents.length)) {
    for (const innocent of innocents.filter((s) => !s.alibiCorroborated).slice(0, 2 - corroborated.length)) {
      innocent.alibiCorroborated = true;
      innocent.statementLie = false;
      innocent.alibiTruth = `Was ${innocent.alibiActivity} in ${innocent.alibiLocation}, exactly as claimed.`;
    }
  }

  return { suspects, killerIndex, suspectCount };
}

/* ------------------------------------------------------------------------- */
/* Clues                                                                     */
/* ------------------------------------------------------------------------- */

function buildKillerClueTemplates() {
  return [
    {
      key: "physical",
      tier: 1,
      build: (ctx, tier) => ({
        title: "Trace on a Personal Item",
        description: `A ${ctx.killer.personalItem} was found behind a service screen in ${ctx.crimeScene}. Its surface carries ${ctx.killer.trace}, and the same trace clings to the rim of the victim's ${ctx.method.vehicle}.`,
        location: ctx.crimeScene,
        purpose: `Links ${ctx.killer.name}'s personal item and the poison trace to the scene.`,
      }),
    },
    {
      key: "alibi",
      tier: 1,
      build: (ctx, tier) => ({
        title: "The Broken Alibi",
        description: `A ${ctx.killer.witnessRole} saw ${subjectFor(ctx.killer, tier)} leaving ${ctx.crimeScene} at ${shiftClock(ctx.murderTime, -6)}. That is inside the medical window and directly contradicts the claim of being ${ctx.killer.alibiActivity} in ${ctx.killer.alibiLocation}.`,
        location: ctx.crimeScene,
        purpose: `Breaks ${ctx.killer.name}'s claimed alibi with an eyewitness.`,
      }),
    },
    {
      key: "motive",
      tier: 1,
      build: (ctx, tier) => ({
        title: "The Hidden Motive",
        description: `A ${ctx.killer.motiveDoc} hidden beneath the lining of a trunk in ${ctx.killer.residence} shows the victim had obtained proof of a secret ${subjectFor(ctx.killer, tier)} would kill to keep buried. A note in the victim's hand reads: "After tonight, everyone will know."`,
        location: ctx.killer.residence,
        purpose: `Establishes that the victim knew ${ctx.killer.name}'s secret and planned to expose it.`,
      }),
    },
    {
      key: "access",
      tier: 2,
      build: (ctx, tier) => ({
        title: "The Access Record",
        description: `The ${ctx.killer.accessSystem} records the ${ctx.killer.accessItem} being used at the ${ctx.crimeScene} door at ${shiftClock(ctx.murderTime, -9)}. The credential is registered to ${subjectFor(ctx.killer, tier)}.`,
        location: ctx.crimeScene,
        purpose: `Places ${ctx.killer.name}'s credential at the scene during the murder window.`,
      }),
    },
    {
      key: "purchase",
      tier: 2,
      build: (ctx, tier) => ({
        title: "The Quiet Purchase",
        description: `A receipt for ${ctx.killer.purchaseItem}, bought under a false name two days earlier, was tucked inside a book in ${ctx.killer.residence}. The purchase matches the ${ctx.method.precursor} used on the victim.`,
        location: ctx.killer.residence,
        purpose: `Connects ${ctx.killer.name} to the purchase of the poison.`,
      }),
    },
    {
      key: "knowledge",
      tier: 2,
      build: (ctx, tier) => ({
        title: "A Narrow Window of Knowledge",
        description: `The method required knowing ${ctx.killer.knowledgeDetail}. Only ${subjectFor(ctx.killer, tier)} and ${ctx.other.name} had that knowledge. ${ctx.other.name}'s whereabouts at the time are corroborated by two witnesses; the other account is not.`,
        location: ctx.crimeScene,
        purpose: `Narrows the method to someone with the killer's specialized knowledge.`,
      }),
    },
    {
      key: "digital",
      tier: 2,
      build: (ctx, tier) => ({
        title: "The Deleted Message",
        description: `A deleted ${ctx.killer.digitalTrace} on the victim's phone was sent to a number registered to ${subjectFor(ctx.killer, tier)}. It reads: "I know what you did. Meet me at ${ctx.crimeScene} before the toast."`,
        location: ctx.crimeScene,
        purpose: `Shows the victim summoned ${ctx.killer.name} to the scene shortly before the murder.`,
      }),
    },
    {
      key: "timeline",
      tier: 3,
      build: (ctx, tier) => ({
        title: "The Timeline Slip",
        description: `The ${ctx.method.timekeepingDevice} places ${subjectFor(ctx.killer, tier)} in the corridor outside ${ctx.crimeScene} at ${shiftClock(ctx.murderTime, -7)}, not in ${ctx.killer.alibiLocation} where they claim to have been.`,
        location: ctx.crimeScene,
        purpose: `Contradicts ${ctx.killer.name}'s location at the time of death.`,
      }),
    },
    {
      key: "witness",
      tier: 3,
      build: (ctx, tier) => ({
        title: "The Figure in the Corridor",
        description: `A ${ctx.killer.witnessRole} saw someone in ${ctx.killer.costume} carrying the ${ctx.method.container} toward ${ctx.crimeScene} at ${shiftClock(ctx.murderTime, -11)}. The costume matches the one ${subjectFor(ctx.killer, tier)} wore that evening.`,
        location: ctx.crimeScene,
        purpose: `Places a person matching ${ctx.killer.name}'s costume at the scene.`,
      }),
    },
    {
      key: "fiber",
      tier: 3,
      build: (ctx, tier) => ({
        title: "A Thread of Evidence",
        description: `A thread from ${ctx.killer.costume} was caught on the ${ctx.method.object} beside the body. The thread matches the costume ${subjectFor(ctx.killer, tier)} wore that evening.`,
        location: ctx.crimeScene,
        purpose: `Physically links ${ctx.killer.name}'s clothing to the scene.`,
      }),
    },
    {
      key: "key",
      tier: 3,
      build: (ctx, tier) => ({
        title: "The Unforced Lock",
        description: `The ${ctx.method.lockedObject} was opened with ${ctx.killer.accessItem}; the lock shows no sign of force. Only ${subjectFor(ctx.killer, tier)} carries that key.`,
        location: ctx.crimeScene,
        purpose: `Shows ${ctx.killer.name} had exclusive access to the method.`,
      }),
    },
    {
      key: "medicine",
      tier: 2,
      build: (ctx, tier) => ({
        title: "The Missing Supply",
        description: `A supply log for ${ctx.killer.residence} shows ${ctx.method.precursor} was removed at ${shiftClock(ctx.murderTime, -22)}. The entry is initialed ${ctx.killer.initials}.`,
        location: ctx.killer.residence,
        purpose: `Shows the poison was taken from ${ctx.killer.name}'s supply.`,
      }),
    },
  ];
}

function buildClues({ rng, difficulty, premise, suspects, killer, innocents }) {
  const corroboratedInnocents = innocents.filter((suspect) => suspect.alibiCorroborated);
  const ctxBase = {
    killer,
    victim: premise.victim,
    method: premise.method,
    crimeScene: premise.crimeScene,
    murderTime: premise.murderTime,
    other: rng.pick(corroboratedInnocents.length ? corroboratedInnocents : innocents),
  };
  const templates = buildKillerClueTemplates();
  const forced = ["physical", "alibi", "motive"];
  const extras = templates
    .filter((template) => !forced.includes(template.key))
    .filter((template) => {
      if (difficulty.id === "rookie") return false;
      if (difficulty.id === "junior") return template.tier <= 2;
      return true;
    });
  const chosen = [
    ...templates.filter((template) => forced.includes(template.key)),
    ...rng.sample(extras, Math.max(0, difficulty.killerClues - forced.length)),
  ].slice(0, difficulty.killerClues);

  const tierFor = () => {
    if (difficulty.id === "rookie") return 1;
    if (difficulty.id === "junior") return rng.chance(0.7) ? 1 : 2;
    if (difficulty.id === "senior") return rng.chance(0.5) ? 2 : 3;
    return rng.chance(0.35) ? 2 : 3;
  };

  const killerClues = chosen.map((template, index) => {
    const tier = template.tier === 1 && difficulty.id !== "rookie" ? Math.max(template.tier, tierFor()) : tierFor();
    const built = template.build(ctxBase, tier);
    return {
      title: built.title,
      description: built.description,
      location: built.location,
      pointsTo: killer.id,
      isRedHerring: false,
      strength: evidenceStrength(difficulty.id, index),
      purpose: built.purpose,
      template: template.key,
    };
  });

  const redHerringPool = rng.sample(innocents, Math.min(difficulty.redHerrings, innocents.length));
  const redHerrings = redHerringPool.map((innocent) => ({
    title: "A Suspicious Keepsake",
    description:
      innocent.redHerring ||
      `A personal object belonging to ${innocent.name} was found near ${premise.crimeScene}, apparently dropped in a hurry.`,
    location: rng.pick([premise.crimeScene, innocent.residence, rng.pick(premise.venue.rooms)]),
    pointsTo: innocent.id,
    isRedHerring: true,
    strength: 2,
    purpose: `Misdirection: makes ${innocent.name} look involved.`,
    redHerringExplanation: `${
      innocent.redHerringExplanation ||
      `${innocent.name} had handled the object earlier that evening for an ordinary private reason.`
    } ${innocent.name} was not in ${premise.crimeScene} during the murder window.`,
  }));

  const neutralPool = [
    {
      title: "The Medical Window",
      description: `The ${premise.method.precursor} acts within ${premise.method.windowMinutes} minutes. ${premise.victim.name} was last seen alive at ${shiftClock(premise.murderTime, -40)}. The poison therefore entered the ${premise.method.vehicle} between ${premise.crimeWindow.start} and ${premise.crimeWindow.end}.`,
      location: premise.crimeScene,
      pointsTo: null,
      isRedHerring: false,
      strength: 0,
      purpose: "Establishes the time window for the murder.",
    },
    {
      title: "The Sealed Building",
      description: `Snow on the outside sill of ${premise.crimeScene} is undisturbed, and every exterior door was chained from the inside. No unknown intruder entered or left after the storm began.`,
      location: premise.crimeScene,
      pointsTo: null,
      isRedHerring: false,
      strength: 0,
      purpose: "Confirms the killer is inside the closed circle of suspects.",
    },
    {
      title: "The Last Argument",
      description: `A staff member heard ${premise.victim.name} arguing shortly before the murder. The other voice was low and controlled, and the words "after tonight" were clearly audible.`,
      location: premise.crimeScene,
      pointsTo: null,
      isRedHerring: false,
      strength: 0,
      purpose: "Establishes that the victim expected a confrontation that night.",
    },
  ];
  const neutral = rng.sample(neutralPool, difficulty.neutralClues);

  const all = [...killerClues, ...redHerrings, ...neutral];
  const shuffled = rng.shuffle(all).map((clue, index) => ({
    ...clue,
    id: `c-${index + 1}`,
  }));

  return {
    clues: shuffled,
    killerClues: shuffled.filter((clue) => clue.pointsTo === killer.id && !clue.isRedHerring),
    redHerrings: shuffled.filter((clue) => clue.isRedHerring),
    neutralClues: shuffled.filter((clue) => !clue.pointsTo && !clue.isRedHerring),
  };
}

/* ------------------------------------------------------------------------- */
/* Hints + solution                                                          */
/* ------------------------------------------------------------------------- */

function buildHints({ difficulty, killer, premise, killerClues, other }) {
  if (difficulty.hints === 0) return [];
  const physical = killerClues.find((clue) => clue.template === "physical") || killerClues[0];
  const alibi = killerClues.find((clue) => clue.template === "alibi") || killerClues[1] || killerClues[0];
  const motive = killerClues.find((clue) => clue.template === "motive") || killerClues[2] || killerClues[0];

  if (difficulty.id === "rookie") {
    return [
      `Start with the method. The poison entered the ${premise.method.vehicle} between ${premise.crimeWindow.start} and ${premise.crimeWindow.end}. Ask who had access to ${premise.crimeScene} in that window.`,
      `Compare every alibi with the physical evidence. One suspect claims to have been somewhere else, but the ${physical.title.toLowerCase()} and the ${alibi.title.toLowerCase()} say otherwise.`,
      `The strongest trail leads to ${killer.name}. The ${motive.title.toLowerCase()} supplies motive, and the ${alibi.title.toLowerCase()} breaks the alibi. Build your accusation around those two pieces.`,
    ];
  }
  if (difficulty.id === "junior") {
    return [
      `Two alibis are weaker than they sound. Look for a clue that places someone outside their claimed location, then check whether that person had a reason to lie.`,
      `The red herrings are real objects with innocent explanations. The killer's trail shares three things: access, timing, and a motive the victim had already discovered. ${other.name} is a useful comparison because their alibi is corroborated.`,
    ];
  }
  if (difficulty.id === "senior") {
    return [
      `Combine the access record with the residue clue. Individually they are ambiguous; together they narrow the window to one person. Then test that person's motive against the hidden document. Do not confuse a secret with a murder.`,
    ];
  }
  return [];
}

function buildSolution({ killer, victim, method, crimeScene, crimeWindow, killerClues, redHerrings }) {
  const evidenceSummary = killerClues
    .slice(0, 5)
    .map((clue) => clue.purpose || clue.title)
    .join(" ");
  const explanation = `${killer.name}, the ${killer.role}, killed ${victim.name} with ${method.name}. ${killer.killerMotive} The evidence places ${killer.name} at ${crimeScene} during the ${crimeWindow.start}\u2013${crimeWindow.end} window. ${evidenceSummary} The claimed alibi\u2014${killer.publicAlibi.replace(/^Claims to have been /, "")}\u2014cannot survive the physical and documentary evidence. The other suspicious objects are explained by the other suspects' private secrets; they are red herrings, not murder evidence. Means, opportunity and motive all converge on ${killer.name}.`;

  const motiveKeywords = uniqueBy(
    [
      ...tokenize(killer.killerMotive || ""),
      ...tokenize(killer.secret || ""),
      ...(killer.motiveTags || []),
      "motive",
    ],
    (word) => word
  ).slice(0, 24);

  const reasoningKeywords = uniqueBy(
    [
      ...tokenize(explanation),
      ...killerClues.flatMap((clue) => tokenize(`${clue.title} ${clue.description}`)),
    ],
    (word) => word
  ).slice(0, 40);

  return {
    killerId: killer.id,
    killerName: killer.name,
    motive: killer.killerMotive,
    motiveKeywords,
    explanation,
    reasoningKeywords,
    evidenceChain: killerClues.map((clue) => ({
      clueId: clue.id,
      title: clue.title,
      proves: clue.purpose,
    })),
    redHerringExplanations: redHerrings.map((clue) => ({
      clueId: clue.id,
      title: clue.title,
      explanation: clue.redHerringExplanation,
    })),
  };
}

/* ------------------------------------------------------------------------- */
/* Assembly                                                                  */
/* ------------------------------------------------------------------------- */

function enrichSuspectForClues(suspect, index, rng, venueRooms) {
  return {
    ...suspect,
    id: suspect.id || `s-${index + 1}`,
    residence:
      suspect.residence ||
      venueRooms[index % Math.max(1, venueRooms.length)] ||
      `the ${index + 1} suite`,
    personalItem: suspect.personalItem || "a personal accessory",
    trace: suspect.trace || "a distinct trace of stage powder",
    accessItem: suspect.accessItem || "a staff credential",
    accessSystem: suspect.accessSystem || "access log",
    knowledgeDetail:
      suspect.knowledgeDetail || "the victim's private evening routine",
    witnessRole: suspect.witnessRole || "a member of staff",
    purchaseItem: suspect.purchaseItem || "a specialized chemical",
    motiveDoc: suspect.motiveDoc || "a private letter",
    digitalTrace: suspect.digitalTrace || "message",
    costume: suspect.costume || "a distinctive coat",
    initials: suspect.initials || initials(suspect.name),
    motiveTags: suspect.motiveTags || tokenize(`${suspect.possibleMotive} ${suspect.secret}`).slice(0, 8),
  };
}

function assembleCase({ base, difficulty, rng, source }) {
  const suspects = base.suspects.map((suspect, index) =>
    enrichSuspectForClues(suspect, index, rng, base.venue.rooms)
  );
  const killer = suspects.find((suspect) => suspect.isKiller);
  if (!killer) throw new Error("Case assembly failed: no killer selected");
  const innocents = suspects.filter((suspect) => !suspect.isKiller);
  const killerClueSet = buildClues({ rng, difficulty, premise: base, suspects, killer, innocents });
  const hints = buildHints({
    difficulty,
    killer,
    premise: base,
    killerClues: killerClueSet.killerClues,
    other: innocents.find((suspect) => suspect.alibiCorroborated) || innocents[0],
  });
  const solution = buildSolution({
    killer,
    victim: base.victim,
    method: base.method,
    crimeScene: base.crimeScene,
    crimeWindow: base.crimeWindow,
    killerClues: killerClueSet.killerClues,
    redHerrings: killerClueSet.redHerrings,
  });

  const hiddenRelationships = [];
  const relationshipCount = Math.min(difficulty.hiddenRelationships, Math.floor(suspects.length / 2));
  const usedPairs = new Set();
  let guard = 0;
  while (hiddenRelationships.length < relationshipCount && guard < 100) {
    guard += 1;
    const [a, b] = rng.sample(suspects, 2);
    const key = [a.id, b.id].sort().join("|");
    if (usedPairs.has(key)) continue;
    usedPairs.add(key);
    hiddenRelationships.push({
      between: [a.id, b.id],
      description: rng.pick(RELATIONSHIP_TEMPLATES),
    });
  }

  const misleadingStatements = suspects
    .filter((suspect) => suspect.statementLie)
    .map((suspect) => ({
      suspectId: suspect.id,
      publicClaim: suspect.publicAlibi,
      truth: suspect.alibiTruth,
      reason: "Protecting a private secret, not covering for the murder.",
    }));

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
    suspects,
    clues: killerClueSet.clues,
    resources: {
      maxQuestions: difficulty.maxQuestions,
      hintsAllowed: difficulty.hints,
    },
    progress: {
      status: "active",
      questionsUsed: 0,
      hintsUsed: 0,
      transcripts: Object.fromEntries(suspects.map((suspect) => [suspect.id, []])),
      accusation: null,
    },
    hidden: {
      killerId: killer.id,
      killerName: killer.name,
      motive: solution.motive,
      motiveKeywords: solution.motiveKeywords,
      solutionExplanation: solution.explanation,
      reasoningKeywords: solution.reasoningKeywords,
      evidenceChain: solution.evidenceChain,
      redHerringExplanations: solution.redHerringExplanations,
      suspectSecrets: Object.fromEntries(suspects.map((suspect) => [suspect.id, suspect.secret])),
      suspectAlibis: Object.fromEntries(suspects.map((suspect) => [suspect.id, suspect.alibiTruth])),
      hints,
      hiddenRelationships,
      misleadingStatements,
      publicTimeline: base.timeline,
      method: base.method,
      crimeScene: base.crimeScene,
      murderTime: base.murderTime,
    },
  };
}

function generateLocalCase(difficulty, options = {}) {
  const rng = makeRng(options.seed);
  const base = buildPremise(rng);
  const suspectData = buildSuspects(rng, base, difficulty);
  const baseWithSuspects = {
    ...base,
    suspects: suspectData.suspects,
  };
  return assembleCase({
    base: baseWithSuspects,
    difficulty,
    rng,
    source: "local",
  });
}

/**
 * Build local clues/hints/solution around suspects supplied by Gemini.
 * This keeps the game playable if the AI produces a good cast but invalid clues.
 */
function completeCaseWithLocalClues({ base, difficulty, seed }) {
  const rng = makeRng(seed);
  const suspects = base.suspects.map((suspect, index) => ({
    ...suspect,
    id: suspect.id || `s-${index + 1}`,
    residence:
      suspect.residence ||
      base.venue.rooms.filter((room) => room !== base.crimeScene)[index % Math.max(1, base.venue.rooms.length - 1)],
    isKiller: Boolean(suspect.isKiller),
  }));
  const killer = suspects.find((suspect) => suspect.isKiller);
  if (!killer) throw new Error("Hybrid case has no killer");
  const enrichedBase = {
    ...base,
    suspects,
  };
  return assembleCase({
    base: enrichedBase,
    difficulty,
    rng,
    source: "hybrid",
  });
}

module.exports = {
  generateLocalCase,
  completeCaseWithLocalClues,
  buildPremise,
  buildSuspects,
  // exported for tests and the Gemini normaliser
  clockToMinutes,
  minutesToClock,
  shiftClock,
  initials,
  METHODS,
  VENUES,
  ARCHETYPES,
};
