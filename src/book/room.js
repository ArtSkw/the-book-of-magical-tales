// The study around the book: a worn oak desk with a woven runner, a candle in a brass
// chamberstick (real light, glow, flicker), props with real geometry (quill in an inkwell,
// dried lavender, brass vessels, a small chest, a sealed letter), the chamber behind the desk
// (painted wall with a living hearth, floor, the hearth's glow) and dust in the candle light.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export const CANDLE = new THREE.Vector3(-1.19, 0, -0.9); // base of the candlestick: off the book's top-left corner
const DISH = 0.155; // drip-dish radius
const FLAME_Y = 0.385;

const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function canvasTex(w, h, draw, { srgb = true } = {}) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const shadows = (obj, cast = true, receive = true) =>
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = cast;
      o.receiveShadow = receive;
    }
  });

// ---------- environment map: a warm dark room with one candle and a cool window ----------
// Two of them, from one generator (its blur program compiled once): plain for the book and the
// room, and pages, the desk props' own (spec §4), with the open book a pale warm patch on the
// desk in front, so brass facing it picks up cream and reads gold-brown, never near black (the
// book keeps the plain one: its look is approved).
export function makeEnvironment(renderer) {
  const env = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(12, 6, 12), new THREE.MeshBasicMaterial({ color: 0x1a0f08, side: THREE.BackSide }));
  env.add(room);
  const warm = new THREE.Mesh(new THREE.SphereGeometry(0.6, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 1.0) }));
  warm.position.set(-2, 1.5, -1.5);
  env.add(warm);
  // warm-lit wall and shelves give the brass something to mirror
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.32, 0.17, 0.08) }));
  wall.position.set(-1.5, 1.4, -5.9);
  env.add(wall);
  for (let i = 0; i < 3; i++) {
    const shelf = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 0.38, 0.16) }));
    shelf.position.set(-5.9, 0.8 + i * 0.7, -1 + i * 0.3);
    shelf.rotation.y = Math.PI / 2;
    env.add(shelf);
  }
  // candlelight bouncing off a low ceiling: gold and brass seen from above mirror this warmth
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.11, 0.05) }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 2.9;
  env.add(ceiling);
  const bounce = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 0.62, 0.28) }));
  bounce.rotation.x = Math.PI / 2;
  bounce.position.set(-1.0, 2.85, -0.6);
  env.add(bounce);
  const window_ = new THREE.Mesh(new THREE.PlaneGeometry(2, 3), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.35, 0.6) }));
  window_.position.set(3, 2, -5.9);
  env.add(window_);
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({ color: 0x3a2214 }));
  desk.rotation.x = -Math.PI / 2;
  desk.position.y = -0.5;
  env.add(desk);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const plain = pmrem.fromScene(env, 0.04).texture;
  // the pages: nested discs, paler to the middle (soft-edged: a smooth goblet would mirror a
  // hard rectangle; plain colours, so no new program)
  const deskC = new THREE.Color(0x3a2214);
  const cream = new THREE.Color(0.62, 0.46, 0.27);
  for (let i = 0; i < 6; i++) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.95 - i * 0.14, 48), new THREE.MeshBasicMaterial({ color: deskC.clone().lerp(cream, (i + 1) / 6) }));
    disc.rotation.x = -Math.PI / 2;
    disc.scale.x = 1.5;
    disc.position.set(0, -0.495 + i * 0.001, 1.05);
    env.add(disc);
  }
  const pages = pmrem.fromScene(env, 0.04).texture;
  pmrem.dispose();
  return { plain, pages };
}

// ---------- candle ----------
// The flame is a camera-facing card drawn as a teardrop: a blue cup at the base round the wick,
// a dim zone just above it, a warm-white luminous core and an orange envelope whose edge melts
// into a faint glow. Seen from above (the reading camera) a real flame is a round blob; the
// card keeps at least ~70 % of its height so it still reads as a flame, pointing away from
// the viewer the way the flame's top leans in perspective.
const flameVert = /* glsl */ `
  uniform vec3 uCenter;
  uniform vec2 uSize;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 up = vec3(0.0, 1.0, 0.0);
    vec3 toCam = normalize(cameraPosition - uCenter);
    vec3 upP = up - toCam * dot(up, toCam);
    float s = length(upP);
    upP = s > 1e-3 ? upP / s : vec3(0.0, 0.0, -1.0);
    vec3 right = normalize(cross(upP, toCam));
    // a vertical flame seen from above is foreshortened, but keeps its teardrop
    float h = uSize.y * max(s, 0.7);
    vec3 p = uCenter + right * position.x * uSize.x + upP * (position.y + 0.5) * h;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;
const flameFrag = /* glsl */ `
  uniform float uTime;
  uniform float uPower;
  varying vec2 vUv;
  void main() {
    float y = vUv.y;
    // flicker: the tip sways, the flame breathes in height, never strobes
    float sway = (sin(uTime * 7.3 + y * 3.0) * 0.03 + sin(uTime * 2.3) * 0.02 + sin(uTime * 13.1 + 1.7) * 0.007) * y * y;
    float x = vUv.x - 0.5 - sway;
    float tip = 0.88 + 0.035 * sin(uTime * 5.1) + 0.025 * sin(uTime * 11.3 + 0.5);
    float yb = 0.24; // widest point
    float R = 0.19;
    float t = clamp((y - yb) / (tip - yb), 0.0, 1.0);
    float rTop = R * pow(1.0 - t, 1.35) * (1.0 + 0.25 * t * (1.0 - t));
    float q = clamp((yb - y) / yb, 0.0, 1.0);
    float rBot = R * sqrt(max(0.0, 1.0 - q * q));
    float r = y > yb ? rTop : rBot;
    float d = abs(x) / max(r, 1e-3);
    float body = (1.0 - smoothstep(0.62, 1.0, d)) * smoothstep(0.0, 0.03, y) * (1.0 - smoothstep(tip - 0.05, tip, y));
    // luminous core: warm white, low in the flame
    float core = (1.0 - smoothstep(0.15, 0.7, d)) * smoothstep(0.1, 0.3, y) * (1.0 - smoothstep(0.42, 0.8, y));
    // blue cup at the base, strongest at the sides
    float blue = (1.0 - smoothstep(0.02, 0.2, y)) * (0.35 + 0.65 * smoothstep(0.1, 0.85, d));
    // the dim zone round the wick, where the wax vapour has not yet caught
    float dim = (1.0 - smoothstep(0.0, 0.42, d)) * (1.0 - smoothstep(0.05, 0.2, y));
    vec3 col = vec3(1.0, 0.46, 0.13) * body * (0.65 + 0.35 * (1.0 - smoothstep(0.3, 1.0, d)));
    col = mix(col, vec3(1.0, 0.9, 0.66) * 1.3, core * body);
    col += vec3(0.16, 0.3, 1.0) * blue * body * 0.95;
    col *= 1.0 - dim * 0.6;
    // a faint warm breath of light round the flame, so its edge melts into the air
    float halo = exp(-x * x / 0.03) * exp(-pow((y - 0.42) / 0.5, 2.0) * 3.0);
    col += vec3(1.0, 0.55, 0.22) * halo * 0.16 * (1.0 - body);
    gl_FragColor = vec4(col * uPower, 1.0);
  }`;

function radialTexture(stops) {
  return canvasTex(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [o, c] of stops) gr.addColorStop(o, c);
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  });
}

// Worn brass: patina colour and scratched roughness from the CC0 Metal007 set, its colour a little
// yellower than the scan, so it reads gold-brown, not copper, in the candle's orange light (§4).
function brassMaterial(tex, env, { color = 0xd2b45a, repeat = 1, rough = 1.25 } = {}) {
  const map = tex.brass.map.clone();
  const rmap = tex.brass.rough.clone();
  for (const t of [map, rmap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.needsUpdate = true;
  }
  return new THREE.MeshStandardMaterial({ color, map, roughnessMap: rmap, roughness: rough, metalness: 1, envMap: env, envMapIntensity: 1.0 });
}

// A run of wax or ink down a surface of revolution (prof: [r, y] from the top down): wide where
// it leaves the top and merged into the surface at its edges, narrowing as it runs, wandering a
// little, a bead before its round end. s0, len: where it starts and how far it runs, along
// the profile; a0: its angle round the axis (x = cos, z = sin).
function makeRun(prof, mat, { a0, s0 = 0, len, w0, wander = 0, lift = 0.95, bead = 0.35 }) {
  const P = prof.map(([r, y]) => new THREE.Vector2(r, y));
  const S = [0];
  for (let i = 1; i < P.length; i++) S.push(S[i - 1] + P[i].distanceTo(P[i - 1]));
  const at = (s) => {
    let i = 1;
    while (i < P.length - 1 && S[i] < s) i++;
    const d = P[i].clone().sub(P[i - 1]);
    const p = P[i - 1].clone().addScaledVector(d, THREE.MathUtils.clamp((s - S[i - 1]) / d.length(), 0, 1));
    d.normalize();
    return { r: p.x, y: p.y, nr: -d.y, ny: d.x }; // (nr, ny): the surface's outward normal
  };
  const T = 28;
  const U = 12;
  const pos = [];
  const idx = [];
  for (let i = 0; i <= T; i++) {
    const t = i / T;
    const w = w0 * (1.3 - 0.55 * t + bead * Math.exp(-(((t - 0.9) / 0.06) ** 2))) * Math.sqrt(Math.max(0, 1 - (Math.max(0, t - 0.94) / 0.06) ** 2));
    const d = w * (lift + 0.2 * t);
    const a = a0 + wander * Math.sin(t * 2.2);
    const { r, y, nr, ny } = at(s0 + t * len);
    for (let j = 0; j <= U; j++) {
      const u = (j / U - 0.5) * Math.PI;
      const out = d * Math.cos(u) - d * 0.25; // sunk into the surface at its edges, so it merges
      const aa = a + (w * Math.sin(u)) / Math.max(r, 0.01);
      pos.push(Math.cos(aa) * (r + nr * out), y + ny * out, Math.sin(aa) * (r + nr * out));
    }
  }
  for (let i = 0; i < T; i++)
    for (let j = 0; j < U; j++) {
      const q = i * (U + 1) + j;
      idx.push(q, q + 1, q + U + 1, q + 1, q + U + 2, q + U + 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

// a thin tongue of wax set on a dish, flowed out from where a drop fell: its inner end under the
// drop (r0 from the stem), wider and thicker there, thinning and narrowing outwards, following the
// dish's slope; a: its angle round the stem; y(r): the dish's floor at r
function waxPuddle(a, r0, len, mat, y) {
  const g = new THREE.SphereGeometry(1, 40, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const t = (x + 1) / 2; // 0 at the inner end, 1 at the outer
    const rho = Math.hypot(x, z);
    const edge = 1 + 0.12 * Math.sin(Math.atan2(z, x) * 3 + a) + 0.06 * Math.sin(Math.atan2(z, x) * 5 + 1.3);
    const r = r0 + t * len * edge;
    const w = (0.0085 - 0.004 * t) * edge;
    const lat = z * w;
    p.setXYZ(i, Math.cos(a) * r - Math.sin(a) * lat, y(r) + 0.0016 * (1 - 0.6 * t) * Math.max(0, 1 - Math.pow(rho, 4)), Math.sin(a) * r + Math.cos(a) * lat);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

function makeCandle(env, tex) {
  const group = new THREE.Group();
  group.position.copy(CANDLE);
  group.rotation.y = 2.4; // finger ring towards the dark, away from the reader's view
  const brass = brassMaterial(tex, env, { repeat: 1.5 });
  // chamberstick: a wide drip dish with a rolled rim, a short stem and a socket
  const k = DISH / 0.212;
  const prof = [
    [0, 0], [0.19 * k, 0], [0.205 * k, 0.006], [DISH, 0.02], [0.206 * k, 0.03], [0.196 * k, 0.026], [0.185 * k, 0.016], [0.07, 0.022],
    [0.042, 0.032], [0.032, 0.06], [0.036, 0.086], [0.062, 0.098], [0.07, 0.11], [0.066, 0.12], [0.06, 0.118], [0.06, 0.106], [0, 0.106],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const holder = new THREE.Mesh(new THREE.LatheGeometry(prof, 96), brass);
  group.add(holder);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.011, 16, 64), brass);
  ring.position.set(DISH + 0.025, 0.022, 0.0);
  ring.rotation.x = Math.PI / 2;
  group.add(ring);
  const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.026, 0.006, 64), brass);
  thumb.position.set(DISH + 0.04, 0.058, 0);
  group.add(thumb);
  const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.008, 0.016), brass);
  strut.position.set(DISH + 0.005, 0.04, 0);
  strut.rotation.z = 0.5;
  group.add(strut);

  // wax: a pillar burnt down a little, warmer and brighter towards the flame
  const wax = new THREE.MeshStandardMaterial({ color: 0xb49a78, roughness: 0.6, emissive: 0xff9a40, emissiveIntensity: 0.0 });
  wax.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vH;\nvarying vec3 vLoc;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvH = (modelMatrix * vec4(position, 1.0)).y;\nvLoc = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vH;\nvarying vec3 vLoc;")
      // the melt pool in the cup round the wick: darker, glossier amber, so the flame stands out
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float cup = (1.0 - smoothstep(0.024, 0.04, length(vLoc.xz))) * smoothstep(${(FLAME_Y - 0.085 - 0.032).toFixed(3)}, ${(FLAME_Y - 0.085 - 0.02).toFixed(3)}, vLoc.y);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.3, 0.21, 0.13), cup);`
      )
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.18, cup);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance = vec3(1.0, 0.5, 0.18) * pow(smoothstep(0.14, 0.32, vH), 2.0) * 0.12 * (1.0 - 0.6 * cup);");
  };
  const R = 0.054;
  const TOP = FLAME_Y - 0.085; // rim of the burnt-down pillar
  const waxProf = [
    [0, 0.106], [R, 0.106], [R, TOP - 0.05], [R - 0.0005, TOP - 0.016], [R - 0.002, TOP - 0.006], [R - 0.0045, TOP - 0.0012], [R - 0.008, TOP], [R - 0.0115, TOP - 0.0012],
    [R - 0.015, TOP - 0.005], [0.03, TOP - 0.013], [0.02, TOP - 0.019], [0.01, TOP - 0.0215], [0, TOP - 0.022],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const candleGeo = new THREE.LatheGeometry(waxProf, 96);
  // an uneven, melted rim: slow soft dips where the wax ran over, no teeth
  const cp = candleGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const y = cp.getY(i);
    if (y < TOP - 0.04) continue;
    const a = Math.atan2(cp.getZ(i), cp.getX(i));
    const n = 0.5 + 0.3 * Math.sin(a * 2 + 1.2) + 0.15 * Math.sin(a * 3 + 0.4) + 0.08 * Math.sin(a * 5 + 2.6);
    cp.setY(i, y - n * 0.01 * smoothstep01((y - TOP + 0.04) / 0.04));
  }
  candleGeo.computeVertexNormals();
  // the pillar leans a degree, about its top (the wick stays under the flame)
  const pillar = new THREE.Group();
  pillar.position.y = TOP;
  pillar.rotation.z = 0.018;
  group.add(pillar);
  const candle = new THREE.Mesh(candleGeo, wax);
  candle.position.y = -TOP;
  pillar.add(candle);
  // runs of wax down the side: each leaves the rim wide and merged into the pillar, narrows as
  // it runs, wanders a little and ends in a rounded bead; two reach the socket and pool there
  const r = rng(11);
  const RUNS = [
    [0.3, 0.16, 0.0048], [1.25, 0.07, 0.004], [2.05, 0.2, 0.0055], [2.9, 0.05, 0.0036], [3.7, 0.12, 0.0045], [4.55, 0.2, 0.005], [5.4, 0.09, 0.004],
  ];
  // wax that ran over the socket's lip lies in the pillar's shadow (the candle casts none, so it is
  // darkened here); wax on the dish is a thin film: the brass shows through it, it catches the
  // flame as a wet gleam
  const shadedWax = new THREE.MeshStandardMaterial({ color: 0x4a3b2c, roughness: 0.5 });
  const filmEdge = canvasTex(4, 64, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h / 2); // the middle (top row) to the rim (middle row)
    gr.addColorStop(0, "#fff");
    gr.addColorStop(0.45, "#fff");
    gr.addColorStop(1, "#000");
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  }, { srgb: false });
  const filmWax = new THREE.MeshStandardMaterial({ color: 0xd9b88a, roughness: 0.2, transparent: true, opacity: 0.5, alphaMap: filmEdge, depthWrite: false });
  const dishY = (r) => 0.0003 + (r < 0.07 ? 0.022 + (0.07 - r) * 0.357 : 0.022 - (r - 0.07) * 0.0923); // the holder's profile: the stem's foot, the dish's floor
  // from the pillar's foot across the gap to the socket's lip, over it and down the cup's outside to
  // its lower edge, for the runs that overflow it
  const OVER = [[0.0545, 0.1135], [0.06, 0.1185], [0.066, 0.1205], [0.07, 0.11], [0.064, 0.0995]];
  for (const [a0, len0, w0] of RUNS) {
    const top = TOP - 0.013 - r() * 0.006; // below the lowest of the melted rim
    const len = Math.min(len0, top - 0.112);
    const wander = (r() - 0.5) * 0.25;
    const run = makeRun([[R, TOP], [R, 0.106]], wax, { a0, s0: TOP - top, len, w0, wander });
    run.position.y = -TOP;
    pillar.add(run);
    if (top - len <= 0.113 && len0 >= 0.2) {
      // it filled the socket and spilt over the lip: a short run down the cup to a drop hanging
      // from its lower edge, and on the dish below, where the drops fell, a puddle
      const a = a0 + wander * Math.sin(2.2);
      group.add(makeRun(OVER, shadedWax, { a0: a, len: 0.037, w0: w0 * 0.8, wander: 0.02, lift: 0.6, bead: 0.5 }));
      group.add(waxPuddle(a, 0.066, 0.034, filmWax, dishY));
    }
  }
  // an older spill on the dish, as thin and clear as the others
  group.add(waxPuddle(0.35, 0.088, 0.04, filmWax, dishY));
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.002, 0.034, 12), new THREE.MeshBasicMaterial({ color: 0x1a120c }));
  wick.position.y = TOP - 0.004;
  wick.rotation.z = 0.12;
  group.add(wick);
  // its tip curls over and glows: an ember
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.0026, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.35, 0.24, 0.03), transparent: true, depthWrite: false, depthTest: false }));
  ember.position.set(-0.0019, TOP + 0.0125, 0);
  ember.renderOrder = 12; // over the flame (10) and its glow, which would otherwise hide it
  group.add(ember);
  group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = false; // the key light sits above the flame; the candle would shadow everything
      o.receiveShadow = true;
    }
  });

  // flame (view-facing, foreshortened) and two glow layers
  const flameMat = new THREE.ShaderMaterial({
    vertexShader: flameVert,
    fragmentShader: flameFrag,
    uniforms: {
      uCenter: { value: new THREE.Vector3(CANDLE.x, FLAME_Y - 0.078, CANDLE.z) },
      uSize: { value: new THREE.Vector2(0.085, 0.15) },
      uTime: { value: 0 },
      uPower: { value: 1.6 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const flame = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flameMat);
  flame.frustumCulled = false;
  flame.renderOrder = 10;
  // halo: wide and soft, with no hot centre of its own, so the flame's shape stays readable on it
  const haloTex = radialTexture([[0, "rgba(255,190,120,0.55)"], [0.1, "rgba(255,170,95,0.42)"], [0.3, "rgba(255,130,55,0.14)"], [0.6, "rgba(255,110,40,0.04)"], [1, "rgba(255,100,30,0)"]]);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: 0xffb070, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 }));
  halo.scale.setScalar(0.85);
  halo.position.set(CANDLE.x, FLAME_Y - 0.02, CANDLE.z);
  halo.renderOrder = 9;
  // a small warm bloom round the flame (the glare a lens/eye adds), kept dim
  const glowTex = radialTexture([[0, "rgba(255,214,150,0.8)"], [0.25, "rgba(255,170,90,0.35)"], [0.6, "rgba(255,120,40,0.06)"], [1, "rgba(255,100,30,0)"]]);
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd9a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.3 }));
  core.scale.setScalar(0.16);
  core.position.set(CANDLE.x, FLAME_Y - 0.025, CANDLE.z);
  core.renderOrder = 9;
  // warm pool of light on the desk around the candle (painted, not computed; kept low, as the
  // flame's own reflection in the wax adds to it)
  const pool2 = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({ map: radialTexture([[0, "rgba(255,170,90,0.22)"], [0.4, "rgba(255,140,60,0.066)"], [1, "rgba(255,120,40,0)"]]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  pool2.rotation.x = -Math.PI / 2;
  pool2.position.set(CANDLE.x, 0.003, CANDLE.z);
  return { group, flame, flameMat, halo, core, pool: pool2 };
}
// look=made: the modelled stick and wax take the built ones' place; the wick, its ember and the
// flame stay. The wax glows towards the flame, as the built one does.
function madeCandle({ group: built, halo, core }, obj, env) {
  for (const c of built.children) c.visible = c.material?.isMeshBasicMaterial === true;
  // Move the glare just in front of the wax along the eye ray. Otherwise
  // the sprite plane cuts a hard triangular boundary through the rim.
  for (const sprite of [halo, core]) {
    sprite.material.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace("gl_Position = projectionMatrix * mvPosition;",
        `mvPosition.xyz *= 1. + .076 / mvPosition.z;
         gl_Position = projectionMatrix * mvPosition;`);
    };
    sprite.material.needsUpdate = true;
  }
  obj.traverse((o) => {
    if (!o.isMesh) return;
    o.receiveShadow = true;
    o.material.userData.envBoost = .82;
    o.material.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWax;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          vWax = (modelMatrix * vec4(position, 1.)).xyz - vec3(${CANDLE.x},0.,${CANDLE.z});`);
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWax;")
        .replace("#include <opaque_fragment>", `
          float wax = 1.-smoothstep(.15,.64,metalnessFactor);
          float r = length(vWax.xz);
          float pool = 1.-smoothstep(.023,.045,r);
          float heat = smoothstep(.168,.317,vWax.y);
          float thin = smoothstep(.054,.062,r);
          vec3 warm = vec3(1.,.36,.097)*heat*heat*heat*.17*pointLights[0].color.r;
          vec3 beeswax = outgoingLight*vec3(.34,.32,.30)+diffuseColor.rgb*(.037+.052*thin);
          beeswax += warm*(1.-.64*pool)*(1.-.6*thin);
          vec3 spill = outgoingLight*.36;
          outgoingLight = mix(outgoingLight,mix(spill,beeswax,smoothstep(.122,.14,vWax.y)),wax);
          #include <opaque_fragment>`);
    };
  });
  mirrorRoom(obj, env);
  const g = new THREE.Group();
  g.position.copy(built.position);
  g.rotation.copy(built.rotation);
  g.add(obj);
  return g;
}
// look=made: a small thing on the desk takes its built one's place, in the same frame (the buds
// fallen from the lavender stay)
function madeSmall(built, obj, env) {
  const casts = built.children.some((c) => c.castShadow);
  for (const c of built.children) c.visible = Boolean(c.userData.stays);
  obj.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = casts;
    o.receiveShadow = true;
    o.material.envMapIntensity = 1.1;
  });
  mirrorRoom(obj, env);
  built.updateMatrix();
  const g = new THREE.Group();
  built.matrix.decompose(g.position, g.quaternion, g.scale);
  g.add(obj);
  return g;
}
const smoothstep01 = (t) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

// ---------- small props ----------

