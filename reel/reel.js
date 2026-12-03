/* Samurairamen, the reel. Reads the same video list as the main site (../media/videos.js). */
(() => {
  "use strict";
  document.documentElement.classList.add("js");

  const $ = (s, r = document) => r.querySelector(s);
  const ROOT = "../";
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const short = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e5 ? Math.round(n / 1e3) + "K" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : String(n);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = matchMedia("(max-width: 700px), (orientation: portrait)");

  /* ---------------- what is on the reel ---------------- */
  const byId = Object.fromEntries((window.VIDEOS || []).map(v => [v.id, v]));
  const pick = (id, extra) => byId[id] ? { ...byId[id], ...extra } : null;
  const post = (id, extra) => {
    const v = byId[id]; if (!v) return null;
    const where = v.platform === "tiktok" ? "TikTok" : "Instagram";
    return { ...v, title: short(v.views) + " views", facts: [["Posted on", where], ["Likes", short(v.likes)]], link: "Watch on " + where, ...extra };
  };
  const groups = [
    { name: "start here", items: [window.INTRO ? { ...window.INTRO, title: "Meet Samurairamen", facts: [["Type", "Introduction"], ["Who", "Beauty, health and hair creator"]] } : null] },
    { name: "from the feed", items: [
        post("ti-7515866358144322846"), post("ti-7670939360329485598"),
        post("in-DfyKLDaqoeU", { title: "Split ends", facts: [["Posted on", "Instagram"], ["Topic", "Hair care"]] }) ] },
    { name: "health explainers", side: true, items: ["health-diet", "health-sleep", "health-minoxidil"].map(id => pick(id)) },
  ].map(g => ({ ...g, items: g.items.filter(Boolean) })).filter(g => g.items.length);
  const all = groups.flatMap(g => g.items);
  // the background swaps live in the headline on page two, in the order of its four windows
  const swaps = [
    pick("swap-cyberpunk-rooftop"),
    { id: "swap-paris", title: "Eiffel Tower at night", facts: [["Place", "Paris"], ["Made with", "Higgsfield"]], src: "media/swap-paris.mp4", poster: "media/swap-paris.jpg" },
    pick("swap-charles-bridge"), pick("swap-kimono-shrine"),
  ].filter(Boolean);

  /* ---------------- elements ---------------- */
  const body = document.body, player = $("#work"), lists = $("#lists"), frame = $("#frame"), vid = $("#vid");
  const bgA = $("#bgA"), bgB = $("#bgB"), title = $("#title"), facts = $("#facts"), more = $("#more"), tc = $("#tc");
  const gate = $("#gate"), soundBtn = $("#sound"), indexBtn = $("#indexBtn");
  const viewer = $("#viewer"), vFrame = $("#vFrame"), vv = $("#vv"), vSound = $("#vSound");

  let n = 0;
  lists.innerHTML = groups.map(g => `
    <div class="group${g.side ? " side" : ""}"><h2>${esc(g.name)}</h2><ol>${g.items.map((v, k) => `
      <li><button data-i="${n++}"><span class="n">[ ${String(k + 1).padStart(2, "0")} ]</span>${esc(v.title)}</button></li>`).join("")}
    </ol></div>`).join("") + `
    <p class="hint"><span class="for-mouse">Point at a title to play it.</span></p>
    <a class="index-cta br" href="#contact">Work with me</a>`;
  const rows = [...lists.querySelectorAll("button[data-i]")];

  /* ---------------- playing ---------------- */
  let cur = -1, entered = false, sound = false, flip = false, away = false;

  function play() {
    const p = vid.play();
    if (p) p.catch(() => {
      // Some browsers only start sound from a click. Play silently now; the next click brings the sound back.
      if (!vid.muted) { vid.muted = true; vid.play().catch(() => {}); }
    });
  }
  function setSound(on) {
    sound = on; vid.muted = vv.muted = !on;
    soundBtn.textContent = vSound.textContent = on ? "Mute" : "Unmute";
  }
  function show(i) {
    i = (i + all.length) % all.length;
    if (i === cur) return;
    cur = i;
    const v = all[i], poster = ROOT + v.poster;
    player.classList.toggle("is-wide", !!v.wide);
    rows.forEach(b => b.setAttribute("aria-current", String(+b.dataset.i === i)));

    const on = flip ? bgA : bgB, off = flip ? bgB : bgA; flip = !flip;
    on.style.backgroundImage = `url("${poster}")`; on.classList.add("on"); off.classList.remove("on");

    frame.style.backgroundImage = `url("${poster}")`;
    frame.classList.remove("wipe"); void frame.offsetWidth; frame.classList.add("wipe");
    vid.poster = poster; vid.src = ROOT + v.src; vid.muted = !sound;
    if (entered && !away) play();

    title.textContent = v.title;
    title.classList.remove("in"); void title.offsetWidth; title.classList.add("in");
    facts.innerHTML = (v.facts || []).map(f => `<dt class="br">${esc(f[0])}</dt><dd>${esc(f[1])}</dd>`).join("");
    if (v.url) { more.hidden = false; more.href = v.url; more.textContent = v.link || "Open"; } else more.hidden = true;
  }

  vid.addEventListener("ended", () => show(cur + 1));
  vid.addEventListener("play", () => body.classList.remove("is-paused"));
  vid.addEventListener("pause", () => body.classList.add("is-paused"));
  frame.addEventListener("click", () => { if (document.fullscreenElement) return; vid.paused ? play() : vid.pause(); });
  $("#back").addEventListener("click", () => { show(cur - 1); play(); });
  $("#next").addEventListener("click", () => { show(cur + 1); play(); });
  soundBtn.addEventListener("click", () => setSound(!sound));
  // sound that a browser held back returns on the next click anywhere
  document.addEventListener("pointerdown", e => { if (sound && vid.muted && e.target !== soundBtn) vid.muted = false; }, true);

  $("#full").addEventListener("click", () => {
    if (vid.requestFullscreen) vid.requestFullscreen().catch(() => {});
    else if (vid.webkitEnterFullscreen) vid.webkitEnterFullscreen();
  });
  document.addEventListener("fullscreenchange", () => { vid.controls = document.fullscreenElement === vid; });

  // pointing at a title plays it (mouse); a click or tap always does
  let hoverT = 0;
  lists.addEventListener("pointerover", e => {
    if (e.pointerType !== "mouse" || small.matches) return;
    const b = e.target.closest("button[data-i]"); if (!b) return;
    clearTimeout(hoverT); hoverT = setTimeout(() => show(+b.dataset.i), 90);
  });
  lists.addEventListener("pointerleave", () => clearTimeout(hoverT));
  lists.addEventListener("click", e => {
    const b = e.target.closest("button[data-i]");
    if (b) { clearTimeout(hoverT); show(+b.dataset.i); play(); if (body.classList.contains("index-open")) scrollTo(0, 0); }
    if (b || e.target.closest(".index-cta")) setIndex(false);
  });

  // timecode, like a camera's
  const two = x => String(x).padStart(2, "0");
  setInterval(() => {
    const t = vid.currentTime || 0;
    tc.textContent = `${two(Math.floor(t / 3600))}:${two(Math.floor(t / 60) % 60)}:${two(Math.floor(t) % 60)}:${two(Math.floor(t * 30) % 30)}`;
  }, 66);

  // the video stops when it is scrolled away and picks up again when it is back
  new IntersectionObserver(([e]) => {
    if (!entered) return;
    if (e.intersectionRatio < .3 && !vid.paused) { away = true; vid.pause(); }
    else if (e.intersectionRatio >= .3 && away) { away = false; play(); }
  }, { threshold: [0, .3, 1] }).observe(player);

  addEventListener("keydown", e => {
    if (!entered || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!viewer.hidden) {
      if (e.key === "Escape") closeSwap();
      else if (e.key === "ArrowRight") showSwap(sw + 1);
      else if (e.key === "ArrowLeft") showSwap(sw - 1);
      else if (e.key === "m" || e.key === "M") setSound(!sound);
      return;
    }
    if (e.key === "ArrowRight") { show(cur + 1); if (!away) play(); }
    else if (e.key === "ArrowLeft") { show(cur - 1); if (!away) play(); }
    else if (e.key === "m" || e.key === "M") setSound(!sound);
    else if (e.key === "Escape") setIndex(false);
  });

  /* ---------------- the index (phones) ---------------- */
  function setIndex(open) {
    body.classList.toggle("index-open", open);
    indexBtn.textContent = open ? "Close" : "Index";
    indexBtn.setAttribute("aria-expanded", String(open));
  }
  indexBtn.addEventListener("click", () => setIndex(!body.classList.contains("index-open")));
  small.addEventListener("change", () => { setIndex(false); runWins(); });

  /* ---------------- the gate and the opening ---------------- */
  const wait = ms => new Promise(r => setTimeout(r, ms));
  // an animation, or its length plus a little if the browser is not drawing frames
  const done = (anim, ms) => Promise.race([anim.finished.catch(() => {}), wait(ms + 400)]);
  const FOCUS = .68;            // how far down the first video my face is: the square opens on it

  // part one plays by itself in CSS; this only pins its end state
  setTimeout(() => gate.classList.add("settled"), 2700);

  async function enter(withSound) {
    if (entered) return;
    entered = true;
    setSound(withSound);
    play();                                  // inside the click, so sound is allowed
    gate.classList.add("settled", "leaving");
    frame.classList.remove("wipe");
    if (calm || !frame.animate) { body.classList.remove("is-gate"); gate.remove(); return; }

    // part two: the video pops in as a small square in the middle of the colour, holds, then opens into the player
    const r = frame.getBoundingClientRect();
    const s = Math.round(Math.min(innerWidth, innerHeight) * (innerWidth < 700 ? .42 : .3));
    const dx = innerWidth / 2 - (r.left + r.width / 2), dy = innerHeight / 2 - (r.top + r.height / 2);
    const sq = k => `inset(${(r.height - k) / 2}px ${(r.width - k) / 2}px)`;
    const at = `translate(${dx}px, ${dy}px)`, lift = `translateY(${(.5 - FOCUS) * r.height}px) scale(1.06)`;
    const hold = { duration: 1, fill: "forwards" };
    frame.style.zIndex = 70;
    vid.animate([{ transform: lift }, { transform: lift }], hold);
    frame.animate([{ transform: at, clipPath: sq(0) }, { transform: at, clipPath: sq(0) }], hold);
    await wait(260);                         // the words clear first
    await done(frame.animate([{ transform: at, clipPath: sq(0) }, { transform: at, clipPath: sq(s) }],
      { duration: 620, easing: "cubic-bezier(.16,1,.3,1)", fill: "forwards" }), 620);
    await wait(560);
    body.classList.remove("is-gate");
    gate.classList.add("open");
    const open = { duration: 1250, easing: "cubic-bezier(.77,0,.18,1)", fill: "forwards" };
    vid.animate([{ transform: lift }, { transform: "none" }], open);
    await done(frame.animate([{ transform: at, clipPath: sq(s) }, { transform: "none", clipPath: "inset(0px 0px)" }], open), 1250);

    frame.getAnimations().forEach(a => a.cancel());
    vid.getAnimations().forEach(a => a.cancel());
    frame.style.zIndex = "";
    gate.remove();
  }
  $("#enter").addEventListener("click", () => enter(true));
  $("#enterQuiet").addEventListener("click", () => enter(false));

  /* ---------------- below the player ---------------- */
  const onScroll = () => body.classList.toggle("on-field", player.getBoundingClientRect().bottom < 60);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  function count(el) {
    const to = +el.dataset.count, suf = el.dataset.suffix || "", dec = (el.dataset.count.split(".")[1] || "").length;
    const steps = 30; let k = 0;
    const t = setInterval(() => {
      k++;
      el.textContent = (to * (1 - Math.pow(1 - k / steps, 3))).toFixed(dec) + suf;
      if (k >= steps) clearInterval(t);
    }, 30);
  }
  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    seen.unobserve(e.target);
    e.target.classList.add("in");
    if (!calm) e.target.querySelectorAll("[data-count]").forEach(count);
  }), { threshold: .35 });
  document.querySelectorAll(".reveal").forEach(el => seen.observe(el));

  // the small videos set into the headline only run while the headline is on screen
  const wins = [...document.querySelectorAll(".win video")];
  let bigSeen = false;
  const runWins = () => wins.forEach(w => {
    if (bigSeen && viewer.hidden && !calm && w.offsetParent) w.play().catch(() => {}); else w.pause();
  });
  new IntersectionObserver(([e]) => { bigSeen = e.isIntersecting; runWins(); }).observe($(".big-wrap"));

  /* ---------------- page two: a background swap at full size ---------------- */
  let sw = 0, opener = null, wasPlaying = false;
  function showSwap(i) {
    sw = (i + swaps.length) % swaps.length;
    const v = swaps[sw], poster = ROOT + v.poster;
    $("#vBg").style.backgroundImage = vFrame.style.backgroundImage = `url("${poster}")`;
    vFrame.classList.remove("wipe"); void vFrame.offsetWidth; vFrame.classList.add("wipe");
    vv.poster = poster; vv.src = ROOT + v.src; vv.muted = !sound;
    const p = vv.play();
    if (p) p.catch(() => { if (!vv.muted) { vv.muted = true; vv.play().catch(() => {}); } });
    $("#vTitle").textContent = v.title;
    $("#vFacts").innerHTML = (v.facts || []).map(f => `<dt class="br">${esc(f[0])}</dt><dd>${esc(f[1])}</dd>`).join("");
  }
  function openSwap(i, from) {
    opener = from;
    wasPlaying = !vid.paused; vid.pause();
    viewer.hidden = false; body.classList.add("viewer-open");
    runWins();
    showSwap(i);
    $("#vClose").focus();
  }
  function closeSwap() {
    if (viewer.hidden) return;
    vv.pause(); vv.removeAttribute("src"); vv.load();
    viewer.hidden = true; body.classList.remove("viewer-open");
    runWins();
    if (wasPlaying && !away) play();
    if (opener) opener.focus();
    opener = null;
  }
  document.querySelectorAll(".win[data-swap]").forEach(b => b.addEventListener("click", () => {
    const i = swaps.findIndex(v => v.id === b.dataset.swap);
    if (i >= 0) openSwap(i, b);
  }));
  $("#vClose").addEventListener("click", closeSwap);
  $("#vBack").addEventListener("click", () => showSwap(sw - 1));
  $("#vNext").addEventListener("click", () => showSwap(sw + 1));
  vSound.addEventListener("click", () => setSound(!sound));
  vFrame.addEventListener("click", () => { vv.paused ? vv.play().catch(() => {}) : vv.pause(); });
  viewer.addEventListener("click", e => { if (e.target === viewer || e.target.id === "vBg") closeSwap(); });
  // the Tab key stays inside the viewer while it is open
  viewer.addEventListener("keydown", e => {
    if (e.key !== "Tab") return;
    const f = [...viewer.querySelectorAll("button")], first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  setSound(false);
  show(0);
})();
