// MOCK-UP, local only. The travel between the three worlds.
// Paris is the first world. Scrolling down opens the next one out of the one you are in; scrolling up goes back.
//   Paris -> the rooftop   a red line runs across the whole page; a wall of red threads grows from it, up and down,
//                          until it stands over all of Paris; then the line parts, the rooftop shows in the opening,
//                          and the wall goes out thread by thread as the opening reaches the page's edges.
//   the rooftop -> the shrine   a small square appears in the middle: the top of a stair of black square slabs, seen
//                          from straight above, each slab turned a little further than the one over it. The stair
//                          rises towards you, turning as it comes, until its top face (the shrine) fills the page.
// The way in is the tower's light (see "the way in" below): the page opens black, and a click lights Paris.
// The first notch of the wheel already shows the line or the square. Open a third of the way and it finishes by itself
// when the scrolling stops; less than that and it closes again after a moment.
// Each world is its own page in a frame, with its own look, pointer and song; this file only sends them to sleep, fades
// their songs into each other (on an iPhone it plays them itself, one at a time: see "one song at a time" below) and
// draws the two journeys. The worlds' side of it is the HOST object in each world.js.

const TOUCH = matchMedia("(hover: none) and (pointer: coarse)").matches;      // a phone or tablet: a finger travels, not a wheel
const SAY = TOUCH ? { next: "Swipe up to travel", back: "Swipe down to go back", more: "Keep swiping", hintNext: "Swipe up for the next world", key: "Swipe" }
  : { next: "Scroll to travel", back: "Scroll up to go back", more: "Keep scrolling", hintNext: "Scroll for the next world", key: "Scroll" };
const WORLDS = [
  { key: "paris", name: "Paris", src: "paris/index.html", cue: SAY.next, lights: "img/lights" },      // lights: the picture of what stands lit in the dark of the way in (the tower, the city's lamps), without its ending
  { key: "rooftop", name: "the rooftop", src: "rooftop/index.html", cue: SAY.next },
  { key: "shrine", name: "the shrine", src: "shrine/index.html", cue: SAY.back, up: true, lead: "sound/needle_quiet.mp3" },      // lead: heard before its song where this page plays the songs (the needle of its record player coming down)
];
const NAV = { numbers: 0, work: 1, about: 2 };          // where each word of the worlds' menus leads
const LAST = WORLDS.length - 1;
const frames = WORLDS.map((w) => document.getElementById(`w-${w.key}`));

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

/* ------------------------------------------------------------------ how the wheel travels */
const FEEL = {
  step: .002,        // of a journey per pixel of wheel: one notch of a mouse wheel is a fifth of the way
  commit: .34,       // open this far, and it finishes by itself once the scrolling stops
  hold: 380,         // ms without scrolling before it does
  back: 1300,        // ms before a journey that was only begun closes again
  speed: .85,        // journeys per second when it finishes (or closes) by itself
  menu: 1.15,        // and when a word of the menu sends you
  coast: 170,        // after arriving, the wheel has to rest this long (ms) before it can open the next world
  touch: 2.4,        // a finger's pixels count this many times a wheel's
};
const SWAP = .5;       // Paris -> rooftop: the wall stands over everything by now; behind it the rooftop takes Paris's place
const LETTERING = .88; // how far a world has to be open before its lettering shows

const start = Math.max(0, WORLDS.findIndex((w) => `#${w.key}` === location.hash));
const T = {
  want: start, at: start,         // where the scrolling has put you, and where the page is (it follows smoothly): 0 Paris, 1 rooftop, 2 shrine
  here: start,                    // the world you last arrived in
  dir: 1, goal: null, rate: FEEL.speed,
  lastInput: -1e9, lastWheel: -1e9, coasting: false, arrived: 0, moving: false, muted: false,
};
const linked = WORLDS.map(() => false), readyAt = WORLDS.map(() => 0);

const doc = (i) => { try { return frames[i].contentDocument; } catch (e) { return null; } };
const world = (i) => { try { return frames[i].contentWindow.__world || null; } catch (e) { return null; } };
const isReady = (i) => { const d = doc(i), W = world(i); return !!(d && d.body && d.body.classList.contains("ready") && W && W.HOST); };
// The middle of the worlds' picture on the page: the page's own middle, or, on a phone held upright, the middle of the
// band the worlds draw their picture in, high on the page (V in each world.js, which gives the band's two edges as
// --band-top and --band-bottom). The two journeys open from there.
function middle() {
  for (let i = 0; i < WORLDS.length; i++) {
    const d = linked[i] && doc(i); if (!d || !d.body.classList.contains("band")) continue;
    const st = d.documentElement.style, a = parseFloat(st.getPropertyValue("--band-top")), b = parseFloat(st.getPropertyValue("--band-bottom"));
    if (a >= 0 && b > a) return [innerWidth / 2, (a + b) / 2];
  }
  return [innerWidth / 2, innerHeight / 2];
}

/* ------------------------------------------------------------------ one song at a time, where songs cannot be faded */
/* His note, twice (2026-12-03): on the phone all three songs played together. An iPhone or iPad does not let a page set
   how loud a song is, so there the worlds' songs cannot be kept apart by loudness (each world.js tells the story under
   FADES). Where that is so (hosted), the worlds do not play their songs at all: this page plays them, all from ONE
   player, so two can never be heard together. The player is started by the tap on the way in; after that it may change
   song by itself (that is how such a device lets a page play one song after another: the same player, a new song). A
   song begins from its start again when its world is come back to. Which device: an iPhone or iPad is told by what it
   is (it cannot be tried: a loudness written to it reads back as written for a moment and is only then put back); any
   other browser by trying, and the try is read once more a moment later. ?nofade in the address forces it, for checking. */
