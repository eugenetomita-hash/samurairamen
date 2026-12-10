// MOCK-UP, local only. The shrine world: the closing one (how I grew it, work with me).
// He stands still under the big gate, cut out of the 1.2 s frame of the real swap clip. The place is the approved wide
// shrine picture without him, in RIGID flat pieces: the ground (lying flat), the big gate (upright, where its posts
// meet the ground) and everything behind it (one upright picture, far off). Nothing bends. The pointer slides the
// camera a hand's width and scrolling steps closer; because the pieces are at different distances they slide against
// each other: he against the gate, the gate against the shrine building behind it.
// Clicking him plays HIM: his own moves from the clip, cut out of every frame. The phone stood still for this clip, so
// nothing is steadied and nothing is resized: every frame sits exactly where it was filmed.
// His name is lettered on the gate's two posts, the way the gates at this shrine carry the names of those who gave them.
// Two of Kurojima's samurai stand on the path behind him: the only solid things here (models/, from tools/make_samurai.py in the repository).
// Four of his edits hang in the air at his sides, each on its own screen (see "my edits"; edits/, from tools/make_edits.py in the repository).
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
let TANV = .66;                         // half of what the lens takes in, top to bottom (set by fit)
/* A phone held upright (his ask, 2026-12-03: like a wide video on TikTok, "it doesn't have to take up the whole entire
   frame"). There the picture is not cut down to the tall screen, where I filled it, large and soft, with the lettering
   laid over me: it keeps its wide shape and lies across the middle of the page as a band, with the night's own colour
   (the theme's --bar) above and under it, where the theme sets the lettering. V is the picture's rectangle on the
   page, in CSS pixels: everything that used to measure the picture by the window measures it by V. The canvas itself
   still covers the whole page (so a finger anywhere on it still travels); only the part inside V is drawn on. */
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
  const tanV = TANV = a >= PW / PH ? (CX / F) / a : CY / F;      // make the picture cover its rectangle
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tanV)); camera.zoom = ZOOM; camera.aspect = a; camera.updateProjectionMatrix();
  U = V.w / (2 * Math.min(CX, CY * a) / ZOOM);
  document.body.classList.toggle("band", V.band);
  const st = document.documentElement.style; st.setProperty("--band-top", `${V.y}px`); st.setProperty("--band-bottom", `${V.y + V.h}px`);      // for the theme: where the band's two edges are
}
addEventListener("resize", fit); fit();
const loader = new THREE.TextureLoader();
const load = (url) => new Promise((ok, no) => loader.load(url, (t) => { t.anisotropy = renderer.capabilities.getMaxAnisotropy(); ok(t); }, undefined, () => no(new Error(url))));
const flat = (o) => Object.assign(o, { transparent: true, depthTest: false, depthWrite: false });
const ORDER = { glow: 1, floor: 2, gate: 3, ink: 3.2, shade: 3.3, guard: 3.4, flies: 3.5, screen: 3.6, him: 4, open: 10 };      // back to front: my edits' screens hang between the samurai and me, and come before everything when one is brought up close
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

/* A few maple leaves come down (his word, 2026-12-05, on "a little life in each place": "Let's just do number 4 as
   well"; the picture has a red maple at its upper left). Each falls in its own time from above the picture's top edge,
   rocking from side to side and turning over, and stays away a while before it comes again: two or three in the air at
   once. They fall to the sides of him and behind, like the fireflies, and go dark with the place when the lights dip. */
let leaves = null;
function makeLeaves() {
  const N = 8, pos = [], seed = [];
  let r = 23; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < N; n++) { const side = rnd() < .6 ? -1 : 1; pos.push(side * (.55 + rnd() * 2.7), 0, -(1.7 + rnd() * 3.4)); seed.push(rnd(), rnd(), rnd(), rnd()); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 4));
  leaves = new THREE.Points(geo, new THREE.ShaderMaterial(flat({
    uniforms: { uTime: { value: 0 }, uSize: { value: 30 }, uDim: dim },
    vertexShader: `attribute vec4 aSeed; uniform float uTime, uSize; varying float vShow, vTurn, vFlip, vTone;
      void main() {
        float top = 1.15 + .95 * -position.z;                                    // metres up: just above the picture's top edge at its distance
        float fall = top / (.5 + .25 * aSeed.y), every = fall + 5. + 13. * aSeed.x;      // seconds on its way down, and until it comes again
        float t = mod(uTime + aSeed.z * every, every) / fall, sw = t * fall;      // 0..1 while it falls; seconds since it let go
        vec3 p = position + vec3(sin(sw * (1.1 + .7 * aSeed.w) + aSeed.x * 20.) * .2 + sw * .05 * (aSeed.z - .4), top * (1. - t), sin(sw * .9 + aSeed.y * 20.) * .1);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        vShow = step(t, 1.) * (1. - smoothstep(.95, 1., t));                      // it is gone as it reaches the ground
        vTurn = sw * (1.3 + 1.4 * aSeed.w) * (aSeed.x < .5 ? 1. : -1.) + aSeed.z * 6.;
        vFlip = cos(sw * (2.1 + 1.7 * aSeed.y) + aSeed.w * 6.); vTone = aSeed.w;
        gl_PointSize = uSize * (.8 + .5 * aSeed.x) / -mv.z; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float vShow, vTurn, vFlip, vTone; ${DARK}
      void main() {
        vec2 q = gl_PointCoord - .5; float cs = cos(vTurn), sn = sin(vTurn); q = vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y);
        q.y /= max(.22, abs(vFlip));                                             // seen nearly edge-on as it turns over
        float edge = .5 + .5 * pow(abs(cos(atan(q.y, q.x) * 2.5)), .7);          // five points, as a maple's
        float m = (1. - smoothstep(edge - .16, edge, length(q) * 2.)) * vShow;
        if (m < .01) discard;
        gl_FragColor = vec4(dark(mix(vec3(.6, .09, .05), vec3(.92, .4, .1), vTone) * (.5 + .32 * abs(vFlip))), m);
      }`,
  })));
  leaves.frustumCulled = false; leaves.renderOrder = ORDER.flies - .02; scene.add(leaves);
}

