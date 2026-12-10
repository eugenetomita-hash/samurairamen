// MOCK-UP, local only. The Paris world: the opening one.
// He stands still at the top of the Trocadero steps, cut out of the 3.4 s frame of the real swap clip. The place is the
// approved wide Paris picture with the drawn figure taken out, in two RIGID flat pieces: the stone step he stands on
// (lying flat) and everything beyond its edge (one upright picture, far off). Nothing bends. The pointer slides the
// camera a hand's width and scrolling steps closer; because the pieces are at different distances they slide against
// each other. Clicking him plays HIM: his own moves from the clip, cut out of every frame and steadied (the clip was
// handheld). The clip's own Paris is not shown: the widening tool redrew the place, so the two would not line up.
// His name and what he does are lettered on a third rigid sheet standing in the air BEHIND him, the way a magazine's
// name runs behind its cover model: his arm and shoulder cover the ends of the words as the camera slides.
// Pictures and clip come from ../make_paris.py and ../make_paris_layers.py.
import * as THREE from "three";

/* ------------------------------------------------------------------ the camera that took the picture */
// Plate = the wide picture, 2752 x 1536 (stored larger). The horizon (700) is where the garden's long lines meet; the
// lens is the phone's, at the size his frame has in the picture; the phone was held at chest height.
const PW = 2752, PH = 1536, F = 1460, CX = PW / 2, CY = PH / 2, HORIZON = 700;
const PITCH = Math.atan((HORIZON - CY) / F), SP = Math.sin(PITCH), CP = Math.cos(PITCH);
const CAM_H = 1.23, FAR = 260;
const HOME = new THREE.Vector3(0, CAM_H, 0);
const dir = (px, py, v = new THREE.Vector3()) => { const x = (px - CX) / F, y = (CY - py) / F; return v.set(x, y * CP + SP, y * SP - CP); };
const at = (px, py, z, v = new THREE.Vector3()) => { dir(px, py, v); return v.multiplyScalar(z / -v.z).add(HOME); };      // the point seen at that pixel, z metres in front
const groundZ = (py) => { const y = (CY - py) / F, dy = y * CP + SP; return dy < -1e-4 ? (CAM_H / -dy) * (CP - y * SP) : FAR; };
const onGround = (px, py, v) => at(px, py, groundZ(py), v);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

/* ------------------------------------------------------------------ what is where in the picture (plate pixels) */
const FOLD = 1326;                      // the stone step's far edge: below it the step (flat), above it the upright picture
const FARZ = 14;                        // how far away that upright picture stands
const HIM_ROW = 1690;                   // where his feet would meet the step, just below the picture's lower edge
const TOWER = [1264, 88, 1550, 705];    // the lit tower on the plate: its lights twinkle
const BEACON = [1403, 152];             // the lantern at its top, where the picture's two beams cross
const WALK = .3;                        // metres a full scroll steps closer

/* ------------------------------------------------------------------ renderer */
const canvas = document.getElementById("world");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 600);
camera.rotation.order = "YXZ";
const ZOOM = 1.06;                      // a little tighter than the picture, so its edges never show
/* A phone held upright (his ask, 2026-12-03: like a wide video on TikTok, "it doesn't have to take up the whole entire
   frame"). There the picture is not cut down to the tall screen, where I filled it and the tower stood on my head: it
   keeps its wide shape and lies across the middle of the page as a band, with the night's own colour (the theme's
   --bar) above and under it, where the theme sets the lettering. V is the picture's rectangle on the page, in CSS
   pixels: everything that used to measure the picture by the window measures it by V. The canvas itself still covers
   the whole page (so a finger anywhere on it still travels); only the part inside V is drawn on. */
/* The band is switched off (his pick from the phone mock-ups, 2026-12-04: the picture fills the phone in all three
   places; of the band he said "It looks incomplete", with the page under it empty). Everything made for the band stays,
   here and in theme.css: BAND = true brings it back. */
const BAND = false;
const bandTop = (H) => Math.round(Math.min(96, Math.max(64, H * .1)));      // a phone's band: this far down the page, just under the name and the sound button; the same in all three worlds (his note, 2026-12-03: in the middle of the page it left the top empty)
const V = { x: 0, y: 0, w: innerWidth, h: innerHeight, band: false };
const BAR = new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue("--bar").trim() || "#000");
function fit() {
  const W = innerWidth, H = innerHeight;
  V.band = BAND && W <= 760 && H >= W * 1.3;
  V.x = 0; V.w = W; V.h = V.band ? Math.round(W * 9 / 16) : H; V.y = V.band ? bandTop(H) : 0;
  renderer.setSize(W, H, false);
  renderer.setViewport(V.x, H - V.y - V.h, V.w, V.h); renderer.setScissor(V.x, H - V.y - V.h, V.w, V.h); renderer.setScissorTest(V.band);
  renderer.setClearColor(V.band ? BAR : 0x000000);
  const a = V.w / V.h;
  const tanV = a >= PW / PH ? (CX / F) / a : CY / F;      // make the picture cover its rectangle
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tanV)); camera.zoom = ZOOM; camera.aspect = a; camera.updateProjectionMatrix();
  document.body.classList.toggle("band", V.band);
  const st = document.documentElement.style; st.setProperty("--band-top", `${V.y}px`); st.setProperty("--band-bottom", `${V.y + V.h}px`);      // for the theme: where the band's two edges are
}
addEventListener("resize", fit); fit();
const loader = new THREE.TextureLoader();
const load = (url) => new Promise((ok, no) => loader.load(url, (t) => { t.anisotropy = renderer.capabilities.getMaxAnisotropy(); ok(t); }, undefined, () => no(new Error(url))));
const flat = (o) => Object.assign(o, { transparent: true, depthTest: false, depthWrite: false });
const ORDER = { lights: 1, cover: 1.5, step: 2, him: 4 };
const CALM = matchMedia("(prefers-reduced-motion: reduce)").matches;       // no idle sway, no twinkling

/* ------------------------------------------------------------------ the place: two rigid flat pieces */
// one flat sheet: every point comes from point(px, py) and carries that pixel of the picture; it reaches a little past
// the picture's sides (mirrored there)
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
const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
const CRISP = "-.65";                   // lean toward the full-size copy of the picture (it is drawn smaller than stored)
const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const farMat = new THREE.ShaderMaterial({
  uniforms: { uMap: { value: black }, uFlash: { value: 0 } }, vertexShader: VERT,
  fragmentShader: `uniform sampler2D uMap; uniform float uFlash; varying vec2 vUv;
    void main() { vec3 c = texture2D(uMap, vUv, ${CRISP}).rgb; gl_FragColor = vec4(c * (1. + .5 * uFlash) + .05 * uFlash, 1.); }`,
});
const far = new THREE.Mesh(sheet(48, 48, -.22 * PH, 1.14 * PH, (px, py, v) => at(px, py, FARZ, v)), farMat); far.frustumCulled = false; scene.add(far);
// the step: its own strip of the picture (from uTop down), solid from the fold
const stepMat = new THREE.ShaderMaterial(flat({
  uniforms: { uMap: { value: black }, uTop: { value: FOLD - 26 }, uFlash: { value: 0 } }, vertexShader: VERT,
  fragmentShader: `uniform sampler2D uMap; uniform float uTop, uFlash; varying vec2 vUv;
    void main() {
      float py = (1. - vUv.y) * ${PH}.;
      vec3 c = texture2D(uMap, vec2(vUv.x, 1. - (py - uTop) / (${PH}. - uTop)), ${CRISP}).rgb;
      gl_FragColor = vec4(c * (1. + .5 * uFlash) + .05 * uFlash, smoothstep(${FOLD}. - 1.5, ${FOLD}. + 1.5, py));
    }`,
}));
const step = new THREE.Mesh(sheet(64, 40, FOLD - 4, 1.14 * PH, (px, py, v) => onGround(px, py, v)), stepMat); step.frustumCulled = false; step.renderOrder = ORDER.step; scene.add(step);

