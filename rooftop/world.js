// The rooftop world, first working version (mock-up, local only).
// He stands still, cut out of the 4.4 s frame of the real swap video. The place is made of RIGID flat pieces of the
// widened rooftop picture, each at its own distance; nothing in the picture bends:
//   the far picture   city and sky alone, far behind the roof (img/far.jpg)
//   the roof          the floor lying flat, and what stands on it (bike, railings, machines, curb) as one upright
//                     sheet where the bike's wheels touch the floor (img/roof.jpg, cut out by img/matte.png)
//   him, the screens, the moving smoke over the picture's frozen steam
// When the camera moves they slide past each other; that is where the depth comes from. (A first try laid the picture
// over a depth grid; it made the bike and the steam change shape, and he turned it down.) Clicking him plays the real
// swap video in its place. Layers come from ../make_rooftop.py and ../make_rooftop_layers.py.
import * as THREE from "three";

/* ------------------------------------------------------------------ the camera that took the picture */
// Plate = img/plate.jpg, 2752 x 1536. The horizon (819) is measured from the floor's lines; the lens is a phone's.
const PW = 2752, PH = 1536, F = 1155, CX = PW / 2, CY = PH / 2, HORIZON = 819;
const PITCH = Math.atan((HORIZON - CY) / F), SP = Math.sin(PITCH), CP = Math.cos(PITCH);
const CAM_H = 0.553;                    // metres: the phone stood about knee high (this makes him 1.80 m with hair and shoes)
const FAR = 260;                        // rows at or above the horizon have no floor: treat them as this far
const HOME = new THREE.Vector3(0, CAM_H, 0);

const dir = (px, py, v = new THREE.Vector3()) => { const x = (px - CX) / F, y = (CY - py) / F; return v.set(x, y * CP + SP, y * SP - CP); };
// the point seen at that pixel, z metres in front of the camera
const at = (px, py, z, v = new THREE.Vector3()) => { dir(px, py, v); return v.multiplyScalar(z / -v.z).add(HOME); };
// how far in front of the camera the floor is at that row of the picture
const groundZ = (py) => { const y = (CY - py) / F, dy = y * CP + SP; return dy < -1e-4 ? (CAM_H / -dy) * (CP - y * SP) : FAR; };
const onGround = (px, py, v) => at(px, py, groundZ(py), v);

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };

/* ------------------------------------------------------------------ what is where in the picture (plate pixels) */
const FOLD = 1045;                      // the row just under the bike's wheels: below it is floor, above it the upright picture
const WALL = groundZ(FOLD);             // how far away that upright picture stands (about 2.9 m)
const FARZ = 20;                        // how far away the city and sky stand
// The steam in the picture is frozen. Over each of its plumes moving smoke rises along the same path, in the same layer
// of the picture (so it slides with its plume when the camera moves), and the plume reads as moving.
// from, to: the plume's foot and top (plate pixels); w0, w1: half its width there; n puffs; seconds for one to rise.
// Smoke the same colour as the plume behind it would not show, so two puffs in three are lit (lighter than the plume,
// as its sunny side is) and one in three is in shade (darker): what the eye follows is light and shade climbing.
const PLUMES = [
  { layer: "roof", from: [628, 1050], to: [652, 680], w0: 58, w1: 122, n: 16, dur: 6.2, lit: 0xfff0da, shade: 0xa5876f },                 // the grate on the left
  { layer: "roof", from: [2136, 1050], to: [2116, 682], w0: 62, w1: 124, n: 16, dur: 6.7, lit: 0xffeeda, shade: 0xa3866f },               // the grate on the right
  { layer: "far", from: [1030, 850], to: [1046, 555], w0: 38, w1: 86, n: 14, dur: 7.4, lit: 0xffdfb2, shade: 0x94704f, inFrame: true },   // in the city, behind the bike
  { layer: "far", from: [1588, 905], to: [1698, 570], w0: 32, w1: 74, n: 14, dur: 7.9, lit: 0xffe2b8, shade: 0x8f6d52, inFrame: true },   // in the city, to my left
];
const WORK = [                                    // the other videos, hanging in the air
  { id: "ti-7572057606324243743", title: "Based Bodyworks ad, 201K views", w: .326, ratio: 9 / 16, px: 860, py: 640, z: 1.55, yaw: .3, tilt: .04 },      // the Based Bodyworks ad he picked himself by link on 2026-12-04 ("use this instead it has 200k views its a based ad": 201K views, posted 2025-11-13, its caption does not name the brand); first in the list and nearest him. It stands where the AHEALTH selfie ad was (ad-ahealth-selfie, "Ad for AHEALTH"), which had taken the place of the diet lesson (health-diet, w .81, 16:9, px 500, py 455, z 1.9, yaw .5, tilt .1)
  { id: "in-DfyKLDaqoeU", title: "Split ends removed", w: .4, ratio: 9 / 16, px: 540, py: 470, z: 1.9, yaw: .5, tilt: .1 },      // moved out to where the lesson hung (was w .326, px 860, py 640, z 1.55, yaw .3, tilt .04)
  { id: "ti-7515866358144322846", title: "6.8M views on TikTok", w: .395, ratio: 9 / 16, px: 2050, py: 470, z: 1.7, yaw: -.42, tilt: .08 },
  { id: "ti-7673676730967657758", title: "Collab with Misha Tsoi", w: .4, ratio: 9 / 16, px: 2372, py: 792, z: 2.05, yaw: -.52, tilt: .02 },   // his most viewed post with Misha Tsoi (103K views, of five posts that name him). His ask of 2026-12-04, in place of the 2.4M-view TikTok (ti-7670939360329485598, "2.4M views on TikTok"), which had taken the place of the "4 months" lesson (health-minoxidil, w .82, 16:9, px 2320, py 800, z 2.1, yaw -.55)
];
const MEDIA = "../media/";

/* ------------------------------------------------------------------ renderer */
const canvas = document.getElementById("world");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 600);
camera.rotation.order = "YXZ";
const ZOOM = 1.06;                                // a little tighter than the picture, so its edges never show
let tanV = 0.66;
/* A phone held upright (his ask, 2026-12-03: like a wide video on TikTok, "it doesn't have to take up the whole entire
   frame"). There the picture is not cut down to the tall screen, where the four videos stood outside it: it keeps its
   wide shape and lies across the middle of the page as a band, with the panels' own navy-black (the theme's --bar)
   above and under it, where the theme sets the list of work. V is the picture's rectangle on the page, in CSS pixels:
   everything that used to measure the picture by the window measures it by V. The canvas itself still covers the
   whole page (so a finger anywhere on it still travels); only the part inside V is drawn on.
   A work video brought up close, or the swap playing, needs the page's whole height: then the band opens to the whole
   page (V.grow runs from 0 to 1, moved in frame()) and closes again afterwards. */
/* The band is switched off (his pick from the phone mock-ups, 2026-12-04: the picture fills the phone in all three
   places; of the band he said "It looks incomplete", with the page under it empty). Everything made for the band stays,
   here and in theme.css: BAND = true brings it back. */