/* ------------------------------------------------------------------ the guards: two of Kurojima's samurai on the path */
// His ask (2026-12-03): pull some of the 3D models we made for Kurojima into this world. These are the game's own
// soldiers in their armour, as the history Shorts dress them, each with its sheathed sword, an idle clip and a dance
// (tools/make_samurai.py in the repository writes models/*.glb). Everything else here is a flat piece of the picture; these are
// solid, so the camera's slide shows a little of their sides.
// His note the same day, on the first try (out by the gate's posts): "they should be put on the path", "he's kind of
// just floating", "closer to me also". So they stand ON the paving, one at each side of him and a step and a half
// behind (measured on the picture's own ground the path to the steps is 2 m wide, and up to about 3 m from the phone
// the side paths join it, so the stones reach out to both sides there). At +-.8 m he hid most of each; at +-1.15 they
// stand clear of his sleeves in a wide window. The page's lettering lies over their shins where it has to (the
// lower corners; more of it in a narrow window): it stays readable there, and it is the price of standing this near.
// They are lit as he is, go dark with the place, and come after everything else has loaded: the world never waits
// for them.
// His ask after that ("All right, looks good"): "they should be interactable": the pointer over one of them does what
// it does over me, and a click plays the Mixamo dance he downloaded ("Locking Hip Hop Dance") on that samurai. Each
// model carries two clips, "idle" and "dance". A click on a samurai starts his dance, a second click stops it, and
// left alone he dances it through once (15 s) and goes back to standing guard. My own clip is left as it is, so all
// three of us can move at once. The focus box is laid round his head, hands, elbows, knees and feet as they are in
// that frame, so it follows him while he dances.
const GUARDS = [      // x, z: metres to the side of the path's middle line and in front of the phone; turn: how far he is turned toward the path; at: where his clip starts
  { file: "models/guard_red.glb", x: -1.15, z: 2.95, turn: .25, at: 0 },
  { file: "models/guard_black.glb", x: 1.15, z: 3.1, turn: -.25, at: 3.1 },
];
const SHADE = { wide: 1.5, deep: 1.3, toward: .12, dark: .82 };      // the dark patch under each (metres; it lies a little toward the phone, the lanterns being behind them) and how dark its middle is
const LIGHT = { sky: 1.15, key: 2.3, rim: 2.6, room: .42 };      // how strong: the night from above, the lanterns in front, the gate behind, and what the lacquer mirrors
const STEP = { in: .3, out: .55 };      // seconds: from the stand into the dance, and from the dance back into the stand
const MARKS = ["HeadTop_End", "Head", "Hips", "LeftHand", "RightHand", "LeftForeArm", "RightForeArm", "LeftLeg", "RightLeg", "LeftFoot", "RightFoot", "LeftToe_End", "RightToe_End"].map((n) => "mixamorig" + n).concat("sode_l_tip", "sode_r_tip");      // the joints the focus box is laid round (and the shoulder plates' edges)
const HELM = .17;                      // the helmet and its horns stand this far above the top of the head (metres)
const guards = [], lamps = [];
function setDance(g, on) {
  if (!g.dance || g.dancing === on) return;
  g.dancing = on;
  if (on) { g.dance.reset().play(); g.stand.crossFadeTo(g.dance, STEP.in, false); g.settle = 0; }
  else { g.stand.enabled = true; g.dance.crossFadeTo(g.stand, STEP.out, false); g.settle = STEP.out + .2; }      // settle: how long the mixer still has to run for the way back (it stands still otherwise where motion is to be spared)
}
function guardPts(g) {                 // where his joints are now, plus the helmet's top
  g.marks.forEach((o, i) => o.getWorldPosition(g.pts[i]));
  g.pts[g.marks.length].copy(g.pts[0]).y += HELM;
  return g.pts;
}
async function makeGuards() {
  const [{ GLTFLoader }, { DRACOLoader }, { RoomEnvironment }] = await Promise.all([import("three/addons/loaders/GLTFLoader.js"), import("three/addons/loaders/DRACOLoader.js"), import("three/addons/environments/RoomEnvironment.js")]);
  const draco = new DRACOLoader().setDecoderPath("https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/");
  const gltf = new GLTFLoader().setDRACOLoader(draco);
  const pmrem = new THREE.PMREMGenerator(renderer), room = pmrem.fromScene(new RoomEnvironment(), .04).texture; pmrem.dispose();
  // a soft dark patch on the stones under each: it is what sets his feet on the path
  const sc = document.createElement("canvas"); sc.width = sc.height = 128;
  const sg = sc.getContext("2d"), grad = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(0,0,0,${SHADE.dark})`); grad.addColorStop(.4, `rgba(0,0,0,${SHADE.dark * .62})`); grad.addColorStop(.75, `rgba(0,0,0,${SHADE.dark * .2})`); grad.addColorStop(1, "rgba(0,0,0,0)");
  sg.fillStyle = grad; sg.fillRect(0, 0, 128, 128);
  const shadeTex = new THREE.CanvasTexture(sc);
  const sky = new THREE.HemisphereLight(0x6f84c8, 0x3a2a22, LIGHT.sky), key = new THREE.DirectionalLight(0xffb880, LIGHT.key), rim = new THREE.DirectionalLight(0xff6a30, LIGHT.rim);
  key.position.set(.6, 2.6, 3); rim.position.set(0, 3.4, -5);
  for (const l of [sky, key, rim]) { l.userData.full = l.intensity; lamps.push(l); scene.add(l); }
  await Promise.all(GUARDS.map(async (G) => {
    const g = await gltf.loadAsync(G.file), body = g.scene, mats = new Set();
    body.position.set(G.x, 0, -G.z); body.rotation.y = G.turn;
    body.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false; o.renderOrder = ORDER.guard;
      for (const m of [].concat(o.material)) {      // drawn in the pictures' own order (after the gate, before him), solid among themselves
        m.transparent = true; m.depthTest = m.depthWrite = true; m.opacity = 0; m.envMap = room; m.envMapIntensity = LIGHT.room; mats.add(m);
        for (const t of [m.map, m.roughnessMap]) if (t) t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      }
    });
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(SHADE.wide, SHADE.deep), new THREE.MeshBasicMaterial(flat({ map: shadeTex, opacity: 0 })));
    shade.rotation.x = -Math.PI / 2; shade.position.set(G.x, .004, -G.z + SHADE.toward); shade.renderOrder = ORDER.shade; shade.frustumCulled = false;
    const mixer = new THREE.AnimationMixer(body), named = (n) => g.animations.find((a) => a.name === n);
    const idle = named("idle") || g.animations[0], step = named("dance");
    const stand = idle ? mixer.clipAction(idle) : null, dance = stand && step ? mixer.clipAction(step) : null;
    if (stand) { stand.play(); mixer.setTime(G.at); }
    if (dance) { dance.setLoop(THREE.LoopOnce, 1); dance.clampWhenFinished = true; }      // at its end he holds the last pose while the stand comes back
    const marks = MARKS.map((n) => body.getObjectByName(n)).filter(Boolean);
    const me = { G, body, shade, mixer, mats: [...mats], show: 0, stand, dance, dancing: false, settle: 0, hips: body.getObjectByName("mixamorigHips"), marks, pts: Array.from({ length: marks.length + 1 }, () => new THREE.Vector3()) };
    mixer.addEventListener("finished", (e) => { if (e.action === dance) setDance(me, false); });
    scene.add(shade, body); guards.push(me);
  }));
  draco.dispose();
  standGuards();
}
function standGuards() { for (const g of guards) g.body.visible = g.shade.visible = wide; }      // a narrow window has no room for them beside me
let guardsAsked = false;
function wantGuards() {                                      // they are fetched only where they can be seen (the whole picture: a wide window, or a phone's band)
  if (!wide || guardsAsked) return;
  guardsAsked = true;
  makeGuards().catch((err) => console.warn("The guards did not load:", err));      // the place stands without them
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
  wide = V.band || (innerWidth / innerHeight >= .8 && innerWidth > 760);      // narrower than that (and not a phone's band) the posts leave the window: the page's own lettering carries the name
  document.body.classList.toggle("tall", !wide);
  for (const m of inks) m.visible = wide;
  if (document.body.classList.contains("ready")) wantGuards();
  standGuards();
}
addEventListener("resize", layOut);

/* ------------------------------------------------------------------ him: one flat upright card */
// The card shows the still cut-out until his clip is ready, then the clip (paused on the same frame). The clip file
// holds his colour on its left half and his cut-out on its right half.
const LAZY = (() => { try { return /[?&]lazyclip\b/.test(location.search) || /[?&]lazyclip\b/.test(parent.location.search); } catch (e) { return false; } })();      // ?lazyclip, for checking: the clip is not loaded before it is asked to play, as on an iPhone
const clip = document.createElement("video");
clip.src = "img/him.mp4"; clip.loop = false; clip.muted = clip.defaultMuted = true; clip.volume = 0; clip.playsInline = true; clip.preload = LAZY ? "none" : "auto";
const clipTex = new THREE.VideoTexture(clip);
/* Me, sharper, as in Paris (his word on the other two places, 2026-12-05: "let's sharpen both of those"). The cut-out
   and the clip are made from an upscaled copy of the same clip (make_shrine_him_hd.py) and hold one and a half times
   the pixels each way; the clip is 2160 x 1638. Where the window shows me smaller than that both are read through
   smaller copies of themselves (mipmaps, here and for the still below). A phone that cannot play a picture this large
   gets the 720p clip it had before. He rests on another frame now (3.07 s: he stands still there, facing the phone). */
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
    p.y += uTall * uBreath * .006 * smoothstep(.36, .68, uv.y) * pow(.5 + .5 * sin(uTime * 1.43), 1.5);      // from the hips up, a breath every four seconds and a bit
    p.x += uTall * uBreath * .004 * uv.y * uv.y * sin(uTime * .57 + 1.3);                                       // and he leans a hair, slowly
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`;
let stillT = 3.065, clipReady = false, him = null, himAlpha = null, himPts = [];
const park = () => { try { clip.currentTime = stillT; } catch (e) { /* not loaded yet */ } };
clip.addEventListener("loadeddata", park);
clip.addEventListener("seeked", () => { himMat.uniforms.uClip.value = clipTex; clipTex.needsUpdate = true; clipReady = true; });      // the card takes the clip only once it has a frame to show
const himMat = new THREE.ShaderMaterial(flat({
  uniforms: { uStill: { value: black }, uClip: { value: black }, uLive: { value: 0 }, uDim: dim, uTime: { value: 0 }, uBreath: { value: 0 }, uTall: { value: 1 }, uRim: { value: RIM } }, vertexShader: HIM_VERT,
  fragmentShader: `uniform sampler2D uStill, uClip; uniform float uLive, uRim; varying vec2 vUv; ${DARK}
    float cutAt(vec2 p, float b) { p = clamp(p, 0., 1.); return mix(texture2D(uStill, p, b).a, smoothstep(.07, .93, texture2D(uClip, vec2(.5 + max(p.x, .006) * .5, p.y), b).g), uLive); }      // how much of him is there, read soft
    void main() {
      vec4 s = texture2D(uStill, vUv, -.5);          // -.5: the sharper of two copies a little longer
      vec4 v = vec4(texture2D(uClip, vec2(vUv.x * .5, vUv.y), -.5).rgb, smoothstep(.07, .93, texture2D(uClip, vec2(.5 + max(vUv.x, .006) * .5, vUv.y), -.5).g));
      vec4 c = mix(s, v, uLive);
      if (uRim > 0.) {      // the lanterns at either side catch his edges, most where they hang
        float open = max(1. - cutAt(vUv + vec2(-.012, .002), 2.), 1. - cutAt(vUv + vec2(.012, .002), 2.));
        float rim = smoothstep(.45, 1., open) * (.35 + .65 * smoothstep(1., .3, vUv.y));      // a thin line down each side
        c.rgb += vec3(1., .52, .22) * rim * uRim * .24 * (.55 + .9 * dot(c.rgb, vec3(.3, .6, .1)));
      }
      gl_FragColor = vec4(dark(c.rgb), c.a);
    }`,
}));
function makeHim(tex, L) {
  const [a, b, c, d] = L.corners;                         // his frame's corners on the plate: top left, top right, bottom right, bottom left
  himMat.uniforms.uStill.value = tex;
  him = new THREE.Mesh(patch(L.corners, HIM_Z, 4, 12), himMat); him.frustumCulled = false; him.renderOrder = ORDER.him; scene.add(him);
  him.geometry.computeBoundingBox(); himMat.uniforms.uTall.value = him.geometry.boundingBox.max.y - him.geometry.boundingBox.min.y;      // his card's height, metres: the breath is measured against it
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
  hover: null, listHover: null,     // what the pointer is on: "him", a samurai or one of my edits' screens; and the edit the keyboard is on
  playing: false, live: 0, muted: false, used: false,
  open: null, openK: 0,             // the edit brought up close (see "my edits"), and how far it has come
  box: { x: innerWidth / 2 - 22, y: innerHeight / 2 - 22, w: 44, h: 44 },
};
const used = () => { if (!S.used) { S.used = true; ui.hint.classList.add("gone"); } };
// Sound: this world's own song (his pick, 2026-12-03: Nujabes, "Luv(sic)", the song of his intro video); his clip is
// always silent.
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
const MUSIC = { level: .085 };      // quiet, and level with the other worlds' songs (this file is -10.5 LUFS; was .16 until he found it a bit too loud). After changing it run tools/make_quiet.py
let musicOn = false;
/* The needle (his ask, 2026-12-04: "Before the actual thing starts, I want like a record player, like a little buzz").
   Each time the song is to be heard again (on arriving here, or when the sound is switched back on) the player's arm
   comes down first, the needle lands with its soft thump and its crackle, and only then the song comes in over it.
   The sound is a take from ElevenLabs (sound/needle.mp3: the landing brought down, the crackle up; the three takes
   are in ../needle-takes). NEEDLE: its loudness; how long the arm takes to come down (the theme's .arm takes as
   long); how long the crackle is alone before the song; and head, the silence at the front of the quiet copy that
   phones play (tools/make_quiet.py reads level and head): where the travelling page plays the songs from its one
   player, that copy is simply played before the song, and the arm comes down during its silence. */
const NEEDLE = { level: .5, arm: .8, lead: 1.1, head: .55 };
const needle = new Audio(FADES ? "sound/needle.mp3" : "sound/needle_quiet.mp3"); needle.preload = "auto";
let drop = -1;                            // seconds since the arm started down; -1: it lies on its rest
function needleStep(dt, want) {           // true once the song may come in
  if (!want) { if (drop >= 0) { drop = -1; needle.pause(); } return false; }
  if (drop < 0) drop = 0;
  const was = drop, at = FADES ? NEEDLE.arm : NEEDLE.arm - NEEDLE.head;
  drop += dt;
  if (was < at && drop >= at) { needle.currentTime = 0; needle.play().catch(() => {}); }
  return drop >= NEEDLE.arm + NEEDLE.lead;
}
const STARTS = ["pointerdown", "keydown", "touchend", "click"];      // what may start the song. On an iPhone a finger coming down does not count as a tap; its lifting does
function startMusic() {
  if (HOST.hosted || musicOn || document.hidden || (HOST.embedded && !HOST.entered)) return;      // inside the travelling page: not before its way in has been clicked
  music.muted = S.muted || (!FADES && !audible());       // where it cannot be faded, a song that is not to be heard yet starts silenced (the tap still unlocks it) and is stopped at once
  music.play().then(() => { musicOn = true; for (const type of STARTS) removeEventListener(type, startMusic, true); sound(0); }).catch(() => {});   // refused until the first click, tap or key
  needle.muted = true; needle.play().then(() => { needle.pause(); needle.currentTime = 0; needle.muted = S.muted; }).catch(() => {});      // the same tap lets the needle's sound be played later
}
for (const type of STARTS) addEventListener(type, startMusic, true);
document.addEventListener("visibilitychange", () => { if (!musicOn) return; if (document.hidden) music.pause(); else if (FADES) music.play().catch(() => {}); else sound(0); });
if (!FADES) for (const type of ["pointerdown", "touchend"]) addEventListener(type, () => { if (musicOn) sound(0); }, true);      // should the phone refuse to start a song by itself on arriving here, the next tap starts it
function setSound() { ui.mute.textContent = S.muted ? "Sound on" : "Mute"; music.muted = needle.muted = S.muted; if (S.open && S.open.video) S.open.video.muted = S.muted; if (!FADES && musicOn) sound(0); }
ui.mute.addEventListener("click", (e) => { e.stopPropagation(); S.muted = !S.muted; setSound(); if (HOST.onMute) HOST.onMute(S.muted); });
/* The travelling page (../site) holds this world in a frame and drives it through this: asleep = another world is on
   screen (nothing is drawn here and the song stops); gain = how much of the song is heard while the next world opens;
   onMute = it is told when sound is switched off here, so the other worlds follow; hosted = that page plays this world's
   song itself, from its one player (see FADES above), and heard = it is playing it right now. Opened alone, the page
   ignores all of it. */
const HOST = { embedded: window.parent !== window, entered: false, asleep: false, gain: 1, onMute: null, driven: false, hosted: false, heard: false };      // driven: the travelling page calls sound() itself every frame (a hidden frame's own clock may be slowed by the browser)
const audible = () => !HOST.asleep && HOST.gain >= .5 && !S.open;      // is this world's song the one to be heard now (not under one of my edits: it has its own sound, and the arm goes back to its rest)
function sound(dt) {
  if (HOST.hosted) return;                // the travelling page plays the song (see FADES above)
  if (!FADES) {                           // on or off (see FADES above)
    if (!musicOn || document.hidden) return;
    const on = audible(), ready = needleStep(dt, on && !S.muted);      // the needle first, then the song
    music.muted = needle.muted = S.muted || !on;
    if (on && ready) { if (music.paused) music.play().catch(() => {}); } else if (!music.paused) music.pause();
    return;
  }
  const ready = needleStep(dt, musicOn && !S.muted && audible());      // the needle first: the song waits for it, stopped where it was
  needle.volume = clamp(NEEDLE.level * HOST.gain);
  music.volume = clamp(damp(music.volume, ready ? MUSIC.level * HOST.gain : 0, S.open ? 7 : 1.6, dt));      // out quickly under an edit: two songs at once is noise
  if (!musicOn || document.hidden) return;
  if (HOST.asleep || !ready) { if (music.volume < .004 && !music.paused) music.pause(); }
  else if (music.paused) music.play().catch(() => {});
}

/* The loop. When his clip ends he does not jump back to its start: the lanterns go out (the whole place drops to
   night for a moment, only the fireflies stay lit), and in the dark the clip returns to its first frame and plays on
   as the light comes back. */
const DIP = { fall: .16, hold: .08, rise: .55 };
let dip = -1, dipCut = false;
clip.addEventListener("ended", () => { if (S.playing) { dip = 0; dipCut = false; } });
function play(on) {
  // Not held back until the clip has loaded (his note, 2026-12-03: on the phone, pressing me in the shrine did nothing).
  // An iPhone may not load a clip at all before it is asked to play, and it takes the asking only from a tap: so the tap
  // asks. Until the clip has its first frame the card keeps the still (S.live); then it plays on from there.
  S.playing = on; used();
  if (on) clip.play().catch(() => {});
  else { clip.pause(); dip = -1; }
}

/* ------------------------------------------------------------------ my edits: four screens hanging in the air */
/* His asks (2026-12-10). First: "on the last slide, I want you to add edits that I've made. Like the fast-cut ones to
   music." They went up as a row of small slips in the top left corner, and he said: "I want it kind of in a similar
   format to the Cyberpunk universe. Not just in the corner. I want them floating around." So they hang in the air
   round me the way the rooftop's work videos do, two at each side, each in its own shape (they are not all upright),
   and drift a little where they hang. The four are the ones he sent by file that day (he sent five and took Maxilla
   Take It back out: the same format as Gods Envy).
   Later that day: "increase the size just a little bit", "have somewhere on the page that explains that these are
   edits, because it just looks like random [things] floating in the sky", and two of the names had to go ("Getting
   Mogged" and "Into Manlets": not words for a page an employer reads). So each is about a tenth larger; the page says
   what they are, once (its .cuts block: "My edits", over the two on the left, or under my name in a tall window; the
   screens keep clear of it, hang); and those two are shown here as Side by Side and Stand Tall. The edits themselves
   are his finished files, unchanged, under their old names in Videos/Finished Videos.
   Pointing at one runs it silently where it hangs; pressing it brings it up close and plays it from its start, going
   round, with its own sound: the lanterns go out while it plays (frame, below) and this world's song stops, the record
   player's arm going back to its rest. Closing it (a click anywhere, or Escape) brings the needle down again.
   S.open is the edit brought up close; the travelling page reads it too: the wheel does not travel under it, and where
   that page plays the songs itself it stops this world's.
   tools/make_edits.py makes the copies in edits/: the clip, its sound brought down to the page's level in the file
   itself, and a cover. To change the edits: this table and the one in that file (same keys, same order), run it,
   then build.
   Where each hangs is measured on the picture as the phone saw it (plate pixels): its middle (px, py), its width (w),
   z metres away, turned toward me (yaw) and leaning back (tilt).
   - far: a window with room at my sides. Each has a place among the page's own blocks (slot), and hang measures those
     blocks, so nothing lies over the lettering whatever the window's shape: tl under "My edits"; bl under that one,
     over "How I grew it" and to the right of the side note; tr beside the record player, between it and the gate's
     post (or, without room there, under the player); br under the player, over the ask. px, py and w are for a window
     that shows the picture's whole width: as it narrows they draw in toward the middle.
     (Until that evening they hung two and two by px and py alone, and in a browser's real window, which is wider and
     lower than 16:9, the two on the right lay over the record player's name and over the ask.)
   - near: a phone held upright, and any window too narrow for that, which shows little more than me. There they hang
     small round my head: two over it, across the gate's beam, and one at each side of it. x is counted from the
     picture's middle in halves of the shown width, w in those halves too; top: it hangs just under "My edits" (or the
     page's top line), wherever that falls on the picture. */
const EDITS = [
  { key: "stand-tall", title: "Stand Tall", ratio: 4 / 3, far: { slot: "br", px: 2349, py: 700, w: 304, z: 2.1, yaw: -.42, tilt: .02 }, near: { x: .56, top: true, w: .68, z: 1.9, yaw: -.16, tilt: .05 } },
  { key: "flat-maxilla", title: "Flat Maxilla Geniuses", ratio: 16 / 9, far: { slot: "tl", px: 544, py: 400, w: 380, z: 1.7, yaw: .38, tilt: .06 }, near: { x: -.5, top: true, w: .86, z: 1.7, yaw: .14, tilt: .05 } },
  { key: "side-by-side", title: "Side by Side", ratio: 9 / 16, far: { slot: "bl", px: 479, py: 760, w: 238, z: 1.9, yaw: .44, tilt: .04 }, near: { x: -.74, py: 470, w: .42, z: 1.7, yaw: .3 } },
  { key: "gods-envy", title: "Gods Envy", ratio: 1, far: { slot: "tr", px: 2031, py: 325, w: 238, z: 1.55, yaw: -.3, tilt: .02 }, near: { x: .62, py: 490, w: .37, z: 1.8, yaw: -.3 } },
];
const HANG = { near: 900, edgeL: 40, edgeR: .09, guardL: 650, guardR: 600, give: 135, beamL: 575, postR: 505, slack: 20, cap: 400, under: 58, clear: 12, row: 44, beside: 14 };
// HANG, plate px unless said: a window showing less than `near` to each side of the picture's middle hangs them "near".
// far: each stays inside the window's edge by edgeL on the left and, on the right, by edgeR of the shown half (the clock
// stands at that edge). From the picture's middle, the two lower ones come no nearer than the samurai (guardL, guardR,
// less `give` as the window narrows to nothing: there is not room for both), the one at the top left no nearer than the
// end of the gate's beam (beamL), the one at the top right no nearer than the outside of its right post, where my name
// is lettered (postR); slack: a place this much too narrow still takes its screen. How much room a screen takes up,
// turned as it hangs, is worked out from the camera (reach). near: sizes stop growing once `cap` shows to each side;
// under: the page's top line (my name, the sound button) ends this many CSS px down, should "My edits" not be there
// to measure. Both: clear: they keep this many CSS px off the page's blocks above and under them; row: and this far
// off each other, one over the other; beside: this many CSS px off a block at their side (the record player, the side
// note: move, scroll, click me)
const DRIFT = { side: 12, up: 15, turn: .035, roll: .014 };      // how far each drifts where it hangs: plate px to the side and up and down, radians turning and tipping
const FILL = { h: .74, w: .8, narrow: .92 };      // brought up close: this much of the window's height, or of its width (of a narrow window's width)
const TAP = matchMedia("(pointer: coarse)").matches ? "Tap" : "Click";      // what a visitor does to close one: a finger taps
// How their frames are drawn belongs to the theme: the --frame-* values of theme.css (sizes there are parts of a
// screen's shorter side, so a small screen and a large one are framed alike).
const themed = getComputedStyle(document.documentElement);
const themeNum = (name, or) => { const v = parseFloat(themed.getPropertyValue(name)); return Number.isFinite(v) ? v : or; };
const themeRGB = (name, or) => { const m = /^#([0-9a-f]{6})$/i.exec(themed.getPropertyValue(name).trim()), n = parseInt(m ? m[1] : or, 16); return new THREE.Vector3((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
const FRAME = { line: themeRGB("--frame-line", "fff3dc"), live: themeRGB("--frame-live", "ff6b2e"), round: themeNum("--frame-round", .014), rim: themeNum("--frame-rim", .006), glow: themeNum("--frame-glow", .024) };
const screenShader = {
  vertexShader: VERT,
  fragmentShader: `uniform sampler2D uMap; uniform vec2 uSize; uniform float uDim, uLift, uShow, uPad, uRound, uRim, uGlow; uniform vec3 uLine, uLive; varying vec2 vUv;
    void main() {
      vec2 p = (vUv - .5) * (uSize + 2. * uPad), hs = uSize * .5;                 // metres from the middle of the picture
      vec2 q = abs(p) - (hs - uRound); float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - uRound;   // the picture's box, < 0 inside
      float aa = fwidth(d) * 1.2, inside = 1. - smoothstep(-aa, aa, d);
      vec3 c = texture2D(uMap, clamp(p / uSize + .5, 0., 1.)).rgb * (1. + .08 * uLift);
      vec3 line = mix(uLine, uLive, uLift);
      float rim = max(uRim, aa * 1.3);                                           // the paper edge, just inside; never thinner than it can be drawn
      c = mix(c, line, smoothstep(-rim - aa, -rim + aa, d) * (.6 + .4 * uLift));
      float a = max(inside, (1. - inside) * (.38 + .14 * uLift) * exp(-max(d, 0.) / max(uGlow, 1e-5)));   // and a little of its light round it, as a paper lantern has
      c = mix(line, c, inside);
      if (a * uShow < .004) discard;
      gl_FragColor = vec4(c * (1. - uDim), a * uShow);
    }`,
};
const screens = EDITS.map((e, i) => {
  const mat = new THREE.ShaderMaterial(flat({ ...screenShader, uniforms: { uMap: { value: black }, uSize: { value: new THREE.Vector2(1, 1) }, uDim: { value: 0 }, uLift: { value: 0 }, uShow: { value: 0 },
    uPad: { value: 0 }, uRound: { value: 0 }, uRim: { value: 0 }, uGlow: { value: 0 }, uLine: { value: FRAME.line }, uLive: { value: FRAME.live } } }));
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.frustumCulled = false; mesh.renderOrder = ORDER.screen; mesh.visible = false; scene.add(mesh);      // shown once its cover has come (start, below)
  return { ...e, i, w: 1, h: 1, pad: 0, z: 1, yaw: 0, tilt: 0, mesh, mat, home: new THREE.Vector3(), k: 0, lift: 0, show: 0, poster: null, video: null, vtex: null };
});
const rest = new THREE.PerspectiveCamera(), _rh = new THREE.Vector3(), _rc = new THREE.Vector3(), _rq = new THREE.Quaternion(), _re = new THREE.Euler();
function reach(q, half, shown) {      // how far a screen hung at q reaches from its middle on the picture, with its drift: left, right, up, down (plate px), as the camera at rest sees it
  const w = q.wpx * q.o.z / F, h = w / q.s.ratio; let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
  at(q.px, q.py, q.o.z, _rh); _rq.setFromEuler(_re.set(q.o.tilt || 0, q.o.yaw, 0));
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    _rc.set(i * w / 2, j * h / 2, 0).applyQuaternion(_rq).add(_rh).project(rest);
    const x = CX + _rc.x * half, y = CY - _rc.y * shown / 2; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y);
  }
  q.el = q.px - l + DRIFT.side; q.er = r - q.px + DRIFT.side; q.eu = q.py - t + DRIFT.up; q.ed = b - q.py + DRIFT.up;
}
const cuts = document.getElementById("cuts");      // the page's "My edits": the screens keep clear of it,
const PAGE = { grew: document.querySelector(".about"), ask: document.querySelector(".contact"), deck: document.getElementById("player") };      // and of these: how I grew it, the ask, the record player
document.getElementById("tap").textContent = TAP;
function hang() {
  const half = Math.min(CX, CY * camera.aspect) / ZOOM, full = CX / ZOOM;      // what the window shows of the picture to each side of its middle, and the most it can (plate px)
  const near = half < HANG.near, shown = 2 * Math.min(CY, CX / camera.aspect) / ZOOM;      // and from top to bottom
  const css = innerHeight / shown, x0 = CX - half, y0 = CY - shown / 2;      // CSS px to a plate px; the window's left and top edges, on the picture
  const on = (el) => { const r = el.getBoundingClientRect(); return r.width ? { l: x0 + r.left / css, r: x0 + r.right / css, t: y0 + r.top / css, b: y0 + r.bottom / css } : null; };      // a block of the page, where it lies on the picture (null: not shown)
  const said = on(cuts), note = on(ui.hint), clear = HANG.clear / css, beside = HANG.beside / css;
  const line = said ? said.b + clear : y0 + HANG.under / css;      // where "My edits" ends
  const level = (q) => note && q.py + q.bh > note.t && q.py - q.bh < note.b;      // is it level with the side note
  const put = new Map(); let off = false;      // where each goes: its middle (px, py), its width (wpx), half its height with its drift (bh); off: the side note has no room
  if (near) {
    const deck = wide ? on(PAGE.deck) : null, clock = on(ui.tc.parentNode), grew = on(PAGE.grew), ask = on(PAGE.ask);
    const floor = Math.min(grew ? grew.t : Infinity, ask ? ask.t : Infinity) - clear - DRIFT.up;      // the page's lettering under them begins here
    const head = line + DRIFT.up;      // the two over my head begin here: clear of the lettering even as they drift up
    let row = head;
    for (const s of screens) if (s.near.top) row = Math.max(row, head + s.near.w * Math.min(half, HANG.cap) / s.ratio);      // where the two over my head end
    for (const s of screens) {
      const o = s.near, q = { wpx: o.w * Math.min(half, HANG.cap), px: CX + o.x * half };
      if (o.top) q.py = head + q.wpx / s.ratio / 2;
      else {      // at my side: under those two, and no lower than the lettering lets it (on a short phone it is a little smaller for that)
        const top = Math.max(o.py - q.wpx / s.ratio / 2, row + HANG.row);
        q.wpx = Math.max(.6 * q.wpx, Math.min(q.wpx, (floor - top) * s.ratio)); q.py = top + q.wpx / s.ratio / 2;
      }
      q.bh = q.wpx / s.ratio / 2 + DRIFT.up;
      if (deck && o.top && o.x > 0) q.px = Math.min(q.px, deck.l - beside - q.wpx * .52);
      if (clock && q.px > CX && q.py + q.bh > clock.t && q.py - q.bh < clock.b) q.px = Math.min(q.px, clock.l - beside / 2 - q.wpx * .52 - DRIFT.side / 2);      // level with the clock: to the left of it
      if (q.px < CX && level(q)) off = true;      // one hangs where the side note stands: the note gives way
      put.set(s, q);
    }
  } else {
    const kx = half / full, ky = Math.min(1, shown / (2 * CY / ZOOM)), kw = Math.max(.7, Math.min(kx, ky));      // a window less wide than the picture, or (a very wide one) less tall
    const give = HANG.give * (1 - kx), gap = HANG.row - DRIFT.up, Q = {};
    const inner = { tl: HANG.beamL, bl: HANG.guardL - give, tr: HANG.postR, br: HANG.guardR - give };      // what stands between each and the picture's middle
    for (const s of screens) {      // as the table has them, drawn in (nx, ny)
      const o = s.far, q = { s, o, wpx: o.w * kw, side: Math.sign(o.px - CX) };
      q.px = q.nx = CX + q.side * Math.abs(o.px - CX) * kx; q.py = q.ny = CY + (o.py - CY) * ky;
      Q[o.slot] = q; put.set(s, q);
    }
    const { tl, bl, tr, br } = Q, grew = on(PAGE.grew), ask = on(PAGE.ask), deck = on(PAGE.deck), bar = on(ui.mute);
    rest.copy(camera); rest.position.copy(HOME); rest.rotation.set(PITCH, 0, 0); rest.updateMatrixWorld();
    for (let pass = 0; pass < 2; pass++) {      // twice: how far a screen reaches depends a little on where it hangs
      for (const slot in Q) {
        const q = Q[slot]; reach(q, half, shown);
        // sideways: inside the window's edge, and off whatever stands toward the middle (the window's edge wins)
        q.min = q.side < 0 ? x0 + HANG.edgeL + q.el : CX + inner[slot] + q.el;
        q.max = q.side < 0 ? CX - inner[slot] - q.er : CX + half - HANG.edgeR * half - q.er;
        q.px = q.side < 0 ? Math.max(q.min, Math.min(q.nx, q.max)) : Math.min(q.max, Math.max(q.nx, q.min));
        q.py = q.ny;
      }
      // the left: one under "My edits", the other under that and over "How I grew it". One level with the side note
      // hangs to the right of it, if that keeps it off the samurai; if not the note gives way, and it hangs at the edge
      tl.py = line + tl.eu;
      bl.py = Math.max(bl.ny, tl.py + tl.ed + gap + bl.eu); if (grew) bl.py = Math.min(bl.py, grew.t - clear - bl.ed);
      off = false;
      for (const q of [tl, bl]) if (note && q.py + q.ed > note.t && q.py - q.eu < note.b) {
        const need = note.r + beside + q.el;
        if (need <= q.max + HANG.slack) q.px = Math.max(q.px, need); else { off = true; q.px = q.min; }
      }
      // the right: one beside the record player, between it and the gate's post, or (no room there) under the player;
      // the other under the player, or under the first where the two would overlap, and over the ask
      if (bar) tr.py = Math.max(tr.ny, bar.b + clear + tr.eu);
      if (deck) br.py = Math.max(br.ny, deck.b + clear + br.eu);
      const hi = deck ? deck.l - beside - tr.er : Infinity;
      if (tr.min <= hi + HANG.slack) {
        tr.px = tr.min <= hi ? Math.min(Math.max(tr.nx, tr.min), hi) : (tr.min + hi) / 2;
        if (tr.px + tr.er > br.px - br.el) br.py = Math.max(br.py, tr.py + tr.ed + gap + br.eu);
      } else { tr.px = br.px; tr.py = deck.b + clear + tr.eu; br.py = Math.max(br.py, tr.py + tr.ed + gap + br.eu); }
      if (ask) br.py = Math.min(br.py, ask.t - clear - br.ed);
    }
  }
  ui.hint.classList.toggle("off", off);
  for (const s of screens) {
    const o = near ? s.near : s.far, q = put.get(s);
    s.z = o.z; s.yaw = o.yaw; s.tilt = o.tilt || 0;
    s.w = q.wpx * s.z / F; s.h = s.w / s.ratio;
    const short = Math.min(s.w, s.h), u = s.mat.uniforms;
    s.pad = FRAME.glow * short * 4;                // room round the picture for its light
    u.uSize.value.set(s.w, s.h); u.uPad.value = s.pad; u.uRound.value = FRAME.round * short; u.uRim.value = FRAME.rim * short; u.uGlow.value = FRAME.glow * short;
    s.mesh.scale.set(s.w + 2 * s.pad, s.h + 2 * s.pad, 1);
    at(q.px, q.py, s.z, s.home);
  }
}
addEventListener("resize", hang); document.fonts.ready.then(hang); hang();
function videoOf(s) {              // asked for only when it is pointed at or pressed: until then nothing of an edit is fetched but its cover
  if (!s.video) {
    const v = s.video = document.createElement("video");
    v.src = `edits/${s.key}.mp4`; v.loop = true; v.muted = true; v.playsInline = true; v.preload = "auto";
    s.vtex = new THREE.VideoTexture(v);
  }
  return s.video;
}
function openEdit(s) {
  const was = S.open;
  if (was && was !== s && was.video) { was.video.pause(); was.video.muted = true; }
  S.open = s || null; document.body.classList.toggle("open", !!s);
  if (s) {
    used(); if (S.playing) play(false);      // my swap stops for it
    const v = videoOf(s);
    if (v.currentTime > .05) { try { v.currentTime = 0; } catch (err) { /* not loaded yet */ } }
    v.muted = S.muted;
    v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });      // should the browser refuse it with sound, it plays silent
  }
  if (!FADES && musicOn) sound(0);      // where the song cannot be faded it stops, or starts again, at once
}
document.addEventListener("visibilitychange", () => { const v = S.open && S.open.video; if (!v) return; if (document.hidden) v.pause(); else v.play().catch(() => {}); });
// the same four as buttons, unseen, for the keyboard and for screen readers (the page's .edits list): the keyboard on
// one is the pointer on its screen, and pressing it brings it up close, or puts it back
const editList = document.getElementById("edits");
for (const s of screens) {
  const li = document.createElement("li"), b = document.createElement("button");
  b.type = "button"; b.textContent = `Play my edit: ${s.title}`;
  b.addEventListener("focus", () => { S.listHover = s; }); b.addEventListener("blur", () => { if (S.listHover === s) S.listHover = null; });
  b.addEventListener("click", (ev) => { ev.stopPropagation(); openEdit(S.open === s ? null : s); });
  li.append(b); editList.append(li);
}
const _corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(() => new THREE.Vector3());
function screenPts(s) {            // the picture's four corners, where they are now
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], n) => _corner[n].set(a * s.w / 2 / s.mesh.scale.x, b * s.h / 2 / s.mesh.scale.y, 0).applyMatrix4(s.mesh.matrixWorld));
  return _corner;
}
function overScreen() {            // the screen the pointer is on, if any (the ray is laid by pick)
  for (const hit of ray.intersectObjects(screens.filter((s) => s.show > .5).map((s) => s.mesh))) {
    const s = screens.find((x) => x.mesh === hit.object);
    if (Math.abs(hit.uv.x - .5) * (s.w + 2 * s.pad) <= s.w / 2 && Math.abs(hit.uv.y - .5) * (s.h + 2 * s.pad) <= s.h / 2) return s;      // on its picture, not on the light round it
  }
  return null;
}

