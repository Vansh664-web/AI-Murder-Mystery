/* Case dashboard views. */
"use strict";

(function (MM) {
  const { esc, icon } = MM;

  function avatar(suspect) {
    return `<span class="avatar tone-${MM.avatarTone(suspect.id)}" aria-hidden="true">${esc(MM.initials(suspect.name))}</span>`;
  }

  function suspectById(id) {
    const data = MM.state.caseData;
    return data ? data.suspects.find((s) => s.id === id) : null;
  }

  function resourceChips(c) {
    const r = c.resources || {};
    const solved = c.status === "solved";
    return `<div class="resource-chips">
      ${
        solved
          ? ""
          : `<button class="chip chip-btn" type="button" data-chip="questions" data-tab="interrogation" title="Questions remaining — open interrogation">${icon("chat", 12)} <b>${esc(r.questionsLeft ?? 0)}</b> questions</button>
             <button class="chip chip-btn" type="button" data-chip="hints" data-action="show-hints" title="Hints remaining — open the hint panel">${icon("hint", 12)} <b>${esc(r.hintsLeft ?? 0)}</b> hints</button>`
      }
      <button class="chip chip-btn" type="button" data-chip="clues" data-tab="evidence" title="Evidence in the file — open evidence">${icon("evidence", 12)} <b>${esc((c.clues || []).length)}</b> clues</button>
    </div>`;
  }

  function topbar(c) {
    const solved = c.status === "solved";
    return `<div class="case-topbar">
      <div class="case-topbar-inner">
        <a class="brand case-brand" href="#/" aria-label="AI Murder Mystery home">
          ${MM.brandMark()}
          <span class="brand-text"><strong>Murder Mystery</strong><span>Case file</span></span>
        </a>
        <div class="case-identity">
          <span class="case-no">CASE ${esc(c.caseNumber)}</span>
          <h1>${esc(c.title)}</h1>
          <span class="diff-badge"><span class="dot"></span>${esc(c.difficulty?.name || "Case")}</span>
          ${solved ? `<span class="diff-badge" style="color:var(--green);border-color:rgba(116,169,138,.35)">${icon("check", 11)} Closed</span>` : ""}
        </div>
        <div class="case-actions">
          ${resourceChips(c)}
          ${MM.languageSelect()}
          <button class="btn btn-ghost btn-sm" type="button" data-action="open-stats" title="Detective stats">${icon("trophy", 14)}</button>
          <button class="btn btn-ghost btn-sm" type="button" data-action="open-settings" title="Settings">${icon("settings", 14)}</button>
          <button class="btn btn-ghost btn-sm" type="button" data-go="#/levels">${icon("home", 14)}</button>
        </div>
      </div>
    </div>`;
  }

  function tabs(c) {
    const solved = c.status === "solved";
    const items = [
      ["briefing", "Briefing"],
      ["suspects", "Suspects", c.suspects.length],
      ["evidence", "Evidence", c.clues.length],
      ["board", "Board"],
    ];
    if (!solved) items.push(["interrogation", "Interrogation"]);
    if (!solved) items.push(["accuse", "Accuse"]);
    if (solved) items.push(["verdict", "Verdict"]);
    const active = solved && ["interrogation", "accuse"].includes(MM.state.tab) ? "verdict" : MM.state.tab;
    return `<div class="case-tabs">
      <div class="case-tabs-inner" role="tablist" aria-label="Case sections">
        ${items
          .map(
            ([id, label, count]) =>
              `<button class="tab ${active === id ? "on" : ""}" role="tab" aria-selected="${active === id}" type="button" data-tab="${id}">${esc(label)}${count ? `<span class="tab-badge">${esc(count)}</span>` : ""}</button>`
          )
          .join("")}
      </div>
    </div>`;
  }

  function briefing(c) {
    const r = c.resources || {};
    const interviewed = Object.keys(MM.state.transcripts).filter((id) => (MM.state.transcripts[id] || []).length).length;
    const hints = c.difficulty?.hintsAvailable ?? 0;
    const guidance = c.guidance || [];
    const hintPanel =
      hints <= 0
        ? `<div class="hint-box" id="hint-box"><div class="hint-label">${icon("lock", 12)} No hints in this level</div><p>This is the hardest level. There are no hints, so the clues must guide you.</p></div>`
        : `<div class="hint-box" id="hint-box">
            <div class="hint-label">${icon("hint", 12)} ${esc(r.hintsLeft)} of ${esc(hints)} hints left</div>
            ${MM.state.hint ? `<p>${esc(MM.state.hint)}</p>` : `<p>Need help? Use a hint. Hints never tell you the killer.</p>`}
            <button class="btn btn-ghost btn-sm" style="margin-top:10px" type="button" data-action="request-hint" ${r.hintsLeft > 0 ? "" : "disabled"}>
              ${icon("spark", 13)} ${r.hintsLeft > 0 ? "Request a hint" : "No hints left"}
            </button>
          </div>`;

    return `<div class="case-grid">
      <div>
        <section class="panel">
          <div class="victim-hero">
            <div class="victim-portrait"><span>${esc(MM.initials(c.victim?.name))}</span><i class="slash"></i></div>
            <div>
              <p class="panel-label">The victim</p>
              <h2 class="victim-name">${esc(c.victim?.name)}</h2>
              <p class="victim-role">${esc(c.victim?.description)}</p>
              <blockquote class="victim-quote">${esc(c.setting)}</blockquote>
              <div class="detail-grid">
                <div class="detail"><span>Time of death</span><strong>${esc(c.victim?.timeOfDeath)}</strong></div>
                <div class="detail"><span>Cause</span><strong>${esc(c.victim?.causeOfDeath)}</strong></div>
                <div class="detail"><span>Body found</span><strong>${esc(c.victim?.locationOfBody)}</strong></div>
                <div class="detail"><span>Murder window</span><strong>${esc(c.crimeWindow?.start)} – ${esc(c.crimeWindow?.end)}</strong></div>
              </div>
            </div>
          </div>
        </section>

        <section class="panel">
          <div class="panel-head">
            <div>
              <p class="panel-label">${icon("clock", 12)} Established timeline</p>
              <h2>What we know so far.</h2>
            </div>
            <span class="chip">${icon("pin", 12)} ${esc(c.victim?.locationOfBody)}</span>
          </div>
          <ol class="timeline">
            ${(c.timeline || [])
              .map((entry) => `<li><time>${esc(entry.time)}</time><p>${esc(entry.event)}</p></li>`)
              .join("")}
          </ol>
        </section>

        <section class="panel">
          <div class="panel-head">
            <div>
              <p class="panel-label">${icon("users", 12)} Persons of interest</p>
              <h2>${esc(c.suspects.length)} people with a reason to lie.</h2>
            </div>
            <button class="btn btn-ghost btn-sm" type="button" data-tab="suspects">Open suspect files ${icon("arrow", 14)}</button>
          </div>
          <div class="suspect-grid">
            ${c.suspects
              .map(
                (s) => `<article class="suspect-card">
                  <div class="suspect-top">${avatar(s)}<div><h3>${esc(s.name)}</h3><div class="role">${esc(s.role)}</div></div></div>
                  <p class="personality">${esc(s.personality)}</p>
                  <p class="relationship">${esc(s.relationshipToVictim)}</p>
                  <button class="btn btn-ghost btn-sm btn-wide" type="button" data-action="open-interrogation" data-suspect="${esc(s.id)}">${icon("chat", 14)} Interrogate</button>
                </article>`
              )
              .join("")}
          </div>
        </section>
      </div>

      <aside>
        <section class="panel">
          <div class="panel-head"><div><p class="panel-label">Investigation status</p><h2 style="font-size:1.2rem">Your progress</h2></div></div>
          <div class="progress-list">
            <div class="progress-row"><span>Questions left</span><b>${esc(r.questionsLeft)} / ${esc(r.maxQuestions)}</b></div>
            <div class="progress-row"><span>Hints left</span><b>${esc(r.hintsLeft)} / ${esc(r.hintsAllowed)}</b></div>
            <div class="progress-row"><span>Suspects interviewed</span><b>${esc(interviewed)} / ${esc(c.suspects.length)}</b></div>
            <div class="progress-row"><span>Clues reviewed</span><b>${esc(MM.state.reviewed.size)} / ${esc(c.clues.length)}</b></div>
            <div class="progress-row"><span>Evidence chain</span><b>${esc(c.clues.length)} exhibits</b></div>
          </div>
          <div style="margin-top:16px">${hintPanel}</div>
        </section>

        ${
          guidance.length
            ? `<section class="panel">
                <div class="panel-head"><div><p class="panel-label">${icon("notebook", 12)} Guided checklist</p><h2 style="font-size:1.2rem">How to work this case.</h2></div></div>
                <ol class="guidance-list">${guidance.map((step) => `<li><span>${esc(step)}</span></li>`).join("")}</ol>
              </section>`
            : `<section class="panel panel-flat">
                <p class="panel-label">${icon("lock", 12)} No help here</p>
                <p class="muted" style="font-size:.84rem;margin:0">This level gives you almost no help. Use the timeline, suspect stories, and clues to solve it yourself.</p>
              </section>`
        }

        <section class="panel">
          <p class="panel-label">${icon("notebook", 12)} Detective notes</p>
          <p class="muted" style="font-size:.78rem;margin:0 0 10px">Private notes are saved locally for this case.</p>
          <textarea id="case-notes" class="notes-input" rows="5" maxlength="5000" placeholder="Write observations, contradictions, timelines...">${esc(MM.loadNotes(c.id))}</textarea>
          <div style="display:flex;justify-content:flex-end;margin-top:10px"><button class="btn btn-ghost btn-sm" type="button" data-action="save-notes">${icon("check", 14)} Save notes</button></div>
        </section>

        <section class="panel panel-flat">
          <p class="panel-label">${icon("shield", 12)} Fair case promise</p>
          <p class="muted" style="font-size:.8rem;margin:0 0 8px">The killer was chosen before you started. Every real clue points to the same person, and fake clues have simple explanations.</p>
          <p class="mono" style="font-size:.56rem;letter-spacing:.1em;text-transform:uppercase;color:var(--muted-2);margin:0">Source: ${esc(c.source === "gemini" ? "Gemini-assisted generation" : "Local case engine")}</p>
        </section>

        <section class="panel">
          <button class="btn btn-primary btn-wide" type="button" data-tab="accuse">${icon("gavel", 15)} Accuse a suspect</button>
          <p class="diff-note">After you accuse, the case is closed.</p>
        </section>
      </aside>
    </div>`;
  }

  function suspects(c) {
    const interviewed = new Set(
      Object.keys(MM.state.transcripts).filter((id) => (MM.state.transcripts[id] || []).length)
    );
    return `<section class="panel">
      <div class="panel-head">
        <div><p class="panel-label">${icon("users", 12)} Persons of interest</p><h2>${esc(c.suspects.length)} suspects. One of them is the killer.</h2><p>Do not trust every story. Mark the suspects who look suspicious.</p></div>
      </div>
      <div class="suspect-grid">
        ${c.suspects
          .map((s) => {
            const flagged = MM.state.flagged.has(s.id);
            const spoken = interviewed.has(s.id);
            return `<article class="suspect-card">
              <div class="suspect-top">${avatar(s)}<div><h3>${esc(s.name)}</h3><div class="role">${esc(s.role)}</div></div></div>
              <p class="personality">${esc(s.personality)}</p>
              <p class="relationship">${esc(s.relationshipToVictim)}</p>
              <div class="alibi-block"><span>Claims</span><p>${esc(s.publicAlibi)}</p></div>
              <p class="motive-block"><b>Possible motive:</b> ${esc(s.possibleMotive)}</p>
              <div class="suspect-actions">
                <button class="btn btn-ghost btn-sm" type="button" data-action="open-interrogation" data-suspect="${esc(s.id)}">
                  ${icon("chat", 14)} ${spoken ? "Continue interview" : "Interrogate"}
                </button>
                <button class="btn btn-ghost btn-sm flag-btn ${flagged ? "on" : ""}" type="button" data-action="flag-suspect" data-suspect="${esc(s.id)}" aria-pressed="${flagged}" aria-label="${flagged ? "Unflag" : "Flag"} ${esc(s.name)}" title="Flag this suspect">${icon("flag", 15)}</button>
              </div>
            </article>`;
          })
          .join("")}
      </div>
    </section>`;
  }

  function evidence(c) {
    const filter = MM.evidenceFilter || "all";
    const list = (c.clues || []).filter((clue) => {
      if (filter === "reviewed") return MM.state.reviewed.has(clue.id);
      if (filter === "new") return !MM.state.reviewed.has(clue.id);
      return true;
    });
    const cards = list
      .map((clue, index) => {
        const reviewed = MM.state.reviewed.has(clue.id);
        return `<article class="evidence-card ${reviewed ? "reviewed" : ""}">
          <div class="evidence-top">
            <span class="evidence-number">Exhibit ${String((c.clues.indexOf(clue) + 1)).padStart(2, "0")}</span>
            <label class="review-toggle ${reviewed ? "on" : ""}">
              <input type="checkbox" data-review-clue="${esc(clue.id)}" ${reviewed ? "checked" : ""}>
              ${reviewed ? "Reviewed" : "Mark reviewed"}
            </label>
          </div>
          <h3>${esc(clue.title)}</h3>
          <span class="evidence-location">${icon("pin", 11)} ${esc(clue.location)}</span>
          <p>${esc(clue.description)}</p>
        </article>`;
      })
      .join("");

    return `<section class="panel">
      <div class="panel-head">
        <div><p class="panel-label">${icon("evidence", 12)} Clues and evidence</p><h2>${esc(c.clues.length)} clues. Read them carefully.</h2><p>No clue is decorative. Some mean nothing alone and everything in combination.</p></div>
      </div>
      <div class="evidence-toolbar">
        <div class="filter-group" role="group" aria-label="Filter evidence">
          <button class="filter-btn ${filter === "all" ? "on" : ""}" type="button" data-filter="all">All ${esc(c.clues.length)}</button>
          <button class="filter-btn ${filter === "new" ? "on" : ""}" type="button" data-filter="new">Unreviewed</button>
          <button class="filter-btn ${filter === "reviewed" ? "on" : ""}" type="button" data-filter="reviewed">Reviewed ${esc(MM.state.reviewed.size)}</button>
        </div>
        <span class="chip" data-reviewed-chip>${icon("eye", 12)} ${esc(MM.state.reviewed.size)} of ${esc(c.clues.length)} reviewed</span>
      </div>
      ${list.length ? `<div class="evidence-grid">${cards}</div>` : `<div class="empty-state"><div class="icon-wrap">${icon("search", 22)}</div><h3>No exhibits in this filter</h3><p>Switch back to all evidence to keep working.</p></div>`}
    </section>`;
  }

  function chatMessages(suspect) {
    const messages = MM.state.transcripts[suspect.id] || [];
    if (!messages.length) {
      return `<div class="chat-empty">
        <div class="icon-wrap">${icon("chat", 24)}</div>
        <h4>${esc(suspect.name)} is ready to talk.</h4>
        <p>Ask about where they were, their link to the victim, or what they are hiding. Clear questions get better answers.</p>
      </div>`;
    }
    return messages
      .map((entry) => {
        const who = entry.role === "model" ? "suspect" : "detective";
        return `<div class="msg ${who}">
          <div class="bubble"><span class="meta">${who === "suspect" ? esc(suspect.name) : "Detective"}</span>${esc(entry.text)}</div>
        </div>`;
      })
      .join("");
  }

  function interrogation(c) {
    const active = suspectById(MM.state.suspectId) || c.suspects[0];
    const r = c.resources || {};
    const locked = r.questionsLeft <= 0;
    const chips = (c.suggestedQuestions || [])
      .map((q) => `<button class="question-chip" type="button" data-question="${esc(q)}">${esc(q)}</button>`)
      .join("");

    return `<div class="interrogation-layout">
      <aside class="suspect-list">
        <div class="suspect-list-head">${icon("users", 12)} Suspects · ${esc(c.suspects.length)}</div>
        <div class="suspect-list-scroll">
          ${c.suspects
            .map(
              (s) => `<button class="suspect-row ${active && active.id === s.id ? "on" : ""}" type="button" data-suspect-select="${esc(s.id)}" aria-pressed="${active && active.id === s.id}">
                ${avatar(s)}
                <span class="row-text"><strong>${esc(s.name)}</strong><span>${esc(s.role)}</span></span>
              </button>`
            )
            .join("")}
        </div>
      </aside>
      <section class="chat-panel">
        <div class="chat-head">
          ${active ? avatar(active) : ""}
          <div class="chat-head-text">
            <h3>${active ? esc(active.name) : "Select a suspect"}</h3>
            <p>${active ? `${esc(active.role)} · ${esc(active.residence || "Meridian Theatre")}` : "Choose someone to question"}</p>
          </div>
          <span class="engine-badge ${MM.state.health && MM.state.health.ai && MM.state.health.ai.configured ? "gemini" : ""}">${MM.state.health && MM.state.health.ai && MM.state.health.ai.configured ? "Gemini" : "Local"}</span>
        </div>
        <div class="chat-messages" id="chat-messages" aria-live="polite">
          ${active ? chatMessages(active) : `<div class="chat-empty"><div class="icon-wrap">${icon("search", 24)}</div><h4>Pick a suspect.</h4><p>Their file is on the left.</p></div>`}
          ${MM.state.chatTyping ? `<div class="msg suspect typing"><div class="bubble"><i></i><i></i><i></i></div></div>` : ""}
        </div>
        ${
          active
            ? locked
              ? `<div class="chat-locked">${icon("lock", 13)} No questions left. Review the evidence and make your accusation.</div>`
              : `<div class="chat-compose">
                  ${chips ? `<div class="question-chips">${chips}</div>` : ""}
                  <form class="chat-form" data-chat-form>
                    <label class="sr-only" for="question-input">Question for ${esc(active.name)}</label>
                    <textarea id="question-input" name="question" rows="1" maxlength="500" placeholder="Ask ${esc(active.name.split(" ")[0])} a direct question…" ${MM.state.busy ? "disabled" : ""}></textarea>
                    <button class="btn btn-primary" type="submit" ${MM.state.busy ? "disabled" : ""}>${icon("arrow", 15)} Ask</button>
                  </form>
                  <div class="chat-note"><span>${esc(r.questionsLeft)} questions left</span><span>Suspects answer in character</span></div>
                </div>`
            : ""
        }
      </section>
    </div>`;
  }

  function accusation(c) {
    const first = c.suspects[0];
    const selectedId = MM.state.accusedId || (first ? first.id : "");
    const motive = MM.state.motiveDraft || "";
    const reasoning = MM.state.reasoningDraft || "";
    const selectedClues = MM.state.accusedClues || new Set();
    return `<div class="accusation-wrap">
      <div class="accusation-intro">
        <p class="panel-label">${icon("gavel", 12)} Final accusation</p>
        <h2>Name the killer. Then prove it.</h2>
        <p>This closes the case. You must pick a suspect, give a motive, choose clues, and explain your reason. A right guess with weak proof will get a low score.</p>
      </div>
      <form data-accuse-form>
        <section class="panel">
          <div class="form-step">
            <div class="form-step-head"><span class="num">01</span><h3>Who killed ${esc(c.victim?.name)}?</h3><p>Pick one</p></div>
            <div class="suspect-choice-grid">
              ${c.suspects
                .map(
                  (s) => `<label class="suspect-choice">
                    <input type="radio" name="suspectId" value="${esc(s.id)}" ${selectedId === s.id ? "checked" : ""} required>
                    ${avatar(s)}
                    <span><strong>${esc(s.name)}</strong><span>${esc(s.role)}</span></span>
                    <span class="check">${icon("check", 12)}</span>
                  </label>`
                )
                .join("")}
            </div>
          </div>

          <div class="form-step">
            <div class="form-step-head"><span class="num">02</span><h3>What was the motive?</h3><p>Be clear</p></div>
            <div class="field">
              <label for="motive-input">Why did they do it?</label>
              <textarea id="motive-input" name="motive" maxlength="1200" placeholder="Do not just say they hated the victim. Explain the real reason." required>${esc(motive)}</textarea>
              <span class="hint">A clear motive can give you up to 20 points.</span>
            </div>
          </div>

          <div class="form-step">
            <div class="form-step-head"><span class="num">03</span><h3>Which clues support your answer?</h3><p>Pick all that fit</p></div>
            <div class="clue-choice-grid">
              ${c.clues
                .map(
                  (clue) => `<label class="clue-choice">
                    <input type="checkbox" name="clueIds" value="${esc(clue.id)}" ${selectedClues.has(clue.id) ? "checked" : ""}>
                    <span><strong>${esc(clue.title)}</strong><span>${esc(clue.location)}</span></span>
                  </label>`
                )
                .join("")}
            </div>
          </div>

          <div class="form-step">
            <div class="form-step-head"><span class="num">04</span><h3>Explain your thinking.</h3><p>Clue → chance → reason</p></div>
            <div class="field">
              <label for="reasoning-input">Your explanation</label>
              <textarea id="reasoning-input" name="reasoning" maxlength="4000" placeholder="Explain the timeline. Whose story breaks? Which clue puts the killer at the scene? Why are the others not guilty?" required>${esc(reasoning)}</textarea>
              <span class="hint">Use clues and the timeline, not just guessing. Up to 15 points.</span>
            </div>
          </div>

          <div class="accusation-submit">
            <p>After you submit, the case closes and the full answer is shown. You cannot accuse again.</p>
            <button class="btn btn-primary" type="submit" ${MM.state.busy ? "disabled" : ""}>${icon("gavel", 16)} ${MM.state.busy ? "Judging…" : "Submit accusation"}</button>
          </div>
        </section>
      </form>
    </div>`;
  }

  function scoreRing(score) {
    const radius = 66;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference * (1 - Math.max(0, Math.min(100, score)) / 100);
    return `<div class="score-ring">
      <svg viewBox="0 0 150 150" aria-hidden="true">
        <circle class="track" cx="75" cy="75" r="${radius}"/>
        <circle class="value" cx="75" cy="75" r="${radius}" stroke-dasharray="${circumference.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"/>
      </svg>
      <div class="score-text"><strong>${esc(score)}</strong><span>of 100</span></div>
    </div>`;
  }

  function breakdownCard(label, data, note) {
    const pct = Math.round((data.score / data.max) * 100);
    return `<div class="breakdown-card">
      <div class="label">${esc(label)}</div>
      <div class="value">${esc(data.score)} <small>/ ${esc(data.max)}</small></div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      <div class="sub">${esc(note)}</div>
    </div>`;
  }

  function verdict(c) {
    const result = MM.state.result || c.result;
    if (!result) {
      return `<div class="empty-state"><div class="icon-wrap">${icon("lock", 24)}</div><h3>The verdict is ready</h3><p>Make your accusation to close the case and see the full answer.</p><button class="btn btn-primary" style="margin-top:16px" type="button" data-tab="accuse">${icon("gavel", 15)} Accuse a suspect</button></div>`;
    }
    const b = result.breakdown || {};
    const solution = result.solution || {};
    const win = result.correct;
    return `<div class="accusation-wrap verdict-reveal">
      <div class="result-hero ${win ? "win victory-flash" : "loss defeat-flash"}">
        <div>
          <p class="result-kicker">${win ? "Case closed" : "Case closed · wrong person"}</p>
          <h2 class="result-title">${esc(result.verdict)}</h2>
          <p class="result-sub">${win ? `You accused ${esc(result.accused?.name)}. Your proof is strong.` : `You accused ${esc(result.accused?.name)}, but the clues point to someone else.`}</p>
          <div class="result-actions">
            <button class="btn btn-primary" type="button" data-action="new-case" data-difficulty="${esc(c.difficulty?.id)}">${icon("refresh", 15)} New ${esc(c.difficulty?.name)} case</button>
            <button class="btn btn-ghost" type="button" data-action="copy-verdict">${icon("copy", 15)} Copy case card</button>
            <button class="btn btn-ghost" type="button" data-go="#/levels">Change level</button>
            <button class="btn btn-ghost" type="button" data-go="#/">Home</button>
          </div>
        </div>
        <div class="result-score">
          ${scoreRing(result.score)}
          <div class="score-caption"><span class="mono" style="font-size:.56rem;letter-spacing:.14em;text-transform:uppercase;color:var(--muted-2)">Final score</span></div>
        </div>
      </div>

      <div class="breakdown-grid">
        ${breakdownCard("Suspect", b.suspect || { score: 0, max: 40 }, win ? "Correct killer identified." : "Wrong person accused.")}
        ${breakdownCard("Evidence", b.evidence || { score: 0, max: 25 }, `${b.evidence?.decisive ?? 0} decisive · ${b.evidence?.redHerrings ?? 0} red herrings · ${b.evidence?.neutral ?? 0} neutral`)}
        ${breakdownCard("Motive", b.motive || { score: 0, max: 20 }, b.motive?.feedback || "How precisely you named the pressure behind the murder.")}
        ${breakdownCard("Reasoning", b.reasoning || { score: 0, max: 15 }, b.reasoning?.feedback || "How logically the clues and timeline connect.")}
      </div>

      <div class="result-columns">
        <div>
          <section class="panel">
            <p class="panel-label">${icon("gavel", 12)} The full answer</p>
            <div class="killer-line killer-stamp">
              ${avatar(solution.killer || { id: "k", name: "?" })}
              <div><strong>${esc(solution.killer?.name)}</strong><span>${esc(solution.killer?.role)} · the killer</span></div>
            </div>
            <div class="solution-block">
              <h3>Motive</h3>
              <p>${esc(solution.motive)}</p>
            </div>
            <div class="solution-block">
              <h3>What really happened</h3>
              <p>${esc(solution.explanation)}</p>
            </div>
            <div class="solution-block">
              <h3>The clue chain</h3>
              <ol class="evidence-chain">
                ${(solution.evidenceChain || [])
                  .map((link, i) => `<li class="clue-link-pulse" style="--d:${i * 120}ms"><div><strong>${esc(link.title)}</strong><span>${esc(link.proves)}</span></div></li>`)
                  .join("")}
              </ol>
            </div>
          </section>

          <section class="panel">
            <p class="panel-label">${icon("alert", 12)} Why the fake clues were tricky</p>
            <ul class="red-herring-list">
              ${(solution.redHerrings || [])
                .map((entry) => `<li><strong>${esc(entry.title)}</strong><span>${esc(entry.explanation)}</span></li>`)
                .join("") || `<li><span>No red herrings in this case.</span></li>`}
            </ul>
            ${
              solution.accusedExplanation
                ? `<div class="solution-block" style="margin-top:18px"><h3>Why ${esc(result.accused?.name)} did not do it</h3><p>${esc(solution.accusedExplanation)}</p></div>`
                : ""
            }
          </section>
        </div>

        <aside>
          <section class="panel">
            <p class="panel-label">${icon("notebook", 12)} Case review</p>
            <ul class="feedback-list">
              ${(result.feedback || []).map((line) => `<li>${icon("check", 13)}<span>${esc(line)}</span></li>`).join("")}
            </ul>
            <div class="progress-list" style="margin-top:18px">
              <div class="progress-row"><span>Questions used</span><b>${esc(c.resources?.questionsUsed ?? 0)} / ${esc(c.resources?.maxQuestions ?? 0)}</b></div>
              <div class="progress-row"><span>Hints used</span><b>${esc(c.resources?.hintsUsed ?? 0)} / ${esc(c.resources?.hintsAllowed ?? 0)}</b></div>
              <div class="progress-row"><span>Clues reviewed</span><b>${esc(MM.state.reviewed.size)} / ${esc(c.clues.length)}</b></div>
              <div class="progress-row"><span>Scored by</span><b>${esc(result.engine === "gemini" ? "Gemini" : "Local rubric")}</b></div>
            </div>
          </section>

          <section class="panel panel-flat">
            <p class="panel-label">${icon("clock", 12)} Timeline</p>
            <ol class="timeline">
              ${(solution.timeline || c.timeline || []).map((entry) => `<li><time>${esc(entry.time)}</time><p>${esc(entry.event)}</p></li>`).join("")}
            </ol>
          </section>
        </aside>
      </div>
    </div>`;
  }

  function board(c) {
    const links = MM.loadBoard(c.id);
    const activeId = MM.state.boardSuspectId || (c.suspects[0] ? c.suspects[0].id : null);
    const activeSuspect = c.suspects.find((s) => s.id === activeId) || c.suspects[0];
    const contradictions = MM.contradictionHints(c);
    const linkedToActive = new Set((links[activeSuspect?.id] || []));
    const clueById = Object.fromEntries((c.clues || []).map((cl) => [cl.id, cl]));

    const suspectCards = c.suspects.map((s) => {
      const ids = Array.isArray(links[s.id]) ? links[s.id] : [];
      const linkedClues = ids.map((id) => clueById[id]).filter(Boolean);
      return `<button class="suspect-row ${activeSuspect && activeSuspect.id === s.id ? "on" : ""}" type="button" data-board-suspect="${esc(s.id)}" aria-pressed="${activeSuspect && activeSuspect.id === s.id}">
        ${avatar(s)}
        <span class="row-text"><strong>${esc(s.name)}</strong><span>${esc(ids.length)} linked clue${ids.length === 1 ? "" : "s"}</span></span>
      </button>
      <div class="board-links-mini">${linkedClues.length ? linkedClues.map((cl) => `<span class="chip">${esc(cl.title)}</span>`).join("") : `<span class="muted" style="font-size:.72rem">No clues linked yet</span>`}</div>`;
    }).join("");

    const evidenceRows = (c.clues || []).map((clue) => {
      const linked = linkedToActive.has(clue.id);
      return `<div class="board-evidence-row ${linked ? "linked" : ""}">
        <div><strong>${esc(clue.title)}</strong><span>${esc(clue.location)}</span></div>
        <button class="btn btn-ghost btn-sm" type="button" data-action="board-link" data-clue="${esc(clue.id)}" data-suspect="${esc(activeSuspect?.id || "")}" ${activeSuspect ? "" : "disabled"}>
          ${linked ? "Unlink" : "Link"}
        </button>
      </div>`;
    }).join("");

    return `<div class="case-grid">
      <div>
        <section class="panel">
          <div class="panel-head">
            <div><p class="panel-label">${icon("search", 12)} Investigation board</p><h2>Connect clues to suspects.</h2><p>This is your theory board. Link evidence to suspects to track your case. It does not accuse anyone.</p></div>
          </div>
          <div class="board-layout">
            <aside class="board-suspects">
              <div class="suspect-list-head">${icon("users", 12)} Suspects</div>
              <div class="board-suspect-list">${suspectCards}</div>
            </aside>
            <div class="board-evidence">
              <div class="suspect-list-head">${icon("evidence", 12)} Clues for ${esc(activeSuspect?.name || "suspect")}</div>
              <div class="board-evidence-list">${evidenceRows}</div>
            </div>
          </div>
        </section>

        <section class="panel">
          <div class="panel-head"><div><p class="panel-label">${icon("clock", 12)} Timeline reconstruction</p><h2>Rebuild the night.</h2><p>Compare public alibis with the known timeline. Write your own reconstruction in notes.</p></div></div>
          <ol class="timeline">${(c.timeline || []).map((entry) => `<li><time>${esc(entry.time)}</time><p>${esc(entry.event)}</p></li>`).join("")}</ol>
        </section>
      </div>
      <aside>
        <section class="panel">
          <p class="panel-label">${icon("alert", 12)} Contradiction hints</p>
          <p class="muted" style="font-size:.8rem;margin:0 0 10px">These hints are based on public case info only. They never reveal the killer.</p>
          <ul class="feedback-list">${contradictions.length ? contradictions.map((h) => `<li>${icon("search", 13)}<span><b>${esc(h.suspect)}:</b> ${esc(h.text.replace(h.suspect + "'s", "Their"))}</span></li>`).join("") : `<li>${icon("check", 13)}<span>No obvious public contradictions detected yet. Keep questioning suspects.</span></li>`}</ul>
        </section>
        <section class="panel">
          <p class="panel-label">${icon("notebook", 12)} Detective notebook</p>
          <p class="muted" style="font-size:.78rem;margin:0 0 10px">Your theory, contradictions, and timeline notes (saved locally).</p>
          <textarea id="case-notes" class="notes-input" rows="10" maxlength="5000" placeholder="Suspects:\n- \n\nContradictions:\n- \n\nEvidence links:\n- \n\nMy theory:\n- ">${esc(MM.loadNotes(c.id))}</textarea>
          <div style="display:flex;justify-content:flex-end;margin-top:10px"><button class="btn btn-ghost btn-sm" type="button" data-action="save-notes">${icon("check", 14)} Save notes</button></div>
        </section>
      </aside>
    </div>`;
  }

  MM.views.caseShell = function caseShell(c) {
    let content = "";
    switch (MM.state.tab) {
      case "suspects":
        content = suspects(c);
        break;
      case "evidence":
        content = evidence(c);
        break;
      case "board":
        content = board(c);
        break;
      case "interrogation":
        content = interrogation(c);
        break;
      case "accuse":
        content = accusation(c);
        break;
      case "verdict":
        content = verdict(c);
        break;
      case "briefing":
      default:
        content = briefing(c);
        break;
    }
    return `<div class="case-shell">
      ${topbar(c)}
      ${tabs(c)}
      <main class="case-main">${content}</main>
    </div>`;
  };

  MM.views.caseLoading = function caseLoading(c) {
    return `<div class="case-shell">${topbar(c)}<main class="case-main">${MM.views.loading({ eyebrow: `Case ${c.caseNumber}`, title: "Opening the file", copy: "Pulling the briefing, the evidence and the interview transcripts.", lines: ["Verifying case integrity", "Loading the briefing", "Restoring your progress", "Opening the file"] })}</main></div>`;
  };
})(window.MM);