// The quill: a real feather (generated texture) on a gently curved, V-shaped vane with a
// tapered shaft. Built along +y from the nib (origin); `placeQuill` stands it in the inkwell.
// The texture's shaft runs a little right of centre (u ~ 0.57 at the nib, 0.64 near the tip), so
// the vane is laid out round that line and the 3D shaft sits exactly on the painted one.
const QUILL_BEND = 0.3; // extra lean the feather gains from nib to tip (rad)
function quillCurve(len) {
  const pts = [];
  let x = 0;
  let y = 0;
  const steps = 24;
  for (let i = 0; i <= steps; i++) {
    pts.push(new THREE.Vector3(x, y, 0));
    const a = QUILL_BEND * Math.pow((i + 0.5) / steps, 1.8);
    x += Math.sin(a) * (len / steps);
    y += Math.cos(a) * (len / steps);
  }
  return new THREE.CatmullRomCurve3(pts);
}
function makeQuill(tex, len = 0.72) {
  const g = new THREE.Group();
  const curve = quillCurve(len);
  const aspect = tex.feather.image ? tex.feather.image.width / tex.feather.image.height : 0.23;
  const width = len * aspect;
  const shaftU = (v) => Math.min(0.64, 0.572 + 0.08 * v);
  const NU = 8;
  const NV = 40;
  const pos = [];
  const uv = [];
  const idx = [];
  const side = new THREE.Vector3(0, 0, 1);
  for (let j = 0; j <= NV; j++) {
    const v = j / NV;
    const p = curve.getPoint(v);
    const t = curve.getTangent(v);
    const nrm = new THREE.Vector3().crossVectors(side, t).normalize(); // in the bend plane, facing out
    const twist = 0.25 * v * v; // the vane turns a little towards the tip, as real feathers do
    const u0 = shaftU(v);
    for (let i = 0; i <= NU; i++) {
      const u = i / NU;
      const s = (u - u0) * width;
      // the two halves rise from the shaft in a shallow V and droop at their outer edges
      const half = s < 0 ? u0 * width : (1 - u0) * width;
      const lift = Math.abs(s) * 0.22 - Math.pow(Math.abs(s) / half, 2) * width * 0.07;
      const q = p
        .clone()
        .addScaledVector(side, s * Math.cos(twist))
        .addScaledVector(nrm, lift + s * Math.sin(twist));
      pos.push(q.x, q.y, q.z);
      uv.push(u, v);
    }
  }
  for (let j = 0; j < NV; j++) {
    for (let i = 0; i < NU; i++) {
      const a = j * (NU + 1) + i;
      idx.push(a, a + 1, a + NU + 1, a + 1, a + NU + 2, a + NU + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // barbs are thin keratin: candlelight passing through warms the side turned away from the flame
  const vaneMat = new THREE.MeshStandardMaterial({ map: tex.feather, emissiveMap: tex.feather, emissive: 0x6a4a30, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.82 });
  const vane = new THREE.Mesh(geo, vaneMat);
  vane.castShadow = true;
  vane.receiveShadow = true;
  g.add(vane);
  // the shaft: a tapered, translucent-looking quill, ink-dark where it has been dipped
  const RINGS = 48;
  const SEGS = 8;
  const sp = [];
  const sc = [];
  const si = [];
  const ref = new THREE.Vector3(0, 0, 1);
  for (let j = 0; j <= RINGS; j++) {
    const v = j / RINGS;
    const p = curve.getPoint(v);
    const t = curve.getTangent(v);
    const b1 = new THREE.Vector3().crossVectors(t, ref).normalize();
    const b2 = new THREE.Vector3().crossVectors(t, b1).normalize();
    const r = 0.0046 * (1 - 0.72 * Math.pow(v, 1.3)) * (v < 0.02 ? 0.6 + 20 * v : 1);
    const ink = 1 - 0.82 * (1 - smoothstep01((v - 0.07) / 0.06));
    for (let i = 0; i <= SEGS; i++) {
      const a = (i / SEGS) * Math.PI * 2;
      const q = p.clone().addScaledVector(b1, Math.cos(a) * r).addScaledVector(b2, Math.sin(a) * r);
      sp.push(q.x, q.y, q.z);
      sc.push(ink, ink * 0.97, ink * 0.92);
    }
  }
  for (let j = 0; j < RINGS; j++) {
    for (let i = 0; i < SEGS; i++) {
      const a = j * (SEGS + 1) + i;
      si.push(a, a + SEGS + 1, a + 1, a + 1, a + SEGS + 1, a + SEGS + 2);
    }
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
  sg.setAttribute("color", new THREE.Float32BufferAttribute(sc, 3));
  sg.setIndex(si);
  sg.computeVertexNormals();
  const shaft = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: 0xece2cc, vertexColors: true, roughness: 0.38 }));
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);
  g.userData.curve = curve;
  return g;
}

// Stands the quill in the inkwell: the nib rests on the bottom, the shaft leans `lean` rad from
// vertical towards `azimuth` (radians about +y, 0 = +x) and touches the rim of the neck on that
// side, so the feather rises up and out of the well. `roll` turns the vane about the shaft.
function placeQuill(quill, well, { lean = 0.44, azimuth = 0, roll = 0, rimY = 0.113, rimR = 0.033, below = 0.085 } = {}) {
  const L = new THREE.Vector3(Math.cos(azimuth), 0, -Math.sin(azimuth));
  const axis = new THREE.Vector3().copy(L).multiplyScalar(Math.sin(lean)).addScaledVector(new THREE.Vector3(0, 1, 0), Math.cos(lean));
  // the shaft rests against the inside of the lip on the side it leans to
  const contact = new THREE.Vector3(well.x, rimY, well.z).addScaledVector(L, rimR - 0.0046);
  const nib = contact.clone().addScaledVector(axis, -below);
  // local +y -> axis, local +x (the way the feather bends) -> outwards along L
  const xl = L.clone().addScaledVector(axis, -L.dot(axis)).normalize();
  const zl = new THREE.Vector3().crossVectors(xl, axis).normalize();
  const m = new THREE.Matrix4().makeBasis(xl, axis, zl);
  quill.quaternion.setFromRotationMatrix(m).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), roll));
  quill.position.copy(nib);
}

// Pewter, turned (96 segments), with two soft dents from a long life, a crust of dry ink at the
// lip and one run down the side the reader sees; the ink's meniscus rises to the wall, so its
// curve catches the flame in one spark.
function makeInkwell(env, tex) {
  const g = new THREE.Group();
  const pewter = new THREE.MeshStandardMaterial({ color: 0x7c7a76, metalness: 0.85, roughness: 0.5, envMap: env, envMapIntensity: 0.9 });
  pewter.roughnessMap = tex.brass.rough;
  // the shoulder polished by handling: the flame shows there once, small and crisp
  pewter.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vInkY;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvInkY = position.y;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vInkY;")
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.13, smoothstep(0.06, 0.07, vInkY) * (1.0 - smoothstep(0.084, 0.09, vInkY)));");
  };
  pewter.customProgramCacheKey = () => "pewter-shoulder";
  const prof = [[0, 0], [0.095, 0], [0.1, 0.008], [0.098, 0.02], [0.084, 0.03], [0.086, 0.066], [0.074, 0.08], [0.05, 0.088], [0.04, 0.1], [0.046, 0.112], [0.036, 0.115], [0.032, 0.102], [0, 0.1]].map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(prof, 96);
  geo.rotateY(Math.PI); // its seam (normals recomputed below) to the back, never on the reader's side
  const p = geo.attributes.position;
  const DENTS = [[2.75, 0.05, 0.0045], [0.9, 0.042, 0.0035]]; // angle (x = cos, z = sin), height, depth
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.07) continue;
    const a = Math.atan2(z, x);
    let k = 1;
    for (const [da, dy, depth] of DENTS) {
      const arc = Math.atan2(Math.sin(a - da), Math.cos(a - da)) * r;
      k -= (depth / r) * Math.exp(-(arc * arc + (p.getY(i) - dy) ** 2) / (2 * 0.013 ** 2));
    }
    p.setX(i, x * k);
    p.setZ(i, z * k);
  }
  geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, pewter));
  const dry = new THREE.MeshStandardMaterial({ color: 0x0d0b12, roughness: 0.58, envMap: env, envMapIntensity: 0.6 });
  // the crust: dry ink round part of the lip, thicker in places
  const crustGeo = new THREE.TorusGeometry(0.039, 0.0026, 8, 96, 3.6);
  const cp = crustGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const a = Math.atan2(cp.getY(i), cp.getX(i));
    const k = 0.55 + 0.45 * Math.sin(a * 5 + 0.4) * Math.sin(a * 2.3) + 0.25 * Math.sin(a * 13);
    const rr = Math.hypot(cp.getX(i), cp.getY(i));
    const out = 0.039 + (rr - 0.039) * Math.max(0.35, k);
    cp.setXYZ(i, (cp.getX(i) / rr) * out, (cp.getY(i) / rr) * out, cp.getZ(i) * Math.max(0.35, k));
  }
  crustGeo.computeVertexNormals();
  const crust = new THREE.Mesh(crustGeo, dry);
  crust.rotation.x = -Math.PI / 2;
  crust.rotation.z = 1.2;
  crust.position.y = 0.1125;
  g.add(crust);
  // one run, from the lip down over the shoulder, on the reader's side
  g.add(makeRun([[0.044, 0.1135], [0.046, 0.112], [0.04, 0.1], [0.05, 0.088], [0.074, 0.08], [0.086, 0.066], [0.084, 0.03]], dry, { a0: 2.05, len: 0.05, w0: 0.0042, wander: 0.08, lift: 0.5, bead: 0.12 }));
  // the ink, its meniscus rising to the wall (the profile runs inwards: it faces up)
  const meniscus = [[0.0322, 0.1046], [0.0305, 0.1033], [0.028, 0.1027], [0.02, 0.1024], [0, 0.1023]].map(([r, y]) => new THREE.Vector2(r, y));
  const ink = new THREE.Mesh(new THREE.LatheGeometry(meniscus, 96), new THREE.MeshStandardMaterial({ color: 0x07060a, roughness: 0.04, envMap: env }));
  g.add(ink);
  // the flame's spark on the ink, on its far half (the half the reader sees past the lip),
  // drawn out a little towards the eye as a reflection on a liquid is
  const spark = new THREE.Mesh(new THREE.PlaneGeometry(0.011, 0.017), new THREE.MeshBasicMaterial({ map: softGlow(32), color: new THREE.Color(1.4, 1.05, 0.7), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  spark.rotation.x = -Math.PI / 2;
  spark.position.set(0.007, 0.1028, -0.013);
  spark.renderOrder = 3;
  g.add(spark);
  shadows(g, false);
  return g;
}

// A forged iron key (spec §4): one bevelled extrusion, a trefoil bow, a collar, a cut bit; dark iron
// with its edges rubbed bright, like the chest's lock plate. Lies flat, the bit towards +z.
// Smooth normals that keep their creases: each corner takes the mean of the faces meeting at its
// point that turn less than `angle` from its own. three's toCreasedNormals does the same with its
// points snapped to 1 cm, which on a key a few cm long merges points that are not the same: wrong
// normals, and 6-12 ms on the path to book-ready; here they are snapped to 0.01 mm
function creaseNormals(geo, angle) {
  if (geo.index) geo = geo.toNonIndexed();
  const p = geo.attributes.position.array;
  const count = p.length / 3;
  const fn = new Float32Array(count); // each triangle's unit normal
  for (let a = 0; a < p.length; a += 9) {
    const ux = p[a + 3] - p[a], uy = p[a + 4] - p[a + 1], uz = p[a + 5] - p[a + 2];
    const vx = p[a + 6] - p[a], vy = p[a + 7] - p[a + 1], vz = p[a + 8] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    const l = Math.hypot(x, y, z) || 1;
    fn[a / 3] = x / l;
    fn[a / 3 + 1] = y / l;
    fn[a / 3 + 2] = z / l;
  }
  // the corners at each point (0.01 mm apart at most), as runs of one array
  const ids = new Map();
  const at = new Int32Array(count);
  for (let i = 0; i < count; i++) {
    const q = (v) => Math.round(p[3 * i + v] * 1e5) + 50000;
    const k = (q(0) * 1e5 + q(1)) * 1e5 + q(2);
    let g = ids.get(k);
    if (g === undefined) ids.set(k, (g = ids.size));
    at[i] = g;
  }
  const start = new Int32Array(ids.size + 1);
  for (let i = 0; i < count; i++) start[at[i] + 1]++;
  for (let g = 0; g < ids.size; g++) start[g + 1] += start[g];
  const next = start.slice(0, -1);
  const corners = new Int32Array(count);
  for (let i = 0; i < count; i++) corners[next[at[i]]++] = i;
  const cos = Math.cos(angle);
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const f = 3 * ((i / 3) | 0);
    let x = 0, y = 0, z = 0;
    for (let c = start[at[i]]; c < start[at[i] + 1]; c++) {
      const h = 3 * ((corners[c] / 3) | 0);
      if (fn[f] * fn[h] + fn[f + 1] * fn[h + 1] + fn[f + 2] * fn[h + 2] > cos) {
        x += fn[h];
        y += fn[h + 1];
        z += fn[h + 2];
      }
    }
    const l = Math.hypot(x, y, z) || 1;
    out[3 * i] = x / l;
    out[3 * i + 1] = y / l;
    out[3 * i + 2] = z / l;
  }
  geo.setAttribute("normal", new THREE.BufferAttribute(out, 3));
  return geo;
}

function makeKey() {
  const LOBE = 0.019;
  const OFF = 0.017;
  const W = 0.0062; // the shank's half width
  const lobes = [Math.PI, Math.PI / 3, -Math.PI / 3].map((a) => [Math.cos(a) * OFF, Math.sin(a) * OFF]);
  // the trefoil, seen from its centre (inside every lobe): where a ray at angle t leaves it
  const bowR = (t) => Math.max(...lobes.map(([cx, cy]) => {
    const b = Math.cos(t) * cx + Math.sin(t) * cy;
    return b + Math.sqrt(b * b - (cx * cx + cy * cy - LOBE * LOBE));
  }));
  let lo = 0.01;
  let hi = 1.2;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (bowR(m) * Math.sin(m) < W) lo = m;
    else hi = m;
  }
  const shape = new THREE.Shape();
  const N = 72;
  for (let k = 0; k <= N; k++) {
    const t = lo + ((Math.PI * 2 - 2 * lo) * k) / N;
    const r = bowR(t);
    k ? shape.lineTo(Math.cos(t) * r, Math.sin(t) * r) : shape.moveTo(Math.cos(t) * r, Math.sin(t) * r);
  }
  const C0 = 0.04;
  const C1 = 0.052;
  const B = -0.043; // the bit's far edge
  for (const [x, y] of [
    [C0, -W], [C0 + 0.003, -1.7 * W], [C1 - 0.003, -1.7 * W], [C1, -W], // the collar
    [0.166, -W], [0.166, B], [0.176, B], [0.176, -0.031], [0.182, -0.031], [0.182, B], [0.193, B], [0.193, -0.036], [0.198, -0.036], [0.198, B], [0.204, B], // the bit and its wards
    [0.204, -W], [0.209, -W * 0.45], [0.209, W * 0.45], [0.204, W],
    [C1, W], [C1 - 0.003, 1.7 * W], [C0 + 0.003, 1.7 * W], [C0, W],
  ])
    shape.lineTo(x, y);
  shape.closePath();
  for (const [cx, cy] of lobes) shape.holes.push(new THREE.Path().absarc(cx * 1.08, cy * 1.08, 0.0078, 0, Math.PI * 2, true));
  // smooth round the curves and across the bevel, creased only at the bit's cut corners
  const geo = creaseNormals(new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.0026, bevelSegments: 3, curveSegments: 16 }), 0.85);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.0026, 0);
  // dark iron, rubbed bright by hands where they hold and touch it: every rim (the bevel), the top
  // of the bow most, along the shaft a little, the bit's tips; so it reads on the dark runner
  const n = geo.attributes.normal;
  const kp = geo.attributes.position;
  const col = new Float32Array(n.count * 3);
  const dark = new THREE.Color("#242220");
  const worn = new THREE.Color("#3a3733");
  const bright = new THREE.Color("#a49c8e");
  const c = new THREE.Color();
  const ss = THREE.MathUtils.smoothstep;
  for (let i = 0; i < n.count; i++) {
    const x = kp.getX(i);
    const top = ss(n.getY(i), 0.7, 0.95);
    const rub = top * Math.max(0.6 * (1 - ss(x, 0.022, 0.046)), 0.12, 0.45 * ss(x, 0.17, 0.2));
    c.copy(dark).lerp(worn, rub).lerp(bright, Math.exp(-(((Math.abs(n.getY(i)) - 0.6) / 0.24) ** 2)) * (0.75 + 0.25 * (1 - ss(x, 0.03, 0.05))));
    c.toArray(col, i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const g = new THREE.Group();
  // the faces rough and dull (the key light's sheen would turn smooth dark iron tan), the
  // rubbed edges polished
  const iron = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.78 });
  iron.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.26, smoothstep(0.1, 0.3, vColor.r));");
  };
  g.add(new THREE.Mesh(geo, iron));
  shadows(g, false, false);
  return g;
}

// The pages' choice seal in wax: a pressed ring and a rosette of six petals round a dot (as
// pageArt.js waxSeal draws it), raised; r: the seal's radius. Returns a group at the wax's top.
function sealRosette(mat, r, top) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.68, r * 0.035, 6, 96), mat);
  ring.rotation.x = -Math.PI / 2;
  ring.scale.z = 0.5;
  g.add(ring);
  const petalGeo = new THREE.SphereGeometry(1, 20, 10);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const petal = new THREE.Mesh(petalGeo, mat);
    petal.position.set(Math.cos(a) * r * 0.27, 0, Math.sin(a) * r * 0.27);
    petal.scale.set(r * 0.2, r * 0.05, r * 0.1);
    petal.rotation.y = -a;
    g.add(petal);
  }
  const dot = new THREE.Mesh(petalGeo, mat);
  dot.scale.set(r * 0.1, r * 0.06, r * 0.1);
  g.add(dot);
  g.position.y = top;
  return g;
}

// A sealed letter (spec §4): no writing, blank laid paper folded in three, the outer panels
// sprung open a little at crisp folds, the paper's thickness showing at the lifted edges, the
// short ends deckled; the red seal carries the pages' rosette. Toned to at most 80 % of the lit
// page, so it never competes with the book.
function makeLetter(parchmentImg) {
  const W_ = 0.6;
  const H_ = 0.45;
  const tex = canvasTex(512, 384, (c, w, h) => {
    if (parchmentImg) c.drawImage(parchmentImg, 0, 0, w, h);
    else {
      c.fillStyle = "#e9d8b0";
      c.fillRect(0, 0, w, h);
    }
    // laid paper: its laid and chain lines are left out of the colour (there they read as
    // corrugated card); the sheen below carries them
    // the crease of each fold: a hairline, lighter on its far side
    for (const y of [h / 3, (2 * h) / 3]) {
      c.fillStyle = "rgba(80,50,25,0.22)";
      c.fillRect(0, y - 1, w, 1);
      c.fillStyle = "rgba(255,245,220,0.18)";
      c.fillRect(0, y, w, 1);
    }
  });
  // the laid lines in the paper's finish: a touch smoother along each line, seen only as the light
  // grazes the sheet
  const laid = canvasTex(256, 192, (c, w, h) => {
    c.fillStyle = "#fff";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(0,0,0,0.07)";
    for (let x = 0; x < w; x += 1.5) c.fillRect(x, 0, 0.6, h);
    c.fillStyle = "rgba(0,0,0,0.05)";
    for (let y = 11; y < h; y += 22) c.fillRect(0, y, w, 1);
  }, { srgb: false });
  const paper = new THREE.MeshStandardMaterial({ map: tex, roughnessMap: laid, color: 0xa89a80, roughness: 0.92, side: THREE.DoubleSide });
  const FOLD = H_ / 6;
  const lift = (x, z) => 0.002 + Math.max(0, Math.abs(z) - FOLD) * 0.16 + Math.pow(Math.abs(x) / (W_ / 2), 4) * 0.004;
  const g = new THREE.Group();
  // the deckle: the short ends torn soft and ragged (in the geometry: no alpha-tested program)
  const r = rng(5);
  const tear = Array.from({ length: 64 }, () => r());
  const deckle = (z, side) => {
    const k = THREE.MathUtils.clamp((z / H_ + 0.5) * 63, 0, 63); // (z lands a hair past the ends)
    const n = tear[Math.floor(k)] + (tear[Math.min(63, Math.floor(k) + 1)] - tear[Math.floor(k)]) * (k % 1);
    return 0.002 + 0.004 * n + 0.0015 * Math.sin(z * 61 + side * 2) + 0.001 * Math.sin(z * 197);
  };
  // three panels, each shaded on its own, so the folds stay crisp
  for (const [z0, z1] of [[-H_ / 2, -FOLD], [-FOLD, FOLD], [FOLD, H_ / 2]]) {
    const geo = new THREE.PlaneGeometry(W_, z1 - z0, 24, 20);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, (z0 + z1) / 2);
    const p = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      if (Math.abs(Math.abs(x) - W_ / 2) < 1e-6) p.setX(i, x - Math.sign(x) * deckle(z, x > 0 ? 1 : 0));
      uv.setXY(i, p.getX(i) / W_ + 0.5, 0.5 - z / H_);
      p.setY(i, lift(p.getX(i), z));
    }
    geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, paper));
  }
  // the paper's thickness along the lifted edges (the sheet's own material: no extra program)
  for (const z of [-H_ / 2, H_ / 2]) {
    const pts = [];
    const uvs = [];
    for (let i = 0; i <= 24; i++) {
      const x = (i / 24 - 0.5) * (W_ - 0.012);
      const y = lift(x, z);
      pts.push(x, y, z, x, y - 0.0026, z);
      uvs.push(x / W_ + 0.5, 0.5 - z / H_, x / W_ + 0.5, 0.5 - z / H_);
    }
    const idx = [];
    for (let i = 0; i < 24; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, paper));
  }
  // wax seal: an uneven puddle with a pressed rim, on the flap where it closes, with the rosette
  const wax = new THREE.MeshStandardMaterial({ color: 0x8e1b12, roughness: 0.34, metalness: 0 });
  const sealProf = [[0, 0], [0.052, 0], [0.056, 0.004], [0.05, 0.009], [0.04, 0.0105], [0.036, 0.0075], [0.03, 0.0075], [0, 0.0075]].map(([r, y]) => new THREE.Vector2(r, y));
  const sealGeo = new THREE.LatheGeometry(sealProf, 96);
  const sp = sealGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const a = Math.atan2(sp.getZ(i), sp.getX(i));
    const k = 1 + 0.08 * Math.sin(a * 3 + 0.7) + 0.05 * Math.sin(a * 7 + 2.1);
    if (Math.hypot(sp.getX(i), sp.getZ(i)) > 0.045) {
      sp.setX(i, sp.getX(i) * k);
      sp.setZ(i, sp.getZ(i) * k);
    }
  }
  sealGeo.computeVertexNormals();
  const seal = new THREE.Group();
  seal.add(new THREE.Mesh(sealGeo, wax), sealRosette(wax, 0.05, 0.0075));
  seal.position.set(-0.13, lift(-0.13, -0.13) - 0.001, -0.13);
  seal.rotation.x = Math.atan(0.16); // on the sloping flap
  g.add(seal);
  shadows(g, false);
  return g;
}