// the tower's lights twinkle: small points on the far picture, on its lit pixels only (found in the picture itself)
/* And now and then it sparkles (his word, 2026-12-05, on "a little life in each place": "Let's just do number 4 as
   well"). The real tower does it for five minutes on the hour; here every lamp flashes white, each in its own time,
   for a few seconds soon after you arrive and then every three quarters of a minute. Twice as many points as twinkle:
   the other half are lit only then. Not where motion is to be spared. */
const SPARKLE = { first: 7, every: 44, lasts: 6.5 };        // seconds, on this page's own clock
let lights = null, sparkShift = 0;
function makeLights(img) {
  const [x0, y0, x1, y1] = TOWER, kx = img.width / PW, ky = img.height / PH;
  const c = document.createElement("canvas"); c.width = Math.round((x1 - x0) / 2); c.height = Math.round((y1 - y0) / 2);
  const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, x0 * kx, y0 * ky, (x1 - x0) * kx, (y1 - y0) * ky, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height).data, lit = [];
  for (let i = 0; i < c.width * c.height; i++) if (d[i * 4] > 225 && d[i * 4 + 1] > 150 && d[i * 4 + 2] < 150) lit.push(i);
  const N = Math.min(170, lit.length), ALL = Math.min(2 * N, lit.length), pos = [], seed = [], idle = [], v = new THREE.Vector3();
  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < ALL; n++) { const i = lit[Math.floor(rnd() * lit.length)]; at(x0 + (i % c.width + rnd()) * 2, y0 + (Math.floor(i / c.width) + rnd()) * 2, FARZ - .05, v); pos.push(v.x, v.y, v.z); seed.push(rnd()); idle.push(n < N ? 1 : 0); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 1)); geo.setAttribute("aIdle", new THREE.Float32BufferAttribute(idle, 1));
  lights = new THREE.Points(geo, new THREE.ShaderMaterial(flat({
    blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uSize: { value: 5 }, uBurst: { value: 0 } },
    vertexShader: `attribute float aSeed, aIdle; uniform float uTime, uSize, uBurst; varying float vOn, vWhite;
      void main() {
        float idle = aIdle * pow(max(0., sin(uTime * (1.6 + 4.2 * aSeed) + aSeed * 41.)), 18.);
        float spark = uBurst * pow(max(0., sin(uTime * (7. + 11. * aSeed) + aSeed * 97.)), 7.);      // the sparkle: fast, every lamp in its own time
        vOn = max(idle, spark); vWhite = step(idle, spark) * uBurst;
        gl_PointSize = uSize * (.6 + .9 * vOn) * (1. + .7 * vWhite); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `varying float vOn, vWhite; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(mix(vec3(1., .95, .78), vec3(1.5), vWhite) * vOn * pow(max(0., 1. - d), 1.6), 1.); }`,
  })));
  lights.frustumCulled = false; lights.renderOrder = ORDER.lights; scene.add(lights);
}

/* ------------------------------------------------------------------ the cover: his name, lettered in the air behind him */
// One upright rigid sheet. The first word ends at his raised arm and the second starts at his shoulder, so he covers
// their ends; the smaller lines hang from the words' outer ends. It is drawn again whenever the window changes, at the
// window's own sharpness, sized so the first word runs from the page's side margin to him.
const COVER = { z: 6.5, base: 506, left: 1184, right: 1548, max: 216, margin: .024 };   // metres back; plate px: the name's baseline row, where word one ends and word two starts, the largest lettering
const INK = getComputedStyle(document.documentElement).getPropertyValue("--paper").trim() || "#fbf4e4";
const FACE = { name: (px) => `600 ${px}px "Bodoni Moda", "Didot", "Bodoni MT", serif`, turn: (px) => `italic 500 ${px}px "Bodoni Moda", "Didot", "Bodoni MT", serif`, plain: (px) => `400 ${px}px "Jost", "Century Gothic", sans-serif` };
const WORDS = { one: "SAMURAI\u00b0", two: "RAMEN", issue: "Portfolio 2026", what: "I plan, film and edit health explainers and videos on hair and skin.", reach: "47 million views, all organic.", open: "Open to social media and content roles." };
const coverCanvas = document.createElement("canvas"), coverTex = new THREE.CanvasTexture(coverCanvas);
coverTex.generateMipmaps = false; coverTex.minFilter = coverTex.magFilter = THREE.LinearFilter;
const coverMat = new THREE.ShaderMaterial(flat({
  uniforms: { uMap: { value: coverTex }, uInk: { value: new THREE.Color(INK) }, uShow: { value: 0 } }, vertexShader: VERT,
  fragmentShader: `uniform sampler2D uMap; uniform vec3 uInk; uniform float uShow; varying vec2 vUv;
    void main() { gl_FragColor = vec4(uInk, texture2D(uMap, vUv).a * uShow); }`,
}));
const cover = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), coverMat); cover.frustumCulled = false; cover.renderOrder = ORDER.cover; cover.visible = false; scene.add(cover);
let wide = false;
// the most even way to set a sentence in the fewest lines that fit the width
function wrap(g, text, max) {
  const words = text.split(" "), n = Math.min(words.length, Math.max(1, Math.ceil(g.measureText(text).width / max)));
  let best = null;
  const go = (start, left, lines) => {
    if (left === 1) { const all = [...lines, words.slice(start).join(" ")], w = Math.max(...all.map((l) => g.measureText(l).width)); if (!best || w < best.w) best = { w, all }; return; }
    for (let i = start + 1; i <= words.length - left + 1; i++) go(i, left - 1, [...lines, words.slice(start, i).join(" ")]);
  };
  go(0, n, []);
  return best.all;
}
function layCover() {
  wide = V.band || (innerWidth / innerHeight >= .8 && innerWidth > 760);      // narrower than that (and not a phone's band) he fills the window and the page's own lettering takes over
  document.body.classList.toggle("tall", !wide); cover.visible = wide;
  if (!wide) return;
  const a = V.w / V.h, small = !V.band;                  // in a phone's band only the name is lettered in the picture: the smaller lines could not be read there, and the page sets them above and under the band
  const half = Math.min(CX, CY * a) / ZOOM, XL = CX - half * (1 - 2 * COVER.margin), XR = CX + half * (1 - 2 * COVER.margin);   // what the window shows of the picture at rest, less the page's side margin
  const u = V.w / (2 * half);                            // one pixel of the picture, on screen
  const g = coverCanvas.getContext("2d");
  const track = (px) => { if ("letterSpacing" in g) g.letterSpacing = `${(px * .012).toFixed(2)}px`; };
  g.setTransform(1, 0, 0, 1, 0, 0); g.font = FACE.name(100); track(100);
  const w1 = g.measureText(WORDS.one).width / 100, w2 = g.measureText(WORDS.two).width / 100, m = g.measureText("S");
  const sz = Math.min(COVER.max, (COVER.left - XL) / w1, (XR - COVER.right) / w2), cap = sz * (m.actualBoundingBoxAscent || 70) / 100;
  const x0 = COVER.left - w1 * sz, x1 = COVER.right + w2 * sz, pad = sz * .12;
  // the smaller lines follow the name's size, but never drop under a readable size on screen
  const iS = Math.max(sz * .2, 15 / u), pS = Math.max(sz * .158, 12.5 / u), rS = Math.max(sz * .27, 19 / u);
  track(0);
  g.font = FACE.plain(pS); const what = small ? wrap(g, WORDS.what, Math.min(COVER.left - x0 - sz * .1, w1 * sz * .64)) : [];
  g.font = FACE.turn(rS); const reach = small ? wrap(g, WORDS.reach, Math.min(x1 - COVER.right - sz * .2, w2 * sz * .66)) : [];
  g.font = FACE.turn(iS); const open = small ? wrap(g, WORDS.open, w2 * sz * .98) : [];      // over the second word, as the issue line is over the first
  const whatY = (i) => COVER.base + sz * .14 + pS * (1.27 + 1.42 * i), reachY = (i) => COVER.base + sz * .13 + rS * (1.04 + 1.15 * i), issueY = COVER.base - cap - sz * .06 - iS * .55;
  const openY = (i) => issueY - iS * 1.15 * (open.length - 1 - i);
  const top = (small ? openY(0) - iS : COVER.base - sz * .9) - pad, bottom = (small ? Math.max(whatY(what.length - 1) + pS * .4, reachY(reach.length - 1) + rS * .4) : COVER.base + sz * .1) + pad, left = x0 - pad, right = x1 + pad;
  const K = Math.min(u * renderer.getPixelRatio() * 1.15, 4096 / (right - left));      // canvas px per plate px: a little over one per screen px
  coverCanvas.width = Math.ceil((right - left) * K); coverCanvas.height = Math.ceil((bottom - top) * K);
  g.setTransform(K, 0, 0, K, -left * K, -top * K); g.clearRect(left, top, right - left, bottom - top);
  g.fillStyle = "#fff"; g.textBaseline = "alphabetic";
  g.font = FACE.name(sz); track(sz); g.textAlign = "left"; g.fillText(WORDS.one, x0, COVER.base); g.fillText(WORDS.two, COVER.right, COVER.base);
  track(0);
  if (small) { g.font = FACE.turn(iS); g.fillText(WORDS.issue, x0 + sz * .02, issueY); }
  g.font = FACE.plain(pS); what.forEach((line, i) => g.fillText(line, x0 + sz * .02, whatY(i)));
  g.font = FACE.turn(rS); g.textAlign = "right"; reach.forEach((line, i) => g.fillText(line, x1 - sz * .02, reachY(i)));
  g.font = FACE.turn(iS); open.forEach((line, i) => g.fillText(line, x1 - sz * .02, openY(i)));
  coverTex.dispose(); coverTex.needsUpdate = true;      // a new size needs a new texture: the old one cannot be resized
  // the sheet itself: upright, COVER.z metres back, as large as those pixels are at the baseline's row
  const yb = (CY - COVER.base) / F, k = COVER.z / (CP - yb * SP), mpp = k / F, Y = HOME.y + (yb * CP + SP) * k;
  cover.scale.set((right - left) * mpp, (bottom - top) * mpp, 1);
  cover.position.set(((left + right) / 2 - CX) * mpp, Y + (COVER.base - (top + bottom) / 2) * mpp, -COVER.z);
}
let coverTimer = 0;
addEventListener("resize", () => { clearTimeout(coverTimer); coverTimer = setTimeout(layCover, 140); });

/* ------------------------------------------------------------------ him: one flat upright card */
// The card shows the still cut-out until his clip is ready, then the clip (paused on the same frame). The clip file
// holds his colour on its left half and his cut-out on its right half.
const LAZY = (() => { try { return /[?&]lazyclip\b/.test(location.search) || /[?&]lazyclip\b/.test(parent.location.search); } catch (e) { return false; } })();      // ?lazyclip, for checking: the clip is not loaded before it is asked to play, as on an iPhone
const clip = document.createElement("video");
clip.src = "img/him.mp4"; clip.loop = false; clip.muted = clip.defaultMuted = true; clip.volume = 0; clip.playsInline = true; clip.preload = LAZY ? "none" : "auto";
const clipTex = new THREE.VideoTexture(clip);
/* Me, twice as sharp (his note, 2026-12-04: "the resolution quality, the difference between that and the background is
   just really high"). The cut-out and the clip are made from an upscaled copy of the same clip (make_paris_him_hd.py)
   and hold twice the pixels each way; the clip is 1768 x 2056. A computer window shows me smaller than that, so there
   both are read through smaller copies of themselves (mipmaps, here and for the still below), or the lettering on my
   shirt would sparkle as I move. A phone that cannot play a picture this large gets the 720p clip it had before. */
clipTex.generateMipmaps = true; clipTex.minFilter = THREE.LinearMipmapLinearFilter;
clip.addEventListener("error", () => {
  if (/him_720/.test(clip.src)) return;
  clipReady = false; clip.src = "img/him_720.mp4"; clip.load();
  if (S.playing) clip.play().catch(() => {});
});
const RIM = (() => { try { const m = /[?&]rim=(\d)/.exec(location.search) || /[?&]rim=(\d)/.exec(parent.location.search); return m ? +m[1] : 0; } catch (e) { return 0; } })();      // ?rim=1 or 2, a try-out: the place's light on his edges (off unless asked for)
/* He breathes (his word, 2026-12-05, on "a little life in each place": "Let's just do number 4 as well"). At rest his
   card rises a few millimetres from the hips up and settles, and leans a hair from side to side; his feet stay where
   they are. Not while his clip plays (then he moves himself), and not where motion is to be spared. */
const HIM_VERT = `uniform float uTime, uBreath, uTall; varying vec2 vUv;
  void main() {
    vUv = uv; vec3 p = position;
    p.y += uTall * uBreath * .006 * smoothstep(.5, .76, uv.y) * pow(.5 + .5 * sin(uTime * 1.43), 1.5);      // from the hips up, a breath every four seconds and a bit
    p.x += uTall * uBreath * .004 * uv.y * uv.y * sin(uTime * .57 + 1.3);                                       // and he leans a hair, slowly
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`;
let stillT = 3.417, clipReady = false, him = null, himAlpha = null, himPts = [];
const park = () => { try { clip.currentTime = stillT + .001; } catch (e) { /* not loaded yet */ } };
clip.addEventListener("loadeddata", park);
clip.addEventListener("seeked", () => { clipTex.needsUpdate = true; clipReady = true; });
const himMat = new THREE.ShaderMaterial(flat({
  uniforms: { uStill: { value: black }, uClip: { value: black }, uLive: { value: 0 }, uFlash: { value: 0 }, uTime: { value: 0 }, uBreath: { value: 0 }, uTall: { value: 1 }, uRim: { value: RIM } }, vertexShader: HIM_VERT,
  fragmentShader: `uniform sampler2D uStill, uClip; uniform float uLive, uFlash, uRim; varying vec2 vUv;
    float cutAt(vec2 p, float b) { p = clamp(p, 0., 1.); return mix(texture2D(uStill, p, b).a, smoothstep(.07, .93, texture2D(uClip, vec2(.5 + max(p.x, .006) * .5, p.y), b).g), uLive); }      // how much of him is there, read soft
    void main() {
      vec4 s = texture2D(uStill, vUv, -.5);          // -.5: the sharper of two copies a little longer
      vec4 v = vec4(texture2D(uClip, vec2(vUv.x * .5, vUv.y), -.5).rgb, smoothstep(.07, .93, texture2D(uClip, vec2(.5 + max(vUv.x, .006) * .5, vUv.y), -.5).g));
      vec4 c = mix(s, v, uLive);
      if (uRim > 0.) {      // the tower and the city's lamps behind him catch his edges, most at his head and shoulders
        float rim = smoothstep(.45, 1., 1. - cutAt(vUv + vec2(0., .009), 2.)) * (.2 + .8 * smoothstep(.3, .85, vUv.y));      // a thin line on what faces up
        c.rgb += vec3(1., .8, .5) * rim * uRim * .26 * (.55 + .9 * dot(c.rgb, vec3(.3, .6, .1)));
      }
      gl_FragColor = vec4(mix(c.rgb * (1. + 2.6 * uFlash) + .22 * uFlash, vec3(1., .97, .88), .5 * uFlash), c.a);      // the loop's flash burns him out for a few frames
    }`,
}));
function makeHim(tex, L) {
  const [a, b, c, d] = L.corners, z = groundZ(HIM_ROW), NX = 4, NY = 12, pos = [], uv = [], idx = [], v = new THREE.Vector3();   // box corners on the plate: top left, top right, bottom right, bottom left
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const s = i / NX, t = j / NY, px = (a[0] * (1 - s) + b[0] * s) * (1 - t) + (d[0] * (1 - s) + c[0] * s) * t, py = (a[1] * (1 - s) + b[1] * s) * (1 - t) + (d[1] * (1 - s) + c[1] * s) * t;
    at(px, py, z, v); pos.push(v.x, v.y, v.z); uv.push(s, 1 - t);
  }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const p = j * (NX + 1) + i, q = p + 1, r = p + NX + 1, w = r + 1; idx.push(p, r, q, q, r, w); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  himMat.uniforms.uStill.value = tex;
  g.computeBoundingBox(); himMat.uniforms.uTall.value = g.boundingBox.max.y - g.boundingBox.min.y;      // his card's height, metres: the breath is measured against it
  him = new THREE.Mesh(g, himMat); him.frustumCulled = false; him.renderOrder = ORDER.him; scene.add(him);
  const cv = document.createElement("canvas"); cv.width = tex.image.width; cv.height = tex.image.height;
  const g2 = cv.getContext("2d", { willReadFrequently: true }); g2.drawImage(tex.image, 0, 0);
  himAlpha = { w: cv.width, h: cv.height, d: g2.getImageData(0, 0, cv.width, cv.height).data };
  // his own outline's box (not the card's), for the focus box: from the still's solid pixels
  let u0 = 1, u1 = 0, v0 = 1, v1 = 0;
  for (let y = 0; y < cv.height; y += 4) for (let x = 0; x < cv.width; x += 4) if (himAlpha.d[(y * cv.width + x) * 4 + 3] > 128) { u0 = Math.min(u0, x / cv.width); u1 = Math.max(u1, x / cv.width); v0 = Math.min(v0, y / cv.height); v1 = Math.max(v1, y / cv.height); }
  const P = (s, t) => at((a[0] * (1 - s) + b[0] * s) * (1 - t) + (d[0] * (1 - s) + c[0] * s) * t, (a[1] * (1 - s) + b[1] * s) * (1 - t) + (d[1] * (1 - s) + c[1] * s) * t, z);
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
// Sound: this world's own song (his pick, 2026-12-03: "Amour plastique" from 0:13 on, going round); his clip is always
// silent (he asked for that on the rooftop).
/* Phones (his note, 2026-12-03: "the sounds all play together on the phone"; and again that night, after a first
   repair: "the songs are still playing all together"). An iPhone or iPad does not let a page set how loud a song is.
   Inside the travelling page all three songs are started on the first tap and were kept apart by loudness alone, so
   there all three were heard at once, at full loudness. FADES says whether this browser can fade. It cannot simply be
   tried: such a device keeps a loudness written to it for a moment and only then puts it back to 1 (that is what the
   first repair missed), so it is told by what it is, and any other browser by trying. Where songs cannot be faded:
   - inside the travelling page this world does not play its song at all (HOST.hosted): that page plays the three
     songs from one single player, so two can never be heard together;
   - opened alone, the song is simply on or off.
   Either way it is played from a copy that already has the page's quiet level in the file (sound/music_quiet.mp3).
   Adding ?nofade to the address makes any browser behave that way, for checking. */
const FADES = (() => {
  try { if (/[?&]nofade\b/.test(location.search) || /[?&]nofade\b/.test(parent.location.search)) return false; } catch (e) { /* held by a page from elsewhere */ }
  if (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return false;      // an iPhone or iPad: trying it is no use (see above)
  const a = document.createElement("audio"); a.volume = .5; return a.volume === .5;
})();
const music = new Audio(FADES ? "sound/music.mp3" : "sound/music_quiet.mp3"); music.loop = true; music.preload = "auto"; if (FADES) music.volume = 0;
const MUSIC = { level: .12 };      // quiet, under the page (about -32 LUFS; was .22 until he found it a bit too loud). After changing it run tools/make_quiet.py: phones play a copy with this level in the file. The three worlds' songs are set to sound equally loud: this file is the softest of the three (-13.5 LUFS), so its number is the highest
let musicOn = false;
/* ------------------------------------------------------------------ the radio */
/* His asks (2026-12-04). First, with a picture of a game's radio menu, for the rooftop, and for this world "a similar
   format, but not in the Cyberpunk theme". Then, on seeing it: "way too big. I want it to be on the left... It has to
   be not really invasive. The Paris one is the one that's going to be digital, but reduce the size." So this is the
   one radio of the three worlds (the other two show their song as a record), and a small one: the song's cover, its
   name and who it is by, and the page's three songs as three preset numbers with "Off" after them (.radio in the
   theme). This world's own is tuned in when you arrive; another can be picked while you stay here, and lasts until
   you leave; "Off" is the sound switch. `level` is each song's loudness: this world's own is MUSIC.level, the other
   two are copies of the other worlds' MUSIC.level (tools/make_quiet.py says so if they drift apart). */
const STATIONS = [
  { key: "rooftop", freq: "24.7", title: "I Really Want to Stay at Your House", by: "Rosa Walton, Hallie Coggins", level: .075 },
  { key: "paris", freq: "47.0", title: "Amour plastique", by: "Videoclub", level: MUSIC.level },
  { key: "shrine", freq: "99.2", title: "Luv(sic)", by: "Nujabes, Shing02", level: .085 },
];
const OWN = 1;                           // this world's own station
let station = OWN, tuned = OWN;         // the one asked for; the one the player holds
const songOf = (i) => (i === OWN ? "" : `../${STATIONS[i].key}/`) + (FADES ? "sound/music.mp3" : "sound/music_quiet.mp3");
const radio = { el: document.getElementById("radio"), song: document.getElementById("song"), by: document.getElementById("by"), rows: [], onAir: null };
{
  const list = document.getElementById("stations");
  const row = (i, text, label) => {
    const li = document.createElement("li"), b = document.createElement("button");
    b.type = "button"; b.textContent = text; b.setAttribute("aria-label", label);
    b.addEventListener("click", (e) => { e.stopPropagation(); tune(i); });
    li.append(b); list.append(li); radio.rows.push({ i, b });
  };
  STATIONS.forEach((s, i) => row(i, s.freq, `${s.freq}: ${s.title}, ${s.by}`));
  row(-1, "Off", "Sound off");
}
function showRadio() {
  const at = S.muted ? -1 : station, s = STATIONS[station];
  for (const r of radio.rows) { r.b.classList.toggle("on", r.i === at); r.b.setAttribute("aria-pressed", r.i === at); }
  radio.el.dataset.station = s.key;       // the theme shows that song's cover, or its record
  radio.song.textContent = radio.song.title = s.title; radio.by.textContent = s.by;
}
function tune(i) {                        // a station, or -1 for none
  if (i < 0) S.muted = true; else { S.muted = false; station = i; }
  setSound(); if (HOST.onMute) HOST.onMute(S.muted);
  if (HOST.onTune) HOST.onTune();         // where the travelling page plays the songs, it changes the record
  startMusic(); if (!HOST.hosted) sound(0);
}
/* In a phone's band it stands over my two accounts, under my lines; where the lines leave no room for it, it is left
   out (class "none"). Measured, not guessed from the screen's height: the lines wrap differently on every phone. */
const radioRoom = { copy: document.querySelector(".copy"), social: document.querySelector(".social") };
function fitRadio() {
  radio.el.classList.remove("none");
  if (!V.band) return;
  const room = radioRoom.social.getBoundingClientRect().top - radioRoom.copy.getBoundingClientRect().bottom;
  if (radio.el.offsetHeight + 30 > room) radio.el.classList.add("none");      // 30: the air above and under it
}
addEventListener("resize", fitRadio); document.fonts.ready.then(fitRadio); showRadio(); fitRadio();
const STARTS = ["pointerdown", "keydown", "touchend", "click"];      // what may start the song. On an iPhone a finger coming down does not count as a tap; its lifting does
function startMusic() {
  if (HOST.hosted || musicOn || document.hidden || (HOST.embedded && !HOST.entered)) return;      // inside the travelling page: not before its way in has been clicked
  music.muted = S.muted || (!FADES && !audible());       // where it cannot be faded, a song that is not to be heard yet starts silenced (the tap still unlocks it) and is stopped at once
  music.play().then(() => { musicOn = true; for (const type of STARTS) removeEventListener(type, startMusic, true); sound(0); }).catch(() => {});   // refused until the first click, tap or key
}
for (const type of STARTS) addEventListener(type, startMusic, true);
document.addEventListener("visibilitychange", () => { if (!musicOn) return; if (document.hidden) music.pause(); else if (FADES) music.play().catch(() => {}); else sound(0); });
if (!FADES) for (const type of ["pointerdown", "touchend"]) addEventListener(type, () => { if (musicOn) sound(0); }, true);      // should the phone refuse to start a song by itself on arriving here, the next tap starts it
function setSound() { ui.mute.textContent = S.muted ? "Sound on" : "Mute"; music.muted = S.muted; showRadio(); if (!FADES && musicOn) sound(0); }
ui.mute.addEventListener("click", (e) => { e.stopPropagation(); S.muted = !S.muted; setSound(); if (HOST.onMute) HOST.onMute(S.muted); });
/* The travelling page (../site) holds this world in a frame and drives it through this: asleep = another world is on
   screen (nothing is drawn here and the song stops); gain = how much of the song is heard while the next world opens;
   onMute = it is told when sound is switched off here, so the other worlds follow; hosted = that page plays this world's
   song itself, from its one player (see FADES above), and heard = it is playing it right now. Opened alone, the page
   ignores all of it. */
const HOST = { embedded: window.parent !== window, entered: false, asleep: false, gain: 1, onMute: null, onTune: null, driven: false, hosted: false, heard: false };      // onTune: it is told when another station is picked here. driven: the travelling page calls sound() itself every frame (a hidden frame's own clock may be slowed by the browser)
const audible = () => !HOST.asleep && HOST.gain >= .5;      // without fades: is this world's song the one to be heard now
function sound(dt) {
  if (HOST.asleep && station !== OWN) { station = OWN; showRadio(); }      // left: the next visit finds this world's own station again
  if (HOST.hosted) return;                // the travelling page plays the song (see FADES above)
  if (!FADES) {                           // on or off (see FADES above)
    if (!musicOn || document.hidden) return;
    if (tuned !== station) { tuned = station; music.src = songOf(tuned); }
    const on = audible();
    music.muted = S.muted || !on;
    if (on && music.paused) music.play().catch(() => {}); else if (!on && !music.paused) music.pause();
    return;
  }
  const change = tuned !== station;       // another station was picked: this one goes down, the file is changed, the new one comes up
  music.volume = clamp(damp(music.volume, musicOn && !HOST.asleep && !change ? STATIONS[tuned].level * HOST.gain : 0, change ? 9 : 1.6, dt));
  if (change && music.volume < .004) { tuned = station; music.src = songOf(tuned); }
  if (!musicOn || document.hidden) return;
  if (HOST.asleep) { if (music.volume < .004 && !music.paused) music.pause(); }
  else if (music.paused) music.play().catch(() => {});
}

/* The loop. When his clip ends he does not jump back to its start: a camera flash goes off (he and the place go bright
   for a few frames), and under it the clip returns to its first frame and plays on. */
const FLASH = { rise: .05, fall: .38 };
let flash = -1, flashCut = false;
clip.addEventListener("ended", () => { if (S.playing) { flash = 0; flashCut = false; } });
function play(on) {
  // Not held back until the clip has loaded (his note, 2026-12-03: on the phone, pressing me in the shrine did nothing).
  // An iPhone may not load a clip at all before it is asked to play, and it takes the asking only from a tap: so the tap
  // asks. Until the clip has its first frame the card keeps the still (S.live); then it plays on from there.
  S.playing = on; used();
  if (on) clip.play().catch(() => {});
  else { clip.pause(); flash = -1; }
}

/* ------------------------------------------------------------------ pointer */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pick() {
  if (!S.inside || !him) return null;
  ndc.set((S.px - V.x) / V.w * 2 - 1, -((S.py - V.y) / V.h * 2 - 1)); ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObject(him)[0];
  if (!hit || !hit.uv) return null;
  if (S.playing) return "him";          // while he moves the still's outline no longer fits: anywhere on his card counts
  const x = Math.floor(hit.uv.x * (himAlpha.w - 1)), y = Math.floor((1 - hit.uv.y) * (himAlpha.h - 1));
  return himAlpha.d[(y * himAlpha.w + x) * 4 + 3] > 60 ? "him" : null;
}
canvas.addEventListener("pointermove", (e) => { S.px = e.clientX; S.py = e.clientY; S.inside = true; S.mx = clamp((e.clientX - V.x) / V.w * 2 - 1, -1, 1); S.my = clamp((e.clientY - V.y) / V.h * 2 - 1, -1, 1); });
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

/* ------------------------------------------------------------------ the brush: the pointer leaves a stroke of the tower's gold, which dries away */
// His ask (2026-12-03): wherever the pointer moves it leaves a paint trail that fades. (The pointer itself is a small
// gold dot, theme.css: he had a paintbrush drawn first and did not like it.)
// His second ask (2026-12-10): "can we make it more paintbrushy? ... Right now, it kind of looks like bottled-up
// cheese." The first stroke had round ends, a few fat even bands, clean sides, and it shrank as it faded. Of three
// mock-ups he picked this one, "Number two": thick oil paint from a flat brush.
// A stroke is one ribbon, drawn over the finished picture by the same renderer. Across it lie the brush's bristles in
// clumps (a small map made once, below): each carries its own amount of paint and its own gold, and a few carry almost
// none, so the stroke has streaks and the lines a brush leaves. Its ridges catch light from the upper left. Both ends
// are ragged, not round: each bristle is set down and lifted at its own place. A slow hand lays a wide, full stroke;
// a fast one a narrower, drier one, where only the fullest bristles leave a mark, and a long stroke runs a little
// dry. As a stroke ages it keeps its width and dries the same way, breaking into streaks while it fades, oldest end
// first. Only a mouse or pen paints (a finger swipes to travel), and nothing is painted for someone who asked for
// less motion.
const PAINT = { life: 1.6, wide: 32, thin: 22, fast: 2.6, ease: 30, rest: .28, jump: 300, step: 3, grain: 380, max: 6000,
  hairs: 15, gaps: .12, cut: [.10, .66], soft: .10, ridge: 3.4, capA: 9, capZ: 6, dry: { speed: .4, run: .12, over: 900, age: .8 } };
// seconds a stroke lasts; its width in px under a slow hand and under a fast one; px per ms that counts as fast; px of
// travel over which the width follows the speed; seconds of stillness, or px in one move, that end a stroke; least px
// between its points; px of stroke per turn of the bristle map; most points drawn at once.
// The brush: how many clumps of bristles; the share of them that carry almost no paint; how much paint a bristle
// needs to leave a mark, wet and dry; how soft that edge is; how strongly the ridges are lit; px of ragged start and
// of ragged end; what dries it: a quick hand, px of stroke over which it runs dry (and by how much), and age
function bristleMap() {
  // across (x) the brush's bristles in clumps, along (y) one turn of the stroke; red = how much paint, green = which
  // gold, blue = where this bristle starts and stops at the stroke's two ends
  const W = 128, H = 512, c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), img = g.createImageData(W, H), d = img.data;
  let seed = 20261210; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const hairs = []; let sum = 0;
  for (let i = 0; i < PAINT.hairs; i++) {
    const wide = .35 + Math.pow(rnd(), 1.6) * 1.7, thin = rnd() < PAINT.gaps;      // a few bristles carry almost nothing: the lines a brush leaves
    hairs.push({ from: sum, wide, load: thin ? .16 + rnd() * .2 : .6 + rnd() * .4, tint: rnd(), stop: rnd(), p: [rnd() * 6.2832, rnd() * 6.2832, rnd() * 6.2832], f: [1 + Math.floor(rnd() * 2), 3 + Math.floor(rnd() * 5), 9 + Math.floor(rnd() * 12)] });
    sum += wide;
  }
  for (let y = 0; y < H; y++) {
    const v = y / H * 6.2832;
    for (let x = 0; x < W; x++) {
      const u = (x + .5) / W, h = hairs.findLast((k) => k.from <= u * sum), within = (u * sum - h.from) / h.wide;
      const drift = .5 + .5 * (.5 * Math.sin(v * h.f[0] + h.p[0]) + .3 * Math.sin(v * h.f[1] + h.p[1]) + .2 * Math.sin(v * h.f[2] + h.p[2]));      // its paint comes and goes: long streaks, short breaks
      const full = .5 + .5 * Math.pow(Math.sin(within * Math.PI), .8);                                       // fullest along its middle, thin between two bristles
      const edge = .3 + .7 * clamp(Math.min(u, 1 - u) / .13);                                               // the outer bristles splay and carry less
      const i = (y * W + x) * 4;
      d[i] = 255 * clamp(h.load * (.38 + .62 * drift) * full * edge + (rnd() - .5) * .07); d[i + 1] = 255 * clamp(h.tint * .7 + drift * .3); d[i + 2] = 255 * h.stop; d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; return t;
}
const pPos = new THREE.BufferAttribute(new Float32Array(PAINT.max * 6), 3), pUv = new THREE.BufferAttribute(new Float32Array(PAINT.max * 4), 2), pInk = new THREE.BufferAttribute(new Float32Array(PAINT.max * 6), 3);
const paintGeo = new THREE.BufferGeometry();
for (const [name, at] of [["position", pPos], ["uv", pUv], ["ink", pInk]]) { at.setUsage(THREE.DynamicDrawUsage); paintGeo.setAttribute(name, at); }
{ // two corners per point, left and right of the stroke; every pair is joined to the next
  const ix = new Uint16Array((PAINT.max - 1) * 6);
  for (let i = 0; i < PAINT.max - 1; i++) ix.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2], i * 6);
  paintGeo.setIndex(new THREE.BufferAttribute(ix, 1)); paintGeo.setDrawRange(0, 0);
}
const paintMat = new THREE.ShaderMaterial({
  uniforms: { map: { value: bristleMap() }, gold: { value: new THREE.Color("#ffc45c") }, pale: { value: new THREE.Color("#fff0cf") }, deep: { value: new THREE.Color("#c4761a") },
    cut: { value: new THREE.Vector2(...PAINT.cut) }, soft: { value: PAINT.soft }, ridge: { value: PAINT.ridge } },
  vertexShader: `
    attribute vec3 ink;      // how much is left (it fades with age), how dry it is (speed, length and age), how far into a ragged end
    varying vec2 vUv; varying vec3 vInk;
    void main() { vUv = uv; vInk = ink; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `
    uniform sampler2D map; uniform vec3 gold; uniform vec3 pale; uniform vec3 deep; uniform vec2 cut; uniform float soft; uniform float ridge;
    varying vec2 vUv; varying vec3 vInk;
    void main() {
      vec4 hair = texture2D(map, vUv);
      float side = 1. - smoothstep(.86, 1., abs(vUv.x * 2. - 1.));
      float stop = .12 + .88 * hair.b;                                                 // each bristle begins and ends at its own place: a ragged end, not a round one
      float body = 1. - smoothstep(stop - .16, stop, vInk.z);
      float at = mix(cut.x, cut.y, vInk.y);                                            // the drier, the fewer bristles leave a mark
      float a = smoothstep(at, at + soft, hair.r) * body * side;
      float thick = smoothstep(at, at + .45, hair.r);
      float tone = hair.g * .6 + thick * .4;
      vec3 c = mix(deep, gold, smoothstep(.12, .46, tone)); c = mix(c, pale, smoothstep(.66, .96, tone));
      float lit = clamp((dFdx(hair.r) - dFdy(hair.r)) * ridge, -1., 1.);              // thick paint: a ridge is lit on its upper left flank and dark on the other
      c = mix(c, pale, max(lit, 0.) * .8) * (1. - .42 * max(-lit, 0.));
      gl_FragColor = vec4(c, a * mix(.82, 1., thick) * vInk.x);
      #include <colorspace_fragment>
    }`,
  transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
});
const paintScene = new THREE.Scene(), paintCam = new THREE.OrthographicCamera(0, innerWidth, 0, innerHeight, -1, 1);      // in screen px, y down: the page's pixels that the picture's rectangle covers
{ const m = new THREE.Mesh(paintGeo, paintMat); m.frustumCulled = false; paintScene.add(m); }
const fitPaint = () => { paintCam.left = V.x; paintCam.right = V.x + V.w; paintCam.top = V.y; paintCam.bottom = V.y + V.h; paintCam.updateProjectionMatrix(); };
addEventListener("resize", fitPaint); fitPaint();

let strokes = [], lifted = true;      // strokes: lists of points { x, y, t, w, nx, ny, d } = where, when, how wide, which way is across, how far along the stroke
function paintPoint(x, y, now) {
  const s = strokes[strokes.length - 1], last = s && s[s.length - 1];
  const dx = last ? x - last.x : 0, dy = last ? y - last.y : 0, d = Math.hypot(dx, dy);
  if (!last || lifted || now - last.t > PAINT.rest || d > PAINT.jump) { lifted = false; strokes.push([{ x, y, t: now, w: PAINT.thin, nx: 0, ny: 0, d: Math.random() * PAINT.grain }]); return; }
  if (d < PAINT.step) return;
  const v = d / Math.max(1, (now - last.t) * 1000), want = PAINT.wide + (PAINT.thin - PAINT.wide) * smooth(v / PAINT.fast);
  const nx = -dy / d, ny = dx / d;
  if (s.length === 1) { last.nx = nx; last.ny = ny; }
  else { const mx = last.nx + nx, my = last.ny + ny, m = Math.hypot(mx, my); if (m > .2) { last.nx = mx / m; last.ny = my / m; } }      // the point before turns half way toward the new direction: no kink in the ribbon
  s.push({ x, y, t: now, w: last.w + (want - last.w) * (1 - Math.exp(-d / PAINT.ease)), nx, ny, d: last.d + d });
}
addEventListener("pointermove", (e) => {
  if (CALM || e.pointerType === "touch") return;
  const all = e.getCoalescedEvents ? e.getCoalescedEvents() : [];      // every place the hand passed since the last frame, not only the last one: a fast stroke stays round
  if (all.length > 1) for (const c of all) paintPoint(c.clientX, c.clientY, (c.timeStamp || e.timeStamp) / 1000); else paintPoint(e.clientX, e.clientY, e.timeStamp / 1000);
});
document.documentElement.addEventListener("pointerleave", () => { lifted = true; });
function paintDraw(now) {
  // lays every living stroke into the ribbon; says whether there is anything to draw
  if (!strokes.length) { if (paintGeo.drawRange.count) paintGeo.setDrawRange(0, 0); return false; }
  for (const s of strokes) { let gone = 0; while (gone < s.length - 1 && now - s[gone + 1].t > PAINT.life) gone++; if (gone) s.splice(0, gone); }
  strokes = strokes.filter((s) => now - s[s.length - 1].t <= PAINT.life);
  const P = pPos.array, U = pUv.array, K = pInk.array, A = PAINT.capA, Z = PAINT.capZ, D = PAINT.dry; let n = 0, hw = 0, ink = 0, dry = 0;
  const pair = (x, y, nx, ny, v, a, e) => {
    let i = n * 6; P[i] = x - nx * hw; P[i + 1] = y - ny * hw; P[i + 2] = 0; P[i + 3] = x + nx * hw; P[i + 4] = y + ny * hw; P[i + 5] = 0;
    K[i] = K[i + 3] = a; K[i + 1] = K[i + 4] = dry; K[i + 2] = K[i + 5] = e;
    i = n * 4; U[i] = 0; U[i + 2] = 1; U[i + 1] = U[i + 3] = v / PAINT.grain; n++;
  };
  for (const s of strokes) {
    if (s.length < 2 || n + s.length + 4 > PAINT.max) continue;
    const a = s[0], z = s[s.length - 1], from = s.from === undefined ? (s.from = a.d) : s.from;      // where the stroke began, kept after its oldest end has dried away
    const read = (p) => {
      const k = clamp(1 - (now - p.t) / PAINT.life);
      hw = p.w / 2; ink = smooth(k / .5);      // it keeps its width as it dries
      dry = clamp(D.speed * (PAINT.wide - p.w) / (PAINT.wide - PAINT.thin) + D.run * clamp((p.d - from) / D.over) + Math.pow(1 - k, 1.5) * D.age);      // a quick hand, a brush running out, and age
    };
    read(a);
    pair(a.x - a.ny * A, a.y + a.nx * A, a.nx, a.ny, a.d - A, 0, 1);        // nothing between the stroke before and this one
    pair(a.x - a.ny * A, a.y + a.nx * A, a.nx, a.ny, a.d - A, ink, 1);      // where the bristles were set down, each a little further than the next
    for (const p of s) { read(p); pair(p.x, p.y, p.nx, p.ny, p.d, ink, 0); }
    pair(z.x + z.ny * Z, z.y - z.nx * Z, z.nx, z.ny, z.d + Z, ink, 1);      // the brush's own edge, under the pointer
    pair(z.x + z.ny * Z, z.y - z.nx * Z, z.nx, z.ny, z.d + Z, 0, 1);
  }
  paintGeo.setDrawRange(0, Math.max(0, n - 1) * 6);
  if (n) { pPos.clearUpdateRanges(); pPos.addUpdateRange(0, n * 6); pPos.needsUpdate = true; pUv.clearUpdateRanges(); pUv.addUpdateRange(0, n * 4); pUv.needsUpdate = true; pInk.clearUpdateRanges(); pInk.addUpdateRange(0, n * 6); pInk.needsUpdate = true; }
  return n > 1;
}

/* ------------------------------------------------------------------ every frame */
const _p = new THREE.Vector3();
function boxOf(points, pad = 0) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of points) { _p.copy(p).project(camera); const x = V.x + (_p.x + 1) / 2 * V.w, y = V.y + (1 - _p.y) / 2 * V.h; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const edge = V.band ? 4 : 10;                          // the box stays on the picture: in a phone's band it does not reach into the lettering above and under it
  x0 = Math.max(x0 - pad, 10); y0 = Math.max(y0 - pad, V.y + edge); x1 = Math.min(x1 + pad, innerWidth - 10); y1 = Math.min(y1 + pad, V.y + V.h - edge);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
const tcText = (t) => { const f = Math.floor(t * 24); const p = (n) => String(n).padStart(2, "0"); return `${p(Math.floor(f / 86400))}:${p(Math.floor(f / 1440) % 60)}:${p(Math.floor(f / 24) % 60)}:${p(f % 24)}`; };
const ease = (t) => t * t * (3 - 2 * t);
const clock = new THREE.Clock();
let T = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), .05);
  if (!HOST.driven) sound(dt);
  if (HOST.asleep) return requestAnimationFrame(frame);      // another world is on screen
  T += dt;
  const onAir = (HOST.hosted ? HOST.heard : musicOn && !music.paused) && !S.muted;      // the radio's light, and the meter on its tuned row
  if (onAir !== radio.onAir) { radio.onAir = onAir; document.body.classList.toggle("on-air", onAir); }

  // --- the camera: the pointer slides it a hand's width, scrolling steps it closer; it keeps looking at the same spot
  S.sx = damp(S.sx, S.mx, 3.2, dt); S.sy = damp(S.sy, S.my, 3.2, dt); S.walkS = damp(S.walkS, S.walk, 3, dt);
  const w = ease(S.walkS);
  const sway = CALM ? 0 : 1;
  const ox = S.sx * .13 + Math.sin(T * .41) * .012 * sway, oy = -S.sy * .045 + Math.sin(T * .33 + 1) * .005 * sway + w * .015;
  camera.position.set(ox, CAM_H + oy, -w * WALK);
  camera.rotation.set(PITCH - oy / 5 + w * .012, ox / 5, 0);
  camera.updateMatrixWorld();
  cover.position.z = -COVER.z - w * WALK;       // the lettering keeps its distance as you step closer: he grows in front of it, it does not

  // --- him: the still until the clip is ready, then the clip (parked on the still's frame while he is not playing)
  S.live = clipReady ? 1 : 0;
  himMat.uniforms.uLive.value = S.live;
  himMat.uniforms.uTime.value = T; himMat.uniforms.uBreath.value = damp(himMat.uniforms.uBreath.value, S.playing || CALM ? 0 : 1, 4, dt);
  if (!S.playing && clipReady && Math.abs(clip.currentTime - stillT) > .05 && !clip.seeking) park();
  let fl = 0;
  if (flash >= 0) {
    flash += dt;
    if (!flashCut && flash >= FLASH.rise) { flashCut = true; clip.currentTime = 0; clip.play().catch(() => {}); }
    fl = flash < FLASH.rise ? flash / FLASH.rise : Math.exp(-(flash - FLASH.rise) / (FLASH.fall / 3));
    if (flash > FLASH.rise + FLASH.fall * 2) { flash = -1; fl = 0; }
  }
  himMat.uniforms.uFlash.value = fl; farMat.uniforms.uFlash.value = stepMat.uniforms.uFlash.value = fl * .55;
  coverMat.uniforms.uShow.value = damp(coverMat.uniforms.uShow.value, .96, 2.2, dt);
  if (lights) {
    const u = (T + sparkShift - SPARKLE.first) % SPARKLE.every, on = !CALM && T + sparkShift >= SPARKLE.first && u < SPARKLE.lasts;
    lights.material.uniforms.uBurst.value = on ? smooth(u / .5) * (1 - smooth((u - SPARKLE.lasts + 1.6) / 1.6)) : 0;      // it comes on in half a second and dies away
    lights.material.uniforms.uTime.value = CALM ? 0 : T; lights.material.uniforms.uSize.value = 4.2 * renderer.getPixelRatio() * V.h / 810;
  }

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
  const tight = b.y - V.y < Math.max(V.h * .12, 34), roomUnder = b.y + b.h < V.y + V.h - 64;      // measured on the picture, so in a phone's band the label stays on it too
  ui.focus.classList.toggle("under", tight && roomUnder); ui.focus.classList.toggle("in", tight && !roomUnder);
  ui.focus.style.visibility = S.inside || S.playing ? "visible" : "hidden";
  document.body.classList.toggle("aim", !!S.hover || S.playing);
  document.body.classList.toggle("playing", S.playing);
  ui.tc.textContent = tcText(S.playing ? clip.currentTime : T);
  const wet = paintDraw(performance.now() / 1000);

  if (V.band) { renderer.setScissorTest(false); renderer.clear(); renderer.setScissorTest(true); }      // the bars above and under the band, every frame (the browser does not keep them)
  renderer.render(scene, camera);
  if (wet) { renderer.autoClear = false; renderer.render(paintScene, paintCam); renderer.autoClear = true; }      // the brush's paint, over the finished picture
  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------ start */
