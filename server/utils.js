"use strict";

const crypto = require("node:crypto");

function hashSeed(input) {
  let h = 2166136261 >>> 0;
  const text = String(input);
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Small deterministic PRNG so a case can be reproduced from a seed. */
function makeRng(seed) {
  let state = seed === undefined || seed === null || seed === ""
    ? crypto.randomInt(0, 0xffffffff)
    : hashSeed(seed);

  const next = () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    seed: state,
    next,
    int(min, max) {
      if (max <= min) return min;
      return min + Math.floor(next() * (max - min + 1));
    },
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    sample(list, count) {
      const copy = [...list];
      const out = [];
      while (out.length < count && copy.length > 0) {
        out.push(copy.splice(Math.floor(next() * copy.length), 1)[0]);
      }
      return out;
    },
    shuffle(list) {
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
    chance(probability) {
      return next() < probability;
    },
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function slugify(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function stripCodeFences(text) {
  return String(text || "")
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/i, "")
    .trim();
}

function parseJsonLoose(text) {
  const cleaned = stripCodeFences(text);
  try {
    return JSON.parse(cleaned);
  } catch (_) {
    const firstBrace = cleaned.indexOf("{");
    const firstBracket = cleaned.indexOf("[");
    let start = -1;
    if (firstBrace === -1) start = firstBracket;
    else if (firstBracket === -1) start = firstBrace;
    else start = Math.min(firstBrace, firstBracket);

    const lastBrace = cleaned.lastIndexOf("}");
    const lastBracket = cleaned.lastIndexOf("]");
    const end = Math.max(lastBrace, lastBracket);
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("Model did not return valid JSON");
  }
}

const STOPWORDS = new Set(
  `a an the and or but if then than that this these those of to in on at for with from by as is are was were be been being it its his her their our your my he she they them we you i not no yes did do does done had has have having about into over under after before during while because so very just only also more most much many few some any all each every other such own same can could would should will shall may might must who whom whose which what when where why how there here out up down off again further once`
    .split(/\s+/)
    .filter(Boolean)
);

const EXTRA_STOPWORDS = `tha thi the hai hain hoon hu hun mein main mujhe mera meri mere tum tumhara aap aapka woh wo yeh ye hum hamara kya kyun kaise kahan kab aur ya lekin magar phir bhi nahi na hi ek koi kuch sab kuch bhi bahut zyada kam se ko ka ki ke par upar niche pehle baad saath bina liye raha rahi rahe gaya gayi gaye kiya kiye kar karna karta karti hoga hogi tha thei`
  .split(/\s+/)
  .filter(Boolean);
EXTRA_STOPWORDS.forEach((word) => STOPWORDS.add(word));

const HINDI_STOPWORDS = `है हैं था थी थे हूँ हूं हूँ। मैं मुझे मेरा मेरी मेरे तुम तुम्हारा आप आपका वह वो यह ये हम हमारा क्या क्यों कैसे कहाँ कब और या लेकिन मगर फिर भी नहीं न ही एक कोई कुछ सब भी बहुत ज़्यादा ज्यादा कम से को का की के पर ऊपर नीचे पहले बाद साथ बिना लिए रहा रही रहे गया गई गए किया किए कर करना करता करती होगा होगी था थी थे`
  .split(/\s+/)
  .filter(Boolean);
HINDI_STOPWORDS.forEach((word) => STOPWORDS.add(word));

function tokenize(text) {
  return String(text || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s'-]/gu, " ")
    .split(/\s+/)
    .map((word) => word.replace(/^['-]+|['-]+$/g, ""))
    .filter((word) => word.length > 2 && !STOPWORDS.has(word));
}

function keywordOverlap(text, keywords) {
  const tokens = new Set(tokenize(text));
  let hits = 0;
  for (const keyword of keywords || []) {
    const parts = tokenize(keyword);
    if (parts.length === 0) continue;
    if (parts.every((part) => tokens.has(part))) hits += 1;
  }
  return hits;
}

function truncate(text, length = 400) {
  const value = String(text || "").trim();
  return value.length <= length ? value : `${value.slice(0, length - 1)}\u2026`;
}

function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function uniqueBy(list, keyFn) {
  const seen = new Set();
  return list.filter((item) => {
    const key = keyFn(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

module.exports = {
  makeRng,
  clamp,
  slugify,
  stripCodeFences,
  parseJsonLoose,
  tokenize,
  keywordOverlap,
  truncate,
  escapeRegex,
  uniqueBy,
  STOPWORDS,
};