const BAND = false;
const bandTop = (H) => Math.round(Math.min(96, Math.max(64, H * .1)));      // a phone's band: this far down the page, just under the name and the sound button; the same in all three worlds (his note, 2026-12-03: in the middle of the page it left the top empty)
const V = { x: 0, y: 0, w: innerWidth, h: innerHeight, band: false, grow: 0 };
const BAR = new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue("--bar").trim() || "#000");
function setView() {                              // the picture's rectangle as it is now, and the camera for it
  const W = innerWidth, H = innerHeight, bh = Math.round(W * 9 / 16), g = V.band ? V.grow * V.grow * (3 - 2 * V.grow) : 1;
  V.x = 0; V.w = W; V.h = Math.round(bh + (H - bh) * g); V.y = Math.round(bandTop(H) * (1 - g));
  renderer.setViewport(V.x, H - V.y - V.h, V.w, V.h); renderer.setScissor(V.x, H - V.y - V.h, V.w, V.h); renderer.setScissorTest(V.h < H);
  const a = V.w / V.h;
  tanV = a >= 16 / 9 ? (CX / F) / a : CY / F;     // make the picture cover its rectangle
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tanV)); camera.zoom = ZOOM; camera.aspect = a; camera.updateProjectionMatrix();
}
function fit() {
  const W = innerWidth, H = innerHeight, bh = Math.round(W * 9 / 16), by = bandTop(H);
  V.band = BAND && W <= 760 && H >= W * 1.3;
  if (!V.band) { V.grow = 0; document.body.classList.remove("grown"); }
  renderer.setSize(W, H, false); renderer.setClearColor(V.band ? BAR : 0x000000);
  setView();
  document.body.classList.toggle("band", V.band);
  const st = document.documentElement.style; st.setProperty("--band-top", `${V.band ? by : 0}px`); st.setProperty("--band-bottom", `${V.band ? by + bh : H}px`);      // for the theme: where the band's two edges are, at rest
}
addEventListener("resize", fit); fit();

const loader = new THREE.TextureLoader();
const load = (url, srgb) => new Promise((ok, no) => loader.load(url, (t) => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); ok(t); }, undefined, () => no(new Error(url))));