// A stick of red sealing wax, one end melted and blackened by the flame, and a small brass seal
// with the rosette cut in its face, lying by the letter (spec §4).
const STICK_ROT = 1.95; // the sealing wax lying across the reader's view, its melted end to the right
function makeSealingSet(env, tex) {
  const g = new THREE.Group();
  // the stick: a slightly flattened oval in section, its sides smooth, a little sheen
  const L = 0.13;
  const S = 0.0062;
  const SY = S * 0.82;
  const sec = new THREE.Shape().absellipse(0, 0, S, SY, 0, Math.PI * 2, false);
  const stickGeo = creaseNormals(new THREE.ExtrudeGeometry(sec, { depth: L, bevelEnabled: false, curveSegments: 28, steps: 30 }), 0.9);
  stickGeo.translate(0, 0, -L / 2);
  // the end held in the flame: melted, slumped to the desk and rounded, black with soot, and one
  // drip run off it (vertex colour)
  const sp = stickGeo.attributes.position;
  const col = new Float32Array(sp.count * 3);
  const red = new THREE.Color(1, 1, 1);
  const soot = new THREE.Color(0.16, 0.08, 0.07);
  const c = new THREE.Color();
  for (let i = 0; i < sp.count; i++) {
    const t = THREE.MathUtils.smoothstep(sp.getZ(i), L / 2 - 0.022, L / 2);
    const x = sp.getX(i);
    const y = sp.getY(i);
    const round = Math.sqrt(Math.max(0, 1 - (x / S) ** 2 - (y / SY) ** 2)); // 1 on the cap's middle
    sp.setX(i, x * (1 + 0.18 * t));
    sp.setY(i, y * (1 - 0.4 * t) - SY * 0.42 * t);
    sp.setZ(i, sp.getZ(i) - 0.006 * t * (1 - round * 0.4) + 0.003 * t * round);
    const burnt = THREE.MathUtils.smoothstep(sp.getZ(i), L / 2 - 0.034, L / 2 - 0.006); // the soot reaches back past the slump
    c.copy(red).lerp(soot, burnt * (0.8 + 0.2 * Math.sin(x * 900 + y * 500)));
    c.toArray(col, i * 3);
  }
  stickGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const wax = new THREE.MeshStandardMaterial({ color: 0x5e1812, roughness: 0.4, metalness: 0, vertexColors: true });
  const stick = new THREE.Mesh(stickGeo, wax);
  stick.position.set(0, SY, 0);
  stick.rotation.y = STICK_ROT;
  g.add(stick);
  // a drip that ran off the melted end and set on the wood
  const along = new THREE.Vector3(Math.sin(STICK_ROT), 0, Math.cos(STICK_ROT));
  const drip = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 12), new THREE.MeshStandardMaterial({ color: 0x3a0f0b, roughness: 0.34 }));
  drip.scale.set(0.0072, 0.0024, 0.0058);
  drip.position.copy(along).multiplyScalar(L / 2 + 0.001).setY(0.0016); // run off the end, still joined to it
  drip.rotation.y = STICK_ROT;
  g.add(drip);
  // the brass seal: a turned handle lying on its side, its face (the rosette cut in) to the reader
  const brass = brassMaterial(tex, env, { repeat: 0.6 });
  const FACE = 0.0108; // the flat of the face; a bevel round it to the body
  const prof = [[0, 0], [FACE, 0], [0.0124, 0.0013], [0.0128, 0.006], [0.0085, 0.009], [0.0065, 0.016], [0.0075, 0.03], [0.0105, 0.042], [0.0115, 0.05], [0.0085, 0.057], [0.004, 0.059], [0, 0.059]].map(([r, y]) => new THREE.Vector2(r, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 96), brass);
  // its face: a rosette cut into the brass (an intaglio: it stands up in the wax), inside a cut
  // border. The cuts' sloping walls catch the flame (a bump map from the cut's depth), their floors
  // are in shade and duller than the polished face
  const rosette = (cx, w, ink, soft) => {
    const k = w / 128;
    cx.filter = soft ? `blur(${(1.6 * k).toFixed(1)}px)` : "none";
    cx.fillStyle = ink;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      cx.beginPath();
      cx.ellipse((64 + Math.cos(a) * 19) * k, (64 + Math.sin(a) * 19) * k, 14 * k, 6.5 * k, a, 0, Math.PI * 2);
      cx.fill();
    }
    cx.beginPath();
    cx.arc(64 * k, 64 * k, 6.5 * k, 0, Math.PI * 2);
    cx.fill();
    cx.lineWidth = 4 * k;
    cx.strokeStyle = ink;
    cx.beginPath();
    cx.arc(64 * k, 64 * k, 52 * k, 0, Math.PI * 2);
    cx.stroke();
    cx.filter = "none";
  };
  const D = 256;
  let cut = null; // the cut's depth, 1 on the face, 0 at the bottom of a cut
  const depth = canvasTex(D, D, (cx, w, h) => {
    cx.fillStyle = "#fff";
    cx.fillRect(0, 0, w, h);
    rosette(cx, w, "#000", true);
    cut = cx.getImageData(0, 0, w, h).data;
  }, { srgb: false });
  // the cut's walls lit as the flame finds them (it stands to the face's left), the far walls
  // and the cut floors in shade: the relief reads even where the bump is below a pixel
  const LX = -0.8;
  const LY = -0.6;
  const shade = canvasTex(D, D, (cx, w, h) => {
    const img = cx.createImageData(w, h);
    const H = (x, y) => cut[(Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4] / 255;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const lit = -((H(x + 2, y) - H(x - 2, y)) * LX + (H(x, y + 2) - H(x, y - 2)) * LY) * 1.6;
        const v = THREE.MathUtils.clamp(0.5 + 0.26 * H(x, y) + lit, 0.16, 1);
        const o = (y * w + x) * 4;
        img.data[o] = v * 255;
        img.data[o + 1] = v * 236;
        img.data[o + 2] = v * 214;
        img.data[o + 3] = 255;
      }
    cx.putImageData(img, 0, 0);
  });
  const dull = canvasTex(128, 128, (cx, w, h) => {
    cx.fillStyle = "rgb(97,97,97)"; // roughness ~0.38 on the lapped face (green channel)
    cx.fillRect(0, 0, w, h);
    rosette(cx, w, "rgb(160,160,160)", true);
  }, { srgb: false });
  const faceMat = brassMaterial(tex, env, { repeat: 0.2 });
  faceMat.map = shade;
  faceMat.roughnessMap = dull;
  faceMat.roughness = 1;
  faceMat.bumpMap = depth;
  faceMat.bumpScale = 3;
  const faceDisc = new THREE.Mesh(new THREE.CircleGeometry(FACE, 64), faceMat);
  faceDisc.rotation.x = Math.PI / 2;
  faceDisc.position.y = -0.0002;
  const seal = new THREE.Group();
  seal.add(body, faceDisc);
  seal.rotation.z = Math.PI / 2; // lying, its face towards -x
  seal.rotation.y = -1.9; // turned so the face looks at the reader
  seal.position.set(0.06, 0.0128, -0.07); // behind the stick, clear of it
  g.add(seal);
  shadows(g, false);
  return g;
}

// the buds' dried violet (spec §4: #6b6480 as it reads; a little bluer as albedo, as the candle's
// orange light turns it tan)
const BUD = 0x5e5684;

// Dried lavender (spec §4: dried colours, looser): instanced stems and bud whorls, bound with
// twine tied in a bow with two trailing ends. The stems splay from the tie, those in bent kink
// once, the heads are of different lengths; droop arcs the stems outwards and nods the heads
// (the vase's bunch). Lies on the desk (lying = true) or stands upright.
function makeLavender({ stems = 40, len = 0.5, seed = 21, lying = true, spread = 0.3, droop = 0, bent = [] } = {}) {
  const r = rng(seed);
  const g = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x8a8257, roughness: 0.85 });
  const budMat = new THREE.MeshStandardMaterial({ color: BUD, roughness: 0.8 });
  const stemGeo = new THREE.CylinderGeometry(0.0022, 0.0028, 1, 6, 1, true);
  stemGeo.translate(0, 0.5, 0);
  const budGeo = new THREE.SphereGeometry(1, 8, 6);
  const BUDS = 28;
  const K = 4; // pieces of each stem above the tie, so it can arc
  const stemsIM = new THREE.InstancedMesh(stemGeo, stemMat, stems * (K + 1));
  const budsIM = new THREE.InstancedMesh(budGeo, budMat, stems * BUDS);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  const tie = len * 0.42; // binding point above the cut ends
  let si = 0;
  let bi = 0;
  for (let s = 0; s < stems; s++) {
    const ax = (r() - 0.5) * spread;
    const az = (r() - 0.5) * spread;
    const toward = Math.atan2(az, ax);
    const tilt = Math.hypot(ax, az);
    const l = len * (0.62 + r() * 0.3);
    const head = 0.3 + r() * 0.22; // how much of the stem above the tie its buds cover
    const kink = bent.includes(s) ? 0.45 + r() * 0.25 : 0;
    const seg = (l - tie) / K;
    const pts = [new THREE.Vector3((r() - 0.5) * 0.012, tie, (r() - 0.5) * 0.012)];
    const dirs = [];
    for (let k = 0; k < K; k++) {
      const a = tilt * (1 + droop * k * k * 0.5) + (k >= 2 ? kink : 0);
      e.set(Math.sin(toward) * a, 0, -Math.cos(toward) * a * (lying ? 0.35 : 1));
      const d = up.clone().applyEuler(e);
      dirs.push(d);
      q.setFromUnitVectors(up, d);
      m.compose(pts[k], q, new THREE.Vector3(1, seg * 1.02, 1));
      stemsIM.setMatrixAt(si++, m);
      pts.push(pts[k].clone().addScaledVector(d, seg));
    }
    // the lower part, down to the cut
    e.set(-ax * 0.15 + (r() - 0.5) * 0.06, 0, -az * 0.15 + (r() - 0.5) * 0.06);
    q.setFromEuler(e);
    const cut = pts[0].clone().addScaledVector(new THREE.Vector3(0, -1, 0).applyQuaternion(q), tie * (0.72 + r() * 0.36));
    m.compose(cut, q, new THREE.Vector3(1, pts[0].distanceTo(cut), 1));
    stemsIM.setMatrixAt(si++, m);
    // buds in little whorls down from the top, following the stem's arc
    for (let b = 0; b < BUDS; b++) {
      const t = b / (BUDS - 1);
      const back = t * (l - tie) * head; // from the top
      const k = Math.min(K - 1, Math.floor((l - tie - back) / seg));
      const at = pts[k].clone().addScaledVector(dirs[k], l - tie - back - k * seg);
      q.setFromUnitVectors(up, dirs[k]);
      const a = b * 2.4 + r();
      const rad = 0.0028 + 0.0012 * Math.sin(t * Math.PI);
      at.add(new THREE.Vector3(Math.cos(a) * rad, 0, Math.sin(a) * rad).applyQuaternion(q));
      const sz = 0.0037 * (1 - t * 0.35) * (0.8 + r() * 0.4);
      m.compose(at, q.multiply(new THREE.Quaternion().setFromAxisAngle(up, a)), one.clone().set(sz, sz * 1.5, sz));
      budsIM.setMatrixAt(bi++, m);
    }
  }
  stemsIM.instanceMatrix.needsUpdate = true;
  budsIM.instanceMatrix.needsUpdate = true;
  g.add(stemsIM, budsIM);
  // twine: two turns round the bundle and a bow with two trailing ends, on the side that shows
  // (up when it lies, the reader's side when it stands)
  const twineMat = new THREE.MeshStandardMaterial({ color: 0x9c3a2a, roughness: 0.75 });
  for (const y of [tie, tie - 0.012]) {
    const turn = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0035, 8, 64), twineMat);
    turn.rotation.x = Math.PI / 2;
    turn.position.y = y;
    g.add(turn);
  }
  const out = lying ? new THREE.Vector3(-1, 0, 0) : new THREE.Vector3(0, 0, 1);
  const across = new THREE.Vector3().crossVectors(up, out);
  const c = new THREE.Vector3(0, tie - 0.006, 0).addScaledVector(out, 0.019);
  const P = (u, v, w) => c.clone().addScaledVector(across, u).addScaledVector(up, v).addScaledVector(out, w);
  const cord = (pts, closed = false) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), 40, 0.0017, 6, closed), twineMat);
  for (const side of [-1, 1]) {
    g.add(cord([P(0, 0, 0), P(side * 0.012, 0.007, 0.004), P(side * 0.021, 0.002, 0.003), P(side * 0.014, -0.005, 0.002)], true)); // a loop
    g.add(cord([P(0, 0, 0), P(side * 0.004, -0.012, 0.003), P(side * 0.007, -0.026, 0.002), P(side * 0.012, -0.04, 0)])); // a trailing end
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 16, 10), twineMat);
  knot.position.copy(c);
  g.add(knot);
  shadows(g, false);
  if (lying) {
    const lie = new THREE.Group();
    g.rotation.z = -Math.PI / 2;
    g.position.y = 0.018;
    lie.add(g);
    return lie;
  }
  return g;
}

// Buds fallen from the dried heads: n of them round (x, z), between rIn and rOut from it.
function fallenBuds(n, x, z, rOut, seed, rIn = 0, y = 0) {
  const r = rng(seed);
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: BUD, roughness: 0.8 }), n);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    const d = rIn + (rOut - rIn) * Math.sqrt(r());
    const sz = 0.0037 * (0.8 + r() * 0.4);
    q.setFromEuler(new THREE.Euler(0, r() * Math.PI * 2, Math.PI / 2)); // lying on its side
    m.compose(new THREE.Vector3(x + Math.cos(a) * d, y + sz * 0.9, z + Math.sin(a) * d), q, new THREE.Vector3(sz, sz * 1.5, sz));
    im.setMatrixAt(i, m);
  }
  im.instanceMatrix.needsUpdate = true;
  shadows(im, false);
  return im;
}

// Woven runner (generated tapestry texture over a fine weave normal) with fringed ends.
function makeRunner(tex, length = 3.7, width = 0.62) {
  const g = new THREE.Group();
  const map = tex.runner;
  map.wrapS = THREE.RepeatWrapping;
  map.repeat.set(length / (width * (map.image.width / map.image.height)), 1);
  map.anisotropy = 8;
  const nrm = tex.weave;
  nrm.wrapS = nrm.wrapT = THREE.RepeatWrapping;
  nrm.repeat.set(length * 14, width * 14);
  const geo = new THREE.PlaneGeometry(length, width, 60, 6);
  geo.rotateX(-Math.PI / 2);
  // a gentle unevenness, as a cloth never lies perfectly flat
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    p.setY(i, 0.0016 + 0.0016 * (Math.sin(x * 5.1 + z * 2.0) * 0.5 + 0.5) * smoothstep01((Math.abs(x) - 1.1) / 0.4));
  }
  geo.computeVertexNormals();
  const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, normalMap: nrm, normalScale: new THREE.Vector2(0.9, 0.9), color: 0x8a7464, roughness: 0.96 }));
  cloth.receiveShadow = true;
  g.add(cloth);
  const fringeTex = canvasTex(512, 64, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const r = rng(9);
    for (let i = 0; i < 64; i++) {
      const x = (i + 0.5) * (w / 64) + (r() - 0.5) * 2;
      const l = h * (0.75 + r() * 0.25);
      c.strokeStyle = `rgb(${110 + r() * 30},${48 + r() * 20},${34 + r() * 14})`;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x, 0);
      c.quadraticCurveTo(x + (r() - 0.5) * 6, l * 0.5, x + (r() - 0.5) * 8, l);
      c.stroke();
    }
    // knots
    c.fillStyle = "rgb(92,40,28)";
    for (let i = 0; i < 16; i++) c.fillRect((i + 0.5) * (w / 16) - 8, 6, 16, 8);
  });
  for (const sx of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.98, 0.075), new THREE.MeshStandardMaterial({ map: fringeTex, alphaTest: 0.35, roughness: 0.95, side: THREE.DoubleSide }));
    f.rotation.x = -Math.PI / 2;
    f.rotation.z = (sx * Math.PI) / 2;
    f.position.set(sx * (length / 2 + 0.036), 0.0015, 0);
    f.receiveShadow = true;
    g.add(f);
  }
  return g;
}