const probe = document.createElement("audio"); probe.volume = .5;
let hosted = /[?&]nofade\b/.test(location.search) || /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) || probe.volume !== .5;
setTimeout(() => { if (!hosted && probe.volume !== .5) { hosted = true; WORLDS.forEach((_, i) => { if (linked[i]) world(i).HOST.hosted = true; }); } }, 400);
const song = new Audio(); song.loop = true; song.preload = "auto";
const SONG = { of: -1, want: -1, lead: false };      // of: the world whose song is in the player; want: the world to be heard now (-1: none), apply() says which; lead: the player holds that world's lead-in, the song comes after it
function playSong() {                   // puts the player where SONG.want says: when that changes, and at every click, tap or key
  if (!hosted || O.t0 == null || document.hidden) return;      // not before the way in has been clicked
  song.muted = T.muted;
  if (SONG.want < 0) { if (!song.paused) song.pause(); return; }
  const W = linked[SONG.want] ? world(SONG.want) : null, key = W && W.station ? W.station() : WORLDS[SONG.want].key;      // a world with a radio may be tuned to another world's song for as long as you stay in it
  const of = Math.max(0, WORLDS.findIndex((w) => w.key === key));
  if (SONG.of !== of) {
    SONG.of = of; SONG.lead = !!WORLDS[of].lead && of === SONG.want;      // the shrine's needle comes down first: in the shrine itself, not when Paris's radio is tuned to its song
    song.loop = !SONG.lead; song.src = new URL(SONG.lead ? WORLDS[of].lead : "sound/music_quiet.mp3", new URL(WORLDS[of].src, location.href)).href;
  }
  if (song.paused) song.play().catch(() => {});      // refused until a click or tap has started it once
}
song.addEventListener("ended", () => {      // only a lead-in ends (a song goes round): now the song itself, from the same player
  if (!SONG.lead) return;
  SONG.lead = false; song.loop = true; song.src = new URL("sound/music_quiet.mp3", new URL(WORLDS[SONG.of].src, location.href)).href;
  if (SONG.want >= 0 && !document.hidden) song.play().catch(() => {});
});
document.addEventListener("visibilitychange", () => { if (!hosted) return; if (document.hidden) song.pause(); else playSong(); });

/* ------------------------------------------------------------------ what this page adds inside each world */
// A small standing cue at the foot of the page, in the world's own lettering: a word and a line that keeps running the
// way the wheel should go. And the menu's words become ways to travel.
const CUE_CSS = `
.travel { position: absolute !important; left: 50%; bottom: 2.4vh; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: .75em;
  margin: 0; white-space: nowrap; pointer-events: none; opacity: 0; transition: opacity .6s ease; }
.travel.show { opacity: .95; }
.travel i { display: block; width: 1px; height: 2.6em; background: currentColor; transform-origin: 50% 0; animation: travel-run 1.9s cubic-bezier(.6, 0, .3, 1) infinite; }
.travel.up { flex-direction: column-reverse; }
.travel.up i { transform-origin: 50% 100%; }
@keyframes travel-run { 0% { transform: scaleY(0); opacity: 1; } 55% { transform: scaleY(1); opacity: 1; } 100% { transform: scaleY(1); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .travel i { animation: none; } }
/* a narrow window: the foot of the page is full of the world's own lettering, so the cue stands on the right edge, written downwards */
@media (max-width: 760px) {
  .travel { left: auto; right: 13px; bottom: 30vh; transform: none; }
  .travel span { writing-mode: vertical-rl; letter-spacing: .1em; }
  .travel i { height: 1.8em; }
}
.links > *, .cta { pointer-events: auto !important; cursor: var(--cursor-live, pointer) !important; }
/* the world's own "Loading" line would show through the way in's beams while it fades: here the way in says it */
.load:not(.failed) { display: none !important; }
/* a world that is still opening shows as a picture only: its lettering comes once it has (nearly) arrived */
body.ready .ui { transition: opacity .6s ease; }
body.ready.arriving .ui, body.arriving .focus { opacity: 0; transition: opacity .2s ease; }
/* on the rooftop the lettering is red on a sunlit floor: there the cue is one of that world's own key tags */
html[data-world="rooftop"] .travel span { padding: .3em .7em .22em; font-weight: 700; color: var(--live); border: 1.5px solid var(--live); background: rgba(var(--ink), .7);
  box-shadow: 0 0 .6em rgba(50, 215, 255, .45), inset 0 0 .5em rgba(50, 215, 255, .18); text-shadow: var(--live-glow); }
html[data-world="rooftop"] .travel i { background: var(--live); box-shadow: var(--live-glow); }
@media (max-width: 760px) { html[data-world="rooftop"] .travel span { padding: .7em .26em .7em .3em; } html[data-world="rooftop"] .travel { bottom: calc(max(14px, env(safe-area-inset-bottom)) + 100px); } }      /* on a phone the rooftop's four videos hang small at the picture's two edges and its list and record lie at the foot (his pick, 2026-12-04): the cue stands in the free strip between the lower right video and the record */
/* a phone held upright: each world's picture lies across the middle of the page as a band (V in the worlds' world.js,
   which also puts "band" on the body). There the right edge is the picture's, so the cue is one small line at the very
   foot of the page, written across again */
html body.band .travel { left: 50%; right: auto; bottom: max(10px, env(safe-area-inset-bottom)); transform: translateX(-50%); gap: .45em; }
html body.band .travel span { writing-mode: horizontal-tb; letter-spacing: inherit; }
html body.band .travel i { height: 1em; }
html[data-world="rooftop"] body.band .travel { bottom: max(10px, env(safe-area-inset-bottom)); }
html[data-world="rooftop"] body.band .travel span { padding: .3em .7em .22em; }
@media (max-height: 720px) { html body.band .travel i { display: none; } }      /* a shorter screen: the word alone, clear of the lettering over it */
`;
function link(i) {
  const w = frames[i].contentWindow, d = doc(i), W = world(i), me = WORLDS[i];
  W.HOST.asleep = i !== T.here; W.HOST.gain = i === T.here ? 1 : 0; W.HOST.entered = O.t0 != null;
  W.HOST.driven = typeof W.sound === "function";      // its song is faded, started and stopped from here (apply), every frame: a browser may slow the clock of a frame that is not on screen, and a song left to that clock would play on
  W.HOST.hosted = hosted;             // its song is played from here, from the one player (see "one song at a time")
  W.HOST.onMute = (m) => { T.muted = m; song.muted = m; WORLDS.forEach((_, j) => { if (j !== i && linked[j]) world(j).mute(m); }); };
  W.HOST.onTune = () => playSong();     // another station picked on a world's radio: where this page plays the songs, it changes the record
  if (T.muted) W.mute(true);
  w.addEventListener("wheel", onWheel, { passive: true, capture: true });
  w.addEventListener("keydown", onKey, true);
  for (const type of ["pointerdown", "keydown", "touchend", "click"]) w.addEventListener(type, gesture, true);      // on an iPhone a finger coming down does not count as a tap; its lifting does
  for (const type of ["touchstart", "touchmove"]) w.addEventListener(type, onTouch, { passive: true });

  const style = d.createElement("style"); style.textContent = CUE_CSS; d.head.append(style);
  const cue = d.createElement("p"); cue.className = `travel${me.up ? " up" : ""}`; cue.append(d.createElement("span"), d.createElement("i")); cue.firstChild.textContent = me.cue;
  (d.querySelector(".ui") || d.body).append(cue); me.cueEl = cue;
  // the second line of the world's own hints was "scroll to step closer": here the wheel travels
  const line = d.querySelector("#hint p:nth-child(2)");
  if (line) {
    const word = line.querySelector("span"), key = line.querySelector("kbd");
    if (word) { word.textContent = me.up ? "Go back" : "Next world"; if (key) key.textContent = SAY.key; } else line.textContent = me.up ? SAY.back : SAY.hintNext;
  }
  for (const el of d.querySelectorAll(".links > *")) {
    const to = NAV[el.textContent.trim().toLowerCase()]; if (to == null) continue;
    el.classList.toggle("on", to === i);
    el.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); go(to); });
  }
  if (i !== LAST) for (const el of d.querySelectorAll(".cta")) if (el.tagName !== "A") el.addEventListener("click", (e) => { e.stopPropagation(); go(LAST); });      // "Work with me" leads to the shrine, where the address is
  linked[i] = true; readyAt[i] = performance.now();
}
// A browser lets a page make sound only after a click, tap or key. One anywhere counts for every world.
function gesture() { if (O.t0 == null) return; WORLDS.forEach((_, i) => { if (linked[i]) world(i).startMusic(); }); playSong(); }      // not before the way in has been clicked