/* ------------------------------------------------------------------ pointer */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function overGuard() {                 // the samurai whose box the pointer is in, if any
  if (!wide) return null;
  for (const g of guards) {
    if (!g.dance || g.show < .5 || g.marks.length < 4) continue;
    const b = boxOf(guardPts(g), 8);
    if (S.px >= b.x && S.px <= b.x + b.w && S.py >= b.y && S.py <= b.y + b.h) return g;
  }
  return null;
}
function pick() {                      // "him" (me), one of my edits' screens, one of the guards, or nothing
  if (!S.inside || !him) return null;
  ndc.set((S.px - V.x) / V.w * 2 - 1, -((S.py - V.y) / V.h * 2 - 1)); ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObject(him)[0];
  if (hit && hit.uv && !S.playing) {    // standing still I am in front of them: my own outline comes first
    const x = Math.floor(hit.uv.x * (himAlpha.w - 1)), y = Math.floor((1 - hit.uv.y) * (himAlpha.h - 1));
    if (himAlpha.d[(y * himAlpha.w + x) * 4 + 3] > 60) return "him";
  }
  // while my clip plays the still's outline no longer fits and anywhere on my card counts as me; the card is wider
  // than I am and reaches over the samurai, so they are asked first
  return overScreen() || overGuard() || (hit && hit.uv && S.playing ? "him" : null);
}
canvas.addEventListener("pointermove", (e) => { S.px = e.clientX; S.py = e.clientY; S.inside = true; S.mx = clamp((e.clientX - V.x) / V.w * 2 - 1, -1, 1); S.my = clamp((e.clientY - V.y) / V.h * 2 - 1, -1, 1); });
canvas.addEventListener("pointerleave", () => { S.inside = false; });
canvas.addEventListener("click", (e) => {
  if (S.open) return openEdit(null);      // an edit is up close: a click anywhere puts it back
  S.px = e.clientX; S.py = e.clientY; S.inside = true;      // a tap gives no pointer move first: pick where the click itself landed
  const on = pick();
  if (on && on.mesh) return openEdit(on);      // one of my edits
  if (on && on !== "him") return setDance(on, !on.dancing);      // a samurai: he dances, or stops; my clip goes on as it was
  if (S.playing) return play(false);
  if (on === "him") play(true);
});
addEventListener("wheel", (e) => { if (S.open || HOST.embedded) return; S.walk = clamp(S.walk + e.deltaY * .0011); used(); }, { passive: true });      // in the travelling page the wheel travels
addEventListener("keydown", (e) => {
  if (S.open) { if (e.key === "Escape") openEdit(null); return; }      // an edit is up close: the keys leave my swap alone
  if (e.key === "Escape" && S.playing) play(false);
  else if ((e.key === " " || e.key === "Enter") && !(e.target instanceof HTMLElement && e.target.closest("button, a"))) { e.preventDefault(); play(!S.playing); }
});

