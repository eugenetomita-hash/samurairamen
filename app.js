(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const body = document.body;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canHover = matchMedia("(hover: hover)").matches;
  const wait = ms => new Promise(r => setTimeout(r, ms));

  const fmt = n => n == null ? "" :
    n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, "") + "M" :
    n >= 1e3 ? (n / 1e3).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, "") + "K" : String(n);
  const month = d => d ? new Date(+d.slice(0, 4), +d.slice(4, 6) - 1, 1)
    .toLocaleDateString("en-US", { month: "short", year: "numeric" }) : "";

  const ICON = {
    tiktok: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48z"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none"/></svg>'
  };
  ICON.intro = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>';
  const NAME = { tiktok: "TikTok", instagram: "Instagram", intro: "Intro" };

  /* ---------------- opening: counter, small square, open up ---------------- */
  const loader = $("#loader"), pct = $("#pct");
  const frame = $("#heroFrame"), heroVideo = $("#heroVideo");

  function heroReady() {
    return new Promise(res => {
      if (heroVideo.readyState >= 3) return res();
      heroVideo.addEventListener("canplaythrough", res, { once: true });
      heroVideo.addEventListener("error", res, { once: true });
      setTimeout(res, 6000);           // never hang on a slow connection
    });
  }

  async function countUp() {
    let shown = 0, done = false, last = performance.now();
    const ready = Promise.all([heroReady(), document.fonts ? document.fonts.ready : 0, wait(1400)])
      .then(() => { done = true; });
    while (shown < 100) {
      await wait(30);
      // catch up by real time, so a throttled background tab doesn't crawl
      const now = performance.now(), steps = Math.max(1, Math.round((now - last) / 30));
      last = now;
      const cap = done ? 100 : 92;
      for (let s = 0; s < steps && shown < cap; s++)
        shown = Math.min(cap, shown + Math.max(1, (cap - shown) * (done ? 0.22 : 0.06)));
      pct.textContent = Math.round(shown);
    }
    await ready;
  }

  function sq(w, h, s, r) {          // clip-path for a centred s×s square
    return `inset(${(h - s) / 2}px ${(w - s) / 2}px ${(h - s) / 2}px ${(w - s) / 2}px round ${r}px)`;
  }

  async function intro() {
    if (reduced) {
      heroVideo.play().catch(() => {});
      frame.style.clipPath = "none";
      loader.classList.add("gone");
      body.classList.remove("is-intro");
      body.classList.add("is-open");
      return;
    }
    await countUp();
    await wait(250);
    loader.classList.add("text-out");
    await wait(450);

    const { width: w, height: h } = frame.getBoundingClientRect();
    const s = Math.round(Math.min(w, h) * (w < 700 ? 0.4 : 0.26));
    const radius = parseFloat(getComputedStyle(frame).borderRadius) || 14;
    // The middle clip (Paris at night) has his face ~35% down the frame:
    // start the loop there and tilt the picture so the face sits in the square.
    const tilt = Math.round(h * 0.16);
    heroVideo.currentTime = 0;
    heroVideo.play().catch(() => {});

    heroVideo.animate(
      [{ transform: `translateY(${tilt}px) scale(1.06)` }, { transform: `translateY(${tilt}px) scale(1.06)` }],
      { duration: 1, fill: "forwards" });
    await frame.animate(
      [{ clipPath: sq(w, h, 0, 2) }, { clipPath: sq(w, h, s, 3) }],
      { duration: 650, easing: "cubic-bezier(.16,1,.3,1)", fill: "forwards" }).finished;
    await wait(650);

    const open = frame.animate(
      [{ clipPath: sq(w, h, s, 3) }, { clipPath: `inset(0px 0px 0px 0px round ${radius}px)` }],
      { duration: 1400, easing: "cubic-bezier(.77,0,.18,1)", fill: "forwards" });
    heroVideo.animate(
      [{ transform: `translateY(${tilt}px) scale(1.06)` }, { transform: "translateY(0) scale(1)" }],
      { duration: 1400, easing: "cubic-bezier(.77,0,.18,1)", fill: "forwards" });
    setTimeout(() => body.classList.add("is-open"), 950);
    await open.finished;

    frame.getAnimations().forEach(a => a.cancel());
    heroVideo.getAnimations().forEach(a => a.cancel());
    frame.style.clipPath = "none";
    loader.classList.add("gone");
    body.classList.remove("is-intro");
  }
  // start at the top so the opening plays every visit
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  window.scrollTo(0, 0);
  intro();

  /* ---------------- menu ---------------- */
  const menuBtn = $("#menuBtn");
  const setMenu = open => {
    body.classList.toggle("menu-open", open);
    menuBtn.setAttribute("aria-expanded", open);
    $("#menu").setAttribute("aria-hidden", !open);
  };
  menuBtn.addEventListener("click", () => setMenu(!body.classList.contains("menu-open")));
  $$("[data-close]").forEach(a => a.addEventListener("click", () => setMenu(false)));

  /* ---------------- intro paragraph inks in as you scroll ---------------- */
  const ink = $("#ink");
  ink.innerHTML = ink.textContent.trim().split(/\s+/).map(w => `<span class="w">${w}</span> `).join("");
  const words = $$(".w", ink);
  function inkOnScroll() {
    const r = ink.getBoundingClientRect(), vh = innerHeight;
    const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.25)));
    const n = Math.round(p * words.length);
    words.forEach((w, i) => w.classList.toggle("on", i < n));
  }
  addEventListener("scroll", inkOnScroll, { passive: true });
  addEventListener("resize", inkOnScroll);
  inkOnScroll();

  /* ---------------- stat counters ---------------- */
  const statIO = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    statIO.unobserve(e.target);
    const el = e.target, end = parseFloat(el.dataset.count), suf = el.dataset.suffix || "";
    const dec = String(el.dataset.count).includes(".") ? 1 : 0, t0 = performance.now(), dur = 1400;
    const step = t => {
      const k = Math.min(1, (t - t0) / dur), v = end * (1 - Math.pow(1 - k, 4));
      el.textContent = v.toFixed(dec) + suf;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }), { threshold: 0.6 });
  $$(".stat .num").forEach(n => statIO.observe(n));

  /* ---------------- video grid ---------------- */
  // Order comes from tools/make_media.py: the intro (once recorded) is the big card,
  // then the four most-watched TikToks beside it, then the split-ends talk.
  const items = [...(window.INTRO ? [window.INTRO] : []), ...(window.VIDEOS || [])];
  const grid = $("#grid");
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

  const cardHTML = (v, i) => {
    const isIntro = v.platform === "intro";
    return `
    <article class="card${isIntro ? " feature" : ""}" data-i="${i}" tabindex="0"
             aria-label="${isIntro ? "Intro video. Play" : `${NAME[v.platform]} video, ${fmt(v.views)} views. Play`}">
      <div class="card-media">
        <img src="${v.poster}" alt="">
        <video muted loop playsinline preload="none" data-src="${v.src}"></video>
        <div class="card-top"><span class="chip">${ICON[v.platform]}${NAME[v.platform]}</span></div>
        <span class="play-hint" aria-hidden="true">▶</span>
        <div class="card-bottom">${isIntro
          ? `<p class="views">Meet Samurairamen</p><p class="cap">Watch with sound</p>`
          : `<p class="views">${fmt(v.views)}<small>views</small></p>${v.caption ? `<p class="cap">${esc(v.caption)}</p>` : ""}`}
        </div>
      </div>
    </article>`;
  };
  // Holds the big slot until the intro video is recorded (raw/intro.* + make_media.py).
  const placeholderHTML = `
    <article class="card feature placeholder" aria-label="Intro video, coming soon">
      <div class="card-media">
        <div class="ph">
          <span class="ph-play" aria-hidden="true">▶</span>
          <p class="ph-title">Intro video</p>
          <p class="ph-sub">Coming soon</p>
        </div>
      </div>
    </article>`;
  const moreHTML = `
    <div class="more">
      <h3><span>More on</span><span class="outline">TikTok + Instagram</span></h3>
      <div class="more-foot">
        <p>957 posts and counting. The rest of the glow-up is on there.</p>
        <div class="more-links">
          <a class="pill pill-dark" href="https://www.tiktok.com/@samurairamen1" target="_blank" rel="noopener">TikTok <span class="arrow">↗</span></a>
          <a class="pill pill-red" href="https://www.instagram.com/samurairamen2/" target="_blank" rel="noopener">Instagram <span class="arrow">↗</span></a>
        </div>
      </div>
    </div>`;
  grid.innerHTML = (window.INTRO ? "" : placeholderHTML) + items.map(cardHTML).join("") + moreHTML;

  const cards = $$(".card[data-i]", grid);
  const startPreview = card => {
    const vid = $("video", card);
    if (!vid.src) vid.src = vid.dataset.src;
    vid.play().then(() => card.classList.add("playing")).catch(() => {});
  };
  const stopPreview = card => {
    const vid = $("video", card);
    card.classList.remove("playing");
    if (!vid.paused) vid.pause();
  };
  if (canHover) {
    cards.forEach(c => {
      c.addEventListener("mouseenter", () => startPreview(c));
      c.addEventListener("mouseleave", () => stopPreview(c));
    });
  } else {
    // phones: preview whichever cards are mostly on screen
    const io = new IntersectionObserver(es => es.forEach(e =>
      e.isIntersecting ? startPreview(e.target) : stopPreview(e.target)), { threshold: 0.75 });
    cards.forEach(c => io.observe(c));
  }

  /* ---------------- player ---------------- */
  const lb = $("#lightbox"), lbVideo = $("#lbVideo"), lbInfo = $("#lbInfo");
  let current = -1;
  const visible = () => cards.map(c => +c.dataset.i);

  function openVideo(i) {
    current = i;
    const v = items[i];
    cards.forEach(stopPreview);
    lbVideo.src = v.src;
    lbVideo.poster = v.poster;
    lbVideo.muted = false;
    lbVideo.play().catch(() => {});
    body.classList.add("lb-open");
    lb.setAttribute("aria-hidden", "false");
    if (v.platform === "intro") {
      lbInfo.innerHTML = `
        <span class="chip" style="justify-self:start">${ICON.intro}Intro</span>
        <p class="lb-views">Meet Samurairamen<small>Beauty, health and hair creator</small></p>
        <a class="pill pill-red" style="justify-self:start" href="#contact" data-lb-close>Work with me <span class="arrow">↗</span></a>`;
      return;
    }
    lbInfo.innerHTML = `
      <span class="chip" style="justify-self:start">${ICON[v.platform]}${NAME[v.platform]}</span>
      <p class="lb-views">${fmt(v.views)}<small>views</small></p>
      ${v.caption ? `<p class="lb-cap">${esc(v.caption)}</p>` : ""}
      <dl>
        ${v.likes != null ? `<dt>Likes</dt><dd>${fmt(v.likes)}</dd>` : ""}
        ${v.comments != null ? `<dt>Comments</dt><dd>${fmt(v.comments)}</dd>` : ""}
        <dt>Posted</dt><dd>${month(v.date)}</dd>
      </dl>
      <a class="pill pill-red" style="justify-self:start" href="${v.url}" target="_blank" rel="noopener">Open on ${NAME[v.platform]} <span class="arrow">↗</span></a>`;
    body.classList.add("lb-open");
    lb.setAttribute("aria-hidden", "false");
  }
  function closeVideo() {
    body.classList.remove("lb-open");
    lb.setAttribute("aria-hidden", "true");
    lbVideo.pause();
    lbVideo.removeAttribute("src");
    lbVideo.load();
    current = -1;
  }
  function step(d) {
    const list = visible(), at = list.indexOf(current);
    openVideo(list[(at + d + list.length) % list.length]);
  }
  cards.forEach(c => {
    c.addEventListener("click", () => openVideo(+c.dataset.i));
    c.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openVideo(+c.dataset.i); } });
  });
  $("#lbClose").addEventListener("click", closeVideo);
  lbInfo.addEventListener("click", e => { if (e.target.closest("[data-lb-close]")) closeVideo(); });
  $("#lbPrev").addEventListener("click", () => step(-1));
  $("#lbNext").addEventListener("click", () => step(1));
  lb.addEventListener("click", e => { if (e.target === lb || e.target.classList.contains("lb-body")) closeVideo(); });
  addEventListener("keydown", e => {
    if (e.key === "Escape") { if (current >= 0) closeVideo(); else setMenu(false); }
    if (current >= 0 && e.key === "ArrowRight") step(1);
    if (current >= 0 && e.key === "ArrowLeft") step(-1);
  });
})();