(async () => {
  try {
    const L = await (await fetch("img/layers.json")).json();
    stillT = L.still_time;
    const [farTex, stepTex, himTex] = await Promise.all([load("img/far.jpg"), load("img/floor.jpg"), load("img/him.png")]);
    for (const t of [farTex, stepTex]) { t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.needsUpdate = true; }
    himTex.generateMipmaps = true; himTex.minFilter = THREE.LinearMipmapLinearFilter; himTex.needsUpdate = true;
    farMat.uniforms.uMap.value = farTex; stepMat.uniforms.uMap.value = stepTex; stepMat.uniforms.uTop.value = L.floor_top;
    himMat.uniforms.uClip.value = clipTex;
    makeHim(himTex, L); makeLights(farTex.image);
    await Promise.all([FACE.name(120), FACE.turn(40), FACE.plain(32)].map((f) => document.fonts.load(f, "Samurai\u00b0 Ramen 2026").catch(() => {})));   // the cover is drawn with the page's lettering
    layCover();
    if (!LAZY) clip.load(); setSound(); startMusic();
    document.body.classList.add("ready");
    requestAnimationFrame(frame);
  } catch (err) {
    ui.load.classList.add("failed"); ui.load.textContent = `Paris did not load (${err.message}). Open this page through the local preview, not as a file.`;
    console.error(err);
  }
})();
// where the tower's lantern is on the page right now, in CSS pixels (the travelling page's opening starts from it)
const beaconV = new THREE.Vector3();
const beacon = () => { camera.updateMatrixWorld(); at(BEACON[0], BEACON[1], FARZ, beaconV).project(camera); return [V.x + (beaconV.x + 1) / 2 * V.w, V.y + (1 - beaconV.y) / 2 * V.h]; };
// and where the far picture's four corners are (top left, top right, bottom right, bottom left): the opening lays the
// picture's lights (img/lights.jpg) over the black exactly there, so each lamp is in its place when the place lights up
const farQuad = () => { camera.updateMatrixWorld(); return [[0, 0], [PW, 0], [PW, PH], [0, PH]].map(([px, py]) => { at(px, py, FARZ, beaconV).project(camera); return [V.x + (beaconV.x + 1) / 2 * V.w, V.y + (1 - beaconV.y) / 2 * V.h]; }); };
window.__world = { S, V, camera, clip, play, scene, cover, layCover, COVER, music, MUSIC, beacon, farQuad, PAINT, paintPoint, strokes: () => strokes, him: () => him, himPts: () => himPts, himMat, lights: () => lights, SPARKLE, sparkle: (at = 0) => { sparkShift = SPARKLE.first + at - T; }, clock: (t) => (t === undefined ? T : (T = t)),
  HOST, FADES, sound, frame, startMusic, STATIONS, tune, station: () => STATIONS[station].key, mute: (m) => { S.muted = m; setSound(); }, leave: () => { if (S.playing) play(false); } };   // for checking in the console