/* ------------------------------------------------------------------ the pointer: a record, turning while the song plays */
// His ask (2026-12-03): the pointer as a spinning record, for the song that plays here. The disc is drawn by the theme
// (.disc); this moves it with the mouse and turns it: 33 1/3 turns a minute while the song is heard, running down
// like a platter when the sound goes off. A finger has no pointer, so it gets none.
const disc = document.getElementById("disc"), platter = disc.firstElementChild;
const RPM = 100 / 3;
let spin = 0, turned = 0;
addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch") return;
  disc.style.translate = `${e.clientX}px ${e.clientY}px`;
  if (!disc.classList.contains("on")) { disc.classList.add("on"); document.body.classList.add("disc-on"); }
  disc.classList.toggle("live", e.target instanceof Element && !!e.target.closest("a, button"));
});
document.documentElement.addEventListener("pointerleave", () => disc.classList.remove("on"));

/* ------------------------------------------------------------------ the record player */
// His ask (2026-12-04): "I want there to be a record player. The Nujabes record player moving, at least somewhere in
// the empty space." And, of the three worlds' songs, this is "the only one that I want really record style". The theme
// draws it (.player): the pointer's record on a deck. It turns with the pointer's; the arm comes down on it for the
// song (the needle is heard landing: see NEEDLE) and goes back to its rest when the sound is off. Pressing it is the
// sound switch.
const player = document.getElementById("player"), record = document.getElementById("record");
let playerOn = null;
player.addEventListener("click", (e) => { e.stopPropagation(); ui.mute.click(); });
/* In a phone's band it stands under the ask, with the song's name beside it, where there is room over the travelling
   page's cue at the foot; where there is not, it goes small into the ask's lower corner, beside the four links
   (class "corner"). Measured, not guessed from the screen's height: the lines wrap differently on every phone. */
