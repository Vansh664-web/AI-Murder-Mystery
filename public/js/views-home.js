/* Home, difficulty selection, loading and error views. */
"use strict";

(function (MM) {
  const { esc, icon } = MM;

  function statusPill() {
    const configured = MM.state.health && MM.state.health.ai && MM.state.health.ai.configured;
    return `<span class="status-pill ${configured ? "" : "local"}" title="${configured ? "Gemini-powered characters and judge are active" : "Running on the built-in local case and character engine"}">
      <span class="status-dot"></span>${configured ? "AI live" : "Local simulation"}
    </span>`;
  }

  function brand(compact) {
    return `<a class="brand${compact ? " case-brand" : ""}" href="#/" aria-label="AI Murder Mystery home">
      ${MM.brandMark()}
      <span class="brand-text"><strong>Murder Mystery</strong><span>${compact ? "Case file" : "A fun AI detective game"}</span></span>
    </a>`;
  }

  MM.views = MM.views || {};

  MM.views.home = function home() {
    const difficulties = MM.state.difficulties || [];
    const archive = MM.state.archive || [];
    const teaser = difficulties
      .map(
        (d) => `<button type="button" data-go="#/levels" data-focus-level="${esc(d.id)}" aria-label="View ${esc(d.name)} level">
          <span class="lvl">Level 0${esc(d.level)} · ${esc(d.difficulty)}</span>
          <strong>${esc(d.name)}</strong>
          <span>${esc(d.suspectsLabel)} suspects · ${esc(d.clues)} clues · ${esc(d.hintsLabel)} hints</span>
        </button>`
      )
      .join("");

    const archiveRows = archive.length
      ? archive
          .slice(0, 4)
          .map(
            (entry) => `<div class="archive-row">
              <div class="archive-main">
                <strong>${esc(entry.title || "Untitled case")}</strong>
                <span>${esc(entry.difficulty?.name || entry.difficulty || "Case")} · ${esc(MM.timeAgo(entry.updatedAt || entry.createdAt))}</span>
              </div>
              <span class="badge ${entry.status === "solved" ? "solved" : ""}">${entry.status === "solved" ? "Closed" : "Open"}</span>
              <button class="btn btn-ghost btn-sm" type="button" data-go="#/case/${encodeURIComponent(entry.id)}">
                ${entry.status === "solved" ? "Review" : "Resume"} ${icon("arrow", 14)}
              </button>
            </div>`
          )
          .join("")
      : `<div class="empty-state" style="padding:26px 16px">
          <h3 style="font-size:1.05rem">No cases yet</h3>
          <p>Start a case and it will show up here.</p>
        </div>`;

    return `<div class="home">
      <header class="site-header">
        ${brand()}
        <div class="header-actions">
          ${statusPill()}
          ${MM.languageSelect()}
          <button class="btn btn-ghost btn-sm" type="button" data-action="open-stats" title="Detective stats">${icon("trophy", 15)}</button>
          <button class="btn btn-ghost btn-sm" type="button" data-action="open-settings" title="Settings">${icon("settings", 15)}</button>
          <button class="btn btn-ghost btn-sm" type="button" data-go="#/archive">Archive</button>
          <button class="btn btn-primary btn-sm" type="button" data-go="#/levels">Begin investigation</button>
        </div>
      </header>

      <main>
        <section class="hero">
          <div class="hero-inner">
            <div class="hero-copy">
              <p class="eyebrow">Solve a murder mystery · Question suspects · 4 difficulty levels</p>
              <h1 class="hero-title">
                <span class="line">Every</span>
                <span class="line accent">suspect</span>
                <span class="line outline">has a secret.</span>
              </h1>
              <p class="hero-sub">A murder has happened. Everyone has a story, but one person is lying. Ask questions, study the clues, and find the real killer.</p>
              <div class="hero-actions">
                <button class="btn btn-primary" type="button" data-go="#/levels">${icon("search", 17)} Start a case</button>
                <button class="btn btn-ghost" type="button" data-scroll="how-it-works">How to play ${icon("arrow", 15)}</button>
              </div>
              <div class="hero-meta">
                <span>${icon("shield", 13)} Fair case, no cheating</span>
                <span>${icon("chat", 13)} Ask suspects questions</span>
                <span>${icon("gavel", 13)} Prove your answer with clues</span>
              </div>
            </div>

            <aside class="hero-file" aria-label="Sample case file">
              <div class="file-head">
                <span>Case File · 001</span>
                <strong>SEALED</strong>
              </div>
              <h2 class="file-title">The Last Chorus</h2>
              <p class="file-sub">A grand theatre, after the last show.</p>
              <div class="file-rows">
                <div class="file-row"><span>Victim</span><strong>A famous conductor</strong></div>
                <div class="file-row"><span>Found</span><strong>Dressing room, 11:07 PM</strong></div>
                <div class="file-row"><span>Cause</span><strong>Poison in a drink</strong></div>
                <div class="file-row"><span>Suspects</span><strong>3 to 10, based on level</strong></div>
                <div class="file-row"><span>Killer</span><strong><span class="redacted"></span></strong></div>
              </div>
              <button class="btn btn-gold btn-wide" type="button" data-go="#/levels">${icon("lock", 15)} Open the case</button>
              <div class="file-seal" aria-hidden="true"><span>MM</span></div>
            </aside>
          </div>
        </section>

        <div class="home-band">
          <section class="section" id="how-it-works">
            <div class="section-head">
              <div>
                <p class="eyebrow">How to play</p>
                <h2 class="section-title">Four steps. One killer.</h2>
              </div>
              <p class="lede" style="max-width:38ch">No guessing. Read the case, ask good questions, check the clues, and prove who did it.</p>
            </div>
            <div class="steps-grid">
              <article class="step-card"><div class="step-num">Step 01</div><h3>Read the case</h3><p>Learn about the victim, the time of death, and what happened that night.</p></article>
              <article class="step-card"><div class="step-num">Step 02</div><h3>Ask questions</h3><p>Talk to every suspect. Ask smart questions to catch lies and secrets.</p></article>
              <article class="step-card"><div class="step-num">Step 03</div><h3>Check the clues</h3><p>Match clues with each suspect's story. Some clues make sense only when you connect them.</p></article>
              <article class="step-card"><div class="step-num">Step 04</div><h3>Make your accusation</h3><p>Name the killer, explain the motive, pick your clues, and tell us your reason.</p></article>
            </div>
          </section>
        </div>

        <section class="section">
          <div class="section-head">
            <div>
              <p class="eyebrow">Choose your level</p>
              <h2 class="section-title">Four ways to play.</h2>
            </div>
            <button class="btn btn-ghost" type="button" data-go="#/levels">See all levels ${icon("arrow", 15)}</button>
          </div>
          <div class="level-teaser">${teaser || `<p class="muted">Loading levels…</p>`}</div>
        </section>

        <section class="section" style="padding-top:0">
          <div class="section-head">
            <div>
              <p class="eyebrow">Your cases</p>
              <h2 class="section-title">Recent cases.</h2>
            </div>
            <button class="btn btn-ghost btn-sm" type="button" data-go="#/archive">All cases ${icon("arrow", 14)}</button>
          </div>
          <div class="archive-list">${archiveRows}</div>
        </section>
      </main>

      <footer class="home-footer">
        <span>AI Murder Mystery</span>
        <span>Fair-play cases · Server-locked solutions · ${MM.state.health && MM.state.health.ai && MM.state.health.ai.configured ? "Gemini characters active" : "Local simulation ready"}</span>
      </footer>
    </div>`;
  };

  MM.views.levels = function levels() {
    const difficulties = MM.state.difficulties || [];
    const cards = difficulties
      .map((d) => {
        const bars = [1, 2, 3, 4]
          .map((n) => `<i class="${n <= d.complexity ? "on" : ""}"></i>`)
          .join("");
        const features = (d.features || [])
          .map((feature) => `<li>${icon("check", 13)}<span>${esc(feature)}</span></li>`)
          .join("");
        return `<article class="difficulty-card diff-${esc(d.id)}" data-level="${esc(d.level)}" data-card-level="${esc(d.id)}">
          <div class="diff-top">
            <div class="diff-level">Level 0${esc(d.level)}<span>${esc(d.difficulty)}</span></div>
            <span class="diff-icon">${icon(d.icon || "search", 24)}</span>
          </div>
          <h2 class="diff-name">${esc(d.name)}</h2>
          <div class="diff-tag"><b>${esc(d.suspectsLabel)}</b> suspects · <b>${esc(d.clues)}</b> clues</div>
          <p class="diff-desc">${esc(d.description)}</p>
          <div class="diff-stats">
            <div class="diff-stat"><span>Hints</span><strong>${esc(d.hintsLabel)}</strong></div>
            <div class="diff-stat"><span>Questions</span><strong>${esc(d.maxQuestions)}</strong></div>
            <div class="diff-stat"><span>Red herrings</span><strong>${esc(d.id === "rookie" ? 1 : d.id === "junior" ? 2 : d.id === "senior" ? 3 : 4)}</strong></div>
            <div class="diff-stat"><span>Guidance</span><strong>${d.guided ? "Guided" : "None"}</strong></div>
          </div>
          <div class="complexity">
            <div class="complexity-head"><span>Complexity</span><b>${esc(d.complexityLabel)}</b></div>
            <div class="complexity-bars">${bars}</div>
          </div>
          <ul class="diff-features">${features}</ul>
          <div class="diff-cta">
            <button class="btn ${d.id === "rookie" ? "btn-gold" : "btn-primary"}" type="button" data-action="start-case" data-difficulty="${esc(d.id)}" data-label="${esc(d.name)}">
              ${icon("lock", 15)} Open ${esc(d.name)}
            </button>
            <p class="diff-note">${esc(d.motiveComplexity)} · ${esc(d.alibiComplexity)}</p>
          </div>
        </article>`;
      })
      .join("");

    return `<div class="levels-page">
      <header class="site-header">
        ${brand()}
        <div class="header-actions">
          ${statusPill()}
          ${MM.languageSelect()}
          <button class="btn btn-ghost btn-sm" type="button" data-go="#/">Home</button>
        </div>
      </header>
      <div class="page-head">
        <button class="back-link" type="button" data-go="#/">${icon("back", 14)} Back to the title</button>
        <p class="eyebrow">Select an investigation level</p>
        <h1>Pick your challenge.</h1>
        <p class="lede">Every case is fair and can be solved. Higher levels just hide the truth better.</p>
      </div>
      <section class="difficulty-section">
        <div class="difficulty-grid">${cards || `<p class="muted">Could not load levels.</p>`}</div>
        <div class="difficulty-footnote">
          <span>${icon("shield", 15)} The killer is fixed before the first question. Generated cases are validated server-side.</span>
          <strong>${MM.state.health && MM.state.health.ai && MM.state.health.ai.configured ? "AI generation active" : "No API key needed · local engine active"}</strong>
        </div>
      </section>
    </div>`;
  };

  MM.views.archive = function archive() {
    const entries = MM.state.archive || [];
    const rows = entries.length
      ? entries
          .map(
            (entry) => `<div class="archive-row">
              <div class="archive-main">
                <strong>${esc(entry.title || "Untitled case")}</strong>
                <span>${esc(entry.difficulty?.name || entry.difficulty || "Case")} · ${esc(entry.suspects ?? "?")} suspects · opened ${esc(MM.timeAgo(entry.createdAt))}</span>
              </div>
              <span class="badge ${entry.status === "solved" ? "solved" : ""}">${entry.status === "solved" ? "Closed" : "Open"}</span>
              <button class="btn btn-ghost btn-sm" type="button" data-go="#/case/${encodeURIComponent(entry.id)}">
                ${entry.status === "solved" ? "Review verdict" : "Resume"} ${icon("arrow", 14)}
              </button>
            </div>`
          )
          .join("")
      : `<div class="empty-state"><div class="icon-wrap">${icon("evidence", 24)}</div><h3>No case files yet</h3><p>Open an investigation and it will be filed here.</p><button class="btn btn-primary" style="margin-top:18px" type="button" data-go="#/levels">Choose a level</button></div>`;

    return `<div class="levels-page">
      <header class="site-header">
        ${brand()}
        <div class="header-actions">
          ${statusPill()}
          ${MM.languageSelect()}
          <button class="btn btn-ghost btn-sm" type="button" data-go="#/">Home</button>
        </div>
      </header>
      <div class="page-head">
        <button class="back-link" type="button" data-go="#/">${icon("back", 14)} Back to the title</button>
        <p class="eyebrow">Your cases</p>
        <h1>Every file you have opened.</h1>
        <p class="lede">Closed cases keep their verdict and full solution. Open cases resume exactly where you left them, including questions already spent.</p>
      </div>
      <section class="difficulty-section">
        <div class="archive-list">${rows}</div>
      </section>
    </div>`;
  };

  MM.views.loading = function loading(options) {
    const opts = options || {};
    const lines = (opts.lines || [
      "Securing the scene",
      "Building the cast",
      "Planting the evidence",
      "Locking the solution",
      "Validating the case file",
    ])
      .map(
        (line, index) =>
          `<div class="loading-line ${index === 0 ? "on" : ""}" data-loading-line="${index}"><span class="dot"></span>${esc(line)}</div>`
      )
      .join("");
    return `<div class="state-screen loading-screen">
      <div class="state-inner">
        <div class="loader">${icon("fingerprint", 36)}</div>
        <p class="eyebrow">${esc(opts.eyebrow || "Preparing the investigation")}</p>
        <h1 class="state-title">${esc(opts.title || "Building your case file")}</h1>
        <p class="state-copy">${esc(opts.copy || "Writing suspects, planting clues and locking the killer before you see a single page. This usually takes a few seconds.")}</p>
        <div class="loading-bar"><i></i></div>
        <div class="loading-lines">${lines}</div>
        <p class="loading-note">${esc(opts.note || "The real answer is kept secret on the server until you finish the case.")}</p>
        <div class="loading-cancel"><button class="btn btn-ghost btn-sm" type="button" data-go="#/levels">Cancel</button></div>
      </div>
    </div>`;
  };

  MM.views.error = function error(message, options) {
    const opts = options || {};
    const expired = ["CASE_NOT_FOUND", "CASE_TOKEN_INVALID", "CASE_TOKEN_MISMATCH"].includes(opts.code);
    const primary = expired
      ? `<button class="btn btn-primary" type="button" data-go="#/levels">${icon("plus", 16)} Start a new case</button>`
      : `<button class="btn btn-primary" type="button" data-action="retry">${icon("refresh", 16)} Try again</button>`;
    return `<div class="state-screen">
      <div class="state-inner">
        <p class="eyebrow">${esc(opts.eyebrow || "Case file unavailable")}</p>
        <h1 class="state-title">${esc(opts.title || "The trail went cold.")}</h1>
        <p class="state-copy">${esc(message || "Something went wrong while loading this case.")}</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
          ${primary}
          ${expired ? `<button class="btn btn-ghost" type="button" data-action="retry">${icon("refresh", 16)} Try again</button>` : ""}
          <button class="btn btn-ghost" type="button" data-go="#/levels">Choose a level</button>
          <button class="btn btn-ghost" type="button" data-go="#/">Home</button>
        </div>
      </div>
    </div>`;
  };

  MM.views.notfound = function notfound() {
    return MM.views.error("That page is not part of this case file.", {
      eyebrow: "404",
      title: "Wrong door, Detective.",
    });
  };
})(window.MM);