/* ------------------------------------------------------------------ input */
function push(dy, now) {
  if (!dy || O.on) return;
  const resting = Number.isInteger(T.want);
  if (resting && T.want !== T.here) return;               // the page is still catching up with an arrival
  let lo = resting ? T.want - 1 : Math.floor(T.want), hi = lo + (resting ? 2 : 1);
  lo = Math.max(lo, 0); hi = Math.min(hi, LAST);
  if (resting) { if (!linked[hi]) hi = T.want; if (!linked[lo]) lo = T.want; }      // a world that has not loaded yet cannot be opened
  if (resting && lo === hi) return;
  if (resting && !T.moving) { const W = world(T.here); if (W) W.leave(); }             // setting off: whatever was playing stops
  T.goal = null; T.dir = Math.sign(dy); T.lastInput = now;
  T.want = clamp(T.want + dy * FEEL.step, lo, hi);
  if (Number.isInteger(T.want)) T.coasting = true;        // arrived by scrolling: the wheel's own coasting must not open the next world
}
function onWheel(e) {
  if (O.on) return enter();                               // the page is still dark: the wheel opens it
  const now = performance.now(), gap = now - T.lastWheel; T.lastWheel = now;
  if (T.coasting) { if (gap < FEEL.coast || now - T.arrived < 350) return; T.coasting = false; }
  const W = world(T.here);
  if (T.want === T.here && W && W.S.open) return;         // a work video is up close on the rooftop: the wheel leaves it alone
  const dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1);
  push(clamp(dy, -160, 160), now);
}
let touchY = null;
function onTouch(e) {
  const t = e.touches[0]; if (!t) return;
  if (e.type === "touchstart") { touchY = t.clientY; T.coasting = false; return; }
  if (touchY == null) return;
  const dy = touchY - t.clientY; touchY = t.clientY;
  if (Math.abs(dy) > .5) push(clamp(dy * FEEL.touch, -160, 160), performance.now());
}
function go(n) {
  if (O.on) return;
  n = clamp(n, 0, LAST);
  if (!linked[n] || (n === T.here && Number.isInteger(T.want))) return;
  const W = world(T.here); if (W) W.leave();
  T.goal = n; T.rate = FEEL.menu; T.dir = Math.sign(n - T.want) || 1;
}
function onKey(e) {
  const d = e.key === "ArrowDown" || e.key === "PageDown" ? 1 : e.key === "ArrowUp" || e.key === "PageUp" ? -1 : 0;
  if (O.on) { if (d > 0) enter(); return; }
  if (!d) return;
  e.preventDefault(); go((T.goal != null ? T.goal : Math.round(T.want)) + d);
}
addEventListener("wheel", onWheel, { passive: true }); addEventListener("keydown", onKey);

// once the scrolling stops: finish the journey, or close it again
function settle(now, dt) {
  if (T.goal == null && !Number.isInteger(T.want)) {
    const k = Math.floor(T.want), fr = T.want - k, idle = now - T.lastInput;
    const far = T.dir > 0 ? fr >= FEEL.commit : fr <= 1 - FEEL.commit;      // open far enough, in the direction of travel
    if (far && idle > FEEL.hold) { T.goal = T.dir > 0 ? k + 1 : k; T.rate = FEEL.speed; }
    else if (!far && idle > FEEL.back) { T.goal = T.dir > 0 ? k : k + 1; T.rate = FEEL.speed; }
  }
  if (T.goal != null) {
    const d = T.goal - T.want, step = T.rate * dt;
    if (Math.abs(d) <= step) { T.want = T.goal; T.goal = null; } else T.want += Math.sign(d) * step;
  }
}
function arrive(n, now) {
  const from = T.here; T.here = n; T.arrived = now; T.coasting = true;
  history.replaceState(null, "", `#${WORLDS[n].key}`);
  try { frames[n].contentWindow.focus(); } catch (e) { /* not ready */ }      // keys go to the world on screen
  const d = doc(from), hint = d && d.getElementById("hint"); if (hint) hint.classList.add("gone");
}