// ---------- dust motes ----------
function makeDust(count = 170) {
  const r = rng(77);
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    // most motes hang in the candle's cone of light, a few drift over the pages
    const near = r() < 0.72;
    pos[i * 3] = near ? CANDLE.x + 0.15 + (r() - 0.3) * 1.3 : (r() - 0.5) * 2.4;
    pos[i * 3 + 1] = near ? 0.15 + r() * 0.9 : 0.3 + r() * 0.8;
    pos[i * 3 + 2] = near ? CANDLE.z + 0.25 + (r() - 0.4) * 1.1 : (r() - 0.6) * 1.6;
    seed[i] = r() * 100;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uLight: { value: new THREE.Vector3(CANDLE.x, FLAME_Y, CANDLE.z) }, uPx: { value: 1 }, uOpacity: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float seed;
      uniform float uTime;
      uniform vec3 uLight;
      uniform float uPx;
      varying float vA;
      void main() {
        vec3 p = position;
        float t = uTime * 0.12;
        p += vec3(sin(t * 1.1 + seed) * 0.09, sin(t * 0.7 + seed * 1.7) * 0.06 + mod(t * 0.05 + seed, 1.0) * 0.04, cos(t * 0.9 + seed * 0.6) * 0.07);
        float d = distance(p, uLight);
        vA = clamp(1.25 - d * 0.85, 0.0, 1.0) * (0.55 + 0.45 * sin(uTime * 0.8 + seed * 3.0));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uPx * (2.0 + fract(seed) * 2.5) * (3.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vA;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        float a = (1.0 - smoothstep(0.0, 0.5, r)) * vA * uOpacity;
        gl_FragColor = vec4(vec3(1.0, 0.82, 0.55) * a, a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 11;
  return { points: pts, mat };
}

// ---------- the desk top ----------
// European oak, a century and a half in use, waxed and darkened by smoke and hands to the warm,
// dark red-brown of the earlier desk (docs/pilot/DESK_ART_DIRECTION.md §3, and the author's
// change in docs/DECISIONS.md): four boards along x, wide in the middle, with tight
// hand-planed seams, pegged at both ends. All of it is the desk's own shader over the one scan
// (textures/desk_*), so it costs no download:
// - each board takes its own region of the scan (two of them mirrored) and its own tone, so no
//   figure repeats on the desk;
// - the scan's colour is not used, only its grain: its detail over its own blurred self (a high
//   mip) is laid over one even colour (the scan's own mean, a shade less saturated), so its
//   half-unit blotches are gone; the same scan, small, is the micro-grain (pores in the colour,
//   the normal and the roughness) that keeps it sharp up close (see bakeMicroGrain);
// - the wax is satin, rougher where hands wear it, burnished on the front arris, dull in the
//   dust at the back; pores and seams break the gleam into threads;
// - the room's fill falls off away from the candle (DESK.fill), so the desk sinks into its corners;
// - the only gloss is the flame's own reflection (see "the flame in the wax"): the key, the
//   glow and the moon light the wood but leave no highlight of their own on it.
const DESK_TOP = { x: 2.3, z0: -1.77, z1: 1.53, y0: -0.14 }; // the desk top's half width, its back and front edges, its underside
const DESK = {
  joints: [-1.2, -0.14, 0.96], // the seams between the four boards (z)
  pegX: 2.12,
  // the wood's colour, linear: the scan's own mean colour a shade less red, matched to the old
  // desk's frames point by point
  oak: [0.078, 0.034, 0.018],
  scan: [0.0878, 0.0291, 0.0076], // the scan's mean colour (textures/desk_diff), linear
  // the room's fill on the wood falls to `far` of itself away from the candle (half way at
  // `reach`), so the desk sinks into its corners as the old desk did
  fill: { far: 0.45, reach: 1.2 },
  env: 0.15, // the room's reflection in the wax, of what the material would take: a breath of it
  gleam: 0.32, // the flame's brightness in the wax (see "the flame in the wax")
  // the butterfly key over the shrinkage split (§3 mark 11), slid along x from (-1.38, 1.08) into
  // the tablet's opening frame; the split runs 0.62 of its length to the left of it, 0.38 to the right
  mend: [-0.42, 1.08],
  chest: { x: 1.9, z: -1.3, rot: -0.35, hx: 0.262, hz: 0.149 }, // where it stands (poseProp) and its footprint, for the dust in its lee
};
// The desk's slow noises (its drift in tone, the growth rings' wander, its age, where it is
// rubbed) change only a few times a unit, yet would cost every pixel five value noises and twenty
// hashes. They are baked once instead (bakeDeskNoise) into a half-float texture of
// `h` units a texel, a band per board (each board has its own noise) with a margin round it, so
// the filter never mixes two boards; the shader takes them in one tap, within ~0.2 % of the noise.
const DESK_NOISE = (() => {
  const h = 0.008;
  const pad = 2 * h;
  const z = [DESK_TOP.z0, ...DESK.joints, DESK_TOP.z1]; // the boards' edges
  const rows = [0, 1, 2, 3].map((b) => Math.ceil((z[b + 1] - z[b] + 2 * pad) / h));
  const start = rows.map((_, b) => rows.slice(0, b).reduce((a, r) => a + r, 0));
  return { h, pad, z, rows, start, x0: -DESK_TOP.x - pad, w: Math.ceil((2 * (DESK_TOP.x + pad)) / h), height: start[3] + rows[3] };
})();
// A hash (vec2 -> 0..1) and smooth value noise over it, one value a unit: the desk's and the
// hearth's shaders both draw on them (and bakeDeskNoise mirrors them on the CPU)
const VALUE_NOISE = /* glsl */ `
float hash12(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float valueNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y);
}`;
const DESK_GLSL = /* glsl */ `
varying vec3 vDeskW;
varying vec3 vDeskN;
uniform vec3 uOak;
uniform float uEnvSpec;
uniform vec3 uFlame;   // the flame's heart, world (swaying with its tip)
uniform float uFlameI; // its brightness in the wax (flicker and the intro's light in it)
uniform float uDetail; // how much of its finest detail shows, the scratches and the micro-grain (room.deskDetail)
#ifndef DESK_WEAK
uniform sampler2D uMicro; // the micro-grain (bakeMicroGrain)
#endif
uniform sampler2D uDeskNoise; // the slow noises (bakeDeskNoise)
// where each board's band of it begins, in texel rows, less the band's own z over a texel
const float DN_ROW[4] = float[4](${DESK_NOISE.start.map((r, b) => (r - (DESK_NOISE.z[b] - DESK_NOISE.pad) / DESK_NOISE.h).toFixed(4)).join(", ")});
${VALUE_NOISE}
float dLum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
// a line of half-width w at distance d, as the pixel covers it (fw: the pixel's size in d)
float dLine(float d, float w, float fw) {
  return clamp((min(d + 0.5 * fw, w) - max(d - 0.5 * fw, -w)) / fw, 0.0, 1.0);
}
// a fine scratch in some of the cells of size cell: a short straight cut, mostly along the
// grain, a few across, each kept inside its cell (px: a pixel, in desk units). Its way is worked
// out only near it: it never reaches further from its middle than its length, and its width
// and the pixel's half.
float dScratch(vec2 p, float cell, float seed, float px) {
  vec2 c = floor(p / cell);
  float h = hash12(c + seed);
  if (h < 0.4) return 0.0;
  vec2 q = p - (c + 0.5 + (vec2(hash12(c + seed + 2.9), hash12(c + seed + 4.1)) - 0.5) * 0.3) * cell;
  float len = cell * (0.12 + 0.2 * hash12(c + seed + 5.3));
  float reach = 0.0003 + 0.5 * px;
  if (dot(q, q) >= len * len + reach * reach) return 0.0;
  float a = (hash12(c + seed + 1.7) - 0.5) * 0.9 + step(0.88, h) * 1.4;
  vec2 dir = vec2(cos(a), sin(a));
  float m = dLine(abs(dot(q, vec2(-dir.y, dir.x))), 0.0003, px);
  return m * (1.0 - smoothstep(len * 0.6, len, abs(dot(q, dir)))) * (0.5 + 0.5 * h);
}
// the four boards: where each takes the scan (u, v offset), mirrored (u, v sign), its tone
const vec4 BOARD_UV[4] = vec4[4](vec4(0.0, 0.0, 1.0, 1.0), vec4(0.43, 0.41, 1.0, 1.0), vec4(0.21, 0.2, -1.0, 1.0), vec4(0.77, 1.0, 1.0, -1.0));
const vec3 BOARD_TONE[4] = vec3[4](vec3(0.92, 0.9, 0.88), vec3(1.04, 1.04, 1.0), vec3(0.98, 0.96, 0.92), vec3(1.07, 1.08, 1.08));
const float BOARD_Z0[4] = float[4](${[DESK_TOP.z0, ...DESK.joints].map((z) => z.toFixed(2)).join(", ")});
const vec2 DESK_CANDLE = vec2(${CANDLE.x.toFixed(2)}, ${CANDLE.z.toFixed(2)});
const float DESK_J[3] = float[3](${DESK.joints.map((z) => z.toFixed(2)).join(", ")});
`;
// The desk's history (docs/pilot/DESK_ART_DIRECTION.md §3, marks 2-6 and 8-12; the wax drips
// are geometry, makeWaxDrops, and the ink in the runner is a decal, see createRoom). Crisp marks are
// drawn analytically, as wide as the pixel covers them, so they stay sharp at any distance; each is
// only worked out near its place. Worn wax is paler, yellower and duller; scratches are in the wax
// only (roughness and normal), so they show only where the flame's reflection passes.
const DESK_HISTORY = /* glsl */ `
  {
    float px = max(length(fwidth(P)), 1e-5); // a pixel, in desk units
    vec2 cP = P - DESK_CANDLE;
    float cR = length(cP);
    // 2: an old wax spot scraped off: the wax film left ragged and matt, thin in places, a few
    // knife strokes across it, no outline of its own
    {
      vec2 q = cP - vec2(-0.05, 0.27);
      float r = length(q);
      if (r < 0.05) {
        float n = valueNoise(q * 140.0) * 0.6 + valueNoise(q * 420.0) * 0.4;
        float m = (1.0 - smoothstep(0.008, 0.034, r + 0.014 * (n - 0.5))) * (0.55 + 0.45 * n);
        vec2 k = vec2(dot(q, vec2(0.8, -0.6)), dot(q, vec2(0.6, 0.8)));
        float strokes = dLine((abs(fract(k.x / 0.0042) - 0.5)) * 0.0042, 0.0003, px) * (1.0 - smoothstep(0.01, 0.026, abs(k.y))) * step(abs(k.x), 0.012);
        dCol = mix(dCol, dCol * vec3(1.1, 1.08, 1.04), m);
        dCol *= 1.0 + 0.18 * strokes * m;
        dRough = mix(dRough, 0.68, max(m, strokes));
      }
    }
    // 3: arcs where the dish has been turned, on the book's side, hair-fine
    if (cR > 0.15 && cR < 0.21) {
      float a = atan(cP.y, cP.x);
      float sc = dLine(abs(cR - 0.168), 0.0004, px) * smoothstep(0.05, 0.15, a) * (1.0 - smoothstep(0.95, 1.05, a));
      sc = max(sc, dLine(abs(cR - 0.181), 0.0003, px) * smoothstep(0.3, 0.4, a) * (1.0 - smoothstep(1.35, 1.45, a)));
      sc = max(sc, dLine(abs(cR - 0.196), 0.0004, px) * smoothstep(-0.25, -0.15, a) * (1.0 - smoothstep(0.55, 0.65, a)));
      dRough = mix(dRough, 0.75, sc);
      dTilt += cP / cR * sc * 0.5;
    }
    // 4: two cup rings, overlapping, beside the goblet: pale and dull, a third of each missing
    if (abs(P.x - 1.49) < 0.11 && abs(P.y + 0.585) < 0.11) {
      // (0.1 to +x of the spec's place, so the quill does not hide them in the opening frame)
      vec2 q1 = P - vec2(1.46, -0.62);
      vec2 q2 = P - vec2(1.52, -0.55);
      float w1 = 0.004 * (0.75 + 0.5 * valueNoise(q1 * 60.0));
      float w2 = 0.004 * (0.75 + 0.5 * valueNoise(q2 * 60.0 + 4.0));
      float ring = dLine(abs(length(q1) - 0.065), w1, px) * (1.0 - smoothstep(0.35, 0.65, dot(normalize(q1), vec2(-0.5, 0.87))));
      ring = max(ring, dLine(abs(length(q2) - 0.065), w2, px) * (1.0 - smoothstep(0.35, 0.65, dot(normalize(q2), vec2(0.9, -0.44)))) * 0.85);
      dCol *= mix(vec3(1.0), vec3(1.22, 1.2, 1.12), ring);
      dRough = mix(dRough, 0.68, ring);
    }
    // 5 and 6: ink flicked from the pen past the runner's edge, five dots and one blot with a
    // thumb's smudge: iron-gall brown-black, crisp, a faint sheen, the blot darkest at its rim
    if (P.x > 1.19 && P.x < 1.6 && P.y > 0.39 && P.y < 0.54) {
      float ink = 0.0;
      // drops drawn out along the flick (x: along it, y: across), spaced as they flew
      mat2 fl = mat2(0.894, -0.447, 0.447, 0.894);
      ink = max(ink, 1.0 - smoothstep(0.006 - px, 0.006 + px, length(fl * (P - vec2(1.22, 0.42)) * vec2(0.75, 1.0))));
      ink = max(ink, 1.0 - smoothstep(0.004 - px, 0.004 + px, length(fl * (P - vec2(1.255, 0.441)) * vec2(0.6, 1.0))));
      ink = max(ink, 1.0 - smoothstep(0.0032 - px, 0.0032 + px, length(fl * (P - vec2(1.318, 0.462)) * vec2(0.7, 1.0))));
      ink = max(ink, 1.0 - smoothstep(0.0022 - px, 0.0022 + px, length(fl * (P - vec2(1.343, 0.483)) * vec2(0.55, 1.0))));
      ink = max(ink, 1.0 - smoothstep(0.002 - px, 0.002 + px, length(P - vec2(1.42, 0.515))));
      vec2 q = P - vec2(1.52, 0.46);
      float qa = atan(q.y, q.x);
      float rb = length(q) + 0.0016 * sin(qa * 3.0 + 1.3) + 0.001 * sin(qa * 7.0 + 0.4) + 0.0006 * sin(qa * 11.0 + 2.0);
      float blot = 1.0 - smoothstep(0.0175 - px, 0.0175 + px, rb);
      float rim = smoothstep(0.01, 0.017, rb);
      float sx = clamp(q.x / 0.06, 0.0, 1.0);
      float smudge = step(0.0, q.x) * (1.0 - smoothstep(0.012 * (1.0 - 0.5 * sx) - px, 0.012 * (1.0 - 0.5 * sx) + 0.003, abs(q.y - 0.005 * sx))) * (1.0 - sx * sx) * 0.75;
      vec3 inkCol = vec3(0.03, 0.019, 0.014); // iron-gall brown-black (#1c1410 under this light), never black
      dCol = mix(dCol, mix(dCol, inkCol, 0.6), smudge * (1.0 - blot));
      dCol = mix(dCol, inkCol * mix(1.8, 0.8, rim), max(ink, blot));
      dRough = mix(dRough, 0.32, max(ink, blot));
      dPore *= 1.0 - max(ink, blot);
    }
    // 8: where forearms rest at the reading edge: two soft lobes, the wax worn paler and duller
    if (abs(abs(P.x) - 0.7) < 0.32 && abs(P.y - 1.25) < 0.2) {
      vec2 q = vec2(abs(P.x) - 0.7, P.y - 1.25) / vec2(0.25, 0.15);
      float lobe = (1.0 - smoothstep(0.5, 1.05, length(q) + 0.15 * (valueNoise(P * 8.0) - 0.5))) * (1.0 - smoothstep(1.25, 1.35, abs(P.x)));
      dCol *= mix(vec3(1.0), vec3(1.1, 1.085, 1.0), lobe);
      dRough = mix(dRough, 0.65, lobe);
    }
    // 9: where the book is pulled close: five fine strokes along z, in the wax only
    if (P.y > 0.79 && P.y < 1.16 && abs(P.x) < 0.92) {
      float st = 0.0;
      st = max(st, dLine(abs(P.x + 0.78 + (P.y - 0.97) * 0.04), 0.0004, px) * step(0.82, P.y) * step(P.y, 1.12));
      st = max(st, dLine(abs(P.x + 0.21 - (P.y - 0.95) * 0.06), 0.0003, px) * step(0.84, P.y) * step(P.y, 1.06));
      st = max(st, dLine(abs(P.x - 0.12 + (P.y - 0.97) * 0.03), 0.0004, px) * step(0.8, P.y) * step(P.y, 1.15));
      st = max(st, dLine(abs(P.x - 0.47 - (P.y - 0.97) * 0.07), 0.0003, px) * step(0.86, P.y) * step(P.y, 1.08));
      st = max(st, dLine(abs(P.x - 0.83 + (P.y - 0.95) * 0.05), 0.0004, px) * step(0.81, P.y) * step(P.y, 1.1));
      dRough = mix(dRough, 0.72, st);
      dTilt.x += st * 0.5;
    }
    // 10: a small scorch from a candle that once tipped: a teardrop of dark umber, a soft halo,
    // its round end where the flame lay
    {
      vec2 q = P - vec2(-1.36, -0.56);
      if (dot(q, q) < 0.01) {
        vec2 ax = vec2(-0.447, 0.894); // along the candle that fell
        float u = dot(q, ax);
        float v = dot(q, vec2(-ax.y, ax.x));
        float n = length(vec2(u / 0.04, v / (0.025 * mix(0.3, 1.0, smoothstep(-0.045, 0.012, u)))));
        n += 0.12 * (valueNoise(q * 140.0) - 0.5);
        float burn = 1.0 - smoothstep(0.2, 1.1, n);
        float halo = 1.0 - smoothstep(0.6, 2.0, n);
        dCol *= mix(1.0, 0.82, halo);
        dCol = mix(dCol, uOak * vec3(0.42, 0.34, 0.3), burn * 0.75);
        dRough = mix(dRough, 0.66, burn);
      }
    }
    // 11: a shrinkage split, mended with a butterfly key of darker oak, its grain across the board's
    {
      vec2 q = P - vec2(${DESK.mend[0].toFixed(2)}, ${DESK.mend[1].toFixed(2)});
      if (q.x > -0.63 && q.x < 0.39 && abs(q.y) < 0.07) {
        // the key: a bow tie 0.11 long across the split, 0.05 wide at its ends, 0.024 at the waist
        float hw = mix(0.012, 0.025, abs(q.y) / 0.055);
        float kd = max(abs(q.y) - 0.055, (abs(q.x) - hw) * 0.97);
        float key = 1.0 - smoothstep(-px, px, kd);
        // the split: a hairline crack, widest near the key, closing at its ends
        float sx = q.x < 0.0 ? -q.x / 0.62 : q.x / 0.38;
        float sw = 0.0005 * (1.0 - smoothstep(0.4, 1.0, sx)) * smoothstep(0.25, 0.45, valueNoise(vec2(q.x * 40.0, 3.7)));
        float split = dLine(abs(q.y - 0.0016 * sin(q.x * 23.0) - 0.0008 * sin(q.x * 71.0)), sw, px) * (1.0 - key) * 0.8;
        dSeam = max(dSeam, split * topF);
        if (key > 0.0) {
          vec2 kUV = vec2(q.y / 0.32, q.x / 0.12) + vec2(0.31, 0.57);
          float kG = clamp(dLum(texture2D(map, kUV).rgb) / max(dLum(textureLod(map, kUV, 5.0).rgb), 1e-4), 0.55, 1.5);
          dCol = mix(dCol, uOak * BOARD_TONE[bi] * vec3(0.84, 0.78, 0.72) * pow(kG, 0.7), key);
          dRough = mix(dRough, 0.46, key);
          dPore *= 1.0 - key;
        }
        dSeam = max(dSeam, dLine(abs(kd), 0.0004, px) * 0.5);
      }
    }
    // 12: dust where no hand or sleeve goes: in the chest's lee, behind and to its right, and
    // along the back edge; a touch greyer, matt
    {
      vec2 q = P - vec2(${DESK.chest.x.toFixed(2)}, ${DESK.chest.z.toFixed(2)});
      float c = cos(${DESK.chest.rot.toFixed(2)});
      float s = sin(${DESK.chest.rot.toFixed(2)});
      vec2 l = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
      vec2 e = abs(l) - vec2(${DESK.chest.hx.toFixed(3)}, ${DESK.chest.hz.toFixed(3)});
      float bd = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0);
      float dust = (1.0 - smoothstep(-1.74, -1.66, P.y)) * topF;
      if (bd < 0.1) {
        float lee = max(smoothstep(-0.05, 0.05, -l.y - 0.08), smoothstep(-0.05, 0.05, l.x - 0.18));
        dust = max(dust, (1.0 - smoothstep(0.04, 0.09, bd + 0.02 * (valueNoise(P * 30.0) - 0.5))) * lee);
      }
      if (dust > 0.0) {
        dCol = mix(dCol, vec3(dLum(dCol)), 0.1 * dust) * (1.0 + 0.03 * dust);
        dRough = mix(dRough, 0.8, dust);
      }
    }
  }
`;
// The key, the glow and the moon light the wood but leave no gloss on it (the flame's own lobe is
// the only one, see deskMaterial): three.js's direct light without its specular term, so the GGX
// it would throw away is never worked out. The diffuse is three.js's own, to the bit.
const DESK_DIRECT = /* glsl */ `
void RE_Direct_Desk(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
  vec3 irradiance = saturate(dot(geometryNormal, directLight.direction)) * directLight.color;
  float dotVH = saturate(dot(geometryViewDir, normalize(directLight.direction + geometryViewDir)));
  reflectedLight.directDiffuse += irradiance * BRDF_Lambert(material.diffuseContribution) * (1.0 - F_Schlick(material.specularColor, material.specularF90, dotVH));
}
`;
// the desk's colour, roughness and normal, computed once for the lighting that follows
const DESK_MAP = /* glsl */ `
  vec2 P = vDeskW.xz;
  float topF = smoothstep(0.6, 0.9, vDeskN.y);
  int bi = P.y < ${DESK.joints[0].toFixed(2)} ? 0 : P.y < ${DESK.joints[1].toFixed(2)} ? 1 : P.y < ${DESK.joints[2].toFixed(2)} ? 2 : 3;
  vec4 bUV = BOARD_UV[bi];
  // the scan along the board over 2.3 units, across it over 1.4 (a little stretched along the
  // grain, as riven oak runs long and straight), its grain drifting slowly across the board as
  // real grain runs out, so where the scan comes round again along a board it is elsewhere in it.
  // The sides take their own projection.
  vec2 along = topF > 0.5 ? vec2(P.x, P.y - BOARD_Z0[bi]) : abs(vDeskN.z) > abs(vDeskN.x) ? vec2(P.x, vDeskW.y) : vec2(P.y, vDeskW.y);
  vec2 dUV = vec2(bUV.z * along.x / 2.3, bUV.w * (along.y + along.x * 0.045 * bUV.z) / 1.4) + bUV.xy;
  vec3 dScan = texture2D(map, dUV).rgb;
  vec3 dSoft = textureLod(map, dUV, 6.0).rgb;
  // (clamped: no single dark mark stands out enough to be found twice)
  float dGrain = clamp(dLum(dScan) / max(dLum(dSoft), 1e-4), 0.4, 1.9);
  vec2 dMicroUV = vec2(along.x / 0.45, along.y / 0.16) + bUV.yx * 7.0;
  // the micro-grain, baked (bakeMicroGrain): its detail in r, its normal's tilt in g, b; where a
  // pixel spans more than ~40 of its texels it has averaged out, and is not read at all (nor once
  // uDetail has let it go)
  float dMicro = 1.0;
  vec2 dMicTilt = vec2(0.0);
  #ifndef DESK_WEAK
  vec2 dMdx = dFdx(dMicroUV);
  vec2 dMdy = dFdy(dMicroUV);
  float dMicK = (1.0 - smoothstep(0.04, 0.08, max(length(dMdx), length(dMdy)))) * uDetail;
  if (dMicK > 0.0) {
    vec3 dMic = textureGrad(uMicro, dMicroUV, dMdx, dMdy).rgb;
    dMicro = mix(1.0, clamp(dMic.r * 2.0, 0.3, 2.0), dMicK);
    dMicTilt = (dMic.gb * 2.0 - 1.0) * dMicK;
  }
  #endif
  // the slow noises, baked (bakeDeskNoise): the drift in tone (r), the rings' wander (g), age (b),
  // rubbing (a)
  vec4 dSlow = texture2D(uDeskNoise, vec2((P.x - ${DESK_NOISE.x0.toFixed(3)}) / ${(DESK_NOISE.w * DESK_NOISE.h).toFixed(3)}, (P.y / ${DESK_NOISE.h.toFixed(3)} + DN_ROW[bi]) / ${DESK_NOISE.height.toFixed(1)}));
  // the oak: its own colour, a slow drift in tone along the grain, the scan's grain over it
  float dDrift = dSlow.r - 0.5;
  // the growth rings: long bands ~0.014 apart along the board, wandering a little as real rings
  // do, a narrow darker latewood in each (faded out where a pixel would span several)
  float dRing = (P.y + dSlow.g) * 72.0;
  float dRf = fract(dRing);
  float dLate = smoothstep(0.5, 0.72, dRf) * (1.0 - smoothstep(0.82, 1.0, dRf));
  dLate *= (0.12 + 0.1 * valueNoise(vec2(P.x * 0.9, floor(dRing) * 0.37))) * (1.0 - smoothstep(0.3, 0.7, fwidth(dRing))) * topF;
  float dG = pow(dGrain, 0.85) * mix(1.0, dMicro, 0.25) * (1.0 - dLate); // (the scan's own wear and scratches, nearly at full strength)
  // latewood deeper and warmer, earlywood a little paler: the grain reads as waxed oak, never grey
  vec3 dCol = uOak * BOARD_TONE[bi] * (1.0 + 0.08 * dDrift) * dG * mix(vec3(1.05, 0.96, 0.86), vec3(1.0, 1.0, 0.96), smoothstep(0.75, 1.25, dG));
  // roughness: satin wax over the untouched fields, worn duller where hands go
  float dEdgeFront = smoothstep(1.49, 1.53, P.y) * (1.0 - smoothstep(1.3, 1.45, abs(P.x))) * smoothstep(0.1, 0.3, vDeskN.y);
  float dField = max(max(1.0 - smoothstep(-1.05, -0.95, P.y), smoothstep(1.45, 1.6, abs(P.x))), 1.0 - smoothstep(0.5, 0.7, distance(P, DESK_CANDLE)));
  float dRough = mix(0.5, 0.43, dField);
  dRough += (1.0 - dGrain) * 0.1; // the dark grain a little rougher: the gleam follows it
  // pores: dark in the grain, matt
  float dPore = (1.0 - smoothstep(0.55, 0.82, dMicro)) * 0.7 + (1.0 - smoothstep(0.45, 0.7, dGrain)) * 0.5;
  dRough = mix(dRough, 0.9, clamp(dPore, 0.0, 1.0));
  // wear and patina (the author, docs/DECISIONS.md: the old scan's character, kept sharp)
  // - age: the scan's own slow light and dark (its blurred self, already read), broken by a
  //   slower drift of the desk's own, so no blotch is found twice
  float dAgeN = dSlow.b;
  dCol *= mix(1.0, clamp(dLum(dSoft) / ${(0.2126 * DESK.scan[0] + 0.7152 * DESK.scan[1] + 0.0722 * DESK.scan[2]).toFixed(4)}, 0.55, 1.5), 0.7) * (0.82 + 0.36 * dAgeN);
  // - rubbed patches: the polish gone dull and a little paler, most where hands and sleeves go
  //   (the front third, either side of the book), here and there elsewhere
  float dHands = clamp(smoothstep(0.5, 1.2, P.y) + 0.5 * (1.0 - smoothstep(0.0, 0.5, abs(abs(P.x) - 1.25))), 0.0, 1.0);
  float dRubN = dSlow.a;
  float dRub = smoothstep(0.55 - 0.2 * dHands, 0.8, dRubN + 0.25 * (dGrain - 1.0)) * topF;
  dCol = mix(dCol, mix(dCol, vec3(dLum(dCol)), 0.18) * 1.32, dRub * 0.85);
  dRough = mix(dRough, 0.62, dRub * 0.6);
  // - the polish worn through to paler wood on the front edge and here and there on the seams'
  //   arrises
  // (the nearest seam: they lie over half a unit apart, so only one is ever near)
  float dJz = P.y - DESK_J[0];
  dJz = abs(P.y - DESK_J[1]) < abs(dJz) ? P.y - DESK_J[1] : dJz;
  dJz = abs(P.y - DESK_J[2]) < abs(dJz) ? P.y - DESK_J[2] : dJz;
  float dJn = abs(dJz);
  float dWorn = max(smoothstep(1.47, 1.53, P.y) * (0.4 + 0.6 * dRubN), (1.0 - smoothstep(0.002, 0.009, dJn)) * smoothstep(0.45, 0.75, dRubN) * topF);
  dCol = mix(dCol, mix(dCol, vec3(dLum(dCol)), 0.2) * 1.3, dWorn * 0.7);
  // - fine scratches in the wax, paler where they cut it: three sizes (only where a pixel is small
  //   enough to hold one, and while uDetail keeps them)
  float dPx = max(length(fwidth(P)), 1e-5);
  if (dPx < 0.004 && topF > 0.5 && uDetail > 0.0) {
    float sc = max(max(dScratch(P, 0.16, float(bi) * 3.1, dPx), 0.85 * dScratch(P + 0.07, 0.07, float(bi) * 5.7 + 11.0, dPx)), 0.7 * dScratch(P + 0.013, 0.035, float(bi) * 2.3 + 29.0, dPx));
    sc *= (1.0 - smoothstep(0.0015, 0.004, dPx)) * uDetail;
    dCol = mix(dCol, mix(dCol, vec3(dLum(dCol)), 0.25) * 1.7, sc * 0.8);
    dRough = mix(dRough, 0.8, sc);
  }
  // the tilt of the wood's normal (world x, z), from the scan's normals
  vec3 dN1 = texture2D(normalMap, dUV).xyz * 2.0 - 1.0;
  vec2 dTilt = vec2(bUV.z * dN1.x, bUV.w * dN1.y) * 0.25;
  #ifndef DESK_WEAK
  dTilt += dMicTilt * 0.25;
  // the ray flecks of quarter-sawn oak: pale dashes across the grain, in the wax only, so they
  // gleam as the reflection passes (faded out where a pixel is larger than a fleck)
  // (and not worked out at all where they have faded)
  vec2 fc = vec2(P.x / 0.014, P.y / 0.034);
  float fw = length(fwidth(fc));
  if (fw < 0.8) {
    vec2 fi = floor(fc);
    float fh = hash12(fi + float(bi) * 7.1);
    vec2 ff = fract(fc) - vec2(0.2 + 0.6 * hash12(fi + 3.3), 0.5);
    float fLen = 0.18 + 0.3 * fh;
    float dFleck = step(0.72, fh) * (1.0 - smoothstep(0.08, 0.08 + fw, abs(ff.x))) * (1.0 - smoothstep(fLen, fLen + fw, abs(ff.y))) * (1.0 - smoothstep(0.3, 0.8, fw));
    dRough -= 0.04 * dFleck;
  }
  #endif
  // the seams: a tight dark line, opening a little towards the ends, and a softened arris on each
  // side that turns towards the seam (the one facing the candle catches a hair of its light)
  float dSeamW = mix(0.0012, 0.0025, smoothstep(1.6, 2.3, abs(P.x)));
  float dFz = max(fwidth(P.y), 1e-5);
  float dSeam = dLine(dJn, dSeamW, dFz) * topF;
  float dArris = 1.0 - smoothstep(0.0, 0.007, dJn);
  dTilt.y -= sign(dJz) * dArris * dArris * 0.6 * (1.0 - smoothstep(0.002, 0.004, dFz));
  // the pegs: oak dowels through both ends of every board, darker end grain, standing a fraction proud
  {
    float b0 = BOARD_Z0[bi];
    float b1 = bi == 3 ? ${DESK_TOP.z1.toFixed(2)} : DESK_J[bi];
    float q = (b1 - b0) * 0.25;
    float zc = (b0 + b1) * 0.5;
    vec2 pd = P - vec2(sign(P.x) * ${DESK.pegX.toFixed(2)}, P.y < zc ? zc - q : zc + q);
    float pr = length(pd);
    if (pr < 0.03 && topF > 0.5) {
      float fr = max(fwidth(pr), 1e-5);
      float inside = 1.0 - smoothstep(0.0225 - fr, 0.0225 + fr, pr);
      float rings = 0.9 + 0.1 * sin(pr * 950.0 + valueNoise(P * 300.0) * 3.0);
      dCol = mix(dCol, uOak * vec3(0.66, 0.62, 0.6) * rings, inside);
      dRough = mix(dRough, 0.55, inside);
      dSeam = max(dSeam, dLine(abs(pr - 0.0228), 0.0006, fr) * 0.8);
      dTilt += pd / max(pr, 1e-4) * smoothstep(0.018, 0.0222, pr) * inside * 0.5; // the proud rim
    }
  }
  // the desk's history (§3): few marks, each with a cause, each where its cause was (DESK_HISTORY)
  ${DESK_HISTORY}
  dCol = mix(dCol, vec3(0.011, 0.0055, 0.0025), dSeam * 0.92); // #1c0f08, never black
  // how much of the flame the wax gives back here: the grain cuts it into threads, pores and
  // seams take it, and the dish hides the flame from the wood right round it
  float dGleam = mix(0.3, 1.0, smoothstep(0.55, 1.05, dMicro)) * (1.0 - 0.8 * clamp(dPore, 0.0, 1.0)) * (1.0 - dSeam) * topF;
  dGleam *= smoothstep(0.163, 0.176, distance(P, DESK_CANDLE));
  dRough = mix(dRough, 0.9, dSeam);
  dRough = mix(dRough, 0.35, dEdgeFront);
  vec3 dNW = normalize(mix(vDeskN, normalize(vec3(dTilt.x, 1.0, dTilt.y)), topF));
  diffuseColor.rgb = dCol;
`;
// The micro-grain, baked once from the scan as soon as the scan is in (main.js, while the rest
// still loads): its detail over its own blur (r: the ratio / 2), as two reads of the 2048 px scan
// would give it, and its normal's tilt (g, b), 512 px a side, so the desk reads it
// in one tap of a small texture (about 15 ms, once). Its pixels stay in memory (a DataTexture), so
// a lost GL context gets it back.
export function bakeMicroGrain(wood) {
  const N = 512;
  const M = N - 1;
  const cv = document.createElement("canvas");
  cv.width = cv.height = N;
  const g = cv.getContext("2d", { willReadFrequently: true });
  const pixels = (img) => {
    g.clearRect(0, 0, N, N);
    g.drawImage(img, 0, 0, N, N);
    return g.getImageData(0, 0, N, N).data;
  };
  const lin = new Float32Array(256).map((_, i) => (i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
  const col = pixels(wood.map.image);
  const L = new Float32Array(N * N);
  for (let i = 0, j = 0; i < N * N; i++, j += 4) L[i] = 0.2126 * lin[col[j]] + 0.7152 * lin[col[j + 1]] + 0.0722 * lin[col[j + 2]];
  // its blur, the scan's mip 4 at this size: a 5 px box along each axis, wrapping, as running sums
  const rows = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    const r = y * N;
    let sum = L[r + M - 1] + L[r + M] + L[r] + L[r + 1] + L[r + 2];
    for (let x = 0; x < N; x++) {
      rows[r + x] = sum * 0.2;
      sum += L[r + ((x + 3) & M)] - L[r + ((x - 2) & M)];
    }
  }
  const soft = new Float32Array(N * N);
  for (let x = 0; x < N; x++) {
    let sum = rows[(M - 1) * N + x] + rows[M * N + x] + rows[x] + rows[N + x] + rows[2 * N + x];
    for (let y = 0; y < N; y++) {
      soft[y * N + x] = sum * 0.2;
      sum += rows[((y + 3) & M) * N + x] - rows[((y - 2) & M) * N + x];
    }
  }
  const nrm = pixels(wood.normal.image);
  const data = new Uint8Array(N * N * 4);
  for (let i = 0, j = 0; i < N * N; i++, j += 4) {
    data[j] = Math.round(Math.min(2, Math.max(0.3, L[i] / (soft[i] + 1e-5))) * 127.5);
    data[j + 1] = nrm[j];
    data[j + 2] = nrm[j + 1];
    data[j + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// The shaders' hash12, in float32 as the GPU works it, so the baked noise is the shader's own (a GPU
// that fuses its multiply-adds lands a lattice value a hair off: ~1 % at worst, lost in a slow noise)
const f32 = Math.fround;
const HASH12 = [f32(0.1031), f32(33.33)];
function hash12(x, y) {
  const [k, c] = HASH12;
  let qx = f32(x * k);
  let qy = f32(y * k);
  qx -= Math.floor(qx);
  qy -= Math.floor(qy);
  const qz = qx;
  const d = f32(f32(f32(qx * f32(qy + c)) + f32(qy * f32(qz + c))) + f32(qz * f32(qx + c)));
  const p = f32(f32(f32(qx + d) + f32(qy + d)) * f32(qz + d));
  return p - Math.floor(p);
}
// The desk's slow noises, baked (see DESK_NOISE): each the shader's own valueNoise at the texel's
// middle, its lattice hashed once per point. A few ms, once, while the textures load (main.js);
// its pixels stay in memory (a DataTexture), so a lost GL context gets it back.
export function bakeDeskNoise() {
  const { h, pad, z, rows, start, x0, w, height } = DESK_NOISE;
  const sum = new Float32Array(w * height * 4);
  // k times valueNoise(vec2(x * fx, z * fz) + o) into channel ch, over board b's band
  const add = (b, ch, fx, fz, o, k = 1) => {
    const px = (i) => (x0 + (i + 0.5) * h) * fx + o;
    const pz = (r) => (z[b] - pad + (r + 0.5) * h) * fz + o;
    const ix0 = Math.floor(px(0));
    const iz0 = Math.floor(pz(0));
    const nx = Math.floor(px(w - 1)) - ix0 + 2;
    const nz = Math.floor(pz(rows[b] - 1)) - iz0 + 2;
    const lattice = new Float64Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) lattice[j * nx + i] = hash12(ix0 + i, iz0 + j);
    const fade = (t) => t * t * (3 - 2 * t);
    const col = new Int32Array(w);
    const u = new Float64Array(w);
    for (let i = 0; i < w; i++) {
      const p = px(i);
      col[i] = Math.floor(p) - ix0;
      u[i] = fade(p - Math.floor(p));
    }
    for (let r = 0; r < rows[b]; r++) {
      const p = pz(r);
      const v = fade(p - Math.floor(p));
      const lo = (Math.floor(p) - iz0) * nx;
      const hi = lo + nx;
      for (let i = 0, o4 = (start[b] + r) * w * 4 + ch; i < w; i++, o4 += 4) {
        const c = col[i];
        const a = lattice[lo + c] + (lattice[lo + c + 1] - lattice[lo + c]) * u[i];
        const e = lattice[hi + c] + (lattice[hi + c + 1] - lattice[hi + c]) * u[i];
        sum[o4] += k * (a + (e - a) * v);
      }
    }
  };
  for (let b = 0; b < 4; b++) {
    add(b, 0, 2.6, 7.0, b * 13); // the drift in tone
    add(b, 1, 1.1, 2.5, b * 5, 0.05); // the rings' wander
    add(b, 1, 0.35, 0.9, b * 3, 0.16);
    add(b, 2, 1.3, 2.6, b * 9); // age
    add(b, 3, 3.4, 6.0, b * 4 + 17); // rubbing
  }
  const data = new Uint16Array(sum.length);
  for (let i = 0; i < sum.length; i++) data[i] = THREE.DataUtils.toHalfFloat(sum[i]);
  const t = new THREE.DataTexture(data, w, height, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

// The desk's material: MeshStandardMaterial with its colour, roughness and normal from DESK_MAP
// and its light trimmed (see the head of this section). `weak`: no micro-grain or flecks.
function deskMaterial(wood, weak) {
  const uniforms = {
    uOak: { value: new THREE.Color().setRGB(...DESK.oak, THREE.LinearSRGBColorSpace) },
    uEnvSpec: { value: DESK.env },
    uFlame: { value: new THREE.Vector3(CANDLE.x, FLAME_Y, CANDLE.z) },
    uFlameI: { value: DESK.gleam },
    uDetail: { value: 1 },
    uMicro: { value: wood.micro }, // (null on a weak device, which does not read it)
    uDeskNoise: { value: wood.noise },
  };
  const mat = new THREE.MeshStandardMaterial({ map: wood.map, normalMap: wood.normal, envMapIntensity: 0.22 });
  if (weak) mat.defines = { DESK_WEAK: "" };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vDeskW;\nvarying vec3 vDeskN;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvDeskW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvDeskN = normalize(mat3(modelMatrix) * objectNormal);");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${DESK_GLSL}`)
      .replace("#include <map_fragment>", DESK_MAP)
      .replace("#include <lights_physical_pars_fragment>", `#include <lights_physical_pars_fragment>\n${DESK_DIRECT}`)
      .replace("#include <lights_fragment_begin>", "#undef RE_Direct\n#define RE_Direct RE_Direct_Desk\n#include <lights_fragment_begin>")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(dRough, 0.3, 0.95);")
      .replace("#include <normal_fragment_maps>", "normal = normalize((viewMatrix * vec4(dNW, 0.0)).xyz);")
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        reflectedLight.indirectSpecular *= uEnvSpec;
        vec2 dC = vDeskW.xz - DESK_CANDLE;
        reflectedLight.indirectDiffuse *= mix(${DESK.fill.far.toFixed(2)}, 1.0, 1.0 / (1.0 + dot(dC, dC) / ${(DESK.fill.reach ** 2).toFixed(3)}));
        // the flame in the wax: its own specular lobe, from where it burns
        {
          vec3 fL = (viewMatrix * vec4(uFlame, 1.0)).xyz - geometryPosition;
          float fD2 = dot(fL, fL);
          fL *= inversesqrt(fD2);
          PhysicalMaterial fm = material;
          fm.roughness = max(material.roughness, 0.36); // satin, never a mirror
          vec3 fS = saturate(dot(geometryNormal, fL)) * BRDF_GGX(fL, geometryViewDir, geometryNormal, fm) * vec3(1.0, 0.52, 0.24) * (uFlameI / fD2) * dGleam;
          reflectedLight.directSpecular += fS / (1.0 + fS * 0.9); // rolls off before it could clip
        }`
      );
  };
  mat.customProgramCacheKey = () => `desk-top-${weak ? "weak" : "full"}`;
  return { mat, uniforms };
}

// History mark 1: three drops of wax on the wood, on the book's side of the dish, real domed wax
// (the candle's colour, a satin skin, the faintest warmth of the flame in it): each a flattened
// dome with a wandering outline.
function makeWaxDrops() {
  // thin wax takes the dark wood's colour through it: the candle's wax, much deeper
  const mat = new THREE.MeshStandardMaterial({ color: 0x5a3c26, roughness: 0.62, emissive: 0xff9a40, emissiveIntensity: 0.012 });
  const group = new THREE.Group();
  for (const [dx, dz, r, seed] of [
    [0.21, 0.06, 0.014, 0.6],
    [0.26, -0.03, 0.01, 2.1],
    [0.19, 0.15, 0.008, 4.0],
  ]) {
    // flat puddles with an uneven edge (a smooth glossy dome read as a sticker): many rings, so no
    // band shows in its sheen
    const g = new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      // a thin flat puddle (wax spreads before it sets), rounding down only at its rim
      const rho = Math.hypot(p.getX(i), p.getZ(i));
      const k = r * (1 + 0.12 * Math.sin(a * 2 + seed) + 0.07 * Math.sin(a * 3 + seed * 2.3) + 0.04 * Math.sin(a * 7 + seed));
      p.setXYZ(i, p.getX(i) * k, 0.0022 * (1 - Math.pow(rho, 6)), p.getZ(i) * k * 0.9);
    }
    g.computeVertexNormals();
    const drop = new THREE.Mesh(g, mat);
    drop.position.set(CANDLE.x + dx, 0, CANDLE.z + dz);
    drop.rotation.y = seed;
    drop.receiveShadow = true;
    group.add(drop);
  }
  return group;
}

// ---------- shadows that radiate from the flame ----------
// The key light is a directional stand-in for the candle, so its shadow map throws every shadow
// the same way; it stays for the book (its direction is right there), and every object on the desk
// gets its own shadow from the flame instead (§5): a contact core hugging its base all round (dark,
// widest on the side away from the candle), and a cast tail leaning away from CANDLE, short and
// dense near the candle, long and soft far from it, breathing a little with the flicker. Painted
// decals, as the candle's pool and the ribbons' contact strip are: one instanced quad per footprint,
// its shape a rounded box drawn analytically (crisp at any distance, no texture). A shadow takes a
// share of the light that is there, so it multiplies what is drawn under it ("70 % dark" keeps 30 %
// of it), a little less in the red: the wood goes to umber, never to black.
// the decal's height: just over the wood, or just over the runner (0.0016-0.0032), and under
// anything lying on either (the letter from 0.002, the ribbons' silk); no polygon offset, which at a
// grazing view would pull it over them
const SURFACE = { wood: 0.0009, cloth: 0.0042 };
const shadowVert = /* glsl */ `
attribute vec4 aQuad;  // the quad's half size and centre, in the footprint's own frame
attribute vec4 aFoot;  // the footprint's half size and corner radius; how much wider the core is on its z sides
attribute vec4 aShade; // the core's width on the candle's side and on the far side, its darkness; the tail's darkness
attribute vec4 aTail;  // the tail: its length, the way away from the candle in the footprint's frame, how much wider than the footprint it grows
varying vec2 vP;
varying vec4 vFoot;
varying vec4 vShade;
varying vec4 vTail;
varying vec2 vW;
void main() {
  vP = position.xy * aQuad.xy + aQuad.zw;
  vFoot = aFoot;
  vShade = aShade;
  vTail = aTail;
  vec4 w = modelMatrix * instanceMatrix * vec4(vP.x, 0.0, -vP.y, 1.0);
  vW = w.xz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const shadowFrag = /* glsl */ `
uniform float uBreath;
varying vec2 vP;
varying vec4 vFoot;
varying vec4 vShade;
varying vec4 vTail;
varying vec2 vW;
float foot(vec2 p) {
  vec2 q = abs(p) - vFoot.xy + vFoot.z;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - vFoot.z;
}
void main() {
  float d = foot(vP);
  vec2 away = vTail.yz;
  float core = d < 0.0 ? vShade.z : 0.0; // under the object (mostly hidden by it)
  if (d >= 0.0 && d < max(vShade.x, vShade.y) + vFoot.w + 0.006) {
    // which way the footprint's edge faces here: away from the candle the core is widest
    vec2 e = vec2(0.003, 0.0);
    vec2 g = normalize(vec2(foot(vP + e.xy) - foot(vP - e.xy), foot(vP + e.yx) - foot(vP - e.yx)) + 1e-6);
    float w = mix(vShade.x, vShade.y, smoothstep(-0.5, 0.8, dot(g, away))) + vFoot.w * abs(g.y);
    float soft = min(0.01, w);
    core = vShade.z * (1.0 - smoothstep(w - soft * 0.5, w + soft * 0.5, d)) * mix(1.0, 0.8, smoothstep(0.0, w, d));
  }
  float tail = 0.0;
  if (vTail.x > 0.0) {
    for (int i = 1; i <= TAIL_STEPS; i++) {
      float s = float(i) / float(TAIL_STEPS);
      float sw = 0.004 + s * vTail.x * 0.045; // the penumbra widens as the shadow runs out
      float di = foot(vP - away * (s * vTail.x)) - vTail.w * min(s * 4.0, 1.0); // as wide as the body casting it
      tail = max(tail, (1.0 - smoothstep(-sw, sw, di)) * pow(1.0 - s * 0.62, 1.1));
    }
    tail *= vShade.w * uBreath;
  }
  float a = 1.0 - (1.0 - core) * (1.0 - tail);
  // a long tail ends at the desk's edge, never in the air past it
  a *= step(abs(vW.x), DESK_X) * step(DESK_Z0, vW.y) * step(vW.y, DESK_Z1);
  // (no discard: where it is clear it multiplies by one, and the depth test can still reject
  // whatever lies under the book or a prop before this runs)
  gl_FragColor = vec4(1.0 - a * vec3(0.9, 0.97, 1.0), 1.0);
}`;
const SHADOWS_MAX = 32;
function makeShadows(weak) {
  const geo = new THREE.PlaneGeometry(2, 2);
  const attr = (n) => new THREE.InstancedBufferAttribute(new Float32Array(SHADOWS_MAX * n), n);
  const at = { aQuad: attr(4), aFoot: attr(4), aShade: attr(4), aTail: attr(4) };
  for (const [k, a] of Object.entries(at)) geo.setAttribute(k, a);
  const mat = new THREE.ShaderMaterial({
    vertexShader: shadowVert,
    fragmentShader: shadowFrag,
    uniforms: { uBreath: { value: 1 } },
    defines: { TAIL_STEPS: weak ? 6 : 10, DESK_X: DESK_TOP.x.toFixed(3), DESK_Z0: DESK_TOP.z0.toFixed(3), DESK_Z1: DESK_TOP.z1.toFixed(3) }, // the tail swept in fewer steps on a weak GPU
    transparent: true,
    depthWrite: false,
    // what is drawn under it, times the shadow's colour (its alpha untouched)
    blending: THREE.CustomBlending,
    blendSrc: THREE.DstColorFactor,
    blendDst: THREE.ZeroFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, SHADOWS_MAX);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 2; // over the candle's painted pool: a shadow takes its light too
  const m4 = new THREE.Matrix4();
  // One shadow: a footprint (centre x, z; half size hx, hz; corner radius r, r = hx = hz for a disc;
  // turned `rot` about y, as the object is) on `surface`, its object `h` tall. Core widths (`near`
  // on the candle's side, `far` away from it) and darkness (`core`), and its tail (`tail`
  // darkness; `len` overrides the length the flame gives it; `wide`: how much wider than the
  // footprint the body that casts it is; `flap` widens the core along the footprint's own z
  // sides). Returns its index (set(i, spec) moves it; spec.hide hides it).
  const set = (i, { x, z, hx, hz, r = Math.min(hx, hz), rot = 0, surface = "wood", h = 0, near = 0.01, far = 0.02, core = 0.8, tail = 0.78, len, wide = 0, flap = 0, hide = false }) => {
    const dx = x - CANDLE.x;
    const dz = z - CANDLE.z;
    const D = Math.hypot(dx, dz) || 1;
    // the way away from the candle in the footprint's frame (its v axis is minus the object's z)
    const c = Math.cos(rot);
    const sn = Math.sin(rot);
    const ax = (dx * c - dz * sn) / D;
    const ay = -(dx * sn + dz * c) / D;
    // the tail: as long as the flame would throw it (from a little above the flame, so a prop as
    // tall as the flame still ends), up to 1.2; 35-45 % dark halfway (spec §5: 30-50 %), darker
    // at its foot, lighter and a little softer as it runs out
    const L = hide ? 0 : len ?? Math.min(1.2, (D * h) / (0.75 - Math.min(h, 0.5)));
    const tailA = L > 0.01 ? tail * (1 - 0.3 * (L / 1.2)) : 0;
    const m = Math.max(near, far) + flap + 0.012;
    const spread = 0.004 + L * 0.045 + wide;
    at.aQuad.setXYZW(i, hx + m + (Math.abs(ax) * L) / 2 + spread, hz + m + (Math.abs(ay) * L) / 2 + spread, (ax * L) / 2, (ay * L) / 2);
    at.aFoot.setXYZW(i, hx, hz, Math.min(r, hx, hz), flap);
    at.aShade.setXYZW(i, near, far, hide ? 0 : core, tailA);
    at.aTail.setXYZW(i, L, ax, ay, wide);
    m4.makeRotationY(rot).setPosition(x, SURFACE[surface], z);
    mesh.setMatrixAt(i, m4);
    for (const a of Object.values(at)) a.needsUpdate = true;
    mesh.instanceMatrix.needsUpdate = true;
    return i;
  };
  const add = (spec) => {
    if (mesh.count >= SHADOWS_MAX) return -1;
    return set(mesh.count++, spec);
  };
  return { mesh, add, set, breathe: (f) => (mat.uniforms.uBreath.value = 1 + 0.25 * (f - 1)) };
}

// Where a placed model touches the desk: the extent of its vertices within a few mm of its base,
// in its own turned frame (x, z: the centre; hx, hz: the half size).
function contactFootprint(obj, rot) {
  obj.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
  obj.traverse((o) => {
    const p = o.isMesh && o.geometry.attributes.position;
    if (!p) return;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      if (v.y > 0.006) continue;
      const lx = (v.x - obj.position.x) * c - (v.z - obj.position.z) * s;
      const lz = (v.x - obj.position.x) * s + (v.z - obj.position.z) * c;
      x0 = Math.min(x0, lx);
      x1 = Math.max(x1, lx);
      z0 = Math.min(z0, lz);
      z1 = Math.max(z1, lz);
    }
  });
  if (x0 > x1) return null;
  const mx = (x0 + x1) / 2;
  const mz = (z0 + z1) / 2;
  return { x: obj.position.x + mx * c + mz * s, z: obj.position.z - mx * s + mz * c, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2 };
}

// ---------- under the desk top ----------
// An apron (frieze) recessed behind the top's edges, with a long drawer at the front, its brass
// escutcheon and pulls, and a bead under the top's lip; four turned legs down to the floor. Only a
// phone held upright opening the book sees them: past the desk's front edge its far, steep view
// looks down to the floor under the desk. The candle stands on the top and cannot reach them, so
// they take no direct light at all, only the room's warm bounce (the hemisphere fill, lifted:
// the lit desk top, the plaster and the hearth all throw light back under the desk) and, for the
// brass, its reflections: dim, warm shapes in the shade of the desk, the top's lip and the beads
// a little lighter than the faces under them, the legs fading down to the floor.
const BOUNCE = 7;
function indirectOnly(mat) {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_fragment_end>",
      `#include <lights_fragment_end>\nreflectedLight.directDiffuse *= 0.0;\nreflectedLight.directSpecular *= 0.0;\nreflectedLight.indirectDiffuse *= ${BOUNCE.toFixed(2)};`
    );
  };
  mat.customProgramCacheKey = () => `indirect-only-${mat.type}`;
  return mat;
}
function makeDeskBase(wood, env, tex, top) {
  const g = new THREE.Group();
  const grain = (rx, ry, rot = 0) => {
    const o = {};
    for (const k of ["map", "normal"]) {
      const t = wood[k].clone();
      t.repeat.set(rx, ry);
      t.rotation = rot;
      t.needsUpdate = true;
      o[k] = t;
    }
    // the top's oak: the scan's colour turned to DESK.oak, as dark as the apron always was
    const color = new THREE.Color().setRGB(...DESK.oak.map((c, i) => (c / DESK.scan[i]) * 0.26), THREE.LinearSRGBColorSpace);
    return indirectOnly(new THREE.MeshStandardMaterial({ map: o.map, normalMap: o.normal, roughness: 0.8, color, envMapIntensity: 0.3 }));
  };
  const IN = 0.08; // the apron stands this far in from the top's edges
  const AH = 0.36; // its height under the top
  const AT = 0.045; // its thickness
  const y0 = top.y0; // underside of the top
  const yc = y0 - AH / 2;
  const fz = top.z1 - IN; // the front face
  const bz = top.z0 + IN;
  const sx = top.x - IN;
  const long = grain(2.0, 0.16);
  const short = grain(1.45, 0.16);
  const front = new THREE.Mesh(new THREE.BoxGeometry(2 * sx, AH, AT), long);
  front.position.set(0, yc, fz - AT / 2);
  const back = front.clone();
  back.position.z = bz + AT / 2;
  const sideGeo = new THREE.BoxGeometry(AT, AH, fz - bz);
  const left = new THREE.Mesh(sideGeo, short);
  left.position.set(-sx + AT / 2, yc, (fz + bz) / 2);
  const right = left.clone();
  right.position.x = sx - AT / 2;
  g.add(front, back, left, right);
  // a bead under the lip of the top, and a thinner one along the apron's foot
  for (const [y, r] of [[y0 - 0.014, 0.016], [y0 - AH + 0.01, 0.011]]) {
    const bead = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 2 * sx, 12, 1), long);
    bead.rotation.z = Math.PI / 2;
    bead.position.set(0, y, fz + r * 0.35);
    g.add(bead);
  }
  // the drawer: a front standing a little proud, a fine shadow gap round it, brass hardware
  const DW = 1.56;
  const DH = 0.22;
  const gap = new THREE.Mesh(new THREE.BoxGeometry(DW + 0.02, DH + 0.02, 0.004), new THREE.MeshBasicMaterial({ color: 0x080503 }));
  gap.position.set(0, yc - 0.01, fz + 0.002);
  const drawer = new THREE.Mesh(new THREE.BoxGeometry(DW, DH, 0.016), grain(0.75, 0.1));
  drawer.position.set(0, yc - 0.01, fz + 0.008);
  g.add(gap, drawer);
  const brass = indirectOnly(brassMaterial(tex, env, { color: 0xc89a52, repeat: 0.4, rough: 1.2 }));
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, 0.005), brass);
  plate.position.set(0, yc - 0.01, fz + 0.018);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.008, 12), new THREE.MeshBasicMaterial({ color: 0x050302 }));
  hole.position.set(0, yc - 0.002, fz + 0.0207);
  g.add(plate, hole);
  for (const x of [-0.5, 0.5]) {
    const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.006, 20), brass);
    rose.rotation.x = Math.PI / 2;
    rose.position.set(x, yc - 0.01, fz + 0.019);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.02, 16, 10), brass);
    knob.scale.set(1, 1, 0.8);
    knob.position.set(x, yc - 0.01, fz + 0.04);
    g.add(rose, knob);
  }
  // the legs: a square block where the aprons meet, then turned (collar, vase, rings, bun foot)
  const LB = 0.17;
  const blockMat = grain(0.12, 0.16);
  const legMat = grain(0.5, 2.4, Math.PI / 2);
  const prof = [
    [0.07, 0], [0.085, 0.03], [0.08, 0.1], [0.06, 0.14], [0.066, 0.2], [0.052, 0.26], [0.05, 0.4], [0.058, 0.62], [0.08, 0.95], [0.09, 1.15],
    [0.084, 1.3], [0.06, 1.48], [0.052, 1.56], [0.07, 1.62], [0.07, 1.68], [0.055, 1.74], [0.06, 1.8], [0.078, 1.86], [0.078, 1.92], [0.07, 1.95],
  ];
  const turnH = y0 - AH - FLOOR; // from the floor to the foot of the apron
  const legGeo = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, (y / 1.95) * turnH)), 24);
  const blockGeo = new THREE.BoxGeometry(LB, AH, LB);
  for (const x of [-1, 1]) {
    for (const z of [bz + LB / 2 - 0.012, fz - LB / 2 + 0.012]) {
      const block = new THREE.Mesh(blockGeo, blockMat);
      block.position.set(x * (sx - LB / 2 + 0.012), yc, z);
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(block.position.x, FLOOR, z);
      g.add(block, leg);
    }
  }
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = false;
      o.receiveShadow = false;
    }
  });
  return g;
}

