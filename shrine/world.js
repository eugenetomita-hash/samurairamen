// MOCK-UP, local only. The shrine world: the closing one (how I grew it, work with me).
// He stands still under the big gate, cut out of the 1.2 s frame of the real swap clip. The place is the approved wide
// shrine picture without him, in RIGID flat pieces: the ground (lying flat), the big gate (upright, where its posts
// meet the ground) and everything behind it (one upright picture, far off). Nothing bends. The pointer slides the
// camera a hand's width and scrolling steps closer; because the pieces are at different distances they slide against
// each other: he against the gate, the gate against the shrine building behind it.
// Clicking him plays HIM: his own moves from the clip, cut out of every frame. The phone stood still for this clip, so
// nothing is steadied and nothing is resized: every frame sits exactly where it was filmed.
// His name is lettered on the gate's two posts, the way the gates at this shrine carry the names of those who gave them.
// Pictures and clip come from ../make_shrine.py and ../make_shrine_layers.py.
import * as THREE from "three";

/* ------------------------------------------------------------------ the camera that took the picture */
// Plate = the wide picture, 2752 x 1536 (stored larger). The horizon (919) is where the stone path's long joints meet
// (34 of 39 agree); the lens is the phone's, at the size his frame has in the picture; the phone stood at waist height,
// tilted up at the gate.
const PW = 2752, PH = 1536, F = 1121, CX = PW / 2, CY = PH / 2, HORIZON = 919;
const PITCH = Math.atan((HORIZON - CY) / F), SP = Math.sin(PITCH), CP = Math.cos(PITCH);
const CAM_H = 1.06, FAR = 260;
const HOME = new THREE.Vector3(0, CAM_H, 0);
const dir = (px, py, v = new THREE.Vector3()) => { const x = (px - CX) / F, y = (CY - py) / F; return v.set(x, y * CP + SP, y * SP - CP); };
const at = (px, py, z, v = new THREE.Vector3()) => { dir(px, py, v); return v.multiplyScalar(z / -v.z).add(HOME); };      // the point seen at that pixel, z metres in front
const groundZ = (py) => { const y = (CY - py) / F, dy = y * CP + SP; return dy < -1e-4 ? (CAM_H / -dy) * (CP - y * SP) : FAR; };
const onGround = (px, py, v) => at(px, py, groundZ(py), v);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

/* ------------------------------------------------------------------ what is where in the picture (plate pixels) */
const GATE_ROW = 1135;                  // where the gate's two posts meet the ground
const GATEZ = groundZ(GATE_ROW);        // so the gate stands this far away (about 5.7 m)
const FARZ = 18;                        // how far away the picture behind the gate stands (the steps of the shrine building)
const FLOOR_TOP = 940;                  // the ground's sheet starts just under the horizon
const HIM_Z = 1.3;                      // he stands this far from the phone (from his size in the frame)
const WALK = .2;                        // metres a full scroll steps closer
const SLIDE = .11, RISE = .02;          // metres the pointer slides the camera sideways, and up or down
const AIM = 3.2;                        // it keeps looking at a spot this far off, between him and the gate: he drifts a little one way, the gate and the shrine the other

/* ------------------------------------------------------------------ renderer */
const canvas = document.getElementById("world");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 600);
camera.rotation.order = "YXZ";
const ZOOM = 1.07;                      // a little tighter than the picture, so its edges never show
let U = 1;                              // one pixel of the picture, on screen (at rest)
function fit() {
  const w = innerWidth, h = innerHeight, a = w / h;
  renderer.setSize(w, h, false);
  const tanV = a >= PW / PH ? (CX / F) / a : CY / F;      // make the picture cover the window
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tanV)); camera.zoom = ZOOM; camera.aspect = a; camera.updateProjectionMatrix();
  U = w / (2 * Math.min(CX, CY * a) / ZOOM);
}
addEventListener("resize", fit); fit();
const loader = new THREE.TextureLoader();
const load = (url) => new Promise((ok, no) => loader.load(url, (t) => { t.anisotropy = renderer.capabilities.getMaxAnisotropy(); ok(t); }, undefined, () => no(new Error(url))));
const flat = (o) => Object.assign(o, { transparent: true, depthTest: false, depthWrite: false });
const ORDER = { glow: 1, floor: 2, gate: 3, ink: 3.2, flies: 3.5, him: 4 };
const CALM = matchMedia("(prefers-reduced-motion: reduce)").matches;       // no idle sway, no flicker, no fireflies wandering

