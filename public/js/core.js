/* AI Murder Mystery - shared core: state, API, helpers, icons, routing. */
"use strict";

window.MM = window.MM || {};

(function (MM) {
  const state = {
    health: null,
    difficulties: [],
    archive: [],
    caseData: null,
    tab: "briefing",
    suspectId: null,
    transcripts: {},
    reviewed: new Set(),
    flagged: new Set(),
    hint: null,
    result: null,
    busy: false,
    bootLines: [],
  };
  MM.state = state;

  MM.esc = function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  MM.attr = function attr(value) {
    return MM.esc(value).replace(/`/g, "&#96;");
  };

  MM.initials = function initials(name) {
    return String(name || "?")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("");
  };

  MM.avatarTone = function avatarTone(id) {
    const text = String(id || "x");
    let sum = 0;
    for (let i = 0; i < text.length; i += 1) sum += text.charCodeAt(i);
    return (sum % 5) + 1;
  };

  MM.plural = function plural(count, one, many) {
    return count === 1 ? one : many;
  };

  MM.timeAgo = function timeAgo(iso) {
    const then = new Date(iso).getTime();
    if (!Number.isFinite(then)) return "unknown";
    const diff = Math.max(0, Date.now() - then);
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  MM.uid = function uid(prefix) {
    return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
  };

  MM.prefKey = function prefKey(kind, caseId) {
    return `mm.${kind}.${caseId}`;
  };

  MM.loadPrefs = function loadPrefs(caseId) {
    try {
      const reviewed = JSON.parse(localStorage.getItem(MM.prefKey("reviewed", caseId)) || "[]");
      const flagged = JSON.parse(localStorage.getItem(MM.prefKey("flagged", caseId)) || "[]");
      state.reviewed = new Set(Array.isArray(reviewed) ? reviewed : []);
      state.flagged = new Set(Array.isArray(flagged) ? flagged : []);
    } catch (error) {
      state.reviewed = new Set();
      state.flagged = new Set();
    }
  };

  MM.savePrefs = function savePrefs(kind) {
    if (!state.caseData) return;
    try {
      const values = kind === "reviewed" ? [...state.reviewed] : [...state.flagged];
      localStorage.setItem(MM.prefKey(kind, state.caseData.id), JSON.stringify(values));
    } catch (error) {
      /* Storage can be unavailable in private mode; the game still works. */
    }
  };

  /* ---------------------------------------------------------------------- */
  /* Case tokens + durable local archive                                    */
  /* ---------------------------------------------------------------------- */

  const TOKEN_PREFIX = "mm.caseToken.";
  const ARCHIVE_KEY = "mm.caseArchive";
  const MAX_ARCHIVE = 20;
  const tokenMemory = new Map();

  MM.getCaseToken = function getCaseToken(caseId) {
    if (!caseId) return null;
    if (tokenMemory.has(caseId)) return tokenMemory.get(caseId);
    try {
      const value = localStorage.getItem(TOKEN_PREFIX + caseId);
      if (value) tokenMemory.set(caseId, value);
      return value || null;
    } catch (_) {
      return null;
    }
  };

  MM.setCaseToken = function setCaseToken(caseId, token) {
    if (!caseId || typeof token !== "string" || !token.startsWith("mmcase")) return;
    tokenMemory.set(caseId, token);
    try {
      localStorage.setItem(TOKEN_PREFIX + caseId, token);
    } catch (_) {
      /* Storage can be full. Keep the in-memory copy for this session. */
    }
  };

  MM.clearCaseToken = function clearCaseToken(caseId) {
    if (!caseId) return;
    tokenMemory.delete(caseId);
    try {
      localStorage.removeItem(TOKEN_PREFIX + caseId);
    } catch (_) {
      /* ignore */
    }
  };

  MM.loadLocalArchive = function loadLocalArchive() {
    try {
      const value = JSON.parse(localStorage.getItem(ARCHIVE_KEY) || "[]");
      return Array.isArray(value) ? value.filter((entry) => entry && entry.id) : [];
    } catch (_) {
      return [];
    }
  };

  MM.saveLocalArchive = function saveLocalArchive(entries) {
    try {
      localStorage.setItem(ARCHIVE_KEY, JSON.stringify((entries || []).slice(0, MAX_ARCHIVE)));
    } catch (_) {
      /* ignore */
    }
  };

  MM.snapshotCase = function snapshotCase(caseData) {
    if (!caseData || !caseData.id) return;
    const entry = {
      id: caseData.id,
      title: caseData.title || "Untitled case",
      difficulty: caseData.difficulty
        ? { id: caseData.difficulty.id, name: caseData.difficulty.name }
        : caseData.difficulty || null,
      createdAt: caseData.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: caseData.status || "active",
      suspects: (caseData.suspects || []).length,
      clues: (caseData.clues || []).length,
      local: true,
    };
    const current = MM.loadLocalArchive().filter((item) => item.id !== entry.id);
    current.unshift(entry);
    MM.saveLocalArchive(current);
  };

  MM.mergeArchive = function mergeArchive(remoteEntries) {
    const merged = new Map();
    (MM.loadLocalArchive() || []).forEach((entry) => merged.set(entry.id, entry));
    (remoteEntries || []).forEach((entry) => {
      const existing = merged.get(entry.id) || {};
      const mergedEntry = Object.assign({}, existing, entry, { local: existing.local || false });
      if (existing.status === "solved") mergedEntry.status = "solved";
      merged.set(entry.id, mergedEntry);
    });
    return [...merged.values()].sort((a, b) => {
      const left = new Date(a.updatedAt || a.createdAt || 0).getTime();
      const right = new Date(b.updatedAt || b.createdAt || 0).getTime();
      return right - left;
    }).slice(0, MAX_ARCHIVE);
  };

  /* ---------------------------------------------------------------------- */
  /* API                                                                    */
  /* ---------------------------------------------------------------------- */

  function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
  }

  function caseIdFromPath(path) {
    const match = String(path || "").match(/\/api\/cases\/([^/?#]+)/);
    if (!match) return null;
    try {
      return decodeURIComponent(match[1]);
    } catch (_) {
      return match[1];
    }
  }

  function upgradeError(err, code, fallback) {
    err.code = code || err.code || "HTTP_ERROR";
    err.message = MM.errorText(err.code, fallback || err.message);
    return err;
  }

  MM.api = async function api(path, options) {
    const opts = Object.assign({ headers: {} }, options || {});
    const caseId = caseIdFromPath(path);
    const method = String(opts.method || "GET").toUpperCase();
    const canCarryToken = caseId && method !== "GET";
    if (canCarryToken && opts.body === undefined) opts.body = {};
    if (opts.body && typeof opts.body !== "string") {
      const body = Object.assign({}, opts.body);
      if (MM.language && body.language === undefined) body.language = MM.language;
      const token = canCarryToken ? MM.getCaseToken(caseId) : null;
      if (token && body.token === undefined) body.token = token;
      opts.body = body;
    }
    if (opts.body && typeof opts.body !== "string") {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(opts.body);
    }
    opts.headers["x-language"] = MM.language || "en";

    let attempt = 0;
    const maxAttempts = 3;
    for (;;) {
      let response;
      try {
        response = await fetch(path, opts);
      } catch (error) {
        if (attempt < maxAttempts - 1) {
          attempt += 1;
          await wait(350 * 2 ** (attempt - 1));
          continue;
        }
        const err = new Error("Cannot reach the case server. Is it still running?");
        err.code = "NETWORK";
        throw upgradeError(err, "NETWORK");
      }

      const contentType = response.headers.get("content-type") || "";
      const data = contentType.includes("application/json") ? await response.json() : null;

      if (response.status === 429 || response.status >= 500) {
        if (attempt < maxAttempts - 1) {
          const retryAfter = Number(response.headers.get("retry-after")) || 0;
          attempt += 1;
          await wait(retryAfter ? retryAfter * 1000 : 500 * 2 ** (attempt - 1));
          continue;
        }
      }

      if (!response.ok) {
        const message =
          (data && data.error && data.error.message) || `Request failed (${response.status})`;
        const err = new Error(message);
        err.status = response.status;
        err.code = data && data.error ? data.error.code : "HTTP_ERROR";
        throw upgradeError(err, err.code, message);
      }

      if (data && typeof data === "object") {
        const id = (data.case && data.case.id) || (data.result && data.result.caseId) || caseId;
        if (data.token && id) MM.setCaseToken(id, data.token);
        if (data.case) MM.snapshotCase(data.case);
      }
      return data;
    }
  };

  MM.getCase = async function getCase(id) {
    const token = MM.getCaseToken(id);
    if (token) {
      try {
        const data = await MM.api(`/api/cases/${encodeURIComponent(id)}/open`, {
          method: "POST",
          body: { token },
        });
        return data.case;
      } catch (error) {
        if (error.code === "CASE_TOKEN_INVALID" || error.code === "CASE_TOKEN_MISMATCH" || error.status === 400) {
          MM.clearCaseToken(id);
        } else if (error.code !== "CASE_NOT_FOUND") {
          throw error;
        }
      }
    }
    const data = await MM.api(`/api/cases/${encodeURIComponent(id)}`);
    return data.case;
  };

  MM.getTranscript = async function getTranscript(caseId, suspectId) {
    const token = MM.getCaseToken(caseId);
    if (token) {
      return MM.api(
        `/api/cases/${encodeURIComponent(caseId)}/transcript/${encodeURIComponent(suspectId)}`,
        { method: "POST", body: { token } }
      );
    }
    return MM.api(
      `/api/cases/${encodeURIComponent(caseId)}/transcript/${encodeURIComponent(suspectId)}`
    );
  };

  MM.setCase = function setCase(caseData) {
    state.caseData = caseData;
    state.result = caseData && caseData.result ? caseData.result : null;
    state.hint = null;
    if (caseData) {
      MM.snapshotCase(caseData);
      MM.loadPrefs(caseData.id);
      const savedTab = sessionStorage.getItem(MM.prefKey("tab", caseData.id));
      if (caseData.status === "solved") state.tab = "verdict";
      else if (savedTab) state.tab = savedTab;
      else state.tab = "briefing";
    }
  };

  MM.setTab = function setTab(tab) {
    state.tab = tab;
    if (state.caseData) {
      try {
        sessionStorage.setItem(MM.prefKey("tab", state.caseData.id), tab);
      } catch (error) {
        /* ignore */
      }
    }
  };

  MM.navigate = function navigate(hash) {
    if (location.hash === hash) {
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    } else {
      location.hash = hash;
    }
  };

  MM.route = function route() {
    const raw = location.hash.replace(/^#/, "") || "/";
    const parts = raw.split("/").filter(Boolean);
    if (!parts.length) return { name: "home" };
    if (parts[0] === "levels") return { name: "levels" };
    if (parts[0] === "archive") return { name: "archive" };
    if (parts[0] === "case" && parts[1]) {
      return {
        name: "case",
        id: decodeURIComponent(parts[1]),
        tab: parts[2] ? decodeURIComponent(parts[2]) : null,
      };
    }
    return { name: "notfound" };
  };

  let toastTimer = null;
  MM.toast = function toast(message, type) {
    const node = document.getElementById("toast");
    if (!node) return;
    node.textContent = MM.t(message);
    node.className = `toast show${type === "error" ? " error" : ""}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      node.className = "toast";
    }, 4200);
  };

  MM.modal = function modal(html) {
    const root = document.getElementById("modal-root");
    if (!root) return;
    root.innerHTML = `<div class="modal-backdrop" data-modal-backdrop>
      <div class="modal-card" role="dialog" aria-modal="true">${html}</div>
    </div>`;
    document.body.classList.add("modal-open");
    MM.localizeDom(root);
    const close = root.querySelector("[data-modal-close]");
    if (close) close.focus();
  };

  MM.closeModal = function closeModal() {
    const root = document.getElementById("modal-root");
    if (root) root.innerHTML = "";
    document.body.classList.remove("modal-open");
  };

  MM.engineLabel = function engineLabel() {
    return state.health && state.health.ai && state.health.ai.configured
      ? "AI characters live"
      : "Local simulation";
  };

  MM.engineClass = function engineClass() {
    return state.health && state.health.ai && state.health.ai.configured ? "" : "local";
  };

  /* ---------------------------------------------------------------------- */
  /* Icons                                                                  */
  /* ---------------------------------------------------------------------- */

  const paths = {
    search: '<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
    users: '<path d="M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19"/><circle cx="10" cy="8" r="3.2"/><path d="M20 19v-1.4a3.4 3.4 0 0 0-2.6-3.3M15.5 5.1a3.2 3.2 0 0 1 0 6"/>',
    evidence: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 12h6M10 16h6"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
    gavel: '<path d="M14 4l6 6-2 2-6-6z"/><path d="M10 8l6 6-3 3-6-6z"/><path d="M3 21h10M9 13l-5 5"/>',
    hint: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.9V16h5v-.2c0-.8.4-1.5 1-1.9A6 6 0 0 0 12 3z"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
    pin: '<path d="M12 21s6-5.3 6-10a6 6 0 1 0-12 0c0 4.7 6 10 6 10z"/><circle cx="12" cy="11" r="2.2"/>',
    flag: '<path d="M5 21V4M5 4h11l-1.5 4L16 12H5"/>',
    check: '<path d="M4 12l5 5L20 6"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    chess: '<path d="M9 4h6l-1 4 3 3-2 2H9l-2-2 3-3z"/><path d="M7 13h10l1 5H6zM4 21h16"/>',
    fingerprint: '<path d="M12 4a8 8 0 0 0-8 8M12 4a8 8 0 0 1 8 8"/><path d="M6 12a6 6 0 0 1 12 0c0 4-1 6-1 8"/><path d="M9 12a3 3 0 0 1 6 0c0 4-1 6-1 8"/><path d="M12 12v5"/>',
    notebook: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v18M12 8h4M12 12h4"/>',
    magnifier: '<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 4v7h-7"/>',
    home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    shield: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
    alert: '<path d="M12 4l9 16H3z"/><path d="M12 9v5M12 17v.5"/>',
    eye: '<path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.6"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1 1 0 0 0 .2 1.1l.1.1a2 2 0 0 1-2.8 2.8l-.1-.1a1 1 0 0 0-1.1-.2 1 1 0 0 0-.6.9V20a2 2 0 0 1-4 0v-.1a1 1 0 0 0-.7-.9 1 1 0 0 0-1.1.2l-.1.1a2 2 0 0 1-2.8-2.8l.1-.1a1 1 0 0 0 .2-1.1 1 1 0 0 0-.9-.6H4a2 2 0 0 1 0-4h.1a1 1 0 0 0 .9-.7 1 1 0 0 0-.2-1.1l-.1-.1a2 2 0 0 1 2.8-2.8l.1.1a1 1 0 0 0 1.1.2h.1a1 1 0 0 0 .6-.9V4a2 2 0 0 1 4 0v.1a1 1 0 0 0 .6.9 1 1 0 0 0 1.1-.2l.1-.1a2 2 0 0 1 2.8 2.8l-.1.1a1 1 0 0 0-.2 1.1v.1a1 1 0 0 0 .9.6H20a2 2 0 0 1 0 4h-.1a1 1 0 0 0-.9.6z"/>',
    volume: '<path d="M11 5L6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
    mute: '<path d="M11 5L6 9H2v6h4l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 8h1a2 2 0 0 0 0-4h-1M7 8H6a2 2 0 0 1 0-4h1"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    star: '<path d="M12 3l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3-5.8 3 1.1-6.5L2.6 9.8l6.5-.9z"/>',
  };

  MM.icon = function icon(name, size) {
    const body = paths[name] || paths.search;
    const px = size || 18;
    return `<svg class="icon" width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  };

  MM.brandMark = function brandMark() {
    return `<span class="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 64 64" fill="none">
        <circle cx="27" cy="27" r="16" stroke="currentColor" stroke-width="2.5"/>
        <path d="M39 39L53 53" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
        <path d="M20 27H34M27 20V34" stroke="currentColor" stroke-width="1.5" opacity=".55"/>
      </svg>
    </span>`;
  };

  /* ---------------------------------------------------------------------- */
  /* Settings, audio, stats, notes                                          */
  /* ---------------------------------------------------------------------- */
  const SETTINGS_KEY = "mm.settings";
  const STATS_KEY = "mm.stats";

  MM.settings = (function loadSettings() {
    const defaults = { muted: true, masterVolume: 0.8, musicVolume: 0.35, sfxVolume: 0.8, animations: true, sound: false, language: MM.language || "en" };
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
      const merged = Object.assign({}, defaults, saved);
      // backward compat: old "sound" boolean
      if (typeof saved.sound === "boolean" && typeof saved.muted !== "boolean") merged.muted = !saved.sound;
      merged.sound = !merged.muted;
      merged.language = MM.language || merged.language || "en";
      merged.masterVolume = Math.min(1, Math.max(0, Number(merged.masterVolume) || 0.8));
      merged.musicVolume = Math.min(1, Math.max(0, Number(merged.musicVolume) || 0.35));
      merged.sfxVolume = Math.min(1, Math.max(0, Number(merged.sfxVolume) || 0.8));
      return merged;
    } catch (_) { return Object.assign({}, defaults); }
  })();

  MM.saveSettings = function saveSettings() {
    MM.settings.sound = !MM.settings.muted;
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(MM.settings)); } catch (_) {}
    document.documentElement.classList.toggle("reduce-motion", !MM.settings.animations);
    if (MM.audio && MM.audio.applySettings) MM.audio.applySettings();
  };

  // Placeholder; real engine in audio.js
  MM.audio = MM.audio || { click() {}, open() {}, success() {}, danger() {}, reveal() {}, message() {}, intro() {}, caseOpen() {}, caseLoading() {}, bgStart() {}, bgStop() {}, stopAll() {}, evidence() {}, clueOpen() {}, interrogate() {}, correct() {}, incorrect() {}, victory() {}, defeat() {}, applySettings() {} };

  MM.stats = (function loadStats() {
    try {
      const s = JSON.parse(localStorage.getItem(STATS_KEY) || "{}");
      return Object.assign({ solved: 0, totalScore: 0, bestScore: 0, byDifficulty: {}, history: [], achievements: {} }, s);
    }
    catch (_) { return { solved: 0, totalScore: 0, bestScore: 0, byDifficulty: {}, history: [], achievements: {} }; }
  })();

  MM.saveStats = function saveStats() {
    try { localStorage.setItem(STATS_KEY, JSON.stringify(MM.stats)); } catch (_) {}
  };

  MM.achievementDefs = [
    { id: "first-case", name: "First Case", desc: "Solve your first case", test: (s) => s.solved >= 1 },
    { id: "five-cases", name: "Case Hunter", desc: "Solve 5 cases", test: (s) => s.solved >= 5 },
    { id: "ten-cases", name: "Veteran Detective", desc: "Solve 10 cases", test: (s) => s.solved >= 10 },
    { id: "perfect", name: "Perfect Verdict", desc: "Score 100 on a case", test: (s) => (s.bestScore || 0) >= 100 },
    { id: "sharp", name: "Sharp Mind", desc: "Score 80+ on a case", test: (s) => (s.bestScore || 0) >= 80 },
    { id: "rookie-clear", name: "Rookie Cleared", desc: "Solve a Rookie case", test: (s) => (s.byDifficulty.rookie?.solved || 0) >= 1 },
    { id: "master-clear", name: "Master Cleared", desc: "Solve a Master case", test: (s) => (s.byDifficulty.master?.solved || 0) >= 1 },
    { id: "all-levels", name: "All Levels", desc: "Solve a case on every level", test: (s) => ["rookie","junior","senior","master"].every((d) => (s.byDifficulty[d]?.solved || 0) >= 1) },
  ];

  MM.recordSolve = function recordSolve(caseData, result) {
    if (!caseData || !result) return;
    if ((MM.stats.history || []).some((h) => h.id === caseData.id)) return;
    const entry = { id: caseData.id, title: caseData.title, difficulty: caseData.difficulty?.id || caseData.difficulty, score: result.score, correct: result.correct, at: new Date().toISOString() };
    MM.stats.solved += 1;
    MM.stats.totalScore += Number(result.score) || 0;
    MM.stats.bestScore = Math.max(MM.stats.bestScore || 0, Number(result.score) || 0);
    const d = entry.difficulty || "unknown";
    MM.stats.byDifficulty[d] = MM.stats.byDifficulty[d] || { solved: 0, totalScore: 0 };
    MM.stats.byDifficulty[d].solved += 1;
    MM.stats.byDifficulty[d].totalScore += Number(result.score) || 0;
    MM.stats.history = [entry].concat(MM.stats.history || []).slice(0, 20);
    MM.stats.achievements = MM.stats.achievements || {};
    const newly = [];
    (MM.achievementDefs || []).forEach((a) => {
      if (!MM.stats.achievements[a.id] && a.test(MM.stats)) { MM.stats.achievements[a.id] = { at: new Date().toISOString() }; newly.push(a.name); }
    });
    MM.saveStats();
    if (newly.length) setTimeout(() => MM.toast(`Achievement unlocked: ${newly[0]}${newly.length > 1 ? ` +${newly.length - 1} more` : ""}`), 1200);
  };

  MM.rankTitle = function rankTitle() {
    const s = MM.stats.solved || 0;
    const avg = s ? MM.stats.totalScore / s : 0;
    if (s >= 12 && avg >= 80) return "Master Sleuth";
    if (s >= 8 && avg >= 70) return "Senior Investigator";
    if (s >= 4) return "Case Officer";
    if (s >= 1) return "Junior Detective";
    return "New Recruit";
  };

  MM.notesKey = function notesKey(caseId) { return `mm.notes.${caseId}`; };
  MM.loadNotes = function loadNotes(caseId) { try { return localStorage.getItem(MM.notesKey(caseId)) || ""; } catch (_) { return ""; } };
  MM.saveNotes = function saveNotes(caseId, value) { try { localStorage.setItem(MM.notesKey(caseId), String(value || "").slice(0, 5000)); } catch (_) {} };

  MM.copyText = async function copyText(text) {
    try { await navigator.clipboard.writeText(text); MM.toast("Copied to clipboard."); return true; }
    catch (_) {
      const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); MM.toast("Copied to clipboard."); return true; }
      catch (e) { MM.toast("Could not copy.", "error"); return false; }
      finally { ta.remove(); }
    }
  };

  /* Investigation board: user theory links (evidence -> suspects) */
  MM.boardKey = function boardKey(caseId) { return `mm.board.${caseId}`; };
  MM.loadBoard = function loadBoard(caseId) {
    try { const v = JSON.parse(localStorage.getItem(MM.boardKey(caseId)) || "{}"); return v && typeof v === "object" ? v : {}; }
    catch (_) { return {}; }
  };
  MM.saveBoard = function saveBoard(caseId, board) {
    try { localStorage.setItem(MM.boardKey(caseId), JSON.stringify(board || {})); } catch (_) {}
  };
  MM.toggleBoardLink = function toggleBoardLink(caseId, suspectId, clueId) {
    const board = MM.loadBoard(caseId);
    const arr = Array.isArray(board[suspectId]) ? board[suspectId] : [];
    const i = arr.indexOf(clueId);
    if (i >= 0) arr.splice(i, 1); else arr.push(clueId);
    board[suspectId] = arr;
    MM.saveBoard(caseId, board);
    return board;
  };

  /* Simple public-info contradiction hints (never reveals killer) */
  MM.contradictionHints = function contradictionHints(caseData) {
    if (!caseData) return [];
    const hints = [];
    const tl = (caseData.timeline || []).map((t) => `${t.time} ${t.event}`.toLowerCase()).join(" ");
    const windowText = `${caseData.crimeWindow?.start || ""} ${caseData.crimeWindow?.end || ""}`.toLowerCase();
    (caseData.suspects || []).forEach((s) => {
      const alibi = String(s.publicAlibi || "").toLowerCase();
      if (!alibi) return;
      if ((alibi.includes("never left") || alibi.includes("whole time") || alibi.includes("all evening")) && tl.includes("seen")) {
        hints.push({ suspect: s.name, text: `${s.name}'s alibi sounds absolute - check it against the timeline sightings.` });
      }
      if (alibi.includes("alone") && (tl.includes("with") || tl.includes("saw"))) {
        hints.push({ suspect: s.name, text: `${s.name} says they were alone. Look for timeline entries that place people together.` });
      }
      if (windowText && (alibi.includes("after") || alibi.includes("before")) && (caseData.crimeWindow?.start || caseData.crimeWindow?.end)) {
        hints.push({ suspect: s.name, text: `${s.name}'s timing is specific - compare it with the crime window (${caseData.crimeWindow?.start}–${caseData.crimeWindow?.end}).` });
      }
    });
    // de-dupe by text
    const seen = new Set();
    return hints.filter((h) => { const k = h.text; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 6);
  };

  MM.saveSettings();
})(window.MM);