// ---------- the chamber behind the desk ----------
// The desk stands in a small, low room: worn oak floorboards about 76 cm below the desk top
// (FLOOR) and, a metre behind the desk, the far wall (WALL_Z) with a hearth at floor level, a low
// bookcase with a lantern on it, a cloak and a staff in the shadow. The opening camera looks down
// over the desk, so above its far edge it sees only the base of that wall (in landscape) and the
// floor behind and beside the desk (in portrait), the top fifth to third of the frame; the
// reading pose sees none of it. So the room is painted rather than built: the wall is a painting
// (tex.chamberWall, prompts/room-wall.txt, softly out of focus); the floor is drawn here, small
// on purpose, so the GPU's magnification blurs it like depth of field. Both are unlit (they carry
// their own light), dim, and fade into the dark at their edges. The painting's own fire is alive
// (see "the living hearth": its flames lick and sway, its embers glow, sparks rise, the stone
// round it flickers), a soft glow over the hearth and its pool on the floor flicker with it, a
// slower fire than the candle's, and the whole room comes up with the candle as the veil lifts.
// Until the painting exists, the wall is drawn here too (the same layout, in plain shapes).
export const FLOOR = -2.8;
const WALL_Z = -5.4;
// The wall plane carries the painting of the lower wall (spec §6: painted at 1536 x 1024 over
// 8.4 x 5.6 units, about 2.3 x 1.5 m, and only its lower 704 rows kept): 8.4 x 3.85 units,
// placed for what the openings actually see of it: in landscape the wall from about 1.0 to 2.2
// units above the floor (the desk hides the rest), in portrait from the floor to about 0.9, both
// round x = 0. So the hearth (left in the painting) stands at x = 0, and the painting's floor
// line (`floor`, up from its bottom edge) sits `lift` above the 3D floor: the fire then shows
// just over the desk's far edge in landscape, the hearth's stones and its glow in portrait; the
// painted boards below the line read as floor (the painting's bottom edge just under the 3D
// floor, never a slit between them).
const WALL = { x0: -2.6, x1: 5.8, h: 3.85, floor: 0.182, lift: 0.68 };
const HEARTH = { u: 0.31, v: 0.297 }; // the fire's bright centre in the painting (bake_room.py: from its left, from its bottom)
// The hearth and the lantern in the painting's texels (x from the left, y up from its bottom), as
// bake_room.py prints them: the fire's bright heart, the hanging kettle (centre and radii, as
// bake_room_fire.py keeps it still), the lantern's flame and its size against the earlier
// whole-wall painting's lantern; `k`, this painting's texels a unit over that painting's (12.6
// units wide, the texels the hearth's shader is measured in): the flames' licks, the embers'
// grain, the sparks and the light's reach round the fire keep their size in the room.
const HEARTH_TX = { fire: [476, 209], kettle: [476, 334, 78, 64], lantern: [950, 564, 2.2], k: 1.5 };
const glf = (n) => Number(n).toFixed(2);
const ROOM = { dim: 0.6 }; // how much of its own light the painted room keeps
// the floor's darkest, in linear light (#150b06 on screen): the drawn floor's, and the floor in the
// dark round it (chamberRoom.js)
const FLOOR_DARK = [0.0335, 0.0187, 0.0119];
// Drawn at w x h and kept at `soft` of that (antialiased and a little soft); seen magnified, the
// smooth sampling below (smoothSampled) blurs it on like a lens out of focus.
// (`after`: a last touch on the kept pixels)
function softTex(w, h, soft, draw, after) {
  const big = document.createElement("canvas");
  big.width = w;
  big.height = h;
  draw(big.getContext("2d"), w, h);
  return canvasTex(Math.round(w * soft), Math.round(h * soft), (g, sw, sh) => {
    g.imageSmoothingQuality = "high";
    g.drawImage(big, 0, 0, sw, sh);
    big.width = big.height = 0;
    after?.(g, sw, sh);
  });
}
// The darkest values lifted softly towards `floor` (linear, as a painting's texel holds it), a
// smooth max per channel that leaves everything well above it as drawn (the painting's firelit
// air does the same, bake_room.py)
function liftDarks(floor) {
  const lut = floor.map((c) => {
    const a = (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055) * 255;
    const k = 0.25 * a;
    return Uint8ClampedArray.from({ length: 256 }, (_, v) => Math.round(a + k * Math.log1p(Math.exp((v - a) / k))));
  });
  return (g, w, h) => {
    const img = g.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = lut[0][d[i]];
      d[i + 1] = lut[1][d[i + 1]];
      d[i + 2] = lut[2][d[i + 2]];
    }
    g.putImageData(img, 0, 0);
  };
}