/* ------------------------------------------------------------------ Paris -> the rooftop: the red wall */
// Drawn over both worlds. Threads: thin upright lines, a little closer together towards the top (a wall seen from
// below), each growing away from the line at its own pace, each with its own brightness, flicker and running pulses,
// red with patches of magenta and violet. Between them the wall's dark body, which is what hides Paris. The line is the
// opening's edge: one line while it is shut, two as it parts.
const WALL_FRAG = `precision highp float;
uniform vec2 uRes; uniform float uTime, uLine, uWall, uOpen, uPx, uMid;
float h1(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
float ease(float t) { t = clamp(t, 0., 1.); return t * t * (3. - 2. * t); }
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float far = 2. * max(uMid, 1. - uMid);                                // the line lies at the picture's middle (uMid, from the page's foot), which on a phone is above the page's: heights are taken against the farther edge, so the wall still reaches it
  float y = uv.y - uMid, ay = abs(y) / far, ax = abs(uv.x - .5);
  float gap = uOpen * .58;                                              // half the opening's height
  float outside = smoothstep(gap - .6 / uRes.y, gap + .6 / uRes.y, ay); // 1 on the wall, 0 in the opening
  // the threads
  float lean = 1. + .14 * y, x = (uv.x - .5) * lean + .5;
  float N = floor(uRes.x / (9. * uPx));
  float id = floor(x * N), fx = (fract(x * N) - .5) / N * uRes.x / lean / uPx;      // px from the thread's middle
  float r1 = h1(id), r2 = h1(id + 31.7), r3 = h1(id + 77.1);
  float grown = ease((uWall - r2 * .38) / .62), reach = .62 * grown;    // how far from the line this thread has grown
  float body = step(ay, reach) * step(.0005, grown);
  float tip = body * exp(-(reach - ay) * 46.) * (1. - step(.999, uWall));
  float alive = step(uOpen * 1.15 - .1, r3);                            // as the wall opens its threads go out one by one
  float flick = .55 + .45 * sin(uTime * (1.2 + 4.2 * r1) + r3 * 40.);
  float lum = (.28 + .72 * r2) * mix(.16, 1., step(.13, r1)) * flick;   // a few threads stay dim
  float core = exp(-fx * fx / 1.1), halo = .22 * exp(-abs(fx) / 2.6);
  float run = y * (2.4 + 2.2 * r3) + uTime * (.18 + .5 * r1) * (r2 > .5 ? 1. : -1.) + r3 * 9.;
  float pulse = smoothstep(.93, 1., fract(run));
  float zone = vn(vec2(id / N * 6. + uTime * .03, y * 1.6 + 3.));
  vec3 tint = mix(vec3(1., .06, .15), vec3(.98, .1, .6), smoothstep(.5, .72, zone));
  tint = mix(tint, vec3(.4, .36, 1.), smoothstep(.74, .9, zone));
  vec3 thread = tint * (core + halo) * (lum + 1.3 * pulse + 2.2 * tip) * body * alive;
  thread += vec3(1., .8, .85) * step(.9989, h2(floor(gl_FragCoord.xy / (2.5 * uPx)) + floor(uTime * 11.) * 7.3)) * body * .9;      // sparks
  // the wall's dark body
  float front = .8 * ease((uWall - .1) / .9) + (vn(vec2(uv.x * 16., uTime * .5 + y * 2.)) - .5) * .05;
  float cover = smoothstep(front, front - .09, ay) * step(.001, uWall);
  float hazeA = cover * mix(.66, 1., smoothstep(.7, 1., uWall));
  vec3 haze = vec3(.05, .004, .014) + vec3(.05, 0., .012) * vn(vec2(x * N * .35, y * 4. + uTime * .2));
  // the line: the opening's edge
  float reachX = uLine * .53, inX = smoothstep(reachX, reachX - .012, ax);
  float d = (ay - gap) * far * uRes.y / uPx;                                  // px from the edge
  float line = (exp(-d * d / 1.6) + .45 * exp(-abs(d) / 9.) + .16 * exp(-abs(d) / 46.)) * inX;
  float head = (1. - step(.999, uLine)) * exp(-abs(ax - reachX) * 70.) * exp(-abs(d) / 5.) * 1.6;      // the bright point that draws it
  vec3 lineC = mix(vec3(1., .1, .2), vec3(1., .9, .88), exp(-d * d / 1.2)) * (line + head);
  float end = 1. - smoothstep(.9, 1., uOpen);                           // the last light dies as the opening passes the page's edges
  gl_FragColor = vec4(haze * hazeA * outside + thread * outside + lineC * end, hazeA * outside);
}`;
// a canvas that one fragment shader paints from corner to corner (uRes: its size in device pixels; uPx: device pixels per CSS pixel)
function painter(canvas, frag, names) {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }")); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(["uRes", "uPx", ...names].map((n) => [n, gl.getUniformLocation(pr, n)]));
  const P = { gl, U, px: 1,
    fit() {             // the canvas at the window's size; call before setting uniforms
      const px = P.px = Math.min(devicePixelRatio, 1.5), w = Math.round(innerWidth * px), h = Math.round(innerHeight * px);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
      gl.uniform2f(U.uRes, w, h); gl.uniform1f(U.uPx, px);
    },
    paint() { gl.drawArrays(gl.TRIANGLES, 0, 3); },
  };
  return P;
}
function makeWall(canvas) {
  const P = painter(canvas, WALL_FRAG, ["uTime", "uLine", "uWall", "uOpen", "uMid"]);
  let shown = false;
  return {
    draw(f, time) {
      if (!P) return;
      if (f < 0) { if (shown) { canvas.style.display = "none"; shown = false; } return; }
      if (!shown) { canvas.style.display = "block"; shown = true; }
      const { gl, U } = P; P.fit();
      gl.uniform1f(U.uTime, time % 600); gl.uniform1f(U.uMid, 1 - middle()[1] / innerHeight);
      gl.uniform1f(U.uLine, smooth(f / .1)); gl.uniform1f(U.uWall, clamp((f - .05) / .4)); gl.uniform1f(U.uOpen, smooth((f - SWAP) / (1 - SWAP)));
      P.paint();
    },
  };
}