/* ------------------------------------------------------------------ the place: rigid flat pieces of the picture */
// flat sheets: every point comes from point(px, py) and carries that pixel of the picture. Each list entry is one sheet:
// [columns, rows, top row, bottom row, point]. They reach a little past the picture's sides (mirrored there).
function sheets(list) {
  const pos = [], uv = [], idx = [], v = new THREE.Vector3(), U0 = -.12, U1 = 1.12;
  for (const [nx, ny, y0, y1, point] of list) {
    const base = pos.length / 3;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const px = (U0 + (U1 - U0) * i / nx) * PW, py = y0 + (y1 - y0) * j / ny;
      point(px, py, v); pos.push(v.x, v.y, v.z); uv.push(px / PW, 1 - py / PH);
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
// The picture is drawn smaller than it is stored, and the graphics card would pick a half-size copy of it for that,
// which looks soft. This leans it toward the full-size copy.
const CRISP = "-.65";
const farMat = new THREE.ShaderMaterial({
  uniforms: { uPlate: { value: black }, uDark: { value: 0 }, uRush: { value: 0 }, uWash: { value: new THREE.Vector3(.3, 1, .8) } },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `uniform sampler2D uPlate; uniform float uDark, uRush; uniform vec3 uWash; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(uPlate, vUv, ${CRISP}).rgb;
      c = mix(c, uWash * (.07 + 1.25 * dot(c, vec3(.299, .587, .114))), .3 * uRush);      // the loop's rush tints the whole place for a moment
      gl_FragColor = vec4(c * (1. - uDark), 1.);
    }`,
});
const far = new THREE.Mesh(sheets([[48, 40, -.22 * PH, FOLD + 90, (px, py, v) => at(px, py, FARZ, v)]]), farMat); far.frustumCulled = false; scene.add(far);

// Nobody filmed the streets under the roof edge, so below that edge the far picture is only a patch. A higher or a
// nearer camera would look over the edge and uncover it (it showed as a stretched strip of city). So each frame the
// far picture is lowered just enough to keep its own lower edge behind the roof edge; at rest it is not lowered at all.
const EDGE = [[0, 994], [460, 958], [520, 946], [900, 944], [1400, 956], [2250, 954], [2752, 1036]];   // the roof's far edge on the plate, as in make_rooftop_layers.py
const mirrored = (px) => { const m = ((px % (2 * PW)) + 2 * PW) % (2 * PW); return m > PW ? 2 * PW - m : m; };
const edgeY = (px) => {
  px = mirrored(px);
  for (let i = 1; i < EDGE.length; i++) if (px <= EDGE[i][0]) { const [x0, y0] = EDGE[i - 1], [x1, y1] = EDGE[i]; return y0 + (y1 - y0) * (px - x0) / (x1 - x0); }
  return EDGE[EDGE.length - 1][1];
};
let openEdge = [];                      // points on the roof edge with open city above them (not the bike, a railing or a machine)
function findOpenEdge(matteImage) {
  const c = document.createElement("canvas"); c.width = matteImage.width; c.height = matteImage.height;
  const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(matteImage, 0, 0);
  const k = c.width / PW, solidAt = (px, py) => g.getImageData(Math.min(c.width - 1, Math.max(0, Math.round(px * k))), Math.min(c.height - 1, Math.max(0, Math.round(py * k))), 1, 1).data[0];
  openEdge = [];
  for (let i = 0; i <= 80; i++) {
    const px = (-.1 + 1.2 * i / 80) * PW, mx = mirrored(px), ey = edgeY(px);
    if (Math.min(solidAt(mx, ey - 5), solidAt(mx, ey - 10), solidAt(mx, ey - 16)) < 215) openEdge.push(at(px, ey, WALL));
  }
}
const _ray = new THREE.Vector3(), _hit = new THREE.Vector3(), _ndc = new THREE.Vector3();
function lowerCity() {
  let need = -Infinity;                 // metres the far picture has to come down
  for (const R of openEdge) {
    if (Math.abs(_ndc.copy(R).project(camera).x) > 1.03) continue;
    _ray.copy(R).sub(camera.position); const k = (-FARZ - camera.position.z) / _ray.z; if (!(k > 0)) continue;
    _hit.copy(camera.position).addScaledVector(_ray, k);                                     // where the look past this edge point meets the far picture
    const t = (_hit.y - HOME.y) / FARZ, y = (t * CP - SP) / (CP + t * SP), x = (_hit.x - HOME.x) * (CP - y * SP) / FARZ;
    const over = (CY - y * F) - edgeY(CX + x * F) + 2;                                       // plate px of patch that would show there (and a hair to spare)
    need = Math.max(need, over * FARZ / F * (CP + t * SP) ** 2);
  }
  const soft = 1.5 * FARZ / F;          // eases in, so the city does not start moving with a jerk
  far.position.y = need > -Infinity ? -.5 * (need + Math.sqrt(need * need + soft * soft)) : 0;
}

const placeMat = new THREE.ShaderMaterial({
  transparent: true, depthTest: false, depthWrite: false,
  uniforms: {
    uPlate: { value: black }, uMatte: { value: black }, uVideo: { value: black }, uP2F: { value: new THREE.Matrix3() }, uMix: { value: 0 }, uDark: { value: 0 },
    // the loop's rush (see RUSH further down): afterimages of his own poses, the colour over the place, the jolt on the cut
    uGhosts: { value: black }, uBox: { value: new THREE.Vector4(0, 0, 1, 1) }, uGhost: { value: new Float32Array(8) }, uShift: { value: new Float32Array(8) },
    uGrid: { value: new THREE.Vector3(5, 2, 8) }, uRush: { value: 0 }, uKick: { value: 0 }, uFront: { value: new THREE.Vector2() }, uNear: { value: new THREE.Vector3(.36, .94, 1) }, uFar: { value: new THREE.Vector3(.24, 1, .63) },
  },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `
    uniform sampler2D uPlate, uMatte, uVideo, uGhosts; uniform mat3 uP2F; uniform vec4 uBox; uniform vec3 uNear, uFar, uGrid; uniform vec2 uFront;
    uniform float uMix, uDark, uRush, uKick, uGhost[8], uShift[8]; varying vec2 vUv;
    const vec3 LUM = vec3(.299, .587, .114);
    // one pose from the sheet (uGrid: columns, rows), at a spot in its box (0..1 across and down); nothing outside the box
    vec4 pose(float n, vec2 q) {
      vec2 in01 = step(vec2(0.), q) * step(q, vec2(1.));
      return texture2D(uGhosts, vec2((mod(n, uGrid.x) + clamp(q.x, 0., 1.)) / uGrid.x, 1. - (floor(n / uGrid.x) + clamp(q.y, 0., 1.)) / uGrid.y)) * in01.x * in01.y;
    }
    void main() {
      vec3 c = texture2D(uPlate, vUv, ${CRISP}).rgb;
      vec3 wash = mix(uNear, uFar, .5);
      c = mix(c, wash * (.07 + 1.25 * dot(c, LUM)), .3 * uRush);
      // the same spot in the swap video's own frame (720 x 1280); the video fades in over the picture with a soft edge
      vec2 f = (uP2F * vec3(vUv.x * ${PW}., (1. - vUv.y) * ${PH}., 1.)).xy;
      vec2 e = clamp(min(f, vec2(720., 1280.) - f) / 50., 0., 1.);
      float m = e.x * e.y; m = m * m * (3. - 2. * m);
      vec2 vuv = vec2(f.x / 720., 1. - f.y / 1280.);
      vec3 v = texture2D(uVideo, vuv).rgb;
      if (uRush > 0.) {
        // the jolt as the clip cuts back to its start: the colours pull apart sideways for a few frames
        float split = uKick * .011;
        v.r = texture2D(uVideo, vuv + vec2(split, 0.)).r; v.b = texture2D(uVideo, vuv - vec2(split, 0.)).b;
        v = mix(v, wash * (.08 + 1.25 * dot(v, LUM)), .32 * uRush);
        // he stays in front of his afterimages: while the last frame holds, the first pose in the sheet is that frame's own
        // cut-out of him; after the cut, the sheet's last tile is where he stands in the clip's first frames
        vec2 q0 = (f - uBox.xy) / uBox.zw;
        float front = min(uFront.x * pose(0., q0).a + uFront.y * pose(uGrid.z, q0).a, 1.);
        // his own poses from the clip, the last one first: each one a flat tinted copy, the oldest drawn first
        for (int i = 0; i < 8; i++) {
          float fi = float(i);
          vec4 p = pose(fi, (f - vec2(uBox.x + uShift[i], uBox.y)) / uBox.zw);
          float ga = p.a * uGhost[i] * (1. - front);
          vec3 gc = mix(uFar, uNear, fi / 7.) * (.26 + 1.2 * dot(p.rgb, LUM)) * (1. - .2 * mod(fi, 2.));      // every other copy a shade darker, so they read apart
          v = mix(v, gc, ga * .78) + gc * ga * .2;
        }
        v += wash * uKick * .16;
      }
      // the roof is solid where the matte is white; elsewhere the far picture shows through. The playing video is solid.
      float k = m * uMix, a = max(texture2D(uMatte, vUv).r, k);
      c = mix(c * (1. - .32 * uMix), v, k / max(a, 1e-4));
      gl_FragColor = vec4(c * (1. - uDark), a);
    }`,
});
const place = new THREE.Mesh(sheets([
  [48, 40, -.08 * PH, FOLD, (px, py, v) => at(px, py, WALL, v)],          // what stands on the roof: one upright sheet
  [96, 72, FOLD, 1.12 * PH, (px, py, v) => onGround(px, py, v)],           // the floor: one sheet lying flat
]), placeMat); place.frustumCulled = false; scene.add(place);
// drawing order, back to front (nothing here uses the depth buffer): far picture, sky lights, roof, steam, him, screens
const ORDER = { sky: 1, roof: 2, steam: 3, him: 4, screen: 5, open: 10 };
place.renderOrder = ORDER.roof;

/* ------------------------------------------------------------------ him: a flat cut-out standing on the floor */
// a patch of the plate (x0..x1, y0..y1) stood upright z metres away, so from the home camera it sits exactly where it sat
function card(x0, y0, x1, y1, z, anchor) {
  const NX = 4, NY = 12, pos = [], uv = [], idx = [], v = new THREE.Vector3();
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const px = x0 + (x1 - x0) * i / NX, py = y0 + (y1 - y0) * j / NY;
    at(px, py, z, v).sub(anchor); pos.push(v.x, v.y, v.z); uv.push(i / NX, 1 - j / NY);
  }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
const flat = (o) => Object.assign(o, { transparent: true, depthTest: false, depthWrite: false });
let him = null, himAlpha = null, layers = null;
const RIM = (() => { try { const m = /[?&]rim=(\d)/.exec(location.search) || /[?&]rim=(\d)/.exec(parent.location.search); return m ? +m[1] : 0; } catch (e) { return 0; } })();      // ?rim=1 or 2, a try-out: the place's light on his edges (off unless asked for)
/* He breathes (his word, 2026-12-05, on "a little life in each place": "Let's just do number 4 as well"). At rest his
   card rises a few millimetres from the hips up and settles, and leans a hair from side to side; his feet stay where
   they are. Not while the swap plays (then the filmed clip itself is shown), and not where motion is to be spared. */
const HIM_VERT = `uniform float uTime, uBreath, uTall; varying vec2 vUv;
  void main() {
    vUv = uv; vec3 p = position;
    p.y += uTall * uBreath * .006 * smoothstep(.5, .78, uv.y) * pow(.5 + .5 * sin(uTime * 1.43), 1.5);      // from the hips up, a breath every four seconds and a bit
    p.x += uTall * uBreath * .004 * uv.y * uv.y * sin(uTime * .57 + 1.3);                                       // and he leans a hair, slowly
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`;
// His picture is stored as the screen shows colour (sRGB), read as light and written back the same way, as the plain
// material it replaces did: uTint darkens him with the place when a work video opens, uOpacity lets the swap take over.
const himMat = new THREE.ShaderMaterial(flat({
  uniforms: { uMap: { value: null }, uOpacity: { value: 1 }, uTint: { value: 1 }, uTime: { value: 0 }, uBreath: { value: 0 }, uTall: { value: 1 }, uRim: { value: RIM } }, vertexShader: HIM_VERT,
  fragmentShader: `uniform sampler2D uMap; uniform float uOpacity, uTint, uRim; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(uMap, vUv, -.5);          // -.5: the sharper of two copies a little longer
      if (uRim > 0.) {      // the low sun behind him, at the right, catches that side of him
        float rim = smoothstep(.45, 1., 1. - texture2D(uMap, clamp(vUv + vec2(.026, .005), 0., 1.), 2.).a);      // a thin line down that side
        c.rgb += vec3(1., .6, .3) * rim * uRim * .2 * (.55 + .9 * dot(c.rgb, vec3(.3, .6, .1)));
      }
      gl_FragColor = vec4(c.rgb * uTint, c.a * uOpacity);
      #include <colorspace_fragment>
    }`,
}));
function makeHim(tex, L) {
  const [x0, y0, x1, y1] = L.him, feet = onGround(L.feet_x, L.feet - 3), z = -feet.z;
  himMat.uniforms.uMap.value = tex;
  him = new THREE.Mesh(card(x0, y0, x1, y1, z, feet), himMat);
  him.geometry.computeBoundingBox(); himMat.uniforms.uTall.value = him.geometry.boundingBox.max.y - him.geometry.boundingBox.min.y;      // his card's height, metres: the breath is measured against it
  him.position.copy(feet); him.renderOrder = ORDER.him; scene.add(him);
  const c = document.createElement("canvas"); c.width = tex.image.width; c.height = tex.image.height;
  const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(tex.image, 0, 0);
  himAlpha = { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data };
}

/* ------------------------------------------------------------------ small life: steam, lights in the sky, the sun */
// a puff of smoke: lumpy, thinning to nothing at its rim (three different ones, so the eye finds no repeat)
function puffTexture(seed) {
  const N = 192, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d"), img = g.createImageData(N, N), d = img.data;
  const G = 64, grid = new Float32Array(G * G); let s = seed; for (let i = 0; i < G * G; i++) grid[i] = (s = (s * 16807) % 2147483647) / 2147483647;
  const noise = (x, y) => {            // smooth lumps, wrapping
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = grid[(yi & 63) * G + (xi & 63)], b = grid[(yi & 63) * G + ((xi + 1) & 63)], e = grid[((yi + 1) & 63) * G + (xi & 63)], f = grid[((yi + 1) & 63) * G + ((xi + 1) & 63)];
    return a + (b - a) * u + (e - a) * v + (a - b - e + f) * u * v;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const nx = x / N, ny = y / N;
    const lumps = .5 * noise(nx * 4, ny * 4) + .27 * noise(nx * 9 + 7, ny * 9 + 3) + .15 * noise(nx * 19 + 2, ny * 19 + 11) + .08 * noise(nx * 37, ny * 37 + 5);
    const r = Math.hypot(nx - .5, ny - .5) * 2 * (1 + .34 * (noise(nx * 3 + 20, ny * 3 + 9) - .5));     // an uneven outline
    const body = smooth(1 - r) * smooth((lumps - .3) / .34), i = (y * N + x) * 4, lit = 222 + 33 * smooth((lumps - .35) / .4);
    d[i] = d[i + 1] = d[i + 2] = lit; d[i + 3] = 255 * Math.pow(body, 1.15);
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function glowTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(.25, "rgba(255,255,255,.45)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const SMOKE = .6;                       // how thick one puff of the moving smoke is
const puffTex = [11, 4057, 90211].map(puffTexture), glowTex = glowTexture(), puffs = [];
PLUMES.forEach((pl, pi) => {
  let seed = 977 + pi * 131; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ax = pl.to[0] - pl.from[0], ay = pl.to[1] - pl.from[1], len = Math.hypot(ax, ay);
  pl.z = pl.layer === "far" ? FARZ - .06 : WALL - .02; pl.nx = -ay / len; pl.ny = ax / len;      // its distance; the direction across it
  for (let i = 0; i < pl.n; i++) {
    const dark = i % 3 === 2, sp = new THREE.Sprite(new THREE.SpriteMaterial(flat({ map: puffTex[(i + pi) % 3], color: dark ? pl.shade : pl.lit, opacity: 0 })));
    // far smoke rides on the far picture and is drawn before the roof, so the bike and the roof's edge stay in front of it
    if (pl.layer === "far") { sp.renderOrder = ORDER.sky; far.add(sp); } else { sp.renderOrder = ORDER.steam; scene.add(sp); }
    puffs.push({ sp, pl, phase: (i + rnd() * .7) / pl.n, speed: .82 + rnd() * .4, off: (rnd() + rnd() - 1) * .8, reach: .92 + rnd() * .3, size: .82 + rnd() * .42,
      curl: 1.1 + rnd() * 1.5, curlAt: rnd() * 6.283, sway: .18 + rnd() * .26, spin: rnd() * 6.283, turn: (rnd() < .5 ? -1 : 1) * (.5 + rnd() * .9), peak: (dark ? .62 : 1) * (.85 + rnd() * .3) });
  }
});
const lights = [                                   // far-off traffic crossing the sky: from, to (plate pixels), seconds, colour
  { a: [150, 250], b: [1080, 190], T: 34, t0: 3, color: 0xfff0d0 }, { a: [2620, 215], b: [1790, 255], T: 41, t0: 17, color: 0x9fe8ff },
  { a: [900, 330], b: [240, 300], T: 52, t0: 30, color: 0xffb37a },
].map((l) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial(flat({ map: glowTex, color: l.color, blending: THREE.AdditiveBlending, opacity: 0 }))); sp.renderOrder = ORDER.sky; far.add(sp); return { ...l, sp, A: at(...l.a, FARZ - .05), B: at(...l.b, FARZ - .05) }; });
const sun = new THREE.Sprite(new THREE.SpriteMaterial(flat({ map: glowTex, color: 0xffd9a0, blending: THREE.AdditiveBlending, opacity: .1 })));
sun.position.copy(at(1653, 149, FARZ - .05)); sun.scale.setScalar(1.7 * FARZ / WALL); sun.renderOrder = ORDER.sky; far.add(sun);           // the sky lights and the glow ride on the far picture

/* ------------------------------------------------------------------ the other videos: curved screens in the air */
// How their frames are drawn belongs to the world's theme: the --frame-* values of the page's theme file (theme.css).
// With none set this is a plain black rim with round corners.
const themed = getComputedStyle(document.documentElement);
const themeNum = (name, or) => { const v = parseFloat(themed.getPropertyValue(name)); return Number.isFinite(v) ? v : or; };
const themeRGB = (name, or) => { const m = /^#([0-9a-f]{6})$/i.exec(themed.getPropertyValue(name).trim()), n = parseInt(m ? m[1] : or, 16); return new THREE.Vector3((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
const FRAME = {
  line: themeRGB("--frame-line", "040404"), live: themeRGB("--frame-live", "040404"),   // the outline at rest; pointed at or open
  round: themeNum("--frame-round", .05), cut: themeNum("--frame-cut", 0),                // round corners, or the bottom right corner cut off (metres)
  rim: themeNum("--frame-rim", .014), glow: themeNum("--frame-glow", 0), bar: themeNum("--frame-bar", 0),
};
const PAD = FRAME.glow * 4 + FRAME.bar * 2.5;        // room round the picture for the outline's light and the side bar
const screenShader = {
  vertexShader: `uniform vec2 uSize; uniform float uBulge; varying vec2 vUv;
    void main() { vUv = uv; vec3 p = position; vec2 n = p.xy / (uSize * .5); p.z -= uBulge * dot(n, n) * .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
  fragmentShader: `uniform sampler2D uMap; uniform vec2 uSize; uniform float uDim, uLift, uPad, uRound, uCut, uRim, uGlow, uBar; uniform vec3 uLine, uLive; varying vec2 vUv;
    void main() {
      vec2 p = (vUv - .5) * (uSize + 2. * uPad), hs = uSize * .5;                 // metres from the middle of the picture
      vec2 q = abs(p) - (hs - uRound); float box = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - uRound;   // the picture's box, < 0 inside
      float cut = (p.x - p.y - (hs.x + hs.y - uCut)) * .7071;                    // > 0 beyond the cut across the bottom right corner
      float d = max(box, cut), aa = fwidth(d) * 1.2, inside = 1. - smoothstep(-aa, aa, d);
      vec3 c = texture2D(uMap, p / uSize + .5).rgb;
      vec2 n = p / hs;
      c *= 1. - .3 * pow(dot(n, n) * .5, 1.6);                                   // darker towards the glass's edge
      c += .05 * smoothstep(.55, -.35, n.y * .8 - n.x * .5) * (1. - uDim);       // a soft sheen from the sun side
      c *= 1. + .1 * uLift;
      vec3 line = mix(uLine, uLive, uLift);
      float rim = max(uRim, aa * 1.3);                                           // the outline, just inside the edge; never thinner than it can be drawn
      float lit = uGlow > 0. ? 1. : 0.;
      c += line * lit * .3 * exp(-max(-d - rim, 0.) / max(uGlow * .7, 1e-5));    // its light on the picture
      c = mix(c, line, smoothstep(-rim - aa, -rim + aa, d));
      float a = inside;
      a = max(a, lit * (1. - inside) * (.5 + .2 * uLift) * exp(-max(d, 0.) / max(uGlow, 1e-5)));   // and its light outside
      c = mix(line, c, inside);
      if (uCut > 0.) {                                                           // the tip the cut took off, set a little apart
        float tip = (1. - smoothstep(-aa, aa, box)) * smoothstep(-aa, aa, cut - uCut * .24);
        c = mix(c, uLive, tip); a = max(a, tip);
      }
      if (uBar > 0.) {                                                           // a bar down the left side, in the live colour
        vec2 b = abs(p + vec2(hs.x + uBar * 1.6, 0.)) - vec2(uBar * .5, hs.y); float bar = 1. - smoothstep(-aa, aa, max(b.x, b.y));
        c = mix(c, uLive, bar); a = max(a, bar);
      }
      if (a < .004) discard;
      gl_FragColor = vec4(c * (1. - uDim), a);
    }`,
};
const screens = WORK.map((wk, i) => {
  const w = wk.w, h = wk.w / wk.ratio;
  const mat = new THREE.ShaderMaterial(flat({ ...screenShader, uniforms: { uMap: { value: black }, uSize: { value: new THREE.Vector2(w, h) }, uBulge: { value: Math.max(w, h) * .075 }, uDim: { value: 0 }, uLift: { value: 0 },
    uPad: { value: PAD }, uRound: { value: FRAME.round }, uCut: { value: FRAME.cut }, uRim: { value: FRAME.rim }, uGlow: { value: FRAME.glow }, uBar: { value: FRAME.bar }, uLine: { value: FRAME.line }, uLive: { value: FRAME.live } } }));
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w + 2 * PAD, h + 2 * PAD, 24, 24), mat); mesh.frustumCulled = false;   // the picture, with room round it for its frame
  const home = at(wk.px, wk.py, wk.z), homeQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(wk.tilt, wk.yaw, 0, "YXZ"));
  mesh.position.copy(home); mesh.quaternion.copy(homeQ); mesh.renderOrder = ORDER.screen; scene.add(mesh);
  return { ...wk, i, w, h, mesh, mat, home, homeQ, k: 0, lift: 0, poster: black, video: null, vtex: null, label: `${String(i + 1).padStart(2, "0")} ${wk.title}` };
});
/* A phone held upright (his pick from the phone mock-ups, 2026-12-04). The picture fills the phone, which shows only its
   middle: the four videos would hang outside it. There they hang small and close round me instead, two at each edge of
   what the phone shows. x is counted from the picture's middle in halves of the shown width; w is the width in the
   mock-up he picked (shown half-width 407), and grows or shrinks with what the phone shows, so each video stays a little
   under a fifth of the phone wide. Brought up close a video fills the phone as before. */
const NEAR = [{ x: -.723, py: 400, w: .17, yaw: .22 }, { x: -.772, py: 745, w: .185, yaw: .3 }, { x: .753, py: 385, w: .185, yaw: -.24 }, { x: .797, py: 750, w: .205, yaw: -.3 }];
function hang() {
  const near = !V.band && innerWidth <= 760 && innerHeight >= innerWidth * 1.3, half = CY * (innerWidth / innerHeight) / ZOOM;      // half of what the phone shows of the picture, in the picture's own pixels
  screens.forEach((s, i) => {
    const wk = WORK[i], n = near ? NEAR[i] : null, w = n ? n.w * half / 407 : wk.w, h = w / wk.ratio;
    if (Math.abs(w - s.w) > 1e-5) {
      s.w = w; s.h = h; s.mesh.geometry.dispose(); s.mesh.geometry = new THREE.PlaneGeometry(w + 2 * PAD, h + 2 * PAD, 24, 24);
      s.mat.uniforms.uSize.value.set(w, h); s.mat.uniforms.uBulge.value = Math.max(w, h) * .075;
    }
    s.yaw = n ? n.yaw : wk.yaw;
    at(n ? CX + n.x * half : wk.px, n ? n.py : wk.py, wk.z, s.home);
  });
}
addEventListener("resize", hang); hang();
function videoOf(s) {
  if (!s.video) {
    const v = s.video = document.createElement("video");
    v.src = `work/${s.id}.mp4`; v.loop = true; v.muted = true; v.playsInline = true; v.preload = "auto";      // this world's own copy: the same picture as media/, its sound turned down in the file (tools/make_quiet.py), because a phone cannot turn a video down
    s.vtex = new THREE.VideoTexture(v);
  }
  return s.video;
}

/* ------------------------------------------------------------------ the swap video, played in its own place in the picture */
const swap = document.createElement("video");
swap.src = "img/swap.mp4";            // the full-quality 720p swap, the same file the still and the cut-out of him are made from
swap.loop = false; swap.playsInline = true; swap.preload = "auto";   // no plain loop: the rush below takes it back to the start
swap.muted = swap.defaultMuted = true; swap.volume = 0;                // the clip plays without its own sound, always: the music carries the page
const swapTex = new THREE.VideoTexture(swap);
let stillT = 4.4, swapReady = false;
const park = () => { try { swap.currentTime = stillT + .001; } catch (e) { /* not loaded yet */ } };
swap.addEventListener("loadeddata", park);
swap.addEventListener("seeked", () => { swapTex.needsUpdate = true; swapReady = true; });

/* The loop. When the clip ends he does not jump back to the start: the last frame holds for a third of a second while
   afterimages of his own poses run back through the clip (last pose first), each one sliding away behind him and fading;
   then the clip cuts to its first frame and plays again while the trail dies out. He himself stays in front of the copies
   (two cut-outs of him in the pose sheet mask them). The poses are cut from the clip itself
   (../make_rooftop_ghosts.py); the clip is not changed. Colours come from the world's theme (--rush-near, --rush-far). */
const RUSH = { step: .042, hold: .05, rise: .03, fade: .25, kick: 105, tau: .15, glide: 125, peak: .92, tail: 1.4 };
RUSH.cut = 7 * RUSH.step + RUSH.hold;      // seconds after the clip's end at which it cuts back to its start
let rush = -1, rushCut = false, rushLanded = false;
/* The loop's sound (the file he picked, 2026-12-03): a second of rising whine, then the hit and a long tail. It starts
   a second before the clip ends, so the hit lands as the last frame freezes and the copies fly out. */
const rushSound = new Audio("sound/rush_quiet.mp3"); rushSound.preload = "auto";      // the file he picked (rush.mp3) with its lower level written in (tools/make_quiet.py): a phone cannot turn it down
const RUSH_SOUND = { lead: 1, volume: 1 };      // seconds before the clip's end; loudness of the quiet copy
let rushSoundOn = false;
swap.addEventListener("ended", () => { if (S.playing) { rush = 0; rushCut = rushLanded = false; } });
swap.addEventListener("seeked", () => { if (rushCut) rushLanded = true; });
function setRush(t, landed = t >= RUSH.cut) {      // landed: the clip is showing its first frames again
  const u = placeMat.uniforms, on = t >= 0;
  for (let i = 0; i < 8; i++) {
    const age = on ? t - i * RUSH.step : -1;
    u.uGhost.value[i] = age > 0 ? RUSH.peak * smooth(age / RUSH.rise) * Math.exp(-age / RUSH.fade) : 0;
    u.uShift.value[i] = age > 0 ? -(RUSH.kick * (1 - Math.exp(-age / RUSH.tau)) + RUSH.glide * age) : 0;      // frame pixels: thrown back, then gliding on
  }
  u.uRush.value = farMat.uniforms.uRush.value = on ? smooth(t / .09) * (1 - smooth((t - RUSH.cut) / .55)) : 0;
  u.uFront.value.set(on && !landed ? 1 : 0, on && landed ? 1 - smooth((t - RUSH.cut - .1) / .28) : 0);      // which cut-out of him keeps him in front
  u.uKick.value = on ? (t < RUSH.cut ? smooth((t - RUSH.cut + .1) / .1) : Math.exp(-(t - RUSH.cut) / .11)) : 0;
}

/* ------------------------------------------------------------------ state */
const ui = { list: document.getElementById("list"), focus: document.getElementById("focus"), tc: document.getElementById("tc"), hint: document.getElementById("hint"), mute: document.getElementById("mute"), load: document.getElementById("load") };
const focusLabel = ui.focus.querySelector("span");
const S = {
  mx: 0, my: 0, sx: 0, sy: 0, px: innerWidth / 2, py: innerHeight / 2, inside: false,
  walk: 0, walkS: 0,                // scroll: 0 = where the phone stood, 1 = a step closer
  hover: null, listHover: null,     // "him" or a screen
  open: null,                       // the screen brought up close
  playing: false, mix: 0,           // the swap video
  muted: false, used: false,
  box: { x: innerWidth / 2 - 22, y: innerHeight / 2 - 22, w: 44, h: 44 },
};
screens.forEach((s) => {
  const li = document.createElement("li"), n = document.createElement("b"); n.textContent = String(s.i + 1).padStart(2, "0"); li.append(n, s.title); li.tabIndex = 0;
  li.addEventListener("pointerenter", () => { S.listHover = s; }); li.addEventListener("pointerleave", () => { if (S.listHover === s) S.listHover = null; });
  li.addEventListener("click", (e) => { e.stopPropagation(); openScreen(S.open === s ? null : s); });
  li.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openScreen(S.open === s ? null : s); } });
  ui.list.append(li); s.li = li;
});
const used = () => { if (!S.used) { S.used = true; ui.hint.classList.add("gone"); } };
const TAP = matchMedia("(pointer: coarse)").matches ? "Tap" : "Click";      // what a visitor does to close a video: a finger taps

/* Background music (his pick, 2026-12-03): the song from 0:26 on, going round. A browser lets a page make sound only after
   the visitor has clicked, tapped or pressed a key on it, so the song starts at the first of those (at once where the
   browser allows it). It drops low while one of the work videos plays with its own sound, and stops while the page is hidden. */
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
const MUSIC = { level: .075, low: .012 };      // its loudness (quiet, and level with the other worlds' songs: this file is the loudest of the three, -9.4 LUFS; was .14 until he found it a bit too loud); and under a work video. After changing it run tools/make_quiet.py
let musicOn = false;
/* ------------------------------------------------------------------ the record */
/* His asks (2026-12-04): first the song shown as a radio, after a picture of a game's radio menu; then, on seeing it:
   "All the radios are too big... It has to be not really invasive... the Cyberpunk one will be a record spinning",
   with a picture of the song's own record: a pink 45 with a red label. The theme draws it (.vinyl), the song's name
   beside it. It turns 45 times a minute while the song is heard and runs down like a platter when the sound goes off
   (frame, below). Pressing it is the sound switch. */
const vinyl = { el: document.getElementById("vinyl"), disc: document.getElementById("spin"), on: null, spin: 0, turned: 0 };
const STILL = matchMedia("(prefers-reduced-motion: reduce)").matches;      // then it does not turn
vinyl.el.addEventListener("click", (e) => { e.stopPropagation(); ui.mute.click(); });
const STARTS = ["pointerdown", "keydown", "touchend", "click"];      // what may start the song. On an iPhone a finger coming down does not count as a tap; its lifting does
function startMusic() {
  if (HOST.hosted || musicOn || document.hidden || (HOST.embedded && !HOST.entered)) return;      // inside the travelling page: not before its way in has been clicked
  music.muted = S.muted || (!FADES && !audible());       // where it cannot be faded, a song that is not to be heard yet starts silenced (the tap still unlocks it) and is stopped at once
  music.play().then(() => { musicOn = true; for (const type of STARTS) removeEventListener(type, startMusic, true); sound(0); }).catch(() => {});
}
for (const type of STARTS) addEventListener(type, startMusic, true);
document.addEventListener("visibilitychange", () => { if (!musicOn) return; if (document.hidden) music.pause(); else if (FADES) music.play().catch(() => {}); else sound(0); });
if (!FADES) for (const type of ["pointerdown", "touchend"]) addEventListener(type, () => { if (musicOn) sound(0); }, true);      // should the phone refuse to start a song by itself on arriving here, the next tap starts it

function setSound() { ui.mute.textContent = S.muted ? "Sound on" : "Mute"; rushSound.muted = music.muted = S.muted; if (S.open && S.open.video) S.open.video.muted = S.muted; if (!FADES && musicOn) sound(0); }
ui.mute.addEventListener("click", (e) => { e.stopPropagation(); S.muted = !S.muted; setSound(); if (HOST.onMute) HOST.onMute(S.muted); });
/* The travelling page (../site) holds this world in a frame and drives it through this: asleep = another world is on
   screen (nothing is drawn here and the song stops); gain = how much of the song is heard while the next world opens;
   onMute = it is told when sound is switched off here, so the other worlds follow; hosted = that page plays this world's
   song itself, from its one player (see FADES above), and heard = it is playing it right now. Opened alone, the page
   ignores all of it. */
const HOST = { embedded: window.parent !== window, entered: false, asleep: false, gain: 1, onMute: null, driven: false, hosted: false, heard: false };      // driven: the travelling page calls sound() itself every frame (a hidden frame's own clock may be slowed by the browser)
const audible = () => !HOST.asleep && HOST.gain >= .5 && !S.open;      // without fades: is this world's song the one to be heard now (not under a work video: it cannot be turned down there)
function sound(dt) {
  if (HOST.hosted) return;                // the travelling page plays the song (see FADES above)
  if (!FADES) {                           // on or off (see FADES above)
    if (!musicOn || document.hidden) return;
    const on = audible();
    music.muted = S.muted || !on;
    if (on && music.paused) music.play().catch(() => {}); else if (!on && !music.paused) music.pause();
    return;
  }
  music.volume = clamp(damp(music.volume, musicOn && !HOST.asleep ? (S.open ? MUSIC.low : MUSIC.level) * HOST.gain : 0, S.open ? 4 : 1.6, dt));
  if (!musicOn || document.hidden) return;
  if (HOST.asleep) { if (music.volume < .004 && !music.paused) music.pause(); }
  else if (music.paused) music.play().catch(() => {});
}

function playSwap(on) {
  if (on && !swapReady) return;
  S.playing = on; used(); rushSoundOn = false;
  if (on) { rushSound.pause(); openScreen(null); swap.play().catch(() => {}); }
  else { swap.pause(); rush = -1; setRush(-1); }
}
function openScreen(s) {
  if (S.open && S.open !== s) { const o = S.open; if (o.video) { o.video.pause(); o.video.muted = true; } }
  S.open = s; document.body.classList.toggle("open", !!s);
  if (s) { used(); if (S.playing) playSwap(false); const v = videoOf(s); v.currentTime = 0; v.muted = S.muted; v.play().catch(() => { v.muted = true; v.play(); }); }
}

/* ------------------------------------------------------------------ pointer */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pick() {
  if (!S.inside) return null;
  ndc.set((S.px - V.x) / V.w * 2 - 1, -((S.py - V.y) / V.h * 2 - 1)); ray.setFromCamera(ndc, camera);
  if (him && S.mix < .5) {
    const hit = ray.intersectObject(him)[0];
    if (hit && hit.uv) { const x = Math.floor(hit.uv.x * (himAlpha.w - 1)), y = Math.floor((1 - hit.uv.y) * (himAlpha.h - 1)); if (himAlpha.d[(y * himAlpha.w + x) * 4 + 3] > 60) return "him"; }
  }
  for (const hit of ray.intersectObjects(screens.map((s) => s.mesh))) {
    const s = screens.find((x) => x.mesh === hit.object);
    if (Math.abs(hit.uv.x - .5) * (s.w + 2 * PAD) <= s.w / 2 && Math.abs(hit.uv.y - .5) * (s.h + 2 * PAD) <= s.h / 2) return s;
  }
  return null;
}
canvas.addEventListener("pointermove", (e) => { S.px = e.clientX; S.py = e.clientY; S.inside = true; S.mx = clamp((e.clientX - V.x) / V.w * 2 - 1, -1, 1); S.my = clamp((e.clientY - V.y) / V.h * 2 - 1, -1, 1); });
canvas.addEventListener("pointerleave", () => { S.inside = false; });
canvas.addEventListener("click", (e) => {
  if (S.open) return openScreen(null);
  if (S.playing) return playSwap(false);
  S.px = e.clientX; S.py = e.clientY; S.inside = true;      // a tap on a phone gives no pointer move first: pick where the click itself landed
  const h = pick();
  if (h === "him") playSwap(true); else if (h) openScreen(h);
});
addEventListener("wheel", (e) => { if (S.open || HOST.embedded) return; S.walk = clamp(S.walk + e.deltaY * .0011); used(); }, { passive: true });      // in the travelling page the wheel travels
addEventListener("keydown", (e) => { if (e.key === "Escape") { if (S.open) openScreen(null); else if (S.playing) playSwap(false); } });

/* ------------------------------------------------------------------ every frame */
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), fwd = new THREE.Vector3(), q = new THREE.Quaternion();
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const ease = (t) => t * t * (3 - 2 * t);
// the rectangle on the window that holds a set of points in the world
function boxOf(points, pad = 0) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of points) { tmp.copy(p).project(camera); const x = V.x + (tmp.x + 1) / 2 * V.w, y = V.y + (1 - tmp.y) / 2 * V.h; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const edge = V.h < innerHeight ? 4 : 8;                // the box stays on the picture: in a phone's band it does not reach into the lettering above and under it
  x0 = Math.max(x0 - pad, 8); y0 = Math.max(y0 - pad, V.y + edge); x1 = Math.min(x1 + pad, innerWidth - 8); y1 = Math.min(y1 + pad, V.y + V.h - edge);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
const corners = (mesh, w, h) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3(a * w / 2, b * h / 2, 0).applyMatrix4(mesh.matrixWorld));
let framePts = [], himPts = [];
const tcText = (t) => { const f = Math.floor(t * 24); const p = (n) => String(n).padStart(2, "0"); return `${p(Math.floor(f / 86400))}:${p(Math.floor(f / 1440) % 60)}:${p(Math.floor(f / 24) % 60)}:${p(f % 24)}`; };

const clock = new THREE.Clock();
let T = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), .05);
  if (!HOST.driven) sound(dt);
  if (HOST.asleep) return requestAnimationFrame(frame);      // another world is on screen
  T += dt;
  const playing = (HOST.hosted ? HOST.heard : musicOn && !music.paused) && !S.muted;      // the record: lit and turning while the song is heard
  if (playing !== vinyl.on) { vinyl.on = playing; vinyl.el.classList.toggle("on", playing); vinyl.el.setAttribute("aria-pressed", playing); }
  vinyl.spin = damp(vinyl.spin, playing && !STILL ? 270 : 0, playing ? 3 : 1.3, dt);      // degrees a second: 45 turns a minute
  if (vinyl.spin > .05) { vinyl.turned = (vinyl.turned + vinyl.spin * dt) % 360; vinyl.disc.style.rotate = `${vinyl.turned.toFixed(1)}deg`; }
  const openK = Math.max(...screens.map((s) => s.k));
  if (V.band) {                       // a phone's band opens to the whole page for a work video or the swap, and closes after it
    const want = S.open || S.playing ? 1 : 0;
    if (V.grow !== want) { V.grow = damp(V.grow, want, 7, dt); if (Math.abs(V.grow - want) < .002) V.grow = want; setView(); }
    document.body.classList.toggle("grown", !!want);
  }

  // --- the camera: the pointer slides it a hand's width, scrolling steps it closer; it keeps looking at the same spot
  S.mix = damp(S.mix, S.playing ? 1 : 0, S.playing ? 9 : 5, dt);
  const calm = (1 - .9 * S.mix) * (1 - .55 * openK);
  S.sx = damp(S.sx, S.mx, 3.2, dt); S.sy = damp(S.sy, S.my, 3.2, dt); S.walkS = damp(S.walkS, S.walk * (1 - S.mix), 3, dt);
  const w = ease(S.walkS);
  const ox = (S.sx * .16 + Math.sin(T * .41) * .014) * calm, oy = (-S.sy * .05 + Math.sin(T * .33 + 1) * .006) * calm + w * .02;
  camera.position.set(ox, CAM_H + oy, -w * .4);
  camera.rotation.set(PITCH - oy / 4.5 + w * .02, ox / 4.5, 0);
  camera.updateMatrixWorld();
  lowerCity();

  // --- the place and him
  placeMat.uniforms.uMix.value = S.mix; placeMat.uniforms.uDark.value = .6 * ease(openK);
  farMat.uniforms.uDark.value = 1 - (1 - .32 * S.mix) * (1 - .6 * ease(openK));
  if (him) {
    const u = himMat.uniforms; u.uOpacity.value = 1 - smooth(S.mix * 1.6); u.uTint.value = 1 - .6 * ease(openK);
    u.uTime.value = T; u.uBreath.value = damp(u.uBreath.value, S.playing || STILL ? 0 : 1, S.playing ? 12 : 3, dt);      // still at once when the swap takes over: the filmed frame lies exactly on him
  }
  if (!S.playing && S.mix < .02 && swapReady && Math.abs(swap.currentTime - stillT) > .05 && !swap.seeking) park();
  if (S.playing) {
    if (!rushSoundOn && rush < 0 && !swap.paused && swap.duration - swap.currentTime <= RUSH_SOUND.lead) {
      rushSoundOn = true; rushSound.currentTime = 0; rushSound.volume = RUSH_SOUND.volume; rushSound.muted = S.muted; rushSound.play().catch(() => {});
    }
  } else if (!rushSound.paused) { if (FADES) { rushSound.volume = Math.max(0, rushSound.volume - dt * 7); if (rushSound.volume <= 0) rushSound.pause(); } else rushSound.pause(); }      // stopped mid-sound: a quick fade (cut, where there are no fades)
  if (rush >= 0) {
    rush += dt;
    if (!rushCut && rush >= RUSH.cut) { rushCut = true; rushSoundOn = false; swap.currentTime = 0; swap.play().catch(() => {}); }
    if (rush > RUSH.cut + RUSH.tail) rush = -1;
    setRush(rush, rushLanded);
  }

  // --- smoke: each puff climbs its plume, swaying and growing, and thins out towards the plume's top
  for (const p of puffs) {
    const pl = p.pl, u = (T * p.speed / pl.dur + p.phase) % 1, e = Math.pow(u, .82), along = e * p.reach, m = p.sp.material;
    const wide = pl.w0 + (pl.w1 - pl.w0) * e, side = p.off * wide * .7 + Math.sin(u * 6.283 * p.curl + p.curlAt) * wide * p.sway * (.35 + e);
    at(pl.from[0] + (pl.to[0] - pl.from[0]) * along + pl.nx * side, pl.from[1] + (pl.to[1] - pl.from[1]) * along + pl.ny * side, pl.z, p.sp.position);
    p.sp.scale.setScalar((pl.w0 * 1.9 + (pl.w1 * 2.5 - pl.w0 * 1.9) * Math.pow(u, .7)) * p.size * pl.z / F);
    m.rotation = p.spin + u * p.turn;
    m.opacity = SMOKE * p.peak * smooth(u / .12) * (1 - smooth((u - .45) / .55)) * (1 - .7 * openK) * (pl.inFrame ? 1 - S.mix : 1);
  }
  // --- lights in the sky, the sun
  for (const l of lights) {
    const u = ((T + l.t0) % l.T) / l.T, on = smooth(u / .08) * smooth((1 - u) / .08);
    l.sp.position.lerpVectors(l.A, l.B, u); l.sp.scale.setScalar((.024 + .006 * Math.sin(T * 9 + l.t0)) * FARZ / WALL);
    l.sp.material.opacity = .9 * on * (.75 + .25 * Math.sin(T * 5.3 + l.t0)) * (1 - .8 * openK);
  }
  sun.material.opacity = (.09 + .05 * Math.sin(T * .7)) * (1 - openK);

  // --- screens
  const hover = S.open ? null : (S.listHover || pick());
  S.hover = S.playing ? null : hover;
  camera.getWorldDirection(fwd);
  for (const s of screens) {
    const isOpen = S.open === s, isHover = S.hover === s;
    s.k = damp(s.k, isOpen ? 1 : 0, 6, dt); s.lift = damp(s.lift, isHover || isOpen ? 1 : 0, 8, dt);
    const k = ease(s.k), bob = Math.sin(T * .6 + s.i * 1.7) * .022;
    // brought up close: square to the camera, filling most of the window
    const dist = Math.max(s.h / (.74 * 2 * tanV / ZOOM), s.w / (.8 * 2 * tanV * camera.aspect / ZOOM));
    tmp2.copy(camera.position).addScaledVector(fwd, dist);
    s.mesh.position.copy(s.home).setY(s.home.y + bob).lerp(tmp2, k);
    q.setFromEuler(new THREE.Euler(s.tilt, s.yaw + Math.sin(T * .37 + s.i) * .02 - S.sx * .03, 0, "YXZ"));
    s.mesh.quaternion.copy(q).slerp(camera.quaternion, k);
    s.mesh.renderOrder = isOpen || s.k > .02 ? ORDER.open : ORDER.screen;
    s.mat.uniforms.uLift.value = s.lift;
    s.mat.uniforms.uDim.value = damp(s.mat.uniforms.uDim.value, (S.open && !isOpen ? .62 : 0) + .25 * S.mix, 6, dt);
    // its video runs while it is pointed at or open; otherwise it shows its still
    if (isHover || isOpen) { const v = videoOf(s); if (v.paused && !isOpen) v.play().catch(() => {}); if (v.readyState >= 2 && v.currentTime > .05) s.mat.uniforms.uMap.value = s.vtex; }
    else if (s.video && s.k < .05) { if (!s.video.paused) s.video.pause(); s.mat.uniforms.uMap.value = s.poster; }
    s.li.classList.toggle("on", isHover || isOpen);
    s.mesh.updateMatrixWorld();
  }

  // --- the focus box: small at the pointer, opening round whatever can be played
  let target = { x: S.px - 22, y: S.py - 22, w: 44, h: 44 }, text = "", rate = 26;
  if (S.open) { target = boxOf(corners(S.open.mesh, S.open.w, S.open.h), 14); text = innerWidth <= 760 ? `${S.open.label}\n${TAP} to close` : `${S.open.label}. ${TAP} to close`; rate = 9; }
  else if (S.mix > .3) { target = boxOf(framePts, -6); text = `The swap, as filmed. ${TAP} to stop`; rate = 9; }
  else if (S.hover === "him") { target = boxOf(himPts, 16); text = "Play the swap"; rate = 11; }
  else if (S.hover) { target = boxOf(corners(S.hover.mesh, S.hover.w, S.hover.h), 12); text = S.hover.label; rate = 11; }
  const b = S.box; for (const key of ["x", "y", "w", "h"]) b[key] = damp(b[key], target[key], rate, dt);
  ui.focus.style.transform = `translate(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px)`; ui.focus.style.width = `${b.w.toFixed(1)}px`; ui.focus.style.height = `${b.h.toFixed(1)}px`;
  if (focusLabel.textContent !== text) focusLabel.textContent = text;
  ui.focus.classList.toggle("lock", !!text);
  const tight = b.y - V.y < Math.max(V.h * .12, 34), roomUnder = b.y + b.h < V.y + V.h - 64;   // (measured on the picture) no room above the box: the label goes under it,
  ui.focus.classList.toggle("under", tight && roomUnder); ui.focus.classList.toggle("in", tight && !roomUnder);   // or, with no room there either, inside at its foot
  ui.focus.style.visibility = S.inside || S.open || S.mix > .3 || S.listHover ? "visible" : "hidden";
  document.body.classList.toggle("aim", !!S.hover || !!S.open || S.playing);

  ui.tc.textContent = tcText(S.playing ? (rush >= 0 && !rushCut ? swap.duration * (1 - rush / RUSH.cut) : swap.currentTime) : S.open && S.open.video ? S.open.video.currentTime : T);
  if (V.band && V.h < innerHeight) { renderer.setScissorTest(false); renderer.clear(); renderer.setScissorTest(true); }      // the bars above and under the band, every frame (the browser does not keep them)
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------ start */
(async () => {
  try {
    const L = layers = await (await fetch("img/layers.json")).json();
    stillT = L.still_time;
    const [roof, matte, farTex, himTex, ghosts, G, ...posters] = await Promise.all([load("img/roof.jpg"), load("img/matte.png"), load("img/far.jpg"), load("img/him.png", true), load("img/ghosts.webp"),
      fetch("img/ghosts.json").then((r) => r.json()), ...WORK.map((w) => load(`${MEDIA}${w.id}.jpg`))]);
    ghosts.generateMipmaps = false; ghosts.minFilter = THREE.LinearFilter; ghosts.needsUpdate = true;
    placeMat.uniforms.uGhosts.value = ghosts; placeMat.uniforms.uBox.value.set(...G.box); placeMat.uniforms.uGrid.value.set(G.cols, G.rows, G.start_tile);
    placeMat.uniforms.uNear.value.copy(themeRGB("--rush-near", "5cf0ff")); placeMat.uniforms.uFar.value.copy(themeRGB("--rush-far", "3dffa0"));
    farMat.uniforms.uWash.value.copy(placeMat.uniforms.uNear.value).lerp(placeMat.uniforms.uFar.value, .5);
    for (const t of [roof, matte, farTex]) { t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.needsUpdate = true; }
    // Me, sharper (his word, 2026-12-05: "let's sharpen both of those"): the cut-out is made from an upscaled copy of the swap
    // (make_rooftop_him_hd.py) and holds twice the pixels each way. A computer window shows me smaller than that, so it is
    // read through smaller copies of itself (mipmaps), or my edges would sparkle as the camera moves.
    himTex.generateMipmaps = true; himTex.minFilter = THREE.LinearMipmapLinearFilter; himTex.needsUpdate = true;
    findOpenEdge(matte.image);
    placeMat.uniforms.uPlate.value = roof; placeMat.uniforms.uMatte.value = matte; placeMat.uniforms.uVideo.value = swapTex; farMat.uniforms.uPlate.value = farTex;
    const m = L.plate_to_frame; placeMat.uniforms.uP2F.value.set(m[0][0], m[0][1], m[0][2], m[1][0], m[1][1], m[1][2], 0, 0, 1);
    makeHim(himTex, L);
    screens.forEach((s, i) => { s.poster = posters[i]; s.mat.uniforms.uMap.value = posters[i]; });
    // the video frame's corners and his own box, as points in the world, for the focus box
    const f2p = L.frame_to_plate, P = (x, y) => [f2p[0][0] * x + f2p[0][1] * y + f2p[0][2], f2p[1][0] * x + f2p[1][1] * y + f2p[1][2]];
    framePts = [[0, 0], [L.frame[0], 0], [L.frame[0], L.frame[1]], [0, L.frame[1]]].map(([x, y]) => at(...P(x, y), WALL));
    const [x0, y0, x1, y1] = L.him, hz = -him.position.z;
    himPts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => at(x, y, hz));
    swap.load();
    setSound(); startMusic();
    document.body.classList.add("ready");
    requestAnimationFrame(frame);
  } catch (err) {
    ui.load.classList.add("failed"); ui.load.textContent = `The rooftop did not load (${err.message}). Open this page through the local preview, not as a file.`;
    console.error(err);
  }
})();
window.__world = { himMat, clock: (t) => (t === undefined ? T : (T = t)), S, V, screens, camera, swap, playSwap, openScreen, scene, RUSH, setRush, rushSound, music, MUSIC,
  HOST, FADES, sound, frame, startMusic, mute: (m) => { S.muted = m; setSound(); }, leave: () => { if (S.open) openScreen(null); if (S.playing) playSwap(false); } };   // for checking in the console
