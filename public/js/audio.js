/* Professional audio engine - Howler.js based, original synthesized assets. */
"use strict";

(function (MM) {
  const SFX = {
    intro: { src: "/audio/intro.wav", volume: 0.7 },
    caseOpen: { src: "/audio/case-open.wav", volume: 0.75 },
    caseLoading: { src: "/audio/case-loading.wav", volume: 0.45 },
    evidence: { src: "/audio/evidence.wav", volume: 0.65 },
    clueOpen: { src: "/audio/clue-open.wav", volume: 0.6 },
    interrogate: { src: "/audio/interrogate.wav", volume: 0.65 },
    button: { src: "/audio/button.wav", volume: 0.35 },
    correct: { src: "/audio/correct.wav", volume: 0.75 },
    incorrect: { src: "/audio/incorrect.wav", volume: 0.7 },
    reveal: { src: "/audio/reveal.wav", volume: 0.8 },
    victory: { src: "/audio/victory.wav", volume: 0.75 },
    defeat: { src: "/audio/defeat.wav", volume: 0.72 },
    message: { src: "/audio/button.wav", volume: 0.2 },
  };

  let unlocked = false;
  let bg = null;
  let bgWanted = false;
  let introPlayed = false;
  const cache = {};
  const lastPlay = {};

  function hasHowler() { return typeof Howl !== "undefined" && typeof Howler !== "undefined"; }

  function ensureUnlocked() {
    if (unlocked) return;
    unlocked = true;
    if (hasHowler()) {
      try { if (Howler.ctx && Howler.ctx.state === "suspended") Howler.ctx.resume(); } catch (_) {}
    }
    if (bgWanted) startBg(true);
    if (!MM.settings.muted && !introPlayed) {
      introPlayed = true;
      // slight delay so it doesn't clash with the click that unlocked
      setTimeout(() => { try { play("intro", { cooldown: 0 }); } catch (_) {} }, 250);
    }
  }

  ["pointerdown", "keydown", "touchstart"].forEach((evt) => {
    window.addEventListener(evt, ensureUnlocked, { passive: true });
  });

  function getHowl(name) {
    if (!hasHowler() || !SFX[name]) return null;
    if (cache[name]) return cache[name];
    const def = SFX[name];
    cache[name] = new Howl({
      src: [def.src],
      preload: true,
      volume: def.volume,
      html5: false,
    });
    return cache[name];
  }

  function effectiveSfxVolume() {
    const s = MM.settings || {};
    if (s.muted) return 0;
    return Math.max(0, Math.min(1, (s.masterVolume ?? 0.8) * (s.sfxVolume ?? 0.8)));
  }

  function effectiveMusicVolume() {
    const s = MM.settings || {};
    if (s.muted) return 0;
    return Math.max(0, Math.min(1, (s.masterVolume ?? 0.8) * (s.musicVolume ?? 0.35)));
  }

  function play(name, opts) {
    const s = MM.settings || {};
    if (s.muted) return;
    if (!unlocked) return; // no unexpected autoplay
    const h = getHowl(name);
    if (!h) return;
    const now = Date.now();
    const cooldown = (opts && opts.cooldown) || 80;
    if (lastPlay[name] && now - lastPlay[name] < cooldown) return;
    lastPlay[name] = now;
    // prevent awkward overlaps
    if (name === "caseOpen") stopSfx("caseLoading", 250);
    if (name === "victory" || name === "defeat") { stopSfx("reveal", 400); stopBg(500); }
    try {
      const id = h.play();
      const base = (SFX[name] && SFX[name].volume) || 0.5;
      const vol = Math.max(0, Math.min(1, base * effectiveSfxVolume()));
      h.volume(vol, id);
      if (opts && opts.rate) h.rate(opts.rate, id);
    } catch (_) {}
  }

  function stopSfx(name, fadeMs) {
    const h = cache[name];
    if (!h) return;
    try {
      if (fadeMs) {
        h.fade(h.volume(), 0, fadeMs);
        setTimeout(() => { try { h.stop(); } catch (_) {} }, fadeMs + 30);
      } else h.stop();
    } catch (_) {}
  }

  function ensureBg() {
    if (bg || !hasHowler()) return bg;
    bg = new Howl({
      src: ["/audio/bg-music.wav"],
      loop: true,
      volume: 0,
      html5: true,
      preload: true,
    });
    return bg;
  }

  function startBg(fade) {
    bgWanted = true;
    const s = MM.settings || {};
    if (s.muted || !unlocked) return;
    const b = ensureBg(); if (!b) return;
    const target = effectiveMusicVolume();
    try {
      if (!b.playing()) {
        b.volume(0);
        b.play();
      }
      b.fade(b.volume(), target, fade === false ? 0 : 1200);
    } catch (_) {}
  }

  function stopBg(fadeMs) {
    bgWanted = false;
    if (!bg) return;
    try {
      const ms = fadeMs == null ? 800 : fadeMs;
      bg.fade(bg.volume(), 0, ms);
      setTimeout(() => { try { bg.pause(); } catch (_) {} }, ms + 40);
    } catch (_) {}
  }

  function stopAll() {
    stopBg(500);
    Object.keys(cache).forEach((k) => stopSfx(k, 200));
  }

  function applySettings() {
    MM.settings.sound = !MM.settings.muted;
    if (MM.settings.muted) {
      if (bg) { try { bg.fade(bg.volume(), 0, 300); setTimeout(() => { try { bg.pause(); } catch (_) {} }, 340); } catch (_) {} }
      return;
    }
    if (unlocked && !introPlayed) {
      introPlayed = true;
      setTimeout(() => { try { play("intro", { cooldown: 0 }); } catch (_) {} }, 200);
    }
    if (bgWanted) startBg(true);
    if (bg && bg.playing()) {
      try { bg.fade(bg.volume(), effectiveMusicVolume(), 400); } catch (_) {}
    }
  }

  MM.audio = {
    // legacy/simple
    click() { play("button", { cooldown: 50 }); },
    open() { play("caseOpen"); },
    success() { play("correct"); },
    danger() { play("incorrect"); },
    reveal() { play("reveal"); },
    message() { play("message", { cooldown: 120 }); },
    // new
    intro() { play("intro", { cooldown: 2000 }); },
    caseOpen() { play("caseOpen"); },
    caseLoading() { play("caseLoading", { cooldown: 1500 }); },
    evidence() { play("evidence", { cooldown: 200 }); },
    clueOpen() { play("clueOpen", { cooldown: 200 }); },
    interrogate() { play("interrogate", { cooldown: 400 }); },
    correct() { play("correct"); },
    incorrect() { play("incorrect"); },
    victory() { play("victory"); },
    defeat() { play("defeat"); },
    bgStart() { startBg(true); },
    bgStop() { stopBg(800); },
    stopAll() { stopAll(); },
    applySettings() { applySettings(); },
    unlock() { ensureUnlocked(); },
    get unlocked() { return unlocked; },
  };

  window.addEventListener("pagehide", () => { try { stopAll(); } catch (_) {} });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { try { if (bg && bg.playing()) bg.fade(bg.volume(), 0, 400); } catch (_) {} }
    else { try { if (bgWanted && !MM.settings.muted) startBg(true); } catch (_) {} }
  });

  // Sync initial settings
  applySettings();
})(window.MM);