/* ------------------------------------------------------------------ the rooftop -> the shrine: the twisting stair */
// Seen from straight above: square slabs, each larger than the one on it and turned a little further. The top slab's
// face is the shrine itself (its frame, made small and turned with the slab); the canvas draws the slabs under it and
// leaves that face open. As the stair rises towards you everything grows, the nearest (the top) fastest, so in the end
// the lower slabs fall behind it and the shrine is the whole page, upright.
const STAIR = {
  steps: 13, wider: .2,          // slabs under the top one; each this much wider than the top, per step
  depth: .011,                   // how much smaller a step down looks, per step, at the start (it grows as the stair comes near)
  start: .052, end: 1.16,        // the top's half-width: of the page's shorter side at first, of half its longer side at the end
  turn: .7, twist: .131,         // radians: how far the top is turned at first; how far each slab is turned past the one over it (7.5 degrees)
  rim: .03,                      // the top slab's own edge round the shrine
  edge: "#ff6b2e",               // the shrine's vermilion, on the opening's edge
};
function makeStair(canvas) {
  const g = canvas.getContext("2d");
  let shown = false;
  const slab = (cx, cy, r, th, i, n, blur) => {
    const l = 10.5 - 6.5 * (i / n), lx = Math.cos(-2.2 - th), ly = Math.sin(-2.2 - th);      // the light comes from the upper left of the page
    const shade = g.createLinearGradient(lx * r, ly * r, -lx * r, -ly * r);
    shade.addColorStop(0, `hsl(250 7% ${l + 3.5}%)`); shade.addColorStop(1, `hsl(250 9% ${Math.max(1.5, l - 2.5)}%)`);
    g.save(); g.translate(cx, cy); g.rotate(th);
    g.shadowColor = "rgba(0, 0, 0, .62)"; g.shadowBlur = blur; g.fillStyle = shade; g.fillRect(-r, -r, 2 * r, 2 * r);
    g.shadowColor = "transparent"; g.lineWidth = 1;
    g.strokeStyle = "rgba(255, 255, 255, .075)"; g.strokeRect(-r + .5, -r + .5, 2 * r - 1, 2 * r - 1);            // its edge catching the light
    g.strokeStyle = "rgba(255, 255, 255, .03)"; g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.moveTo(0, -r); g.lineTo(0, r); g.stroke();   // the seams between its four stones
    g.restore();
  };
  return {
    // draws the stair f of the way up; returns how the shrine's frame has to sit to be its top face
    draw(f) {
      if (f < 0) { if (shown) { canvas.style.display = "none"; shown = false; } return null; }
      if (!shown) { canvas.style.display = "block"; shown = true; }
      const W = innerWidth, H = innerHeight, px = Math.min(devicePixelRatio, 1.5), M = Math.min(W, H), [cx, cy] = middle();      // it stands on the picture's middle
      if (canvas.width !== Math.round(W * px) || canvas.height !== Math.round(H * px)) { canvas.width = Math.round(W * px); canvas.height = Math.round(H * px); }
      g.setTransform(px, 0, 0, px, 0, 0); g.clearRect(0, 0, W, H);
      const r1 = M * STAIR.start, r2 = Math.max(cx, W - cx, cy, H - cy) * STAIR.end;      // at the end it reaches the page's farthest edge from there
      const r0 = r1 * Math.pow(r2 / r1, Math.pow(f, 1.3)) * (.25 + .75 * smooth(f / .05));          // the top's half-width: it comes nearer at a steady pace
      const th0 = -STAIR.turn * (1 - smooth(Math.pow(f, .85))), tw = STAIR.twist * smooth((f - .02) / .4), near = r0 / r1;
      const blur = Math.min(46, 6 + r0 * .16) * px;
      const rs = [r0];
      for (let i = 1; i <= STAIR.steps; i++) {
        const full = r0 * (1 + STAIR.wider * i) / (1 + i * STAIR.depth * near), out = smooth((f - (.03 + i * .028)) / .08);   // each slab slides out from under the one on it
        rs.push(rs[i - 1] + (full - rs[i - 1]) * out);
      }
      for (let i = STAIR.steps; i >= 0; i--) if (i === 0 || Math.abs(rs[i] - rs[i - 1]) > .3) slab(cx, cy, rs[i], th0 + i * tw, i, STAIR.steps, blur);
      // the top face stays open: the shrine shows there
      const rw = r0 * (1 - STAIR.rim);
      g.save(); g.translate(cx, cy); g.rotate(th0);
      g.globalCompositeOperation = "destination-out"; g.fillStyle = "#000"; g.fillRect(-rw, -rw, 2 * rw, 2 * rw);
      g.globalCompositeOperation = "source-over"; g.strokeStyle = STAIR.edge; g.lineWidth = 1.5; g.shadowColor = "rgba(255, 107, 46, .85)"; g.shadowBlur = 12 * px; g.strokeRect(-rw, -rw, 2 * rw, 2 * rw);
      g.restore();
      // the shrine's frame: its middle square made as small as the face, turned with it; past full size, only cut to it
      const s = Math.min(1, 2 * rw / M), hw = (rw + 1.5) / s;
      return { transform: `rotate(${th0.toFixed(4)}rad) scale(${s.toFixed(4)})`, origin: `${cx.toFixed(1)}px ${cy.toFixed(1)}px`,
        clip: `inset(${Math.max(0, cy - hw).toFixed(1)}px ${Math.max(0, W - cx - hw).toFixed(1)}px ${Math.max(0, H - cy - hw).toFixed(1)}px ${Math.max(0, cx - hw).toFixed(1)}px)` };
    },
  };
}
const wall = makeWall(document.getElementById("wall")), stair = makeStair(document.getElementById("stair"));