// The painted room is seen far larger than its texels in some framings (a phone held upright
// opens on the hearth and the floor several times magnified). Bilinear filtering then shows the
// texel grid and every compression block: it reads as a picture gone missing. A cubic B-spline
// instead (four bilinear taps, weighted; GPU Gems 2, ch. 20) is smooth to its second derivative,
// so the magnified painting melts like a lens out of focus. The level of detail is taken from
// the plain texture coordinates (textureGrad), so the taps' per-texel jumps never pick a blurrier
// mip along the grid; with dithering, the long dark gradients never band. (textureSmoothGrad
// takes those gradients from the caller: the hearth samples its painting a little off its place,
// in a branch, where the GPU's own derivatives are undefined.)
const BSPLINE = /* glsl */ `
vec4 bsplineW(float v) {
  vec4 n = vec4(1.0, 2.0, 3.0, 4.0) - v;
  vec4 s = n * n * n;
  float x = s.x, y = s.y - 4.0 * s.x, z = s.z - 4.0 * s.y + 6.0 * s.x;
  return vec4(x, y, z, 6.0 - x - y - z) / 6.0;
}
vec4 textureSmoothGrad(sampler2D t, vec2 uv, vec2 gx, vec2 gy) {
  vec2 size = vec2(textureSize(t, 0));
  vec2 st = uv * size - 0.5;
  vec2 f = fract(st);
  st -= f;
  vec4 xw = bsplineW(f.x), yw = bsplineW(f.y);
  vec4 c = st.xxyy + vec2(-0.5, 1.5).xyxy;
  vec4 s = vec4(xw.xz + xw.yw, yw.xz + yw.yw);
  vec4 o = (c + vec4(xw.yw, yw.yw) / s) / size.xxyy;
  vec4 s0 = textureGrad(t, o.xz, gx, gy), s1 = textureGrad(t, o.yz, gx, gy);
  vec4 s2 = textureGrad(t, o.xw, gx, gy), s3 = textureGrad(t, o.yw, gx, gy);
  float sx = s.x / (s.x + s.y), sy = s.z / (s.z + s.w);
  return mix(mix(s3, s2, sx), mix(s1, s0, sx), sy);
}
vec4 textureSmooth(sampler2D t, vec2 uv) {
  return textureSmoothGrad(t, uv, dFdx(uv), dFdy(uv));
}`;
function smoothSampled(mat) {
  mat.dithering = true;
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${BSPLINE}`)
      .replace("#include <map_fragment>", "#ifdef USE_MAP\n  diffuseColor *= textureSmooth(map, vMapUv);\n#endif");
  };
  mat.customProgramCacheKey = () => "smooth-sampled";
  return mat;
}

// ---- the living hearth
// The painting's own fire is brought to life in the wall's shader, so it stays part of the
// painting: as soft, as dim and as out of focus as the rest of it, with no draw of its own. A small
// mask (textures/room_fire.webp, 128 px, baked from the painting by bake_room_fire.py) says where:
// the flames (R, ramped from the logs to the tips), the embers (G) and the stone, the hearth's step
// and the boards the fire lights (B). In the flames the painting is sampled a little off its place
// by noise rising through them, so tongues lick upwards and the fire sways most at its tips, the
// logs hardly at all, the kettle never; brighter tongues run up through it, and
// a flame's colour follows its heat (yellower as it flares, redder as it sinks). The embers glow
// and fade where they lie; the stone and the floor before the hearth brighten and dim with the
// fire, the light shifting a little from side to side. A few sparks rise from the sides of the
// fire and round the kettle. All of it is noise, never a loop, and follows the frame's time, so a
// frozen review frame (still=1&t=) is the same every time.
// One flicker (hearthFlicker) drives the flames' and the stone's brightness, the glow over the
// hearth and its pool on the floor: whatever the fire lights, it lights together. (The candle on
// the desk keeps its own quicker flicker, main.js: two flames never beat as one.)
// A weak device (createRoom `weak`) keeps the flicker only: the same breathing light, nothing
// licking or rising, no noise in its shader (a cheaper program, ~10 % over the plain wall's).
// Reduced motion: a slow, shallow breath, nothing moving.
const FIRE = { u: 92 / 1536, v: 0, w: 768 / 1536, h: 648 / 704 }; // the painting's rectangle the mask covers (bake_room_fire.py)
const HEARTH_GLSL = /* glsl */ `
#define H_FIRE vec2(${glf(HEARTH_TX.fire[0])}, ${glf(HEARTH_TX.fire[1])})
#define H_K ${glf(HEARTH_TX.k)}
#define H_LANTERN vec2(${glf(HEARTH_TX.lantern[0])}, ${glf(HEARTH_TX.lantern[1])})
#define H_LANTERN_K ${glf(HEARTH_TX.lantern[2])}
uniform sampler2D uFireMask;
uniform vec4 uFireRect;
uniform float uTime;
uniform float uFire;  // the hearth's flicker, about 1 (hearthFlicker)
uniform float uEmber; // a slow breath of the embers, 0..1, when nothing else moves
uniform float uLick;  // 1: the flames move; 0: they only breathe (reduced motion)
uniform vec2 uFireTilt; // the fire's light leaning to one side, per texel from its heart
uniform vec3 uSparks[3]; // where the sparks are (texels) and how bright (hearthSparks)
uniform float uFireOn; // 0 -> 1 as the mask comes in
uniform float uLantern; // the lantern's breath, about 1 (lanternBreath)
${VALUE_NOISE}
// noise that changes where it lies, never drifting (the embers)
float hBreath(vec2 p, float t) {
  float i = floor(t);
  return mix(valueNoise(p + i * 17.31), valueNoise(p + (i + 1.0) * 17.31), smoothstep(0.0, 1.0, t - i));
}
// a flame's colour follows its heat: yellower as it flares, redder as it sinks (k^(1, 1.3, 1.8),
// to within 1 % over the flicker's range)
vec3 hHeat(float k) {
  return k * (1.0 + vec3(0.0, 0.3, 0.8) * (k - 1.0));
}
#ifdef HEARTH_LICK
// where in the painting a flame's texel is taken from, in the earlier painting's texels (xy; s too):
// broad tongues and finer licks rising through the fire at their own pace, mostly from below (the
// flame reaching up); z: how far a tongue reaches here, which also brightens it
vec3 hLick(vec2 s, float t) {
  float a = valueNoise(vec2(s.x / 15.0, s.y / 20.0 - t * 2.2));
  float b = valueNoise(vec2(s.x / 7.0 + 17.0, s.y / 10.0 - t * 4.6));
  float c = valueNoise(vec2(s.x / 18.0 + 41.0, s.y / 15.0 - t * 2.7));
  return vec3((a - 0.5) * 5.0 + (b - 0.5) * 1.6, -(c - 0.4) * 6.5, c);
}
// the sparks, soft as the painting is (sigma ~1.7 of the earlier painting's texels)
vec3 hSparks(vec2 s) {
  float acc = 0.0;
  for (int i = 0; i < 3; i++) {
    vec2 d = (s - uSparks[i].xy) / H_K;
    acc += exp(-dot(d, d) * 0.17) * uSparks[i].z;
  }
  return vec3(1.0, 0.42, 0.12) * acc;
}
#endif`;
// the painting's map, sampled smooth (smoothSampled), its hearth alive
const HEARTH_MAP = /* glsl */ `
#ifdef USE_MAP
  vec2 hUv = vMapUv;
  vec2 hGx = dFdx(hUv), hGy = dFdy(hUv);
  vec2 hTex = vec2(textureSize(map, 0));
  vec2 hS = hUv * hTex; // the painting's texels, y up
  vec3 hM = textureLod(uFireMask, (hUv - uFireRect.xy) / uFireRect.zw, 0.0).rgb * uFireOn;
  float hK = uFire;
  #ifdef HEARTH_LICK
  if (hM.r * uLick > 0.004) {
    vec3 hD = hLick(hS / H_K, uTime);
    hUv += hD.xy * H_K * (hM.r * uLick) / hTex;
    hK += (hD.z - 0.5) * 0.5 * hM.r * uLick;
  }
  #endif
  vec4 hC = textureSmoothGrad(map, hUv, hGx, hGy);
  if (hM.r + hM.g + hM.b > 0.004) {
    float hL = dot(hC.rgb, vec3(0.2126, 0.7152, 0.0722));
    float hFlame = smoothstep(0.03, 0.3, hL) * smoothstep(0.0, 0.25, hM.r);
    float hE = uEmber;
    #ifdef HEARTH_LICK
    if (hM.g * uLick > 0.004) hE = hBreath(hS / (vec2(9.0, 6.0) * H_K), uTime * 0.45);
    #endif
    hC.rgb *= mix(vec3(1.0), hHeat(hK), hFlame);
    hC.rgb *= mix(vec3(1.0), hHeat(1.0 + (uFire - 1.0) * 0.5 + (hE - 0.5) * 0.5), hM.g);
    hC.rgb *= mix(vec3(1.0), hHeat(1.0 + (uFire - 1.0) * 0.9 + dot((hS - H_FIRE) / H_K, uFireTilt)), hM.b);
  }
  #ifdef HEARTH_LICK
  vec2 hF = (hS - H_FIRE) / H_K;
  if (uLick > 0.0 && abs(hF.x) < 95.0 && hF.y > 11.0 && hF.y < 138.0) hC.rgb += hSparks(hS) * uFireOn; // where they fly
  #endif
  // the hearth burnt low is the second light, not the first (spec §6): its flames and embers
  // deeper and dimmer than the candle's, the stone and plaster it lights dimmer round it
  hC.rgb *= mix(vec3(1.0), vec3(0.8, 0.58, 0.42), max(hM.r, hM.g) * uFireOn);
  vec2 hNear = (hS - H_FIRE) / (vec2(250.0, 190.0) * H_K);
  hC.rgb *= 1.0 - 0.38 * exp(-dot(hNear, hNear));
  // the lantern on the bookcase, the third flame: a soft disc and a faint pool on the plaster,
  // nearly still (lanternBreath)
  vec2 hLq = (hS - H_LANTERN) / H_LANTERN_K;
  float hLd = dot(hLq, hLq);
  hC.rgb += uLantern * (vec3(1.0, 0.62, 0.26) * (0.35 * exp(-hLd / 50.0) + 0.05 * exp(-hLd / 900.0)) + vec3(0.5, 0.26, 0.1) * 0.05 * exp(-dot(hLq * vec2(0.8, 1.2), hLq * vec2(0.8, 1.2)) / 9000.0));
  // (the firelit air, the darkest plaster lifted towards warm umber, is in the painting itself:
  // bake_room.py)
  diffuseColor *= hC;
#endif`;
// the wall's material: the painting sampled smooth, its hearth alive (`lick`: the flames move;
// without it, a weak device's wall, they only breathe). Returns the uniforms the chamber drives.
function livingHearth(mat, mask, lick) {
  const uniforms = {
    uFireMask: { value: mask },
    uFireRect: { value: new THREE.Vector4(FIRE.u, FIRE.v, FIRE.w, FIRE.h) },
    uTime: { value: 0 },
    uFire: { value: 1 },
    uEmber: { value: 0.5 },
    uLick: { value: lick ? 1 : 0 },
    uFireTilt: { value: new THREE.Vector2() },
    uSparks: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
    uFireOn: { value: 0 },
    uLantern: { value: 1 },
  };
  mat.dithering = true;
  if (lick) mat.defines = { HEARTH_LICK: "" };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${BSPLINE}\n${HEARTH_GLSL}`)
      .replace("#include <map_fragment>", HEARTH_MAP);
  };
  mat.customProgramCacheKey = () => `living-hearth-${lick ? "lick" : "calm"}`;
  return uniforms;
}
// The mask comes on its own, a few KB, as an image three keeps (so a lost GL context gives it back
// like the rest); until it is in, the wall is the plain painting (an empty mask) and the hearth
// comes alive over a second as it arrives.
function loadFireMask(onLoad) {
  const url = `${import.meta.env.BASE_URL || "/"}assets/book3d/textures/room_fire.webp`;
  new THREE.TextureLoader().load(
    url,
    (t) => {
      t.colorSpace = THREE.NoColorSpace; // data, not colour
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
      onLoad(t);
    },
    undefined,
    () => console.warn("[book] the hearth's mask did not load; the fire stays painted")
  );
  const empty = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  empty.needsUpdate = true;
  return empty;
}
// The hearth's flicker: smooth noise in time at a few rates, about 1 on average, never repeating;
// slower and deeper than the candle's. Reduced motion: a slow, shallow breath.
const hash1 = (i) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function noise1(x) {
  const i = Math.floor(x);
  const f = x - i;
  return hash1(i) + (hash1(i + 1) - hash1(i)) * f * f * (3 - 2 * f);
}
// The lantern's breath: nearly still, slow and on its own period (the candle quick, the hearth
// slow, the lantern almost still: three flames, three rhythms); reduced motion: shallower still
function lanternBreath(t, motion) {
  return motion ? 1 + 0.035 * Math.sin((t * Math.PI * 2) / 7.3) + 0.015 * (noise1(t * 0.21 + 5) - 0.5) : 1 + 0.015 * Math.sin((t * Math.PI * 2) / 11);
}
function hearthFlicker(t, motion) {
  if (!motion) return 1 + 0.06 * (noise1(t * 0.3) - 0.5);
  return 1 + 0.2 * (noise1(t * 1.4) - 0.5) + 0.12 * (noise1(t * 3.6 + 17) - 0.5) + 0.06 * (noise1(t * 8.3 + 41) - 0.5);
}
// The sparks (the wall's shader draws them, uSparks): three slots of uneven length, a spark in most
// (some stay dark: no rhythm to count), each rising from a side of the fire and out round the
// kettle as it fades; one passing behind the kettle is hidden by it. In the painting's texels, y up
// (paths drawn in the earlier painting's, scaled by HEARTH_TX.k).
const smooth01 = (a, b, x) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
function hearthSparks(t, out, on) {
  const { fire: [fx, fy], kettle: [kx, ky, krx, kry], k } = HEARTH_TX;
  for (let i = 0; i < out.length; i++) {
    const ph = t / (2.3 + 0.83 * i) + i * 0.37;
    const n = Math.floor(ph);
    const l = (ph - n) / 0.62; // a spark lives the first 62 % of its slot
    // (no array per spark: this runs every frame)
    const r3 = hash1(n * 73.156 + i * 52.235 + 9);
    if (!on || l >= 1 || r3 < 0.3) {
      out[i].set(0, 0, 0);
      continue;
    }
    const r1 = hash1(n * 12.9898 + i * 78.233);
    const r2 = hash1(n * 39.3468 + i * 11.135 + 5);
    const side = r1 < 0.5 ? -1 : 1;
    const x = fx + k * (side * (30 + r2 * 18 + l * l * 28) + Math.sin(l * 7 + r1 * 6.3) * 3);
    const y = fy + k * (24 + l * (50 + r3 * 50));
    const behind = smooth01(0.85, 1.1, Math.hypot((x - kx) / krx, (y - ky) / kry));
    // brightest once clear of the flames, against the dark brick
    out[i].set(x, y, smooth01(0, 0.2, l) * (1 - l) ** 1.3 * (0.45 + 0.55 * r2) * behind);
  }
}

function softGlow(size = 128) {
  return canvasTex(size, size, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, "rgba(255,190,110,1)");
    r.addColorStop(0.35, "rgba(255,150,70,0.45)");
    r.addColorStop(1, "rgba(255,120,40,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, w, w);
  });
}

// The floor from above, painted as albedo times light (multiplied, so the boards keep their
// grain and seams where the fire lights them, as the painted boards at the foot of the wall do):
// worn oak boards running along the wall, an old indigo rug under the desk, a hearth rug between
// it and the fire, the hearth's light falling off from the foot of the wall (as warm and bright
// there as the painting's own boards, so that floor and wall meet without a seam), only the room's
// dim bounce under and in front of the desk, and darkness at the edges, lifted to the room's dark floor
// (FLOOR_DARK), as the floor round it is: never black. Drawn at ~114 px a unit and
// kept at a quarter of that, then sampled smooth (smoothSampled): as soft and out of focus as the
// painted wall beside it, never the grid of its texels, even where a phone held upright sees it
// many times magnified.
function floorTexture(x0, x1, z0, z1) {
  const W_ = 2048;
  const H_ = Math.round((W_ * (z1 - z0)) / (x1 - x0));
  return softTex(W_, H_, 0.25, (g, w, h) => {
    const rnd = rng(77);
    const k = w / (x1 - x0); // px a unit
    const px = (x) => (x - x0) * k;
    const pz = (z) => (z - z0) * k;
    // ---- albedo: worn oak boards running towards the viewer, each its own brown, grain, knots,
    // seams (drawn along x, turned a quarter onto z)
    g.fillStyle = "#4a2c18";
    g.fillRect(0, 0, w, h);
    const bw = 0.38 * k; // about 10 cm
    g.save();
    g.setTransform(0, 1, -1, 0, w, 0);
    for (let y = 0; y < w; y += bw) {
      let x = -rnd() * 4 * k;
      while (x < h) {
        const len = (2.6 + rnd() * 4.4) * k;
        g.fillStyle = `hsl(${21 + rnd() * 8}, ${44 + rnd() * 14}%, ${31 + rnd() * 11}%)`;
        g.fillRect(x, y, len, bw);
        for (let s = 0; s < 9; s++) {
          g.fillStyle = rnd() < 0.45 ? `rgba(255,214,160,${0.03 + rnd() * 0.05})` : `rgba(30,14,5,${0.06 + rnd() * 0.12})`;
          g.fillRect(x + rnd() * 0.3 * k, y + rnd() * bw, len * (0.5 + rnd() * 0.5), 1 + rnd() * 2.5);
        }
        if (rnd() < 0.3) {
          g.fillStyle = "rgba(34,16,6,0.45)";
          g.beginPath();
          g.ellipse(x + rnd() * len, y + bw * (0.3 + rnd() * 0.4), 0.06 * k, 0.025 * k, 0, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = "rgba(14,6,2,0.7)"; // a butt joint
        g.fillRect(x + len - 1.5, y, 3, bw);
        x += len;
      }
      g.fillStyle = "rgba(12,5,2,0.75)"; // the seam between two boards, and the worn edge beside it
      g.fillRect(0, y - 1.5, h, 3);
      g.fillStyle = "rgba(255,205,150,0.06)";
      g.fillRect(0, y + 1.5, h, 2);
    }
    g.restore();
    // a lozenge on the floor: its centre, its half widths along x and z
    const lozenge = (x, z, a, b, c) => {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(px(x - a), pz(z));
      g.lineTo(px(x), pz(z - b));
      g.lineTo(px(x + a), pz(z));
      g.lineTo(px(x), pz(z + b));
      g.closePath();
      g.fill();
    };
    // ---- the rug under the desk (CHAMBER_DIRECTION.md §3.6): old wool, dark indigo-brown, much
    // quieter than the runner; a few large shapes only: its field dyed in broad uneven bands (one
    // dye lot running into the next), a faded border with one guard line, the ghost of a lozenge in
    // the middle, worn paler where feet go, fringed short ends. Under the hearth rug where they meet.
    const rr = rng(91); // its own: the hearth rug and the boards keep theirs
    const U = { x0: -3.4, x1: 3.4, z0: -2.9, z1: 3.3 };
    const rect = (x0, z0, x1, z1, c) => {
      g.fillStyle = c;
      g.fillRect(px(x0), pz(z0), (x1 - x0) * k, (z1 - z0) * k);
    };
    g.strokeStyle = "rgba(150,128,100,0.5)";
    g.lineWidth = 2;
    for (const x of [U.x0, U.x1]) {
      const s = x < 0 ? -1 : 1;
      for (let z = U.z0 + 0.05; z < U.z1 - 0.03; z += 0.04) {
        g.beginPath();
        g.moveTo(px(x), pz(z));
        g.lineTo(px(x + s * (0.06 + rr() * 0.04)), pz(z + (rr() - 0.5) * 0.03));
        g.stroke();
      }
    }
    rect(U.x0, U.z0, U.x1, U.z1, "#3e3236"); // the border, its madder long since faded
    const B = 0.42; // the border's width
    rect(U.x0 + B - 0.07, U.z0 + B - 0.07, U.x1 - B + 0.07, U.z1 - B + 0.07, "#5a4a3c"); // the guard line
    rect(U.x0 + B, U.z0 + B, U.x1 - B, U.z1 - B, "#2c2732"); // the field
    // the field's dye lots: broad bands across it, a little lighter or browner
    for (let z = U.z0 + B, i = 0; z < U.z1 - B; i++) {
      const d = 0.5 + rr() * 0.9;
      const c = i % 2 ? `rgba(70,58,62,${0.25 + rr() * 0.2})` : `rgba(38,34,48,${0.2 + rr() * 0.2})`;
      rect(U.x0 + B, z, U.x1 - B, Math.min(z + d, U.z1 - B), c);
      z += d;
    }
    lozenge(0, (U.z0 + U.z1) / 2, 1.7, 1.5, "rgba(84,64,56,0.35)"); // the medallion, all but gone
    lozenge(0, (U.z0 + U.z1) / 2, 0.9, 0.8, "rgba(40,34,46,0.45)");
    // worn paler: in front of the desk where the reader's feet go, and at its ends
    for (const [x, z, a, b] of [[0, 2.5, 1.6, 0.6], [-2.6, 0.2, 0.5, 1.2], [2.6, 0.4, 0.5, 1.1]]) {
      g.fillStyle = "rgba(150,130,120,0.09)";
      g.beginPath();
      g.ellipse(px(x), pz(z), a * k, b * k, 0, 0, Math.PI * 2);
      g.fill();
    }
    // ---- the hearth rug: a madder border with an ochre guard line and a running lozenge, a
    // terracotta field with a stepped medallion, fringed short ends, worn paler here and there
    const R = { x: 0.7, z: -3.65, a: 1.9, b: 0.85 };
    const box = (inset, c) => {
      g.fillStyle = c;
      g.fillRect(px(R.x - R.a + inset), pz(R.z - R.b + inset), (2 * (R.a - inset)) * k, (2 * (R.b - inset)) * k);
    };
    g.strokeStyle = "rgba(200,166,118,0.6)";
    g.lineWidth = 2.5;
    for (const sx of [-1, 1]) {
      for (let zz = R.z - R.b + 0.03; zz < R.z + R.b - 0.02; zz += 0.035) {
        g.beginPath();
        g.moveTo(px(R.x + sx * R.a), pz(zz));
        g.lineTo(px(R.x + sx * (R.a + 0.07 + rnd() * 0.03)), pz(zz + (rnd() - 0.5) * 0.02));
        g.stroke();
      }
    }
    box(0, "#6a2418");
    box(0.05, "#5a1d14");
    for (const [z, sgn] of [[R.z - R.b + 0.13, 1], [R.z + R.b - 0.13, 1]]) {
      for (let x = R.x - R.a + 0.2; x < R.x + R.a - 0.15; x += 0.2) lozenge(x, z, 0.06, 0.05 * sgn, "#8a5430");
    }
    for (const x of [R.x - R.a + 0.13, R.x + R.a - 0.13]) {
      for (let z = R.z - R.b + 0.3; z < R.z + R.b - 0.25; z += 0.2) lozenge(x, z, 0.05, 0.06, "#8a5430");
    }
    box(0.24, "#94603a");
    box(0.27, "#7e3420");
    lozenge(R.x, R.z, 0.9, 0.42, "#5e1d13");
    lozenge(R.x, R.z, 0.74, 0.33, "#9a5e36");
    lozenge(R.x, R.z, 0.5, 0.22, "#7a2a18");
    lozenge(R.x, R.z, 0.22, 0.1, "#a87444");
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) lozenge(R.x + sx * (R.a - 0.55), R.z + sz * (R.b - 0.5), 0.26, 0.12, "#6a2416");
    for (let i = 0; i < 14; i++) {
      g.fillStyle = `rgba(214,170,120,${0.05 + rnd() * 0.06})`;
      g.beginPath();
      g.ellipse(px(R.x + (rnd() - 0.5) * 2 * R.a * 0.8), pz(R.z + (rnd() - 0.5) * 2 * R.b * 0.7), (0.1 + rnd() * 0.25) * k, (0.05 + rnd() * 0.12) * k, rnd() * 3, 0, Math.PI * 2);
      g.fill();
    }
    // ---- light, multiplied in: the room's dim bounce everywhere, the fire at the foot of the
    // wall (falling off from the hearth, a warm band along the wall's foot from the lit plaster),
    // the desk's shade under and in front of it, darkness towards the edges
    const L = document.createElement("canvas");
    L.width = w;
    L.height = h;
    const l = L.getContext("2d");
    l.fillStyle = "rgb(50,38,30)";
    l.fillRect(0, 0, w, h);
    l.globalCompositeOperation = "lighter";
    const hx = px(WALL.x0 + HEARTH.u * (WALL.x1 - WALL.x0));
    const fire = l.createRadialGradient(hx, pz(WALL_Z), 0, hx, pz(WALL_Z), 5.4 * k);
    fire.addColorStop(0, "rgba(255,200,140,0.85)");
    fire.addColorStop(0.08, "rgba(255,178,108,0.6)");
    fire.addColorStop(0.24, "rgba(220,124,64,0.26)");
    fire.addColorStop(0.5, "rgba(150,74,36,0.08)");
    fire.addColorStop(1, "rgba(90,44,20,0)");
    l.fillStyle = fire;
    l.fillRect(0, 0, w, h);
    const band = l.createLinearGradient(0, pz(WALL_Z), 0, pz(WALL_Z + 1.5));
    band.addColorStop(0, "rgba(160,92,46,0.3)");
    band.addColorStop(1, "rgba(160,92,46,0)");
    l.fillStyle = band;
    l.fillRect(0, 0, w, h);
    l.globalCompositeOperation = "source-over";
    const shade = (x, z, rw, rd, a) => {
      const gr = l.createRadialGradient(px(x), pz(z), 0, px(x), pz(z), rw * k);
      gr.addColorStop(0, `rgba(6,4,3,${a})`);
      gr.addColorStop(0.55, `rgba(6,4,3,${a * 0.75})`);
      gr.addColorStop(1, "rgba(6,4,3,0)");
      l.save();
      l.translate(px(x), pz(z));
      l.scale(1, rd / rw);
      l.translate(-px(x), -pz(z));
      l.fillStyle = gr;
      l.fillRect(0, 0, w, h);
      l.restore();
    };
    // the fire's light passing low under the desk, and the room's warm bounce on the reader's side
    l.globalCompositeOperation = "lighter";
    const under = l.createRadialGradient(px(0.1), pz(1.1), 0, px(0.1), pz(1.1), 3.4 * k);
    under.addColorStop(0, "rgba(150,96,62,0.42)");
    under.addColorStop(0.6, "rgba(120,74,44,0.2)");
    under.addColorStop(1, "rgba(100,60,34,0)");
    l.fillStyle = under;
    l.fillRect(0, 0, w, h);
    l.globalCompositeOperation = "source-over";
    shade(0, -0.4, 2.7, 1.6, 0.5); // under the desk
    const edge = l.createRadialGradient(px(0.6), pz(-1.6), 3.0 * k, px(0.6), pz(-1.6), 9.6 * k);
    edge.addColorStop(0, "rgba(0,0,0,0)");
    edge.addColorStop(1, "rgba(0,0,0,0.94)");
    l.fillStyle = edge;
    l.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "multiply";
    g.drawImage(L, 0, 0);
    g.globalCompositeOperation = "source-over";
    L.width = L.height = 0;
  }, liftDarks(FLOOR_DARK));
}

// The far wall in plain shapes, laid out as the painting is (prompts/room-wall.txt, the lower
// wall): plaster between oak posts, the stone hearth with its kettle and a stack of logs, a low
// bookcase with a lantern on it, a cloak and a staff in the shadow at the right.
function wallSketch() {
  const asp = (WALL.x1 - WALL.x0) / WALL.h;
  return softTex(384, Math.round(384 / asp), 0.42, (g, w, h) => {
    const rnd = rng(5);
    const U = (u) => u * w;
    const V = (v) => h - v * h; // v up from the painting's bottom edge, as HEARTH
    const arch = (cx, spring, bottom, r) => {
      g.beginPath();
      g.arc(cx, V(spring), r, Math.PI, 0);
      g.lineTo(cx + r, V(bottom));
      g.lineTo(cx - r, V(bottom));
      g.closePath();
      g.fill();
    };
    const base = g.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, "#2a160b");
    base.addColorStop(0.7, "#5a3519");
    base.addColorStop(1, "#4a2a14");
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#1e1008";
    for (const u of [0.04, 0.97]) g.fillRect(U(u) - 8, 0, 16, h);
    g.fillStyle = "#3a2010";
    g.fillRect(0, V(WALL.floor), w, WALL.floor * h); // the floor strip
    // the hearth: a stone arch, a dark round mouth, the fire, the kettle; logs stacked at its left
    const [hx, hy] = [U(HEARTH.u), V(HEARTH.v)];
    const fr = (0.413 - 0.192) * 0.5 * w; // the mouth's half width
    g.fillStyle = "#5c4a3a";
    arch(hx, 0.45, WALL.floor, fr * 1.6);
    g.fillStyle = "#140a05";
    arch(hx, 0.45, 0.236, fr);
    const fire = g.createRadialGradient(hx, hy, 0, hx, hy, fr);
    fire.addColorStop(0, "rgba(255,150,70,0.9)");
    fire.addColorStop(0.3, "rgba(210,96,32,0.7)");
    fire.addColorStop(1, "rgba(200,72,15,0)");
    g.fillStyle = fire;
    g.fillRect(hx - fr, hy - fr, 2 * fr, 2 * fr);
    g.fillStyle = "#24140c";
    g.beginPath();
    g.ellipse(hx, V(0.474), 0.051 * w, 0.075 * h, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#3a2414";
    for (let k = 0; k < 4; k++) g.fillRect(U(0.03) + (k % 2) * 8, V(WALL.floor) - 10 - k * 10, U(0.1), 9);
    // the low bookcase with its books, the lantern on top
    const [b0, b1, bt] = [U(0.485), U(0.837), V(0.749)];
    g.fillStyle = "#24140a";
    g.fillRect(b0, bt, b1 - b0, V(WALL.floor) - bt);
    for (const s of [0.24, 0.5]) {
      let x = b0 + 6;
      while (x < b1 - 10) {
        const bw = 4 + rnd() * 6;
        const bh = (0.13 + rnd() * 0.08) * h;
        g.fillStyle = ["#5a2a1c", "#3e4a2c", "#6a4a24", "#4a2a20", "#7a5a30"][Math.floor(rnd() * 5)];
        g.fillRect(x, V(s) - bh, bw, bh);
        x += bw + 1;
      }
    }
    g.fillStyle = "#c08a3a";
    g.fillRect(U(0.618) - 5, bt - 18, 10, 18); // the lantern
    // the cloak on its peg and the staff, half lost in the dark
    g.fillStyle = "#3a1410";
    g.fillRect(U(0.85), V(0.9), U(0.08), h * 0.7);
    g.fillStyle = "#2a180c";
    g.fillRect(U(0.94), V(0.85), 4, h * 0.67);
    // the fire's warmth on the plaster, and the dark at the edges
    const warm = g.createRadialGradient(hx, hy, 0, hx, hy, w * 0.3);
    warm.addColorStop(0, "rgba(255,150,70,0.22)");
    warm.addColorStop(1, "rgba(255,150,70,0)");
    g.globalCompositeOperation = "lighter";
    g.fillStyle = warm;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "source-over";
    const v = g.createRadialGradient(w * 0.4, h * 0.7, h * 0.4, w * 0.4, h * 0.7, w * 0.62);
    v.addColorStop(0, "rgba(11,6,4,0)");
    v.addColorStop(1, "rgba(11,6,4,0.9)");
    g.fillStyle = v;
    g.fillRect(0, 0, w, h);
  });
}

function makeChamber(tex, weak, renderer, scene) {
  const group = new THREE.Group();
  const basic = (map) => new THREE.MeshBasicMaterial({ map, color: new THREE.Color(ROOM.dim, ROOM.dim, ROOM.dim), fog: false });
  const flat = (map) => smoothSampled(basic(map));
  // the floor, from the wall to well in front of the desk
  const [fx0, fx1, fz0, fz1] = [-7, 11, WALL_Z, 4.6];
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(fx1 - fx0, fz1 - fz0), flat(floorTexture(fx0, fx1, fz0, fz1)));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((fx0 + fx1) / 2, FLOOR, (fz0 + fz1) / 2);
  const wallTex = tex.chamberWall || wallSketch();
  wallTex.colorSpace = THREE.SRGBColorSpace;
  // the painting's hearth comes alive (see "the living hearth"); the sketch keeps its drawn fire
  const wallMat = basic(wallTex);
  const fire = { at: null, early: false, updated: false };
  const hearth = tex.chamberWall
    ? livingHearth(
        wallMat,
        loadFireMask((mask) => {
          hearth.uFireMask.value.dispose();
          hearth.uFireMask.value = mask;
          fire.at = performance.now();
          fire.early = !fire.updated; // in before the first frame: alive from it
        }),
        !weak
      )
    : null;
  if (!hearth) smoothSampled(wallMat);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(WALL.x1 - WALL.x0, WALL.h), wallMat);
  wall.position.set((WALL.x0 + WALL.x1) / 2, FLOOR + WALL.lift + (0.5 - WALL.floor) * WALL.h, WALL_Z);
  // the fire: its glow on the wall and its pool on the floor, both additive
  const glowTex = softGlow();
  const glowMat = (o) => new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const hx = WALL.x0 + HEARTH.u * (WALL.x1 - WALL.x0);
  // the painting carries its own fire; the glow over it only breathes with it
  const fireGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), glowMat(tex.chamberWall ? 0.1 : 0.16));
  fireGlow.position.set(hx, FLOOR + WALL.lift + (HEARTH.v - WALL.floor) * WALL.h, WALL_Z + 0.03);
  const firePool = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.2), glowMat(0.12));
  firePool.rotation.x = -Math.PI / 2;
  firePool.position.set(hx, FLOOR + 0.01, WALL_Z + 1.1);
  // the fire's long soft reflection in the worn boards before the hearth, drawn out towards the
  // viewer as a light on a dull floor is, breathing with the fire
  const fireStreak = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 5.6), glowMat(0.085));
  fireStreak.material.color.setRGB(1, 0.72, 0.5);
  fireStreak.rotation.x = -Math.PI / 2;
  fireStreak.position.set(hx, FLOOR + 0.012, WALL_Z + 3.0);
  const footH = WALL.lift + 0.12;
  const footTex = canvasTex(4, 64, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "rgba(10,5,2,0)");
    gr.addColorStop(0.12 / footH, "rgba(10,5,2,0.42)"); // the painted floor's far line
    gr.addColorStop(1, "rgba(10,5,2,0.78)");
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
  const foot = new THREE.Mesh(
    new THREE.PlaneGeometry(WALL.x1 - WALL.x0, footH),
    new THREE.MeshBasicMaterial({ map: footTex, transparent: true, depthWrite: false, fog: false })
  );
  foot.position.set((WALL.x0 + WALL.x1) / 2, FLOOR + footH / 2 - 0.02, WALL_Z + 0.015);
  group.add(floor, wall, foot, fireGlow, firePool, fireStreak);
  const mats = [floor.material, wall.material];
  // The room all round the desk: the hearth's bay is one of its walls (chamberRoom.js). Built once
  // the book is ready (surround, main.js), its code a chunk of its own off the critical path; until
  // then the clear colour shows round the painting as it always did, and the room fades in from it
  // as it comes, its programs built first (no stall in the frame it first shows).
  const wy0 = FLOOR + WALL.lift - WALL.floor * WALL.h; // the painting's bottom edge
  const [lx, ly] = HEARTH_TX.lantern;
  const at = {
    floor: FLOOR,
    floorDark: FLOOR_DARK,
    wallZ: WALL_Z,
    wall: { x0: WALL.x0, x1: WALL.x1, y0: wy0, y1: wy0 + WALL.h, y2: wy0 + (WALL.h * 1024) / 704 }, // (its upper part: the painting's own 1024 rows, bake_room.py)
    fire: new THREE.Vector3(hx, fireGlow.position.y, WALL_Z),
    lantern: new THREE.Vector3(WALL.x0 + (lx / 1536) * (WALL.x1 - WALL.x0), wy0 + (ly / 704) * WALL.h, WALL_Z),
    flame: new THREE.Vector3(CANDLE.x, FLAME_Y, CANDLE.z),
    desk: { x: DESK_TOP.x, z0: DESK_TOP.z0, z1: DESK_TOP.z1 },
  };
  let around = null;
  let asked = false;
  let painting = null; // paint's base, when it came first
  function surround(camera) {
    if (asked) return;
    asked = true;
    import("./chamberRoom.js")
      .then(({ makeChamberRoom }) => {
        const r = makeChamberRoom({ at, smooth: BSPLINE, weak: weak || !tex.chamberWall, renderer });
        return renderer.compileAsync(r.group, camera, scene).then(() => r);
      })
      .then((r) => {
        around = r;
        group.add(r.group);
        mats.push(...r.mats);
        r.arrive();
        if (painting) r.paint(painting);
      })
      .catch(() => console.warn("[book] the room round the desk did not load; the hearth's wall stands alone"));
  }
  const base = { glow: fireGlow.material.opacity, pool: firePool.material.opacity, streak: fireStreak.material.opacity };
  // t: seconds (frozen for review: still=1&t=); light: the room's share of the candle coming up
  // (the intro), 0..1; motion: false with reduced motion
  function update(t, light = 1, motion = true) {
    const f = hearthFlicker(t, motion);
    const breath = lanternBreath(t, motion);
    const k = ROOM.dim * (0.45 + 0.55 * light);
    for (const m of mats) m.color.setScalar(k);
    fireGlow.material.opacity = base.glow * f * light;
    firePool.material.opacity = base.pool * f * light;
    fireStreak.material.opacity = base.streak * f * light;
    // the flames on the room's walls: still with reduced motion
    around?.update(motion ? f : 1, motion ? breath : 1);
    if (hearth) {
      fire.updated = true;
      hearth.uTime.value = t;
      hearth.uFire.value = f;
      hearth.uLantern.value = breath * light;
      hearth.uEmber.value = noise1(t * (motion ? 0.45 : 0.15) + 7);
      hearth.uLick.value = motion && !weak ? 1 : 0;
      // the light on the stone leans as the fire does: ~±3 % across the hearth
      hearth.uFireTilt.value.set(motion ? (noise1(t * 0.9 + 3) - 0.5) * 0.0004 : 0, motion ? (f - 1) * 0.0002 : 0);
      hearthSparks(t, hearth.uSparks.value, motion && !weak);
      hearth.uFireOn.value = fire.at === null ? 0 : fire.early ? 1 : Math.min(1, (performance.now() - fire.at) / 1200);
    }
  }
  // surround(camera): the room all round, once the book is ready; paint(base): its paintings, once
  // the book lies open (never on a weak device or with Save-Data: main.js); candle(c): the candle's
  // flicker, for its faint answer on the left wall; cull(camera): just before each render, the room
  // left out where the desk fills the frame
  return {
    group,
    update,
    painted: Boolean(tex.chamberWall),
    surround,
    paint: (base) => (around ? around.paint(base) : (painting = base)),
    candle: (c) => around?.candle(c),
    cull: (camera) => around?.cull(camera),
  };
}

// ---------- the props with real geometry (CC0 models, public/assets/book3d/models) ----------
// Fetched once the desk's own textures are in (they come first on a slow line), with the glTF
// loader split off into a chunk of its own; the book does not wait for them long (main.js), and
// any that come later take their place on the desk as they arrive (createRoom place, main.js placeLate).
const PROPS = ["apple", "goblet", "brass_pot", "brass_vase", "chest"];
const gltfLoader = () => import("three/examples/jsm/loaders/GLTFLoader.js").then(({ GLTFLoader }) => new GLTFLoader());
// look=made (review, main.js): the props made in Blender (prototypes/book/blender/props), the candle
// among them; one file each, so no second wave
// (each of these is modelled in the frame of the built group it stands in for)
const MADE_SMALL = ["letter", "sealing", "key", "quill", "lavender"];
const MADE_PROPS = ["chest", "goblet", "apple", "brass_vase", "brass_pot", "candle", ...MADE_SMALL];
export function loadMadeProps(base) {
  const loader = Promise.all([gltfLoader(), import("three/examples/jsm/libs/meshopt_decoder.module.js")]).then(([l, { MeshoptDecoder }]) => l.setMeshoptDecoder(MeshoptDecoder));
  const load = async (name) => {
    const { scene } = await (await loader).loadAsync(`${base}assets/book3d/made/props/${name}.glb`);
    scene.userData.made = true;
    return scene;
  };
  const get = (name) => load(name).catch((e) => (console.error(`[book] made ${name}`, e), null));
  const props = Object.fromEntries(MADE_PROPS.map((name) => [name, get(name)]));
  // the vase brings its lavender (placeProp)
  const bunch = get("lavender_vase");
  props.brass_vase = props.brass_vase.then(async (vase) => (vase && (vase.userData.bunch = await bunch), vase));
  return props;
}
export function loadProps(base) {
  const loader = gltfLoader();
  return Object.fromEntries(
    PROPS.map((name) => [name, loader.then((l) => l.loadAsync(`${base}assets/book3d/models/${name}.glb`)).then((g) => g.scene).catch(() => null)])
  );
}
// The props in full detail (prototypes/book/tools/props_hd.sh: full meshes, 1K textures, meshopt),
// a second wave the caller starts once the book lies open; the brass pot has none (its light file
// is all it needs). Resolves each one as it comes. Nothing is fetched unless the decoder (WebAssembly,
// see the CSP in vite.config.js) starts; one that fails is said in the console, the light one stays.
const PROPS_HD = ["chest", "brass_vase", "goblet", "apple"];
export function loadPropsHD(base, each) {
  const loader = Promise.all([gltfLoader(), import("three/examples/jsm/libs/meshopt_decoder.module.js")]).then(([l, { MeshoptDecoder }]) =>
    MeshoptDecoder.ready.then(() => l.setMeshoptDecoder(MeshoptDecoder))
  );
  // one after another, the biggest first: they never crowd a page's pictures off the line
  return PROPS_HD.reduce(
    (prev, name) =>
      prev.then(() =>
        loader
          .then((l) => l.loadAsync(`${base}assets/book3d/models/hd/${name}.glb`))
          .then((g) => each(name, g.scene))
          .catch((e) => console.warn(`[book] the ${name} in full detail did not come`, e))
      ),
    Promise.resolve()
  );
}

// A russet orchard apple (spec §4), not a uniform saturated red: red streaked over yellow, stem to
// calyx, the blush on one side, a little russet round the stem; a soft broad highlight. The
// streaks follow the apple's own axis (its geometry's box), so they suit either file.
function russet(obj) {
  obj.traverse((o) => {
    const m = o.isMesh && o.material;
    if (!m?.map) return;
    o.geometry.computeBoundingBox();
    const c = o.geometry.boundingBox.getCenter(new THREE.Vector3());
    const sz = o.geometry.boundingBox.getSize(new THREE.Vector3());
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uAppleC = { value: c };
      sh.uniforms.uAppleS = { value: sz };
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nuniform vec3 uAppleC;\nuniform vec3 uAppleS;\nvarying vec3 vApple;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvApple = (position - uAppleC) / uAppleS;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vApple;")
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          {
            float ang = atan(vApple.z, vApple.x);
            // fine streaks of uneven width and spacing (two rhythms beating), only where the blush
            // gives way to the yellow, never a regular stripe
            float st = sin(ang * 31.0 + 2.6 * sin(ang * 5.0 + vApple.y * 4.0)) * 0.6 + sin(ang * 47.0 + 1.9 * sin(ang * 3.0 + 1.3)) * 0.4;
            float blush = 0.5 + 0.5 * cos(ang - 4.0);
            float edge = 1.0 - abs(blush - 0.4) * 2.2;
            float rxz = length(vApple.xz);
            float pole = smoothstep(0.1, 0.3, rxz); // round the stem and the calyx the sides meet
            float red = mix(0.6, smoothstep(0.28, 0.5, blush + 0.12 * vApple.y + st * 0.16 * max(edge, 0.0) * pole), pole);
            float L = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
            vec3 yellow = min(vec3(0.56, 0.4, 0.07) * mix(1.0, L / 0.1, 0.45), vec3(0.85));
            vec3 own = diffuseColor.rgb;
            diffuseColor.rgb = mix(yellow, own * vec3(0.92, 1.0, 1.0), red);
            float rus = smoothstep(0.3, 0.5, vApple.y) * smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(ang * 9.0 + vApple.y * 40.0));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.26, 0.15, 0.05) * (L / 0.1 * 0.5 + 0.5), rus * 0.55);
            diffuseColor.rgb = mix(diffuseColor.rgb, own, (1.0 - smoothstep(0.03, 0.07, rxz)) * smoothstep(0.3, 0.42, vApple.y)); // the stem
          }`
        )
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = max(roughnessFactor, 0.46);");
    };
    m.customProgramCacheKey = () => "russet";
    m.needsUpdate = true;
  });
}

