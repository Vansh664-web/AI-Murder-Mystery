/* Application: router, actions and API wiring. */
"use strict";

(function (MM) {
  const { icon } = MM;
  const app = document.getElementById("app");
  let loadingTimer = null;
  let lastRouteKey = "";

  MM.state.accusedClues = new Set();
  MM.state.chatTyping = false;

  let revealObserver = null;
  function initRevealAnimations() {
    if (revealObserver) { revealObserver.disconnect(); revealObserver = null; }
    const reduce = !MM.settings.animations || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const targets = app.querySelectorAll(".suspect-card, .evidence-card, .difficulty-card, .step-card, .breakdown-card, .panel, .solution-block, .archive-row, .level-teaser button");
    if (reduce) { targets.forEach((el) => el.classList.add("is-visible")); return; }
    targets.forEach((el, i) => {
      if (el.classList.contains("reveal-card") || el.classList.contains("is-visible")) return;
      el.classList.add("reveal-card");
      el.style.transitionDelay = `${Math.min(i % 6, 6) * 45}ms`;
    });
    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -40px 0px" });
    app.querySelectorAll(".reveal-card:not(.is-visible)").forEach((el) => revealObserver.observe(el));
  }

  function render(html, options) {
    const opts = options || {};
    if (loadingTimer) {
      clearInterval(loadingTimer);
      loadingTimer = null;
    }
    app.innerHTML = html;
    MM.localizeDom(app);
    const rootEl = app.firstElementChild;
    const reduce = !MM.settings.animations || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (rootEl && !reduce) {
      rootEl.classList.add("view-enter");
      if (rootEl.classList.contains("case-shell")) rootEl.classList.add("case-file-open");
    }
    if (opts.scroll === "top") {
      const root = document.documentElement;
      const previous = root.style.scrollBehavior;
      root.style.scrollBehavior = "auto";
      window.scrollTo(0, 0);
      root.style.scrollBehavior = previous;
    }
    if (opts.scroll === "chat") scrollChat();
    if (opts.focus) {
      const node = document.querySelector(opts.focus);
      if (node) node.focus({ preventScroll: true });
    }
    // allow layout before observing
    requestAnimationFrame(() => initRevealAnimations());
  }

  function scrollChat() {
    const box = document.getElementById("chat-messages");
    if (box) box.scrollTop = box.scrollHeight;
  }

  function animateLoading() {
    if (loadingTimer) clearInterval(loadingTimer);
    let index = 0;
    loadingTimer = setInterval(() => {
      const lines = document.querySelectorAll("[data-loading-line]");
      if (!lines.length) return;
      lines.forEach((line, i) => {
        line.classList.toggle("done", i < index);
        line.classList.toggle("on", i === index);
      });
      index += 1;
      if (index > lines.length) {
        clearInterval(loadingTimer);
        loadingTimer = null;
      }
    }, 900);
  }

  function renderCase(options) {
    if (!MM.state.caseData) return;
    render(MM.views.caseShell(MM.state.caseData), options);
  }

  function setDocumentTitle() {
    const c = MM.state.caseData;
    document.title = c ? `${c.title} · AI Murder Mystery` : "AI Murder Mystery — The Last Chorus";
  }

  /* ---------------------------------------------------------------------- */
  /* Boot data                                                              */
  /* ---------------------------------------------------------------------- */

  async function loadShellData() {
    const [health, difficulties, archive] = await Promise.allSettled([
      MM.api("/api/health"),
      MM.api("/api/difficulties"),
      MM.api("/api/cases?limit=30"),
    ]);
    if (health.status === "fulfilled") MM.state.health = health.value;
    if (difficulties.status === "fulfilled") MM.state.difficulties = difficulties.value.difficulties || [];
    const remote = archive.status === "fulfilled" ? archive.value.cases || [] : [];
    MM.state.archive = MM.mergeArchive(remote);
    if (health.status === "rejected") throw health.reason;
  }

  async function refreshArchive() {
    try {
      const data = await MM.api("/api/cases?limit=30");
      MM.state.archive = MM.mergeArchive(data.cases || []);
    } catch (error) {
      MM.state.archive = MM.mergeArchive([]);
    }
  }

  let languageRequest = 0;

  async function changeLanguage(language) {
    if (!language || language === MM.language) return;
    const request = ++languageRequest;
    MM.setLanguage(language);
    MM.closeModal();
    // Repaint immediately so the switch never waits on the network. Difficulty
    // text arrives localized from the server and replaces this first pass.
    if (MM.state.caseData) {
      renderCase({ scroll: "keep" });
    } else {
      await handleRoute();
    }
    MM.toast(
      MM.language === "hi" ? "भाषा बदल गई।" : MM.language === "hinglish" ? "Bhasha badal gayi." : "Language changed."
    );
    try {
      const data = await MM.api("/api/difficulties");
      if (request !== languageRequest) return;
      MM.state.difficulties = data.difficulties || MM.state.difficulties;
      if (!MM.state.caseData && ["", "#/", "#/levels", "#/archive"].includes(window.location.hash)) {
        await handleRoute();
      }
    } catch (error) {
      /* Keep the local labels if the server is briefly unavailable. */
    }
    refreshArchive();
  }

  /* ---------------------------------------------------------------------- */
  /* Routing                                                                */
  /* ---------------------------------------------------------------------- */

  async function handleRoute() {
    const route = MM.route();
    const routeKey = `${route.name}:${route.id || ""}`;
    if (routeKey !== lastRouteKey) {
      lastRouteKey = routeKey;
      MM.state.chatTyping = false;
      MM.state.busy = false;
    }

    if (route.name === "home") {
      MM.state.caseData = null;
      MM.audio.bgStop();
      setDocumentTitle();
      if (!MM.state.difficulties.length) {
        render(MM.views.loading({ title: "Opening the agency", copy: "Loading case levels and the archive.", lines: ["Checking the server", "Loading levels", "Opening the archive"] }));
        animateLoading();
        try {
          await loadShellData();
        } catch (error) {
          render(MM.views.error(error.message));
          return;
        }
      }
      render(MM.views.home());
      return;
    }

    if (route.name === "levels") {
      MM.state.caseData = null;
      MM.audio.bgStop();
      setDocumentTitle();
      if (!MM.state.difficulties.length) {
        render(MM.views.loading({ title: "Loading the levels", copy: "Fetching the four investigation configurations.", lines: ["Checking the server", "Loading levels"] }));
        animateLoading();
        try {
          await loadShellData();
        } catch (error) {
          render(MM.views.error(error.message));
          return;
        }
      }
      render(MM.views.levels());
      if (MM.state.focusLevel) {
        const card = document.querySelector(`[data-card-level="${MM.state.focusLevel}"]`);
        if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
        MM.state.focusLevel = null;
      }
      return;
    }

    if (route.name === "archive") {
      MM.state.caseData = null;
      MM.audio.bgStop();
      setDocumentTitle();
      render(MM.views.loading({ title: "Opening the archive", copy: "Collecting your case files.", lines: ["Reading the index", "Checking case status"] }));
      animateLoading();
      await refreshArchive();
      render(MM.views.archive());
      return;
    }

    if (route.name === "case") {
      await openCase(route.id, route.tab);
      return;
    }

    render(MM.views.notfound());
  }

  async function openCase(id, requestedTab) {
    setDocumentTitle();
    MM.audio.caseLoading();
    render(MM.views.loading({ eyebrow: "Case file", title: "Opening the file", copy: "Verifying the case, restoring your progress and loading the evidence.", lines: ["Verifying case integrity", "Loading the briefing", "Restoring your progress", "Opening the file"] }));
    animateLoading();
    try {
      const caseData = await MM.getCase(id);
      MM.state.transcripts = {};
      MM.state.suspectId = null;
      MM.state.result = null;
      MM.setCase(caseData);
      const blockedAfterSolve =
        caseData.status === "solved" && (!requestedTab || ["interrogation", "accuse"].includes(requestedTab));
      if (requestedTab && !blockedAfterSolve) {
        MM.setTab(requestedTab);
      }
      if (caseData.status === "solved" && !requestedTab) MM.setTab("verdict");
      if (caseData.status === "solved" && ["interrogation", "accuse"].includes(MM.state.tab)) {
        MM.setTab("verdict");
      }
      if (!["briefing", "suspects", "evidence", "board", "interrogation", "accuse", "verdict"].includes(MM.state.tab)) {
        MM.setTab("briefing");
      }
      if (MM.state.tab === "interrogation" && !MM.state.suspectId && caseData.suspects.length) {
        MM.state.suspectId = caseData.suspects[0].id;
      }
      setDocumentTitle();
      renderCase({ scroll: "top" });
      MM.audio.caseOpen();
      if (caseData.status === "solved") MM.audio.bgStop(); else MM.audio.bgStart();
      await loadTranscripts(caseData);
    } catch (error) {
      MM.state.caseData = null;
      MM.audio.bgStop();
      MM.audio.danger();
      const expired = ["CASE_NOT_FOUND", "CASE_TOKEN_INVALID", "CASE_TOKEN_MISMATCH"].includes(error.code);
      render(
        MM.views.error(error.message, {
          eyebrow: "Case file",
          title: expired ? "This case file has closed." : "The file would not open.",
          code: error.code,
        })
      );
    }
  }

  async function loadTranscripts(caseData) {
    const results = await Promise.allSettled(
      caseData.suspects.map((suspect) => MM.getTranscript(caseData.id, suspect.id))
    );
    results.forEach((result, index) => {
      if (result.status === "fulfilled") {
        if (MM.state.busy && MM.state.suspectId === caseData.suspects[index].id) return;
        MM.state.transcripts[caseData.suspects[index].id] = result.value.messages || [];
      }
    });
    if (MM.state.caseData && MM.state.caseData.id === caseData.id) {
      if (MM.state.tab === "interrogation") {
        renderCase({ scroll: "chat" });
      } else if (MM.state.tab === "briefing" || MM.state.tab === "suspects") {
        renderCase({ scroll: "keep" });
      }
    }
  }

  async function ensureTranscript(caseData, suspectId) {
    if (MM.state.transcripts[suspectId]) return;
    try {
      const data = await MM.getTranscript(caseData.id, suspectId);
      MM.state.transcripts[suspectId] = data.messages || [];
      if (MM.state.tab === "interrogation" && MM.state.suspectId === suspectId) {
        renderCase({ scroll: "chat" });
      }
    } catch (error) {
      MM.toast(error.message, "error");
    }
  }

  /* ---------------------------------------------------------------------- */
  /* Actions                                                                */
  /* ---------------------------------------------------------------------- */

  async function startCase(difficultyId, label) {
    const difficulty = MM.state.difficulties.find((entry) => entry.id === difficultyId);
    const name = label || (difficulty ? difficulty.name : "case");
    MM.audio.bgStop();
    MM.audio.caseLoading();
    render(
      MM.views.loading({
        eyebrow: "Generating a new case",
        title: `Building a ${name} file`,
        copy: "Choosing the cast, locking the killer, planting the clues and checking that every piece fits. The solution never touches your browser.",
        lines: ["Securing the scene", "Casting the suspects", "Planting evidence and red herrings", "Locking the killer", "Validating the case"],
        note:
          MM.state.health && MM.state.health.ai && MM.state.health.ai.configured
            ? "Gemini is writing this case. It can take 20-40 seconds. If the model fails, the local engine takes over automatically."
            : "No API key is configured, so the built-in local engine is writing this case. It takes a few seconds and needs no network.",
      })
    );
    animateLoading();
    try {
      const data = await MM.api("/api/cases", { method: "POST", body: { difficulty: difficultyId } });
      MM.state.caseData = data.case;
      MM.setCase(data.case);
      MM.setTab("briefing");
      MM.state.transcripts = {};
      MM.state.accusedId = data.case.suspects[0] ? data.case.suspects[0].id : "";
      MM.state.accusedClues = new Set();
      MM.state.motiveDraft = "";
      MM.state.reasoningDraft = "";
      MM.state.hint = null;
      MM.navigate(`#/case/${encodeURIComponent(data.case.id)}`);
      refreshArchive();
    } catch (error) {
      MM.audio.danger();
      render(
        MM.views.error(error.message, {
          eyebrow: "Case generation failed",
          title: "The case would not write itself.",
          code: error.code,
        })
      );
    }
  }

  async function requestHint() {
    const c = MM.state.caseData;
    if (!c || MM.state.busy) return;
    MM.state.busy = true;
    try {
      const data = await MM.api(`/api/cases/${encodeURIComponent(c.id)}/hint`, { method: "POST" });
      MM.state.hint = data.hint;
      c.resources.hintsUsed = data.hintsUsed;
      c.resources.hintsLeft = data.hintsLeft;
      MM.state.busy = false;
      renderCase({ scroll: "keep" });
      MM.toast("Hint added to your file.");
    } catch (error) {
      MM.state.busy = false;
      MM.toast(error.message, "error");
    }
  }

  async function askQuestion(form) {
    const c = MM.state.caseData;
    const suspectId = MM.state.suspectId;
    if (!c || !suspectId || MM.state.busy) return;
    const textarea = form.querySelector("textarea");
    const question = (textarea.value || "").trim();
    if (question.length < 2) {
      MM.toast("Ask a real question.", "error");
      textarea.focus();
      return;
    }
    if (question.length > 500) {
      MM.toast("Keep the question under 500 characters.", "error");
      return;
    }

    const transcript = MM.state.transcripts[suspectId] || [];
    transcript.push({ role: "user", text: question, at: new Date().toISOString() });
    MM.state.transcripts[suspectId] = transcript;
    MM.state.busy = true;
    MM.state.chatTyping = true;
    renderCase({ scroll: "chat" });

    try {
      const data = await MM.api(`/api/cases/${encodeURIComponent(c.id)}/interrogate`, {
        method: "POST",
        body: { suspectId, question },
      });
      MM.state.transcripts[suspectId].push({
        role: "model",
        text: data.reply,
        at: new Date().toISOString(),
      });
      c.resources.questionsUsed = data.questionsUsed;
      c.resources.questionsLeft = data.questionsLeft;
      MM.state.chatTyping = false;
      MM.state.busy = false;
      renderCase({ scroll: "chat", focus: "#question-input" });
    } catch (error) {
      MM.state.chatTyping = false;
      MM.state.busy = false;
      try {
        const fresh = await MM.getTranscript(c.id, suspectId);
        MM.state.transcripts[suspectId] = fresh.messages || [];
      } catch (refreshError) {
        const current = MM.state.transcripts[suspectId] || [];
        if (current.length && current[current.length - 1].text === question) current.pop();
      }
      renderCase({ scroll: "chat" });
      MM.toast(error.message, "error");
    }
  }

  async function submitAccusation(form) {
    const c = MM.state.caseData;
    if (!c || MM.state.busy) return;
    const data = new FormData(form);
    const suspectId = String(data.get("suspectId") || "");
    const motive = String(data.get("motive") || "").trim();
    const reasoning = String(data.get("reasoning") || "").trim();
    const clueIds = data.getAll("clueIds").map(String);

    if (!suspectId) return MM.toast("Choose a suspect.", "error");
    if (motive.length < 3) return MM.toast("Explain the motive.", "error");
    if (clueIds.length === 0) return MM.toast("Select at least one supporting clue.", "error");
    if (reasoning.length < 10) return MM.toast("Explain your reasoning in at least a sentence.", "error");

    MM.state.accusedId = suspectId;
    MM.state.motiveDraft = motive;
    MM.state.reasoningDraft = reasoning;
    MM.state.accusedClues = new Set(clueIds);
    MM.state.busy = true;

    const button = form.querySelector('button[type="submit"]');
    if (button) {
      button.disabled = true;
      button.innerHTML = `${icon("gavel", 16)} Judging the case…`;
    }

    try {
      const response = await MM.api(`/api/cases/${encodeURIComponent(c.id)}/accuse`, {
        method: "POST",
        body: { suspectId, motive, clueIds, reasoning },
      });
      MM.state.busy = false;
      MM.state.result = response.result;
      MM.state.caseData = response.case;
      MM.setCase(response.case);
      MM.setTab("verdict");
      MM.state.transcripts = MM.state.transcripts || {};
      MM.recordSolve(response.case, response.result);
      MM.audio.bgStop();
      MM.audio.reveal();
      setTimeout(() => {
        if (response.result && response.result.correct) MM.audio.victory();
        else MM.audio.defeat();
      }, 900);
      setDocumentTitle();
      renderCase({ scroll: "top" });
      refreshArchive();
    } catch (error) {
      MM.state.busy = false;
      if (button) {
        button.disabled = false;
        button.innerHTML = `${icon("gavel", 16)} Submit accusation`;
      }
      MM.toast(error.message, "error");
    }
  }

  function selectSuspect(id) {
    const c = MM.state.caseData;
    if (!c) return;
    MM.state.suspectId = id;
    MM.setTab("interrogation");
    renderCase({ scroll: "top" });
    ensureTranscript(c, id);
  }

  function toggleFlag(id) {
    if (MM.state.flagged.has(id)) MM.state.flagged.delete(id);
    else MM.state.flagged.add(id);
    MM.savePrefs("flagged");
    const button = document.querySelector(`[data-action="flag-suspect"][data-suspect="${CSS.escape(id)}"]`);
    if (button) {
      const on = MM.state.flagged.has(id);
      button.classList.toggle("on", on);
      button.setAttribute("aria-pressed", String(on));
    }
  }

  function setTab(tab) {
    const c = MM.state.caseData;
    if (!c) return;
    if (c.status === "solved" && ["interrogation", "accuse"].includes(tab)) tab = "verdict";
    if (tab === "interrogation" && !MM.state.suspectId && c.suspects.length) {
      MM.state.suspectId = c.suspects[0].id;
    }
    MM.setTab(tab);
    if (tab === "evidence") MM.audio.evidence();
    if (tab === "interrogation") MM.audio.interrogate();
    renderCase({ scroll: "top" });
    if (tab === "interrogation" && MM.state.suspectId) {
      ensureTranscript(c, MM.state.suspectId);
      scrollChat();
    }
  }

  function showHints() {
    const c = MM.state.caseData;
    if (!c || c.status === "solved") return;
    setTab("briefing");
    const box = document.getElementById("hint-box");
    if (!box) return;
    box.scrollIntoView({ behavior: "smooth", block: "center" });
    box.classList.add("is-highlighted");
    window.setTimeout(() => box.classList.remove("is-highlighted"), 1800);
  }

  /* ---------------------------------------------------------------------- */
  /* Settings / stats / share                                               */
  /* ---------------------------------------------------------------------- */
  function openSettings() {
    const ai = MM.state.health && MM.state.health.ai ? MM.state.health.ai : {};
    const configured = !!ai.configured;
    const s = MM.settings;
    const pct = (v) => Math.round((Number(v) || 0) * 100);
    MM.modal(`
      <button class="modal-close" type="button" data-action="close-modal" aria-label="Close">${MM.icon("close", 16)}</button>
      <p class="eyebrow">Settings</p>
      <h3>Case controls</h3>
      <p>Audio, visuals, and game preferences. API keys stay on the server only.</p>
      <div class="settings-list">
        <div class="setting-row"><div><strong>Language</strong><span>Choose the language for the interface and new cases</span></div>${MM.languageSelect()}</div>
        <div class="setting-row"><div><strong>AI engine</strong><span>${configured ? `Gemini configured (${MM.esc(ai.model || "default")})` : "Local simulation mode"}</span></div><span class="status-pill ${configured ? "" : "local"}"><span class="status-dot"></span>${configured ? "Live" : "Local"}</span></div>
        <div class="setting-row"><div><strong>Audio</strong><span>Master mute/unmute</span></div><button class="btn btn-ghost btn-sm" type="button" data-action="toggle-mute">${s.muted ? "Muted" : "On"}</button></div>
        <div class="setting-row setting-row-col"><div class="setting-row-top"><div><strong>Master volume</strong><span>Overall audio level</span></div><span class="chip"><b data-vol-label="master">${pct(s.masterVolume)}%</b></span></div><input class="vol-slider" type="range" min="0" max="100" value="${pct(s.masterVolume)}" data-setting="masterVolume"></div>
        <div class="setting-row setting-row-col"><div class="setting-row-top"><div><strong>Music volume</strong><span>Background suspense music</span></div><span class="chip"><b data-vol-label="music">${pct(s.musicVolume)}%</b></span></div><input class="vol-slider" type="range" min="0" max="100" value="${pct(s.musicVolume)}" data-setting="musicVolume"></div>
        <div class="setting-row setting-row-col"><div class="setting-row-top"><div><strong>SFX volume</strong><span>Buttons, clues, verdicts</span></div><span class="chip"><b data-vol-label="sfx">${pct(s.sfxVolume)}%</b></span></div><input class="vol-slider" type="range" min="0" max="100" value="${pct(s.sfxVolume)}" data-setting="sfxVolume"></div>
        <div class="setting-row"><div><strong>Animations</strong><span>Cinematic transitions and reveals</span></div><button class="btn btn-ghost btn-sm" type="button" data-action="toggle-animations">${MM.settings.animations ? "On" : "Off"}</button></div>
      </div>
      <div class="modal-actions"><button class="btn btn-primary btn-sm" type="button" data-action="close-modal">Done</button></div>
    `);
  }

  function openStats() {
    const s = MM.stats || { solved: 0, totalScore: 0, bestScore: 0, history: [], byDifficulty: {}, achievements: {} };
    const avg = s.solved ? Math.round(s.totalScore / s.solved) : 0;
    const rows = (s.history || []).slice(0, 6).map((h) => `
      <div class="archive-row"><div class="archive-main"><strong>${MM.esc(h.title || "Case")}</strong><span>${MM.esc(h.difficulty || "case")} · ${h.correct ? "Correct" : "Incorrect"} · ${MM.esc(MM.timeAgo(h.at))}</span></div><span class="badge ${h.correct ? "solved" : ""}">${MM.esc(h.score)}/100</span></div>
    `).join("") || `<div class="empty-state" style="padding:18px"><p>No solved cases yet.</p></div>`;

    const diffOrder = ["rookie","junior","senior","master"];
    const diffReport = diffOrder.map((d) => {
      const ds = (s.byDifficulty || {})[d] || { solved: 0, totalScore: 0 };
      const davg = ds.solved ? Math.round(ds.totalScore / ds.solved) : 0;
      const label = d.charAt(0).toUpperCase() + d.slice(1);
      return `<div class="progress-row"><span>${label}</span><b>${ds.solved} solved · avg ${davg}</b></div>`;
    }).join("");

    const ach = (MM.achievementDefs || []).map((a) => {
      const got = !!(s.achievements || {})[a.id];
      return `<div class="chip" style="${got ? "border-color:rgba(201,162,74,.35);color:var(--gold-soft)" : "opacity:.55"}">${got ? MM.icon("trophy", 12) : MM.icon("lock", 12)} <b>${MM.esc(a.name)}</b></div>`;
    }).join("");

    MM.modal(`
      <button class="modal-close" type="button" data-action="close-modal" aria-label="Close">${MM.icon("close", 16)}</button>
      <p class="eyebrow">Detective profile</p>
      <h3>${MM.esc(MM.rankTitle())}</h3>
      <p style="color:var(--muted);font-size:.85rem;margin:-4px 0 14px">Your investigation record, ranking, and achievements.</p>
      <div class="stats-grid">
        <div class="diff-stat"><span>Solved</span><strong>${MM.esc(s.solved || 0)}</strong></div>
        <div class="diff-stat"><span>Average</span><strong>${MM.esc(avg)}</strong></div>
        <div class="diff-stat"><span>Best</span><strong>${MM.esc(s.bestScore || 0)}</strong></div>
      </div>
      <section style="margin-top:16px"><p class="panel-label">${MM.icon("evidence", 12)} Performance report</p><div class="progress-list" style="margin-top:8px">${diffReport}</div></section>
      <section style="margin-top:16px"><p class="panel-label">${MM.icon("trophy", 12)} Achievements</p><div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">${ach || '<span class="muted">No achievements yet.</span>'}</div></section>
      <section style="margin-top:16px"><p class="panel-label">${MM.icon("clock", 12)} Recent cases</p><div class="archive-list" style="margin-top:8px">${rows}</div></section>
      <div class="modal-actions"><button class="btn btn-primary btn-sm" type="button" data-action="close-modal">Close</button></div>
    `);
  }

  function shareVerdict() {
    const c = MM.state.caseData; const r = MM.state.result || (c && c.result);
    if (!c || !r) return;
    const text = `AI Murder Mystery — ${c.title}\nCase ${c.caseNumber} (${c.difficulty?.name || c.difficulty})\nVerdict: ${r.verdict}\nScore: ${r.score}/100\n${r.correct ? "Correct accusation" : "Incorrect accusation"}: ${r.accused?.name || ""}\nKiller: ${r.solution?.killer?.name || ""}`;
    MM.copyText(text);
  }

  /* ---------------------------------------------------------------------- */
  /* Events                                                                 */
  /* ---------------------------------------------------------------------- */

  document.addEventListener("click", (event) => {
    const interactive = event.target.closest("button, a.btn, .tab, .suspect-row, .question-chip, .filter-btn, .difficulty-card, .level-teaser button, .archive-row a, .chip-btn");
    if (interactive && !interactive.disabled && interactive.getAttribute("aria-disabled") !== "true") {
      MM.audio.click();
    }
  }, { capture: true });

  document.addEventListener("click", (event) => {
    const go = event.target.closest("[data-go]");
    if (go) {
      event.preventDefault();
      if (go.hasAttribute("data-focus-level")) MM.state.focusLevel = go.getAttribute("data-focus-level");
      MM.navigate(go.getAttribute("data-go"));
      return;
    }

    const scroll = event.target.closest("[data-scroll]");
    if (scroll) {
      const target = document.getElementById(scroll.getAttribute("data-scroll"));
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    const tab = event.target.closest("[data-tab]");
    if (tab) {
      setTab(tab.getAttribute("data-tab"));
      return;
    }

    const filter = event.target.closest("[data-filter]");
    if (filter) {
      MM.evidenceFilter = filter.getAttribute("data-filter");
      renderCase({ scroll: "keep" });
      return;
    }

    const boardSuspect = event.target.closest("[data-board-suspect]");
    if (boardSuspect) {
      MM.state.boardSuspectId = boardSuspect.getAttribute("data-board-suspect");
      MM.audio.click();
      renderCase({ scroll: "keep" });
      return;
    }

    const suspectSelect = event.target.closest("[data-suspect-select]");
    if (suspectSelect) {
      selectSuspect(suspectSelect.getAttribute("data-suspect-select"));
      return;
    }

    const questionChip = event.target.closest("[data-question]");
    if (questionChip) {
      const textarea = document.getElementById("question-input");
      if (textarea) {
        textarea.value = questionChip.getAttribute("data-question");
        textarea.focus();
      }
      return;
    }

    const action = event.target.closest("[data-action]");
    if (!action) return;
    const name = action.getAttribute("data-action");

    if (name === "start-case") {
      MM.audio.open();
      startCase(action.getAttribute("data-difficulty"), action.getAttribute("data-label"));
    } else if (name === "new-case") {
      MM.audio.open();
      startCase(action.getAttribute("data-difficulty"));
    } else if (name === "open-interrogation") {
      MM.audio.click();
      MM.audio.interrogate();
      selectSuspect(action.getAttribute("data-suspect"));
    } else if (name === "flag-suspect") {
      MM.audio.click();
      toggleFlag(action.getAttribute("data-suspect"));
    } else if (name === "request-hint") {
      MM.audio.click();
      requestHint();
    } else if (name === "show-hints") {
      MM.audio.click();
      showHints();
    } else if (name === "retry") {
      handleRoute();
    } else if (name === "open-settings") {
      openSettings();
    } else if (name === "open-stats") {
      openStats();
    } else if (name === "close-modal") {
      MM.closeModal();
    } else if (name === "toggle-mute" || name === "toggle-sound") {
      MM.settings.muted = !MM.settings.muted;
      MM.settings.sound = !MM.settings.muted;
      MM.saveSettings();
      if (!MM.settings.muted) { MM.audio.unlock(); MM.audio.click(); }
      openSettings();
    } else if (name === "toggle-animations") {
      MM.settings.animations = !MM.settings.animations;
      MM.saveSettings();
      openSettings();
    } else if (name === "copy-verdict") {
      MM.audio.click();
      shareVerdict();
    } else if (name === "board-link") {
      const c = MM.state.caseData;
      if (!c) return;
      const clueId = action.getAttribute("data-clue");
      const suspectId = action.getAttribute("data-suspect");
      if (!clueId || !suspectId) return;
      MM.toggleBoardLink(c.id, suspectId, clueId);
      MM.audio.click();
      renderCase({ scroll: "keep" });
    } else if (name === "save-notes") {
      const ta = document.getElementById("case-notes");
      if (ta && MM.state.caseData) {
        MM.saveNotes(MM.state.caseData.id, ta.value);
        MM.toast("Notes saved.");
      }
    }
  });

  document.addEventListener("change", (event) => {
    const languageSelect = event.target.closest("[data-language-select]");
    if (languageSelect) {
      changeLanguage(languageSelect.value).catch((error) => MM.toast(error.message, "error"));
      return;
    }

    const review = event.target.closest("[data-review-clue]");
    if (review) {
      const id = review.getAttribute("data-review-clue");
      if (review.checked) MM.state.reviewed.add(id);
      else MM.state.reviewed.delete(id);
      MM.savePrefs("reviewed");
      const card = review.closest(".evidence-card");
      const label = review.closest(".review-toggle");
      if (card) card.classList.toggle("reviewed", review.checked);
      if (label) {
        label.classList.toggle("on", review.checked);
        const textNode = label.lastChild;
        if (textNode && textNode.nodeType === Node.TEXT_NODE) {
          textNode.textContent = review.checked ? " Reviewed" : " Mark reviewed";
        }
      }
      const chip = document.querySelector("[data-reviewed-chip]");
      if (chip && MM.state.caseData) {
        chip.innerHTML = `${icon("eye", 12)} ${MM.state.reviewed.size} of ${MM.state.caseData.clues.length} reviewed`;
      }
      if (review.checked) {
        MM.audio.clueOpen();
        if (card) { card.classList.remove("evidence-discovered"); void card.offsetWidth; card.classList.add("evidence-discovered"); }
      }
      return;
    }

    const suspectRadio = event.target.closest('input[name="suspectId"]');
    if (suspectRadio) {
      MM.state.accusedId = suspectRadio.value;
      return;
    }

    const clueBox = event.target.closest('input[name="clueIds"]');
    if (clueBox) {
      if (!MM.state.accusedClues) MM.state.accusedClues = new Set();
      if (clueBox.checked) MM.state.accusedClues.add(clueBox.value);
      else MM.state.accusedClues.delete(clueBox.value);
    }
  });

  document.addEventListener("input", (event) => {
    if (event.target.id === "motive-input") MM.state.motiveDraft = event.target.value;
    if (event.target.id === "reasoning-input") MM.state.reasoningDraft = event.target.value;
    if (event.target.id === "case-notes" && MM.state.caseData) MM.saveNotes(MM.state.caseData.id, event.target.value);
    const slider = event.target.closest("[data-setting]");
    if (slider) {
      const key = slider.getAttribute("data-setting");
      const val = Math.max(0, Math.min(100, Number(slider.value) || 0)) / 100;
      if (key in MM.settings) MM.settings[key] = val;
      MM.saveSettings();
      const label = document.querySelector(`[data-vol-label="${key.replace("Volume","").toLowerCase()}"]`);
      if (label) label.textContent = `${Math.round(val * 100)}%`;
    }
  });

  document.addEventListener("submit", (event) => {
    const chatForm = event.target.closest("[data-chat-form]");
    if (chatForm) {
      event.preventDefault();
      askQuestion(chatForm);
      return;
    }
    const accuseForm = event.target.closest("[data-accuse-form]");
    if (accuseForm) {
      event.preventDefault();
      submitAccusation(accuseForm);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") MM.closeModal();
    const chatForm = event.target.closest && event.target.closest("[data-chat-form]");
    if (chatForm && event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      askQuestion(chatForm);
    }
  });

  document.addEventListener("click", (event) => {
    if (event.target.matches("[data-modal-backdrop]")) MM.closeModal();
  });

  window.addEventListener("hashchange", () => {
    handleRoute().catch((error) => {
      render(MM.views.error(error.message));
    });
  });

  /* ---------------------------------------------------------------------- */
  /* Init                                                                   */
  /* ---------------------------------------------------------------------- */

  async function init() {
    MM.localizeDom(document.body);
    try {
      await loadShellData();
    } catch (error) {
      render(
        MM.views.error(error.message, {
          eyebrow: "Server offline",
          title: "The agency is dark.",
        })
      );
      return;
    }
    await handleRoute();
  }

  init().catch((error) => {
    render(MM.views.error(error.message));
  });
})(window.MM);