/* ------------------------------------------------------------------ the way in: the tower's light */
// The page opens black. From where the Eiffel Tower's lantern is in the picture its two rays turn slowly over the
// black: plain yellow light, which shows nothing of the place (his note, 2026-12-04: "I don't want the rays to show the
// background. Keep the rays like light, like yellow"). Once Paris has loaded, the tower itself and the city's lamps
// along the horizon stand lit in the dark (his pick from the mock-ups in ../entry-mockups: "Just have the Paris Tower
// and the city", and not his name): they are the picture's own lights and nothing else of it (../paris/img/lights.jpg,
// made by ../make_paris_lights.py), laid exactly where the world has the picture. A click (a key, the wheel, a swipe)
// opens each ray like a fan, with Paris in the opening, until the whole place is lit; the fans' edges come to rest on
// the two beams painted in the picture, pale as those are by then, and go out there. No song plays before that click:
// it is what starts it.
const OPEN = {
  turn: .4,            // radians a second the rays turn while the page waits (half a turn in about eight seconds)
  from: 2.0,           // where one ray points at first, clockwise from straight up: down and to the right
  soft: .02,           // how soft the opening's edge is, radians
  rest: 2.52,          // the opening ends with the rays' middle here: the fans' edges are then on the picture's own two beams
  time: 1.75,          // seconds the opening takes (a little longer when the rays have further to turn)
  lettering: .7,       // how far open before the world's lettering shows
  at: [.5, .13],       // where the light is, as a part of the page, until the world says (and in a world with no tower)
};
const LIGHT_FRAG = `precision highp float;
uniform vec2 uRes, uAt; uniform float uPx, uTime, uAng, uOpen, uSoft, uSee, uOut, uDim, uCool, uCity;
uniform sampler2D uMap; uniform mat3 uToMap; uniform vec4 uClip;
const float PI = 3.14159265;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
void main() {
  vec2 s = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uPx;              // CSS px from the page's top left corner
  vec2 p = s - uAt;                                                          // ... and from the lantern, y downwards
  float r = length(p), a = atan(p.x, -p.y);                                  // clockwise from straight up
  float d = abs(mod(a - uAng + PI * .5, PI) - PI * .5);                      // the angle to the nearer ray's middle line
  float e = abs(d - uOpen);                                                  // ... and to the nearer edge of its opening: while it is closed, that is the ray itself
  // a ray is yellow light: hot in its middle, a wide thin haze round it, dust adrift in it
  float core = exp(-e * e / .00017), body = exp(-e * e / .0018), haze = exp(-e * e / .0075);
  float reach = (.5 + .5 / (1. + r / 900.)) * smoothstep(2., 26., r);
  float drift = .8 + .2 * vn(vec2(a * 70., r * .005 - uTime * .22));
  vec3 warm = vec3(1., .96, .8) * core * .5 + vec3(1., .78, .27) * body * .8 + vec3(1., .62, .15) * haze * .3;
  vec3 pale = vec3(.82, .9, 1.) * (core * .5 + body * .4 + haze * .12);      // the colour of the two beams painted in the picture
  vec2 q = (p + vec2(uTime * 5., -uTime * 3.)) / 7.; vec2 id = floor(q);
  float n = h2(id);
  float mote = step(.95, n) * smoothstep(.17, .03, length(fract(q) - .15 - .7 * vec2(h2(id + 3.1), h2(id + 7.7)))) * (.55 + .45 * sin(uTime * (1. + 3. * n) + n * 40.));
  vec3 ray = (mix(warm, pale, uCool) * drift + vec3(1., .93, .76) * mote * (body * .5 + haze * .22) * (1. - uCool)) * reach * uDim;
  // the lantern itself
  float glow = 1.5 * exp(-r / 4.5) + .5 * exp(-r / 22.) + .12 * exp(-r / 70.);      // it dies out fully: away from it the page is pure black
  vec3 lamp = vec3(1., .84, .58) * glow * (.9 + .1 * sin(uTime * 2.6)) * uDim;
  // the dark: black, with the tower and the city's lamps standing lit in it. Inside the rays' opening it is gone
  float cover = (1. - (1. - smoothstep(uOpen - uSoft, uOpen + uSoft, d)) * uSee) * (1. - uOut);
  vec3 m = uToMap * vec3(s, 1.); vec2 uv = m.xy / m.z;
  vec2 in0 = step(vec2(0.), uv) * step(uv, vec2(1.)), in1 = step(uClip.xy, s) * step(s, uClip.zw);      // inside the picture, and inside what the world draws of it (a phone's band)
  vec3 city = texture2D(uMap, uv).rgb * uCity * in0.x * in0.y * in1.x * in1.y;
  vec3 light = ray + lamp;
  light += (h2(gl_FragCoord.xy + uTime) - .5) / 255. * min(1., (light.r + light.b) * 40.);      // no banding in the glow; the black stays black
  gl_FragColor = vec4(light + city * cover, cover);
}`;
// the 3 x 3 that takes a point of the page to its place (0..1 across, 0..1 down) in a picture whose four corners stand
// at quad on the page (top left, top right, bottom right, bottom left), written column by column for the shader
function toMap(quad) {
  const A = [], UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
  quad.forEach(([x, y], i) => { const [u, v] = UV[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); });
  for (let c = 0; c < 8; c++) {
    let piv = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
    if (Math.abs(A[piv][c]) < 1e-12) return null;
    [A[c], A[piv]] = [A[piv], A[c]];
    for (let r = 0; r < 8; r++) { if (r === c) continue; const f = A[r][c] / A[c][c]; if (f) for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k]; }
  }
  const h = A.map((row, i) => row[8] / row[i]);
  return new Float32Array([h[0], h[3], h[6], h[1], h[4], h[7], h[2], h[5], 1]);
}
const NOWHERE = new Float32Array([1, 0, 0, 0, 1, 0, 1e6, 1e6, 1]);      // no picture to lay: every point of the page falls outside it
function makeLight(canvas) {
  const P = painter(canvas, LIGHT_FRAG, ["uAt", "uTime", "uAng", "uOpen", "uSoft", "uSee", "uOut", "uDim", "uCool", "uCity", "uMap", "uToMap", "uClip"]);
  let first = true, mapped = false;
  const filters = (gl, min) => {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  if (P) {                                  // until the lights' picture is there: one black dot
    const { gl } = P; gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0])); filters(gl, gl.LINEAR);
    gl.uniform1i(P.U.uMap, 0);
  }
  return {
    get mapped() { return mapped; },
    wide() { return !!P && innerWidth * Math.min(devicePixelRatio, 1.5) > 2100 && P.gl.getParameter(P.gl.MAX_TEXTURE_SIZE) >= 4096; },      // a screen the larger picture is for
    map(url) {                              // what stands lit in the dark. Its sides are powers of two, so it has smaller copies of itself and does not sparkle when drawn small (a phone)
      if (!P) return;
      const im = new Image();
      im.onload = () => {
        const { gl } = P; if (gl.isContextLost()) return;
        const old = gl.getParameter(gl.TEXTURE_BINDING_2D);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); filters(gl, gl.LINEAR_MIPMAP_LINEAR);
        if (old) gl.deleteTexture(old);
        mapped = true;
      };
      im.src = url;
    },
    draw(o, time) {
      if (!P) { canvas.style.opacity = 1 - o.out; return; }      // no shader: the black just fades
      const { gl, U } = P; P.fit();
      if (first) { canvas.style.background = "none"; first = false; }      // until now the canvas was simply black
      gl.uniform2f(U.uAt, o.x, o.y); gl.uniform1f(U.uTime, time % 600);
      gl.uniform1f(U.uAng, o.ang); gl.uniform1f(U.uOpen, o.half); gl.uniform1f(U.uSoft, OPEN.soft);
      gl.uniform1f(U.uSee, o.see); gl.uniform1f(U.uOut, o.out); gl.uniform1f(U.uDim, o.dim); gl.uniform1f(U.uCool, o.cool);
      const lay = o.quad && toMap(o.quad), c = o.clip;
      gl.uniform1f(U.uCity, lay ? o.city : 0); gl.uniformMatrix3fv(U.uToMap, false, lay || NOWHERE);
      gl.uniform4f(U.uClip, c ? c.x : 0, c ? c.y : 0, c ? c.x + c.w : innerWidth, c ? c.y + c.h : innerHeight);
      P.paint();
    },
    end() { canvas.style.display = "none"; if (P) { const lose = P.gl.getExtension("WEBGL_lose_context"); if (lose) lose.loseContext(); } },
  };
}
const light = makeLight(document.getElementById("light"));
if (WORLDS[start].lights) light.map(new URL(`${WORLDS[start].lights}${light.wide() ? "_big" : ""}.jpg`, new URL(WORLDS[start].src, location.href)).href);
const gate = document.getElementById("gate"), gateWord = document.getElementById("gate-word"), plain = document.getElementById("plain");      // plain: the way round the worlds, there only while the gate is
const CALM = matchMedia("(prefers-reduced-motion: reduce)").matches;      // no turning, no fan: the black only fades
const O = { on: true, ready: false, asked: false, t0: null, a0: 0, a1: 0, time: OPEN.time, p: 0, ang: CALM ? Math.PI : OPEN.from, half: 0, see: 0, city: 0, x: null, y: null };      // half: half the angle each ray has opened by; see: how much the place shows in that opening; city: how lit the tower and the lamps are
gateWord.textContent = `Loading ${WORLDS[start].name}`;
function enter() {
  if (!O.on || O.t0 != null) return;
  if (!O.ready) { O.asked = true; return; }               // asked too early: it opens as soon as the world is there
  O.t0 = performance.now(); O.a0 = O.ang;
  let turn = (((OPEN.rest - O.ang) % Math.PI) + Math.PI) % Math.PI; if (turn < .5) turn += Math.PI;      // on to where the picture's own beams are
  O.a1 = O.ang + turn; O.time = CALM ? .7 : OPEN.time * (.8 + .35 * turn / Math.PI);
  gate.classList.add("gone"); plain.classList.add("gone");
  WORLDS.forEach((_, i) => { if (linked[i]) world(i).HOST.entered = true; });      // from now on the worlds may sound
  gesture();
}
gate.addEventListener("click", () => { enter(); gesture(); }); gate.addEventListener("touchmove", enter, { passive: true });
gate.addEventListener("touchend", gesture, { passive: true });      // a finger that slid a little has opened the way in by its sliding, which may not start sound: its lifting may
function openStep(now, dt) {
  const W = linked[start] ? world(start) : null;
  if (!O.ready && W && now - readyAt[start] > 400) {
    O.ready = true; gate.classList.add("ready"); gateWord.textContent = TOUCH ? "Tap to enter" : "Click to enter";
    if (O.asked) enter();
  }
  let x = innerWidth * OPEN.at[0], y = innerHeight * OPEN.at[1];
  if (W && W.beacon) [x, y] = W.beacon();                 // the lantern, where the world's camera has it right now
  O.x = O.x == null ? x : damp(O.x, x, 8, dt); O.y = O.y == null ? y : damp(O.y, y, 8, dt);
  const quad = W && W.farQuad ? W.farQuad() : null;       // and the picture the tower and the lamps are cut from
  O.city = damp(O.city, O.ready && quad && light.mapped ? 1 : 0, 1.4, dt);      // they come up out of the dark once the place is there
  let out = 0, dim = 1, cool = 0;
  if (O.t0 == null) { if (!CALM) O.ang += OPEN.turn * dt; }
  else {
    O.p = clamp((now - O.t0) / (O.time * 1000));
    if (CALM) out = O.p;
    else {
      const e = smooth(O.p / .88);                        // the fan is open at .88; the rest is its light going out
      O.ang = O.a0 + (O.a1 - O.a0) * e;
      O.half = Math.PI / 2 * Math.pow(e, 1.2); O.see = smooth(O.p / .08);
      out = smooth((O.p - .6) / .28); dim = 1 - smooth((O.p - .86) / .14); cool = smooth((O.p - .5) / .36);      // the rays pale as they near the picture's own beams
    }
  }
  light.draw({ x: O.x, y: O.y, ang: O.ang, half: O.half, see: O.see, out, dim, cool, city: O.city, quad, clip: W && W.V ? W.V : null }, now / 1000);
  if (O.p >= 1) {
    O.on = false; light.end(); gate.remove(); plain.remove(); T.arrived = now;
    try { frames[start].contentWindow.focus(); } catch (e) { /* not ready */ }
  }
}