// The scanned brass a little yellower (as brassMaterial), so it reads gold-brown in the candle's
// orange light, not copper (spec §4: #a8752e to #e0b060)
function goldBrown(obj) {
  const seen = new Set(); // (a material two meshes share is tinted once)
  obj.traverse((o) => {
    const m = o.isMesh && o.material;
    if (m?.color && !seen.has(m)) m.color.multiply(new THREE.Color(1.0, 1.08, 0.8));
    if (m) seen.add(m);
  });
}

// The goblet's bowl inside: dark, worn brass (it saw the room's bright panel as a pale khaki
// paint). A surface whose normal points to the cup's axis, above the stem, takes half the colour,
// a duller finish and a third of the room's light: one soft gleam at most.
function darkBowl(obj) {
  const seen = new Set();
  obj.traverse((o) => {
    const m = o.isMesh && o.material;
    if (!m || seen.has(m) || !m.isMeshStandardMaterial) return;
    seen.add(m);
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox;
    const f = (v) => v.toFixed(5);
    const h = b.max.y - b.min.y;
    const [cx, cz, y0, y1, r0, r1] = [(b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, b.min.y + 0.28 * h, b.min.y + 0.34 * h, b.max.y - 0.06 * h, b.max.y - 0.02 * h].map(f);
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vBowlP;\nvarying vec3 vBowlN;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBowlP = position;\nvBowlN = normal;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vBowlP;\nvarying vec3 vBowlN;")
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          vec2 bowlR = vBowlP.xz - vec2(${cx}, ${cz});
          // its walls (facing the axis) and its floor (facing up, below the rim)
          float bowlUp = smoothstep(0.6, 0.9, normalize(vBowlN).y) * (1.0 - smoothstep(${r0}, ${r1}, vBowlP.y));
          float bowl = max(1.0 - smoothstep(-0.35, 0.1, dot(normalize(vBowlN.xz + 1e-5), bowlR / (length(bowlR) + 1e-5))), bowlUp) * smoothstep(${y0}, ${y1}, vBowlP.y);
          diffuseColor.rgb *= mix(1.0, 0.42, bowl);`
        )
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, max(roughnessFactor, 0.48), bowl);")
        .replace("#include <aomap_fragment>", "#include <aomap_fragment>\nreflectedLight.indirectSpecular *= mix(1.0, 0.22, bowl);\nreflectedLight.directSpecular *= mix(1.0, 0.45, bowl);\nreflectedLight.indirectDiffuse *= mix(1.0, 0.4, bowl);");
    };
    m.customProgramCacheKey = () => `bowl-${cx}-${cz}-${y0}-${y1}-${r0}`;
  });
}

// Poses one prop where it belongs on the desk (its scale from its size, so the light file and the
// full one land alike), its metals mirroring the room; returns its height.
function poseProp(name, obj, env) {
  const made = import.meta.env.DEV && obj.userData.made; // its own colours, no tint
  if (!made && (name === "goblet" || name.startsWith("brass"))) goldBrown(obj);
  const fit = (size, pos, rotY = 0, byHeight = false) => {
    obj.rotation.set(0, 0, 0);
    obj.scale.setScalar(1);
    obj.position.set(0, 0, 0);
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    const s = size / (byHeight ? box.max.y - box.min.y : Math.max(box.max.x - box.min.x, box.max.z - box.min.z));
    obj.scale.setScalar(s);
    obj.position.set(pos.x, -box.min.y * s, pos.z);
    obj.rotation.y = rotY;
    obj.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = true;
        if (o.material) o.material.envMapIntensity = 1.1;
      }
    });
    mirrorRoom(obj, env);
    return (box.max.y - box.min.y) * s;
  };
  if (name === "apple") {
    // 6 cm, an orchard apple, resting tilted on its shoulder by the goblet and the chest
    fit(0.2, new THREE.Vector3(1.66, 0, -0.6), 0.8);
    obj.rotation.x = 0.26;
    obj.updateMatrixWorld(true);
    const box = made ? new THREE.Box3().setFromObject(obj, true) : new THREE.Box3().setFromObject(obj);
    obj.position.y -= box.min.y + 0.0015;
    if (!made) russet(obj);
    return box.max.y - box.min.y;
  }
  if (name === "goblet") {
    if (import.meta.env.DEV && made) obj.traverse(o => {
      if (o.isMesh) o.material.color.setRGB(1.17, 1.055, .92);
    });
    if (!made) darkBowl(obj);
    return fit(0.19, new THREE.Vector3(1.5, 0, -0.78)); // 5 cm across the bowl, a real cup
  }
  if (name === "brass_pot") return fit(0.26, new THREE.Vector3(-1.66, 0, -0.18), 0.4);
  if (name === "chest") return fit(0.56, new THREE.Vector3(DESK.chest.x, 0, DESK.chest.z), DESK.chest.rot);
  if (name === "brass_vase") return fit(0.36, new THREE.Vector3(-0.62, 0, -1.3), 0, true);
  return 0;
}

// Sets one prop on the desk (poseProp); returns the objects to add to the scene (the vase brings
// its lavender), or null. Each casts its own shadow from the flame (`shadows`, see "shadows that
// radiate from the flame"), not the key's: a contact core round where it touches the desk, a tail
// away from the candle.
function placeProp(name, obj, env, deskShadows) {
  if (!obj) return null;
  const h = poseProp(name, obj, env);
  // its shadow, from where it actually touches the desk, turned as it is (`shape`: the core and
  // tail, see makeShadows)
  const shade = (shape, round = true) => {
    const rotY = obj.rotation.y;
    const fp = contactFootprint(obj, rotY);
    if (!fp) return;
    const r = Math.max(fp.hx, fp.hz);
    // the body is wider than its foot (a vase's belly, a goblet's bowl): its tail is as wide
    const box = new THREE.Box3().setFromObject(obj);
    const wide = Math.max(0, Math.min(box.max.x - box.min.x, box.max.z - box.min.z) / 2 - (round ? r : Math.min(fp.hx, fp.hz)));
    deskShadows.add({ ...fp, ...(round ? { hx: r, hz: r, r } : { r: 0.012 }), rot: rotY, h, wide, ...shape });
  };
  const out = [obj];
  if (name === "apple") {
    // a sphere touches at a point: its shadow is the overhang's, darkest at the touch
    deskShadows.add({ x: obj.position.x, z: obj.position.z, hx: 0.075, hz: 0.075, h, near: 0.02, far: 0.03, core: 0.82 });
  } else if (name === "goblet") shade({ near: 0.012, far: 0.015 });
  else if (name === "brass_pot") shade({ near: 0.012, far: 0.018, surface: "cloth" });
  else if (name === "chest") shade({ near: 0.012, far: 0.03 }, false);
  else if (name === "brass_vase") {
    shade({ near: 0.012, far: 0.018 });
    const { x, z } = obj.position;
    const bunch = (import.meta.env.DEV && obj.userData.bunch) || makeLavender({ stems: 30, len: 0.55, seed: 44, lying: false, spread: 0.62, droop: 0.5 });
    bunch.position.set(x, 0.36 - 0.55 * 0.42 + 0.02, z);
    shadows(bunch, false);
    out.push(bunch, fallenBuds(10, x, z, 0.12, 52, 0.05));
  }
  return out;
}

// metals mirror the room explicitly (the scene-wide environment is kept dim for paper and wood)
function mirrorRoom(root, env) {
  root.traverse((o) => {
    const m = o.material;
    if (o.isMesh && m?.isMeshStandardMaterial && !m.envMap && (m.metalness > 0.5 || m.metalnessMap)) {
      m.envMap = env;
      // ORM-mapped leather is mostly dielectric: keep its grazing reflections modest
      m.envMapIntensity = m.userData.envBoost ?? (m.metalnessMap ? 0.6 : 0.9);
      m.needsUpdate = true;
    }
  });
}

// ---------- assembly ----------
// Built before the props are in (loadProps, started by the caller): place(name, obj) sets each on
// the desk as it comes (the caller compiles its materials first, so it never stalls a frame).
// `shadowSize`: the candle's shadow map (smaller on a weak GPU, main.js). `weak`: a weak device
// (main.js): the hearth only breathes, nothing in it moves (see "the living hearth"), the desk has
// no micro-grain or flecks, the shadows' tails take fewer steps.
export function createRoom({ renderer, scene, tex, parchmentImg, shadowSize = 2048, weak = false }) {
  const { plain: env, pages: propEnv } = makeEnvironment(renderer);
  scene.environment = env;
  scene.environmentIntensity = 0.32;
  scene.background = new THREE.Color(0x0b0604);

  // desk: four waxed oak boards with a rounded front edge that catches the light (see "the desk top")
  const wood = tex.wood;
  for (const t of [wood.map, wood.normal]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
  }
  const deskTop = deskMaterial(wood, weak);
  const desk = new THREE.Mesh(new RoundedBoxGeometry(4.6, 0.14, 3.3, 3, 0.025), deskTop.mat); // (DESK_TOP; the room's cull counts on the 0.025)
  desk.position.set(0, -0.07, -0.12);
  desk.receiveShadow = true;
  desk.renderOrder = 1; // after the book and the props: the wood they cover is never shaded
  scene.add(desk);
  scene.add(makeDeskBase(wood, env, tex, DESK_TOP));

  // the room behind the desk (see "the chamber")
  const chamber = makeChamber(tex, weak, renderer, scene);
  scene.add(chamber.group);

  // lights: candle key (shadows), candle glow (falloff), warm fill, a breath of moonlight
  const key = new THREE.DirectionalLight(0xffcb94, 1.9);
  key.position.set(CANDLE.x + 0.15, 1.6, CANDLE.z + 0.2);
  key.target.position.set(0.15, 0, 0.1);
  key.castShadow = true;
  key.shadow.mapSize.set(shadowSize, shadowSize);
  key.shadow.camera.left = -2.4;
  key.shadow.camera.right = 2.4;
  key.shadow.camera.top = 1.9;
  key.shadow.camera.bottom = -1.9;
  key.shadow.camera.near = 0.2;
  key.shadow.camera.far = 5;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.01;
  key.shadow.radius = (5 * shadowSize) / 2048; // the same softness on the desk at any map size
  scene.add(key, key.target);
  // the candle's warm pool: placed above the flame so the brass dish right under it does not burn out
  const glow = new THREE.PointLight(0xff9a4c, 4.6, 0, 2);
  glow.position.set(CANDLE.x + 0.12, 0.95, CANDLE.z + 0.12);
  scene.add(glow);
  const fill = new THREE.HemisphereLight(0xffe0b8, 0x2a170c, 0.72);
  scene.add(fill);
  const moon = new THREE.DirectionalLight(0x9fb4e0, 0.24);
  moon.position.set(2.5, 2.4, -3.0);
  scene.add(moon);

  const candle = makeCandle(propEnv, tex);
  scene.add(candle.group, candle.flame, candle.halo, candle.core, candle.pool);
  scene.add(makeWaxDrops());

  const runner = makeRunner(tex);
  runner.position.set(-0.1, 0, 0.02);
  runner.rotation.y = 0.025;
  scene.add(runner);

  // the inkwell stands beside the book's right board, well below the corner controls; the quill
  // stands in it leaning back towards the candle and in over the board's edge, so from the
  // reading camera it rises along the margin (perspective pushes tall things outwards at the
  // frame's edge, the inward lean holds it in view) and from the intro camera it is a clear
  // silhouette against the dark room. The front cover swings up over it in the intro: its
  // fore-edge sweeps a half cylinder of radius ~1.07 round the spine (1.09 at the clasp), so the
  // feather leans back towards the head more than in over the board, and turns its vane a little
  // about the shaft, keeping every barb ~2.5 cm (0.027) outside that sweep
  const inkwell = makeInkwell(propEnv, tex);
  const WELL = new THREE.Vector3(1.18, 0.0025, 0.2); // on the runner
  inkwell.position.copy(WELL);
  scene.add(inkwell);
  const quill = makeQuill(tex, 0.72);
  placeQuill(quill, WELL, { lean: 0.32, azimuth: Math.PI * 0.7, roll: 0.3, rimY: 0.113 + WELL.y });
  scene.add(quill);

  const key3 = makeKey();
  key3.position.set(-1.24, 0.0025, 0.05);
  key3.rotation.y = -1.25;
  scene.add(key3);

  const letter = makeLetter(parchmentImg);
  letter.position.set(1.33, 0, 0.84);
  letter.rotation.y = -0.38;
  scene.add(letter);

  // dried lavender along the left edge of the book, heads towards the candle
  const lavender = makeLavender({ len: 0.46, spread: 0.48, bent: [6, 23] });
  lavender.add(fallenBuds(12, 0.37, 0, 0.1, 61, 0.045, 0.0032)); // (its heads lie on the runner)
  if (import.meta.env.DEV) lavender.children.at(-1).userData.stays = true;
  lavender.position.set(-1.2, 0, 0.62);
  lavender.rotation.y = Math.PI / 2 + 0.12;
  scene.add(lavender);

  // every object's own shadow from the flame (see "shadows that radiate from the flame"); widths
  // and darkness as docs/pilot/DESK_ART_DIRECTION.md §4 and §5 give them
  const deskShadows = makeShadows(weak);
  scene.add(deskShadows.mesh);
  const shade = (spec, at = new THREE.Vector3(), turn = 0) => {
    // a footprint given in an object's own frame (at its place, turned as it is)
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    return deskShadows.add({ ...spec, x: at.x + spec.x * c + spec.z * s, z: at.z - spec.x * s + spec.z * c, rot: turn + (spec.rot ?? 0) });
  };
  // the dish: a dark ring hugging it (the flame is above its own dish), no tail; the finger ring
  // hovering over the wood
  shade({ x: 0, z: 0, hx: 0.148, hz: 0.148, near: 0.018, far: 0.02, core: 0.82 }, CANDLE);
  shade({ x: DISH + 0.025, z: 0, hx: 0.05, hz: 0.05, near: 0.012, far: 0.014, core: 0.32 }, CANDLE, candle.group.rotation.y);
  // the runner: a soft line along both long edges and under the fringe
  const hemShade = deskShadows.add({ x: runner.position.x, z: runner.position.z, hx: 1.85 + 0.06, hz: 0.31, r: 0.004, rot: runner.rotation.y, near: 0.014, far: 0.014, core: 0.5 });
  // the inkwell on the cloth, and two drops of its ink soaked into the weave beside it (§3 mark 7)
  const inkShade = shade({ x: 0, z: 0, hx: 0.098, hz: 0.098, h: 0.115, near: 0.012, far: 0.015, surface: "cloth" }, WELL);
  deskShadows.add({ x: 1.27, z: 0.27, hx: 0.0025, hz: 0.0025, near: 0.0035, far: 0.0035, core: 0.8, surface: "cloth" });
  deskShadows.add({ x: 1.1, z: 0.285, hx: 0.002, hz: 0.002, near: 0.003, far: 0.003, core: 0.75, surface: "cloth" });
  // the key lies in the cloth: its bow, its shank, its bit
  shade({ x: -0.002, z: 0, hx: 0.036, hz: 0.036, h: 0.011, near: 0.006, far: 0.006, surface: "cloth" }, key3.position, key3.rotation.y);
  shade({ x: 0.12, z: 0, hx: 0.09, hz: 0.008, r: 0.006, h: 0.011, near: 0.006, far: 0.006, surface: "cloth" }, key3.position, key3.rotation.y);
  shade({ x: 0.185, z: 0.025, hx: 0.019, hz: 0.019, r: 0.003, h: 0.011, near: 0.006, far: 0.006, surface: "cloth" }, key3.position, key3.rotation.y);
  // the letter: tight under its flat middle, wider under the lifted flaps
  shade({ x: 0, z: 0, hx: 0.3, hz: 0.225, r: 0.006, h: 0.02, near: 0.01, far: 0.012, flap: 0.02, core: 0.75 }, letter.position, letter.rotation.y);
  // the sealing wax and the seal: in front of the book on its right, where every opening frame
  // shows them (tablet either way, phone), clear of the cover's sweep and of every control
  // (at its real size, 2.4x its model: a 9 cm stick, a seal with a 2 cm face, by the 6 cm apple)
  const SEAL_K = 2.4;
  const sealing = makeSealingSet(propEnv, tex);
  sealing.position.set(0.6, 0, 1.2);
  sealing.scale.setScalar(SEAL_K);
  scene.add(sealing);
  const sk = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === "rot" ? v : v * SEAL_K]));
  shade(sk({ x: 0, z: 0, hx: 0.0066, hz: 0.068, r: 0.005, h: 0.011, near: 0.006, far: 0.008, rot: STICK_ROT }), sealing.position);
  shade(sk({ x: 0.07, z: -0.098, hx: 0.011, hz: 0.03, r: 0.008, h: 0.024, near: 0.008, far: 0.01, rot: -0.33 }), sealing.position);
  // the lavender: along its stems (on the wood), and a soft one under the heads (on the runner)
  shade({ x: 0.2, z: 0, hx: 0.21, hz: 0.014, h: 0.03, near: 0.008, far: 0.01, core: 0.6 }, lavender.position, lavender.rotation.y);
  shade({ x: 0.34, z: 0, hx: 0.05, hz: 0.03, r: 0.03, h: 0.035, near: 0.02, far: 0.02, core: 0.45, surface: "cloth" }, lavender.position, lavender.rotation.y);
  // the book sits: a crease round it, tight on the candle's side, wider away from it, on the wood
  // (under the ribbons lying there) and, where its ends cross the runner, on the cloth; its left
  // half only while the front board lies on the desk (bookLies)
  const woodShade = deskShadows.add({ x: 0.495, z: 0, hx: 0.575, hz: 0.75, r: 0.012, near: 0.012, far: 0.045, core: 0.75 });
  const clothShade = deskShadows.add({ x: 1.065, z: 0.02, hx: 0.005, hz: 0.33, r: 0.002, near: 0.04, far: 0.04, core: 0.75, surface: "cloth" });
  const bookLeft = [
    { x: -0.535, z: 0, hx: 0.535, hz: 0.75, r: 0.012, near: 0.012, far: 0.045, core: 0.75 },
    { x: -1.065, z: 0.02, hx: 0.005, hz: 0.33, r: 0.002, near: 0.012, far: 0.012, core: 0.75, surface: "cloth" },
  ];
  const bookLeftAt = bookLeft.map((b) => deskShadows.add(b));

  const placed = {}; // the props on the desk, by name (each comes with place, below)
  mirrorRoom(key3, propEnv);
  mirrorRoom(scene, env);

  const dust = makeDust();
  scene.add(dust.points);

  const room = { env, propEnv, desk, key, glow, fill, moon, candle, dust, chamber, flamePos: new THREE.Vector3(CANDLE.x, FLAME_Y, CANDLE.z) };
  if (import.meta.env.DEV) {
    room.workshop = { runner, inkwell, deskShadows, bookLeft, hemShade, inkShade, woodShade, clothShade, rng };
  }
  // what joins the scene after the room (the book): its metal takes the room's reflections too
  room.mirror = (root) => mirrorRoom(root, room.env);
  // the desk's finest detail, its scratches and micro-grain (0 off .. 1 as approved): what goes first
  // on a device that can't keep up (main.js adaptResolution); off, the shader skips its work
  room.deskDetail = (k) => (deskTop.uniforms.uDetail.value = k);
  // the flame in the wax (see "the desk top"): it breathes with the candle (f: its flicker, light:
  // the intro's share of it) and sways with the flame's tip, as the flame's own shader sways it
  room.candleLight = (f, light, t) => {
    deskTop.uniforms.uFlameI.value = DESK.gleam * f * light;
    const y = 0.8;
    const sway = (Math.sin(t * 7.3 + y * 3) * 0.03 + Math.sin(t * 2.3) * 0.02 + Math.sin(t * 13.1 + 1.7) * 0.007) * y * y;
    deskTop.uniforms.uFlame.value.set(CANDLE.x + sway * 0.085, FLAME_Y, CANDLE.z);
    deskShadows.breathe(f);
    chamber.candle(f);
  };
  // the book's front board (book.cover, -PI closed .. 0 open): the crease under its half of the
  // book shows as the board comes down onto the desk
  let lies = null;
  room.bookLies = (cover) => {
    const k = Math.round(THREE.MathUtils.smoothstep(cover, -0.3, 0) * 20) / 20;
    if (k === lies) return;
    lies = k;
    bookLeft.forEach((b, i) => deskShadows.set(bookLeftAt[i], { ...b, core: b.core * k, hide: k === 0 }));
  };
  // a prop that came after the room was built: the objects to compile and add (null: none)
  room.place = (name, obj) => {
    if (import.meta.env.DEV && MADE_SMALL.includes(name)) return obj && [madeSmall({ letter, sealing, key: key3, quill, lavender }[name], obj, room.propEnv)];
    if (import.meta.env.DEV && name === "candle") return obj && [madeCandle(candle, obj, room.propEnv)];
    const out = placeProp(name, obj, room.propEnv, deskShadows);
    if (out) placed[name] = obj;
    return out;
  };
  // the full-detail props (loadPropsHD): each posed like its light one, its materials compiled
  // and its textures sent to the GPU a frame at a time; then (swapHD, each frame) it takes the
  // light one's place the first frame that one is out of view, so no one sees it change. False
  // when there is no light one on the desk (the caller places this one instead).
  const ready = new Map(); // name -> { obj, sphere: where its light one stands }
  room.prepareHD = async (name, obj, camera) => {
    if (!placed[name]) return false;
    poseProp(name, obj, room.propEnv);
    const textures = new Set();
    obj.traverse((o) => {
      for (const m of o.isMesh ? [o.material].flat() : []) for (const v of Object.values(m)) if (v?.isTexture) textures.add(v);
    });
    for (const t of textures) {
      renderer.initTexture(t);
      await new Promise((r) => requestAnimationFrame(r));
    }
    await renderer.compileAsync(obj, camera, scene);
    obj.updateMatrixWorld(true);
    ready.set(name, { obj, sphere: new THREE.Box3().setFromObject(placed[name]).getBoundingSphere(new THREE.Sphere()) });
    return true;
  };
  const frustum = new THREE.Frustum();
  const viewProj = new THREE.Matrix4();
  room.swapHD = (camera, anyway = false) => {
    if (!ready.size) return; // (every frame: nothing made unless one waits)
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const [name, { obj, sphere }] of ready) {
      if (!anyway && frustum.intersectsSphere(sphere)) continue;
      const old = placed[name];
      // (a lost GL context given back since it was posed renewed the environment, and
      // renewEnvironment reaches only the scene)
      obj.traverse((o) => {
        if (o.material?.envMap && o.material.envMap !== room.propEnv) {
          o.material.envMap = room.propEnv;
          o.material.needsUpdate = true;
        }
      });
      old.parent.add(obj);
      old.removeFromParent();
      // the light one's GPU copies go, and its decoded pictures with them (ImageBitmaps hold their
      // pixels until closed; elsewhere an <img> goes with the last reference)
      const pictures = new Set();
      old.traverse((o) => {
        if (!o.isMesh) return;
        o.geometry.dispose();
        for (const m of [o.material].flat()) {
          for (const v of Object.values(m)) if (v?.isTexture) v.dispose(), pictures.add(v.source.data);
          m.dispose();
        }
      });
      pictures.forEach((p) => p?.close?.());
      placed[name] = obj;
      ready.delete(name);
    }
  };
  // a lost GL context given back: the environment map is a rendered texture (nothing to upload it
  // again from), so it is rendered anew and every material mirroring the old one takes the new one
  room.renewEnvironment = () => {
    const old = { env: room.env, propEnv: room.propEnv };
    ({ plain: room.env, pages: room.propEnv } = makeEnvironment(renderer));
    if (scene.environment === old.env) scene.environment = room.env;
    scene.traverse((o) => {
      for (const m of [o.material].flat()) {
        const k = m && Object.keys(old).find((key) => m.envMap === old[key]);
        if (k) {
          m.envMap = room[k];
          m.needsUpdate = true;
        }
      }
    });
  };
  return room;
}