function fitPlayer() {
  player.classList.remove("corner");
  if (V.band && player.getBoundingClientRect().bottom > innerHeight - 52) player.classList.add("corner");
}
addEventListener("resize", fitPlayer); document.fonts.ready.then(fitPlayer); fitPlayer();

/* ------------------------------------------------------------------ every frame */
const _p = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _fwd = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, "YXZ");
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

  // --- the camera: the pointer slides it a hand's width, scrolling steps it closer; it keeps looking at the same spot
  S.sx = damp(S.sx, S.mx, 3.2, dt); S.sy = damp(S.sy, S.my, 3.2, dt); S.walkS = damp(S.walkS, S.walk, 3, dt);
  const w = ease(S.walkS);
  const sway = CALM ? 0 : 1;
  const still = 1 - .6 * ease(S.openK);      // it holds nearly still under an edit brought up close
  const ox = (S.sx * SLIDE + Math.sin(T * .41) * .01 * sway) * still, oy = (-S.sy * RISE + Math.sin(T * .33 + 1) * .004 * sway) * still + w * .01;
  camera.position.set(ox, CAM_H + oy, -w * WALK);
  camera.rotation.set(PITCH - oy / AIM + w * .008, ox / AIM, 0);
  camera.updateMatrixWorld();

  // --- him: the still until the clip is ready, then the clip (parked on the still's frame while he is not playing)
  S.live = clipReady ? 1 : 0;
  himMat.uniforms.uLive.value = S.live;
  himMat.uniforms.uTime.value = T; himMat.uniforms.uBreath.value = damp(himMat.uniforms.uBreath.value, S.playing || CALM ? 0 : 1, 4, dt);
  if (!S.playing && clipReady && Math.abs(clip.currentTime - stillT) > .03 && !clip.seeking) park();

  // --- what the pointer is on
  S.hover = pick();

  // --- my edits: each drifts where it hangs; the one pressed comes up close, square to the camera, and fills most of the window
  const over = S.open ? null : (S.listHover || (S.hover && S.hover.mesh ? S.hover : null));
  camera.getWorldDirection(_fwd);
  S.openK = 0;
  for (const s of screens) {
    const isOpen = S.open === s, isOver = over === s, u = s.mat.uniforms;
    s.k = damp(s.k, isOpen ? 1 : 0, 6, dt); if (!isOpen && s.k < .001) s.k = 0;
    s.lift = damp(s.lift, isOver || isOpen ? 1 : 0, 8, dt);
    if (s.poster && s.show < 1) s.show = Math.min(1, s.show + dt / .9);      // it comes out of the dark once its cover has loaded
    S.openK = Math.max(S.openK, s.k);
    const k = ease(s.k), f = CALM ? 0 : 1 - k, a = T + s.i * 2.3, m = s.z / F;
    _a.copy(s.home); _a.x += Math.sin(a * .23) * DRIFT.side * m * f; _a.y += Math.sin(a * .61 + s.i) * DRIFT.up * m * f;
    const dist = Math.max(s.h / (FILL.h * 2 * TANV / ZOOM), s.w / ((innerWidth <= 760 ? FILL.narrow : FILL.w) * 2 * TANV * camera.aspect / ZOOM));
    _b.copy(camera.position).addScaledVector(_fwd, dist);
    s.mesh.position.copy(_a).lerp(_b, k);
    _q.setFromEuler(_e.set(s.tilt, s.yaw + Math.sin(a * .37) * DRIFT.turn * f - S.sx * .03, Math.sin(a * .29 + 2) * DRIFT.roll * f));
    s.mesh.quaternion.copy(_q).slerp(camera.quaternion, k);
    s.mesh.renderOrder = s.k > .02 ? ORDER.open : ORDER.screen;
    u.uLift.value = s.lift; u.uShow.value = s.show;
    u.uDim.value = damp(u.uDim.value, S.open && !isOpen ? .72 : 0, 6, dt);      // the others step back
    // its clip runs while it is pointed at or up close; otherwise it shows its cover
    if (isOver || isOpen) { const v = videoOf(s); if (v.paused && !isOpen && !document.hidden) v.play().catch(() => {}); if (v.readyState >= 2 && v.currentTime > .05) u.uMap.value = s.vtex; }
    else if (s.video && s.k < .05) { if (!s.video.paused) s.video.pause(); u.uMap.value = s.poster || black; }
    s.mesh.updateMatrixWorld();
  }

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
  dm = Math.max(dm, ease(S.openK) * .88);      // one of my edits is up close: the lanterns stay out under it (the fireflies stay lit)
  dim.value = dm;
  if (glow) { glow.material.uniforms.uTime.value = CALM ? 0 : T; glow.material.uniforms.uScale.value = U * renderer.getPixelRatio(); glow.material.uniforms.uPow.value = (1 - dm) * (1 + 1.3 * relit); }
  if (flies) { flies.material.uniforms.uTime.value = CALM ? 2 : T; flies.material.uniforms.uSize.value = .09 * F * U * renderer.getPixelRatio(); }      // each one's soft light, 9 cm across where it is
  if (leaves) { leaves.material.uniforms.uTime.value = T; leaves.material.uniforms.uSize.value = .075 * F * U * renderer.getPixelRatio(); }      // a leaf 7 or 8 cm across where it is
  for (const m of inks) m.material.uniforms.uShow.value = damp(m.material.uniforms.uShow.value, INK.show, 2.2, dt);
  for (const l of lamps) l.intensity = l.userData.full * (1 - dm * .96);
  for (const g of guards) {
    if (!CALM || g.dancing || g.settle > 0) g.mixer.update(dt);      // where motion is to be spared they stand still, but a dance that was asked for is danced
    if (g.settle > 0) g.settle -= dt;
    if (g.hips) { g.hips.getWorldPosition(_p); g.shade.position.x = _p.x; g.shade.position.z = _p.z + SHADE.toward; }      // the dark patch stays under him as he moves
    if (g.show < 1) { g.show = Math.min(1, g.show + dt / .9); for (const m of g.mats) m.opacity = g.show; g.shade.material.opacity = g.show; }      // they come out of the dark once loaded
    for (const m of g.mats) m.envMapIntensity = LIGHT.room * (1 - dm * .96);
  }

  // --- the record turns with the song: the one at the pointer, and the one on the record player, whose arm lies on it meanwhile
  const playing = HOST.hosted ? HOST.heard && !S.muted : drop >= 0, heard = playing && !CALM;      // the arm is down (or on its way), the record turns
  if (playing !== playerOn) { playerOn = playing; player.classList.toggle("on", playing); player.setAttribute("aria-pressed", playing); }
  spin = damp(spin, heard ? RPM * 6 : 0, heard ? 3 : 1.3, dt);      // degrees a second
  if (spin > .05) { turned = (turned + spin * dt) % 360; platter.style.rotate = record.style.rotate = `${turned.toFixed(1)}deg`; }

  // --- the focus box: small at the pointer, opening round him, a samurai or one of my edits
  let target = { x: S.px - 22, y: S.py - 22, w: 44, h: 44 }, text = "", rate = 26;
  if (S.open) { target = boxOf(screenPts(S.open), 14); text = innerWidth <= 760 ? `${S.open.title}\n${TAP} to close` : `${S.open.title}. ${TAP} to close`; rate = 9; }
  else if (over) { target = boxOf(screenPts(over), 10); text = over.title; rate = 11; }
  else if (S.hover && S.hover !== "him") { target = boxOf(guardPts(S.hover), 16); text = S.hover.dancing ? "Stop" : "Dance"; rate = S.hover.dancing ? 13 : 11; }      // a samurai: the box keeps up with him while he dances
  else if (S.playing) { target = boxOf(himPts, 22); text = "Stop"; rate = 9; }
  else if (S.hover === "him") { target = boxOf(himPts, 14); text = "Play"; rate = 11; }
  const b = S.box; for (const key of ["x", "y", "w", "h"]) b[key] = damp(b[key], target[key], rate, dt);
  ui.focus.style.transform = `translate(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px)`; ui.focus.style.width = `${b.w.toFixed(1)}px`; ui.focus.style.height = `${b.h.toFixed(1)}px`;
  if (focusLabel.textContent !== text) focusLabel.textContent = text;
  ui.focus.classList.toggle("lock", !!text);
  const tight = b.y - V.y < Math.max(V.h * .12, 34), roomUnder = b.y + b.h < V.y + V.h - 64;      // measured on the picture, so in a phone's band the label stays on it too
  ui.focus.classList.toggle("under", tight && roomUnder); ui.focus.classList.toggle("in", tight && !roomUnder);
  ui.focus.style.visibility = S.inside || S.playing || S.open || S.listHover ? "visible" : "hidden";
  document.body.classList.toggle("aim", !!S.hover || S.playing || !!S.open);
  document.body.classList.toggle("playing", S.playing);
  ui.tc.textContent = tcText(S.open && S.open.video ? S.open.video.currentTime : S.playing ? clip.currentTime : T);

  if (V.band) { renderer.setScissorTest(false); renderer.clear(); renderer.setScissorTest(true); }      // the bars above and under the band, every frame (the browser does not keep them)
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
    himTex.generateMipmaps = true; himTex.minFilter = THREE.LinearMipmapLinearFilter; himTex.needsUpdate = true;
    farMat.uniforms.uMap.value = farTex; floorMat.uniforms.uMap.value = farTex; floorMat.uniforms.uGround.value = groundTex;
    makeGate(gateTex, L); makeGlow(L); if (!CALM) { makeFlies(); makeLeaves(); } makeHim(himTex, L);
    await document.fonts.load(FACE(100), "SAMURAI° RAMEN").catch(() => {});      // the posts are lettered with the page's own display face
    makeInk(L); layOut(); hang();
    if (!clipReady && !LAZY) clip.load();      // asked for outright, as Paris does: an iPhone may not begin loading a clip it was only given the address of. Not once the card shows it: loading again would empty it for a moment
    setSound(); startMusic();
    document.body.classList.add("ready");
    requestAnimationFrame(frame);
    wantGuards();
    for (const s of screens) load(`edits/${s.key}.jpg`).then((t) => { s.poster = t; if (s.mat.uniforms.uMap.value === black) s.mat.uniforms.uMap.value = t; s.mesh.visible = true; }).catch(() => {});      // my edits' covers: the place stands without them, and a screen whose cover does not come stays away
  } catch (err) {
    ui.load.classList.add("failed"); ui.load.textContent = `The shrine did not load (${err.message}). Open this page through the local preview, not as a file.`;
    console.error(err);
  }
})();
window.__world = { S, V, camera, clip, play, scene, music, dim, inks, INK, guards, lamps, GUARDS, LIGHT, him: () => him, himPts: () => himPts, himMat, leaves: () => leaves, clock: (t) => (t === undefined ? T : (T = t)), gate: () => gate, dip: () => { dip = 0; dipCut = false; },
  HOST, FADES, sound, frame, startMusic, needle, NEEDLE, needleAt: () => drop, setDance, guardPts, boxOf, pick, mute: (m) => { S.muted = m; setSound(); }, EDITS, screens, openEdit, hang, screenPts,
  leave: () => { if (S.open) openEdit(null); if (S.playing) play(false); for (const g of guards) setDance(g, false); } };   // for checking in the console