/* ------------------------------------------------------------------ every frame */
const shownAs = WORLDS.map(() => ({ vis: null, tf: null, clip: null, org: null }));
function setFrame(i, vis, tf = "", clip = "", org = "") {
  const f = frames[i], was = shownAs[i];
  if (was.vis !== vis) { f.style.visibility = vis ? "visible" : "hidden"; was.vis = vis; }
  if (was.tf !== tf) { f.style.transform = tf; was.tf = tf; }
  if (was.clip !== clip) { f.style.clipPath = clip; was.clip = clip; }
  if (was.org !== org) { f.style.transformOrigin = org; was.org = org; }      // what it is made small and turned about: the picture's middle
}
function apply(now, dt) {
  const k = Math.min(Math.floor(T.at), LAST - 1), f = T.at - k, moving = f > 0 && f < 1;      // journey k (from world k to k + 1), f of the way
  const rest = moving ? -1 : Math.round(T.at);
  T.moving = moving;
  wall.draw(moving && k === 0 ? f : -1, now / 1000);
  const face = moving && k === 1 ? stair.draw(f) : stair.draw(-1);
  let heard = -1;                       // the world whose song is to be heard now
  WORLDS.forEach((me, i) => {
    let vis = false, awake = false, gain = 0, walk = 0, tf = "", clip = "", org = "";
    if (!moving) { vis = awake = i === rest; gain = vis ? 1 : 0; }
    else if (i === k) {                 // the world being left: its camera steps in as the next one opens
      vis = k === 0 ? f < SWAP : true; awake = k === 0 ? f < SWAP + .03 : true;
      gain = 1 - smooth((f - .08) / .7); walk = .9 * smooth(f);
    } else if (i === k + 1) {           // the world being opened
      vis = k === 0 ? f >= SWAP : true; awake = k === 0 ? f > .12 : true;
      gain = smooth((f - .25) / .7);
      if (face) { tf = face.transform; clip = face.clip; org = face.origin; }
    }
    const arriving = (moving && i === k + 1 && f < LETTERING) || (O.on && i === start && O.p < OPEN.lettering);
    if (linked[i] && now - readyAt[i] < 900) awake = true;      // a world draws for a moment as soon as it has loaded, so opening it later is instant
    setFrame(i, vis, tf, clip, org);
    if (!linked[i]) return;
    const W = world(i);
    W.HOST.asleep = !awake; W.HOST.gain = gain; W.S.walk = walk;
    if (awake && gain >= .5 && !W.S.open) heard = i;      // not under one of the rooftop's work videos either: where songs cannot be faded, it cannot be turned down there
    if (W.HOST.driven) W.sound(dt);
    if (hosted && W.music) { if (!W.music.muted) W.music.muted = true; if (!W.music.paused) W.music.pause(); }      // the worlds' own players stay silent, whatever happens (an older copy of a world, still held by the phone, would start its own)
    if (me.arriving !== arriving) { me.arriving = arriving; doc(i).body.classList.toggle("arriving", arriving); }
    // the cue: at rest in a world, after a moment; and "keep scrolling" while a journey has only been begun
    const begun = moving && i === k && T.dir > 0 && T.goal == null && f < .5;
    const resting = !moving && !O.on && i === rest && now - Math.max(T.arrived, readyAt[i]) > 1500 && !W.S.playing && !W.S.open;
    const text = begun ? SAY.more : me.cue;
    if (me.cueEl.firstChild.textContent !== text && (begun || resting)) me.cueEl.firstChild.textContent = text;
    me.cueEl.classList.toggle("show", begun || resting);
  });
  if (hosted) {                         // the one player follows (see "one song at a time")
    if (T.goal != null && heard !== T.goal && heard !== T.here) heard = -1;      // sent across two journeys by the menu: the world in between is passed in silence
    if (heard !== SONG.want) { SONG.want = heard; playSong(); }
    if (song.muted !== T.muted) song.muted = T.muted;
    WORLDS.forEach((_, i) => { if (linked[i]) world(i).HOST.heard = i === SONG.want && !song.paused; });
  }
}
let last = performance.now(), asked = false;
function tick(now) {
  const dt = clamp((now - last) / 1000, 0, .05); last = now;
  if (!asked && isReady(start)) { asked = true; frames.forEach((f, i) => { if (i !== start) f.src = WORLDS[i].src; }); }      // the other worlds load once the first one is up
  WORLDS.forEach((_, i) => { if (!linked[i] && isReady(i)) link(i); });
  settle(now, dt);
  T.at = damp(T.at, T.want, 10, dt); if (Math.abs(T.at - T.want) < .0006) T.at = T.want;
  if (Number.isInteger(T.at) && T.at !== T.here) arrive(T.at, now);
  apply(now, dt);
  if (O.on) openStep(now, dt);
  requestAnimationFrame(tick);
}
frames[start].src = WORLDS[start].src;
requestAnimationFrame(tick);
window.__travel = { T, FEEL, STAIR, OPEN, O, WORLDS, go, push, enter, world, linked, tick, song, SONG, playSong, get hosted() { return hosted; } };      // for checking in the console