/* ------------------------------------------------------------------ the place: rigid flat pieces */
// one flat sheet over the whole picture's width (and a little past its sides, mirrored there): every point comes from
// point(px, py) and carries that pixel of the picture
function sheet(nx, ny, y0, y1, point) {
  const pos = [], uv = [], idx = [], v = new THREE.Vector3(), U0 = -.12, U1 = 1.12;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const px = (U0 + (U1 - U0) * i / nx) * PW, py = y0 + (y1 - y0) * j / ny;
    point(px, py, v); pos.push(v.x, v.y, v.z); uv.push(px / PW, 1 - py / PH);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
// one flat upright piece: a four-cornered patch of the picture (corners on the plate: top left, top right, bottom
// right, bottom left), standing z metres away, carrying its own picture from edge to edge
function patch(corners, z, nx = 6, ny = 10) {
  const [a, b, c, d] = corners, pos = [], uv = [], idx = [], v = new THREE.Vector3();
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const s = i / nx, t = j / ny, px = (a[0] * (1 - s) + b[0] * s) * (1 - t) + (d[0] * (1 - s) + c[0] * s) * t, py = (a[1] * (1 - s) + b[1] * s) * (1 - t) + (d[1] * (1 - s) + c[1] * s) * t;
    at(px, py, z, v); pos.push(v.x, v.y, v.z); uv.push(s, 1 - t);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i, q = p + 1, r = p + nx + 1, w = r + 1; idx.push(p, r, q, q, r, w); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
const CRISP = "-.65";                   // lean toward the full-size copy of the picture (it is drawn smaller than stored)
const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const DARK = `uniform float uDim; vec3 dark(vec3 c) { return mix(c, c * vec3(.04, .06, .12), uDim); }`;      // the loop: the lights go out for a moment
const dim = { value: 0 };               // shared by every piece

const farMat = new THREE.ShaderMaterial({
  uniforms: { uMap: { value: black }, uDim: dim }, vertexShader: VERT,
  fragmentShader: `uniform sampler2D uMap; varying vec2 vUv; ${DARK}
    void main() { gl_FragColor = vec4(dark(texture2D(uMap, vUv, ${CRISP}).rgb), 1.); }`,
});
const far = new THREE.Mesh(sheet(48, 48, -.22 * PH, 1.14 * PH, (px, py, v) => at(px, py, FARZ, v)), farMat); far.frustumCulled = false; scene.add(far);
// the ground: the same picture, lying flat, only where the picture is ground
const floorMat = new THREE.ShaderMaterial(flat({
  uniforms: { uMap: { value: black }, uGround: { value: black }, uDim: dim }, vertexShader: VERT,
  fragmentShader: `uniform sampler2D uMap, uGround; varying vec2 vUv; ${DARK}
    void main() { gl_FragColor = vec4(dark(texture2D(uMap, vUv, ${CRISP}).rgb), texture2D(uGround, vUv).r); }`,
}));
const floor = new THREE.Mesh(sheet(64, 48, FLOOR_TOP, 1.14 * PH, (px, py, v) => onGround(px, py, v)), floorMat); floor.frustumCulled = false; floor.renderOrder = ORDER.floor; scene.add(floor);
// the big gate: its own cut-out, upright where its posts stand
const gateMat = new THREE.ShaderMaterial(flat({
  uniforms: { uMap: { value: black }, uDim: dim }, vertexShader: VERT,
  fragmentShader: `uniform sampler2D uMap; varying vec2 vUv; ${DARK}
    void main() { vec4 t = texture2D(uMap, vUv, ${CRISP}); gl_FragColor = vec4(dark(t.rgb), t.a); }`,
}));
let gate = null;
function makeGate(tex, L) {
  tex.generateMipmaps = true; gateMat.uniforms.uMap.value = tex;
  gate = new THREE.Mesh(patch(box(...L.gate), GATEZ, 10, 10), gateMat); gate.frustumCulled = false; gate.renderOrder = ORDER.gate; scene.add(gate);
}

/* ------------------------------------------------------------------ small life: the lanterns breathe, fireflies drift */
// Soft warm light over each lantern of the picture (found in the picture itself: its brightest warm spots), on the far
// picture. Overlays only: the picture under them never changes.
let glow = null, flies = null;
function makeGlow(L) {
  const lamps = L.lamps.filter((l) => l[1] > 760 && l[1] < 880 && l[2] > 9), pos = [], size = [], seed = [], v = new THREE.Vector3();
  let r = 11; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (const [x, y, s] of lamps) { at(x, y, FARZ - .05, v); pos.push(v.x, v.y, v.z); size.push(clamp(s * 5.5, 60, 150)); seed.push(rnd()); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("aSize", new THREE.Float32BufferAttribute(size, 1)); geo.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 1));
  glow = new THREE.Points(geo, new THREE.ShaderMaterial(flat({
    blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uPow: { value: 1 } },
    vertexShader: `attribute float aSize, aSeed; uniform float uTime, uScale, uPow; varying float vOn;
      void main() {
        float f = .74 + .16 * sin(uTime * (2.1 + 2.6 * aSeed) + aSeed * 30.) + .10 * sin(uTime * (7.3 + 5. * aSeed) + aSeed * 77.);
        vOn = f * uPow; gl_PointSize = aSize * uScale * (.92 + .16 * f); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `varying float vOn; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1., .56, .22) * vOn * .34 * pow(max(0., 1. - d), 2.4), 1.); }`,
  })));
  glow.frustumCulled = false; glow.renderOrder = ORDER.glow; scene.add(glow);
}
// Fireflies between him and the gate, each at its own distance, so they slide past one another as the camera moves.
function makeFlies() {
  const N = 18, pos = [], seed = [];
  let r = 5; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < N; n++) {
    const side = rnd() < .5 ? -1 : 1;
    pos.push(side * (.5 + rnd() * 2.9), .25 + rnd() * 1.5, -(1.9 + rnd() * 3.3)); seed.push(rnd(), rnd(), rnd());
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 3));
  flies = new THREE.Points(geo, new THREE.ShaderMaterial(flat({
    blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uSize: { value: 40 } },
    vertexShader: `attribute vec3 aSeed; uniform float uTime, uSize; varying float vOn;
      void main() {
        vec3 p = position + vec3(sin(uTime * (.21 + .2 * aSeed.x) + aSeed.y * 40.) * .42, sin(uTime * (.33 + .25 * aSeed.y) + aSeed.z * 40.) * .17, cos(uTime * (.18 + .2 * aSeed.z) + aSeed.x * 40.) * .36);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        vOn = pow(max(0., sin(uTime * (.55 + .7 * aSeed.x) + aSeed.z * 50.)), 3.);
        gl_PointSize = uSize / -mv.z; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float vOn; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(.78, 1., .4) * vOn * (.55 * pow(max(0., 1. - d), 1.5) + .9 * pow(max(0., 1. - d * 2.6), 2.)), 1.); }`,
  })));
  flies.frustumCulled = false; flies.renderOrder = ORDER.flies; scene.add(flies);
}

/* ------------------------------------------------------------------ his name, lettered on the gate's two posts */
// Black capitals one under another down each post, turned to the post's own lean, standing on the gate's sheet (a hair
// in front of it), so they move with the gate and he passes in front of them.
const INK = { top: 398, pitch: 67, cap: 51, K: 3, colour: "#150a06", show: .9 };      // plate px: first letter's top, the step from letter to letter, the capitals' height; canvas px per plate px
const FACE = (px) => `800 ${px}px "Shippori Mincho B1", "Hiragino Mincho ProN", "Yu Mincho", serif`;
const NAME = [{ post: "left", text: "SAMURAI", mark: true }, { post: "right", text: "RAMEN" }];
const inkMat = () => new THREE.ShaderMaterial(flat({
  uniforms: { uMap: { value: black }, uInk: { value: new THREE.Color(INK.colour) }, uShow: { value: 0 }, uDim: dim }, vertexShader: VERT,
  fragmentShader: `uniform sampler2D uMap; uniform vec3 uInk; uniform float uShow; varying vec2 vUv; ${DARK}
    void main() { gl_FragColor = vec4(dark(uInk), texture2D(uMap, vUv).a * uShow); }`,
}));
const inks = [];
let wide = true;
function makeInk(L) {
  for (const it of NAME) {
    const rows = L.posts[it.post], a = rows[0], b = rows[rows.length - 1], slope = (b[1] - a[1]) / (b[0] - a[0]);      // the post's middle line: plate x for each plate row
    const mid = (y) => a[1] + (y - a[0]) * slope, turn = -Math.atan(slope);
    const y0 = INK.top - 24, y1 = INK.top + INK.pitch * it.text.length + 24, x0 = Math.min(mid(y0), mid(y1)) - 78, x1 = Math.max(mid(y0), mid(y1)) + 78;
    const cv = document.createElement("canvas"); cv.width = Math.ceil((x1 - x0) * INK.K); cv.height = Math.ceil((y1 - y0) * INK.K);
    const g = cv.getContext("2d"); g.setTransform(INK.K, 0, 0, INK.K, -x0 * INK.K, -y0 * INK.K);
    g.font = FACE(100); const size = 100 * INK.cap / (g.measureText("S").actualBoundingBoxAscent || 72);
    g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "alphabetic";
    [...it.text].forEach((ch, i) => {
      const y = INK.top + INK.pitch * (i + .5);
      g.save(); g.translate(mid(y), y); g.rotate(turn); g.font = FACE(size); g.fillText(ch, 0, INK.cap / 2);
      if (it.mark && i === it.text.length - 1) {          // the ring of his name, drawn (the face sets its own degree sign too low for capitals): at the last letter's top right
        g.lineWidth = INK.cap * .085; g.strokeStyle = "#fff"; g.beginPath(); g.arc(g.measureText(ch).width / 2 + INK.cap * .27, -INK.cap / 2 + INK.cap * .15, INK.cap * .125, 0, Math.PI * 2); g.stroke();
      }
      g.restore();
    });
    const tex = new THREE.CanvasTexture(cv); tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const mat = inkMat(); mat.uniforms.uMap.value = tex;
    const m = new THREE.Mesh(patch(box(x0, y0, x1, y1), GATEZ - .01, 2, 8), mat); m.frustumCulled = false; m.renderOrder = ORDER.ink; scene.add(m); inks.push(m);
  }
}
function layOut() {
  const a = innerWidth / innerHeight;
  wide = a >= .8 && innerWidth > 760;                    // narrower than that the posts leave the window: the page's own lettering carries the name
  document.body.classList.toggle("tall", !wide);
  for (const m of inks) m.visible = wide;
}
addEventListener("resize", layOut);

/* ------------------------------------------------------------------ him: one flat upright card */
// The card shows the still cut-out until his clip is ready, then the clip (paused on the same frame). The clip file
// holds his colour on its left half and his cut-out on its right half.
const clip = document.createElement("video");
clip.src = "img/him.mp4"; clip.loop = false; clip.muted = clip.defaultMuted = true; clip.volume = 0; clip.playsInline = true; clip.preload = "auto";
const clipTex = new THREE.VideoTexture(clip);
let stillT = 1.196, clipReady = false, him = null, himAlpha = null, himPts = [];
const park = () => { try { clip.currentTime = stillT; } catch (e) { /* not loaded yet */ } };
clip.addEventListener("loadeddata", park);
clip.addEventListener("seeked", () => { himMat.uniforms.uClip.value = clipTex; clipTex.needsUpdate = true; clipReady = true; });      // the card takes the clip only once it has a frame to show
const himMat = new THREE.ShaderMaterial(flat({
  uniforms: { uStill: { value: black }, uClip: { value: black }, uLive: { value: 0 }, uDim: dim }, vertexShader: VERT,
  fragmentShader: `uniform sampler2D uStill, uClip; uniform float uLive; varying vec2 vUv; ${DARK}
    void main() {
      vec4 s = texture2D(uStill, vUv);
      vec4 v = vec4(texture2D(uClip, vec2(vUv.x * .5, vUv.y)).rgb, smoothstep(.07, .93, texture2D(uClip, vec2(.5 + vUv.x * .5, vUv.y)).g));
      vec4 c = mix(s, v, uLive);
      gl_FragColor = vec4(dark(c.rgb), c.a);
    }`,
}));
function makeHim(tex, L) {
  const [a, b, c, d] = L.corners;                         // his frame's corners on the plate: top left, top right, bottom right, bottom left
  himMat.uniforms.uStill.value = tex;
  him = new THREE.Mesh(patch(L.corners, HIM_Z, 4, 12), himMat); him.frustumCulled = false; him.renderOrder = ORDER.him; scene.add(him);
  const cv = document.createElement("canvas"); cv.width = tex.image.width; cv.height = tex.image.height;
  const g2 = cv.getContext("2d", { willReadFrequently: true }); g2.drawImage(tex.image, 0, 0);
  himAlpha = { w: cv.width, h: cv.height, d: g2.getImageData(0, 0, cv.width, cv.height).data };
  // his own outline's box (not the card's), for the focus box: from the still's solid pixels
  let u0 = 1, u1 = 0, v0 = 1, v1 = 0;
  for (let y = 0; y < cv.height; y += 4) for (let x = 0; x < cv.width; x += 4) if (himAlpha.d[(y * cv.width + x) * 4 + 3] > 128) { u0 = Math.min(u0, x / cv.width); u1 = Math.max(u1, x / cv.width); v0 = Math.min(v0, y / cv.height); v1 = Math.max(v1, y / cv.height); }
  const P = (s, t) => at((a[0] * (1 - s) + b[0] * s) * (1 - t) + (d[0] * (1 - s) + c[0] * s) * t, (a[1] * (1 - s) + b[1] * s) * (1 - t) + (d[1] * (1 - s) + c[1] * s) * t, HIM_Z);
  himPts = [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];
}

/* ------------------------------------------------------------------ state */
const ui = { focus: document.getElementById("focus"), tc: document.getElementById("tc"), hint: document.getElementById("hint"), mute: document.getElementById("mute"), load: document.getElementById("load") };
const focusLabel = ui.focus.querySelector("span");
const S = {
  mx: 0, my: 0, sx: 0, sy: 0, px: innerWidth / 2, py: innerHeight / 2, inside: false,
  walk: 0, walkS: 0,                // scroll: 0 = where the phone stood, 1 = a step closer
  hover: null, playing: false, live: 0, muted: false, used: false,
  box: { x: innerWidth / 2 - 22, y: innerHeight / 2 - 22, w: 44, h: 44 },
};
const used = () => { if (!S.used) { S.used = true; ui.hint.classList.add("gone"); } };
// Sound: this world's own song (his pick, 2026-12-03: Nujabes, "Luv(sic)", the song of his intro video); his clip is
// always silent.
const music = new Audio("sound/music.mp3"); music.loop = true; music.preload = "auto"; music.volume = 0;
const MUSIC = { level: .16 };      // quiet, and level with the other worlds' songs (this file is -10.5 LUFS)
let musicOn = false;
function startMusic() {
  if (musicOn || document.hidden || (HOST.embedded && !HOST.entered)) return;      // inside the travelling page: not before its way in has been clicked
  music.muted = S.muted;
  music.play().then(() => { musicOn = true; for (const type of ["pointerdown", "keydown"]) removeEventListener(type, startMusic, true); }).catch(() => {});   // refused until the first click, tap or key
}
for (const type of ["pointerdown", "keydown"]) addEventListener(type, startMusic, true);
document.addEventListener("visibilitychange", () => { if (!musicOn) return; if (document.hidden) music.pause(); else music.play().catch(() => {}); });
function setSound() { ui.mute.textContent = S.muted ? "Sound on" : "Mute"; music.muted = S.muted; }
ui.mute.addEventListener("click", (e) => { e.stopPropagation(); S.muted = !S.muted; setSound(); if (HOST.onMute) HOST.onMute(S.muted); });
/* The travelling page (../site) holds this world in a frame and drives it through this: asleep = another world is on
   screen (nothing is drawn here and the song stops); gain = how much of the song is heard while the next world opens;
   onMute = it is told when sound is switched off here, so the other worlds follow. Opened alone, the page ignores all of it. */
const HOST = { embedded: window.parent !== window, entered: false, asleep: false, gain: 1, onMute: null };
function sound(dt) {
  music.volume = clamp(damp(music.volume, musicOn && !HOST.asleep ? MUSIC.level * HOST.gain : 0, 1.6, dt));
  if (!musicOn || document.hidden) return;
  if (HOST.asleep) { if (music.volume < .004 && !music.paused) music.pause(); }
  else if (music.paused) music.play().catch(() => {});
}

/* The loop. When his clip ends he does not jump back to its start: the lanterns go out (the whole place drops to
   night for a moment, only the fireflies stay lit), and in the dark the clip returns to its first frame and plays on
   as the light comes back. */
const DIP = { fall: .16, hold: .08, rise: .55 };
let dip = -1, dipCut = false;
clip.addEventListener("ended", () => { if (S.playing) { dip = 0; dipCut = false; } });
function play(on) {
  if (on && !clipReady) return;
  S.playing = on; used();
  if (on) clip.play().catch(() => {});
  else { clip.pause(); dip = -1; }
}

/* ------------------------------------------------------------------ pointer */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pick() {
  if (!S.inside || !him) return null;
  ndc.set(S.px / innerWidth * 2 - 1, -(S.py / innerHeight * 2 - 1)); ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObject(him)[0];
  if (!hit || !hit.uv) return null;
  if (S.playing) return "him";          // while he moves the still's outline no longer fits: anywhere on his card counts
  const x = Math.floor(hit.uv.x * (himAlpha.w - 1)), y = Math.floor((1 - hit.uv.y) * (himAlpha.h - 1));
  return himAlpha.d[(y * himAlpha.w + x) * 4 + 3] > 60 ? "him" : null;
}
canvas.addEventListener("pointermove", (e) => { S.px = e.clientX; S.py = e.clientY; S.inside = true; S.mx = e.clientX / innerWidth * 2 - 1; S.my = e.clientY / innerHeight * 2 - 1; });
canvas.addEventListener("pointerleave", () => { S.inside = false; });
canvas.addEventListener("click", (e) => {
  if (S.playing) return play(false);
  S.px = e.clientX; S.py = e.clientY; S.inside = true;      // a tap gives no pointer move first: pick where the click itself landed
  if (pick() === "him") play(true);
});
addEventListener("wheel", (e) => { if (HOST.embedded) return; S.walk = clamp(S.walk + e.deltaY * .0011); used(); }, { passive: true });      // in the travelling page the wheel travels
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && S.playing) play(false);
  else if ((e.key === " " || e.key === "Enter") && !(e.target instanceof HTMLElement && e.target.closest("button, a"))) { e.preventDefault(); play(!S.playing); }
});

/* ------------------------------------------------------------------ every frame */
const _p = new THREE.Vector3();
function boxOf(points, pad = 0) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of points) { _p.copy(p).project(camera); const x = (_p.x + 1) / 2 * innerWidth, y = (1 - _p.y) / 2 * innerHeight; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  x0 = Math.max(x0 - pad, 10); y0 = Math.max(y0 - pad, 10); x1 = Math.min(x1 + pad, innerWidth - 10); y1 = Math.min(y1 + pad, innerHeight - 10);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
const tcText = (t) => { const f = Math.floor(t * 24); const p = (n) => String(n).padStart(2, "0"); return `${p(Math.floor(f / 86400))}:${p(Math.floor(f / 1440) % 60)}:${p(Math.floor(f / 24) % 60)}:${p(f % 24)}`; };
const ease = (t) => t * t * (3 - 2 * t);
const clock = new THREE.Clock();
let T = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), .05);
  sound(dt);
  if (HOST.asleep) return requestAnimationFrame(frame);      // another world is on screen
  T += dt;

  // --- the camera: the pointer slides it a hand's width, scrolling steps it closer; it keeps looking at the same spot
  S.sx = damp(S.sx, S.mx, 3.2, dt); S.sy = damp(S.sy, S.my, 3.2, dt); S.walkS = damp(S.walkS, S.walk, 3, dt);
  const w = ease(S.walkS);
  const sway = CALM ? 0 : 1;
  const ox = S.sx * SLIDE + Math.sin(T * .41) * .01 * sway, oy = -S.sy * RISE + Math.sin(T * .33 + 1) * .004 * sway + w * .01;
  camera.position.set(ox, CAM_H + oy, -w * WALK);
  camera.rotation.set(PITCH - oy / AIM + w * .008, ox / AIM, 0);
  camera.updateMatrixWorld();

  // --- him: the still until the clip is ready, then the clip (parked on the still's frame while he is not playing)
  S.live = clipReady ? 1 : 0;
  himMat.uniforms.uLive.value = S.live;
  if (!S.playing && clipReady && Math.abs(clip.currentTime - stillT) > .03 && !clip.seeking) park();

  // --- the loop's dark moment
  let dm = 0, relit = 0;
  if (dip >= 0) {
    dip += dt;
    if (!dipCut && dip >= DIP.fall) { dipCut = true; clip.currentTime = 0; clip.play().catch(() => {}); }
    const back = dip - DIP.fall - DIP.hold;
    dm = dip < DIP.fall ? ease(dip / DIP.fall) : back < 0 ? 1 : Math.exp(-back / (DIP.rise / 3.2));
    relit = back > 0 ? Math.exp(-back / .16) : 0;
    if (back > DIP.rise * 2) { dip = -1; dm = 0; relit = 0; }
  }
  dim.value = dm;
  if (glow) { glow.material.uniforms.uTime.value = CALM ? 0 : T; glow.material.uniforms.uScale.value = U * renderer.getPixelRatio(); glow.material.uniforms.uPow.value = (1 - dm) * (1 + 1.3 * relit); }
  if (flies) { flies.material.uniforms.uTime.value = CALM ? 2 : T; flies.material.uniforms.uSize.value = .09 * F * U * renderer.getPixelRatio(); }      // each one's soft light, 9 cm across where it is
  for (const m of inks) m.material.uniforms.uShow.value = damp(m.material.uniforms.uShow.value, INK.show, 2.2, dt);

  // --- what the pointer is on
  S.hover = pick();

  // --- the focus box: small at the pointer, opening round him
  let target = { x: S.px - 22, y: S.py - 22, w: 44, h: 44 }, text = "", rate = 26;
  if (S.playing) { target = boxOf(himPts, 22); text = "Stop"; rate = 9; }
  else if (S.hover === "him") { target = boxOf(himPts, 14); text = "Play"; rate = 11; }
  const b = S.box; for (const key of ["x", "y", "w", "h"]) b[key] = damp(b[key], target[key], rate, dt);
  ui.focus.style.transform = `translate(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px)`; ui.focus.style.width = `${b.w.toFixed(1)}px`; ui.focus.style.height = `${b.h.toFixed(1)}px`;
  if (focusLabel.textContent !== text) focusLabel.textContent = text;
  ui.focus.classList.toggle("lock", !!text);
  const tight = b.y < innerHeight * .12, roomUnder = b.y + b.h < innerHeight - 64;
  ui.focus.classList.toggle("under", tight && roomUnder); ui.focus.classList.toggle("in", tight && !roomUnder);
  ui.focus.style.visibility = S.inside || S.playing ? "visible" : "hidden";
  document.body.classList.toggle("aim", !!S.hover || S.playing);
  document.body.classList.toggle("playing", S.playing);
  ui.tc.textContent = tcText(S.playing ? clip.currentTime : T);

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------ start */
(async () => {
  try {
    const L = await (await fetch("img/layers.json")).json();
    stillT = L.still_time;
    const [farTex, gateTex, groundTex, himTex] = await Promise.all([load("img/far.jpg"), load("img/gate.webp"), load("img/ground.png"), load("img/him.png")]);
    for (const t of [farTex, groundTex]) { t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.needsUpdate = true; }
    himTex.generateMipmaps = false; himTex.minFilter = THREE.LinearFilter; himTex.needsUpdate = true;
    farMat.uniforms.uMap.value = farTex; floorMat.uniforms.uMap.value = farTex; floorMat.uniforms.uGround.value = groundTex;
    makeGate(gateTex, L); makeGlow(L); if (!CALM) makeFlies(); makeHim(himTex, L);
    await document.fonts.load(FACE(100), "SAMURAI° RAMEN").catch(() => {});      // the posts are lettered with the page's own display face
    makeInk(L); layOut();
    if (clip.networkState === HTMLMediaElement.NETWORK_EMPTY) clip.load();      // it is usually loading already; loading it again would empty it for a moment
    setSound(); startMusic();
    document.body.classList.add("ready");
    requestAnimationFrame(frame);
  } catch (err) {
    ui.load.classList.add("failed"); ui.load.textContent = `The shrine did not load (${err.message}). Open this page through the local preview, not as a file.`;
    console.error(err);
  }
})();
window.__world = { S, camera, clip, play, scene, music, dim, inks, INK, him: () => him, himPts: () => himPts, gate: () => gate, dip: () => { dip = 0; dipCut = false; },
  HOST, frame, startMusic, mute: (m) => { S.muted = m; setSound(); }, leave: () => { if (S.playing) play(false); } };   // for checking in the console
