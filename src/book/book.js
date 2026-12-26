// The book: calf boards with a tooled cover, cast brass fittings (corners, a strap and its clasp) and
// a back sewn on five cords, two page blocks of folded gatherings with gilded edges, two resting
// pages and one turning sheet.
// Book space: spine along z at x = 0, right page towards +x, head of the page at -z,
// desk at y = 0.
//
// Every page surface is built from one profile: a curve parameterised by arc
// length s (0 at the spine, W at the fore-edge) whose angle is integrated into
// x/y. Resting pages and the turning sheet share it, so a page never stretches
// and the turn starts and ends exactly on the resting shape.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export const W = 1.0; // page width (arc length)
export const D = 1.38; // page depth (head to tail)
export const BT = 0.03; // board thickness
export const HT = 0.105; // total thickness of all leaves
// how far the boards stand out beyond the leaves; the baked board textures
// (textures/cover_diff, boardin_*, made/calf, made/tooling) are laid out for these three numbers
export const SQUARE = 0.058;
export const HINGE = 0.012;
export const RAD = 0.006; // rounded board edges
// how high the leaves lie at the fore-edge at the least: over the plates on the inside of the boards
const PLATE_TOP = BT + 0.0062;
const CORDS = [0.2, 0.35, 0.5, 0.65, 0.8]; // the cords the back is sewn on, as fractions head -> tail
const NS = 52;
const NZ_SHEET = 14;
const S = Array.from({ length: NS + 1 }, (_, i) => W * Math.pow(i / NS, 1.45));

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const smooth = (t) => t * t * (3 - 2 * t);

// Rest angle profile for a block of thickness h: the leaf rises out of the gutter
// and relaxes into a gentle droop towards the fore-edge.
function restAngles(h) {
  const lam = 0.07;
  const rise = 0.006 + h * 0.62;
  const a0 = Math.min(1.1, rise / lam);
  // the droop towards the fore-edge never sinks the leaf below the board on a thin block
  const droop = 0.05 * Math.min(1, Math.max(0.12, (h - 0.004) / 0.045));
  return S.map((s) => a0 * Math.exp(-s / lam) - droop * Math.pow(s / W, 1.7));
}

function integrate(angles, y0, outX, outY) {
  outX[0] = 0;
  outY[0] = y0;
  for (let i = 1; i <= NS; i++) {
    const ds = S[i] - S[i - 1];
    const a = (angles[i] + angles[i - 1]) * 0.5;
    outX[i] = outX[i - 1] + Math.cos(a) * ds;
    outY[i] = outY[i - 1] + Math.sin(a) * ds;
  }
}

// Profile of a side: angles plus the spine height that puts the crest at the block top.
export function sideProfile(h) {
  const angles = restAngles(h);
  const xs = new Float32Array(NS + 1);
  const ys = new Float32Array(NS + 1);
  integrate(angles, 0, xs, ys);
  let peak = 0;
  for (let i = 0; i <= NS; i++) peak = Math.max(peak, ys[i]);
  // the leaf rests on the plates at the fore-edge and never droops into them: on the thinnest block
  // (the title spread) its edge would lie exactly in the plane of the corner plates' tops and
  // z-fight with them. It stays 1.2 mm over them (the next spread's leaf: 1.6 mm).
  const y0 = Math.max(BT + h - peak, PLATE_TOP + 0.0012 - ys[NS]);
  for (let i = 0; i <= NS; i++) ys[i] = Math.max(ys[i] + y0, BT + 0.003);
  return { angles, xs, ys, y0, h };
}

// How far a turning leaf has swung over at the spine, 0 (where it lay) .. 1 (landed), at turn
// time t: it lifts off and settles gently. A ribbon in the fold goes with it (main.js).
export const leafSwing = (t) => smooth(clamp01((clamp01(t) - 0.04) / 0.82));

// Thickness of the left and right blocks when spread i of n is open.
export function thicknessFor(i, n) {
  const fraction = n > 1 ? i / (n - 1) : 0;
  const hL = 0.008 + (HT - 0.016) * fraction;
  return [hL, HT - hL];
}

function gridIndex(nx, nz, flip) {
  const idx = [];
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      const b = a + 1;
      const c = a + nx + 1;
      const d = c + 1;
      if (flip) idx.push(a, b, c, b, d, c);
      else idx.push(a, c, b, b, c, d);
    }
  }
  return idx;
}

// Resting page surface for one side.
function pageGeometry(side, nz = 6) {
  const g = new THREE.BufferGeometry();
  const count = (NS + 1) * (nz + 1);
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const uv = new Float32Array(count * 2);
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= NS; i++) {
      const k = j * (NS + 1) + i;
      uv[k * 2] = side > 0 ? S[i] / W : 1 - S[i] / W;
      uv[k * 2 + 1] = 1 - j / nz;
    }
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(gridIndex(NS, nz, side < 0));
  g.userData.nz = nz;
  return g;
}

function writePage(g, side, prof, lift = 0) {
  const nz = g.userData.nz;
  const p = g.attributes.position.array;
  for (let j = 0; j <= nz; j++) {
    const z = -D / 2 + (j / nz) * D;
    for (let i = 0; i <= NS; i++) {
      const k = (j * (NS + 1) + i) * 3;
      p[k] = side * prof.xs[i];
      p[k + 1] = prof.ys[i] + lift;
      p[k + 2] = z;
    }
  }
  g.attributes.position.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingSphere();
}

// Page block: the gatherings of folded leaves under the page profile, as three joined strips (the
// fore-edge and the two ends). Each follows exactly the sheet's last row, then eases outward across
// the folds down to the board, so the gilded edges show from above. The end caps meet the fore-edge
// on identical vertices, but keep separate normals at the knife cuts. Its buffers are used again
// (during a riffle, too) until the block is thick enough to show another row of folds.
const foreSlope = (prof) => Math.min(0.036, (prof.ys[NS] - BT) * 0.42 + 0.005);
function writeBlock(mesh, side, prof) {
  const { xs, ys, h } = prof;
  const slope = foreSlope(prof);
  const folds = 14 * h / HT;
  const rows = Math.ceil(4 * folds);
  const cuts = 18;
  const count = (rows + 1) * (NS + cuts + 3);
  const fresh = mesh.geometry.attributes.position?.count !== count;
  if (fresh) {
    mesh.geometry.dispose();
    mesh.geometry = new THREE.BufferGeometry();
    mesh.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    mesh.geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  const geo = mesh.geometry;
  const { position, uv } = geo.attributes;
  const idx = [];
  let a = 0;
  for (const end of [-1, 0, 1]) {
    const segments = end ? NS / 2 : cuts;
    for (let j = 0; j <= rows; j++) {
      const t = Math.min(1, j / (4 * folds));
      const v = t * h / HT;
      const swell = Math.sin(v * 14 * Math.PI) ** 2;
      const lean = slope * (1 - t*t);
      const taper = Math.min(1, (1-t)*folds*3, t*folds*3);
      const deckle = phase => taper * (0.00097 * swell - 0.00049 +
        0.00062 * Math.sin(phase * 13 + v * 34) + 0.00035 * Math.sin(phase * 39 - v * 62));
      for (let i = 0; i <= segments; i++, a++) {
        const k = end ? i * 2 : NS;
        const u = i/segments;
        const x = xs[k];
        const z = end || (2*u-1);
        const dx = (lean + deckle(z)) * x**6;
        const dz = deckle(x) * z;
        const y = BT + (ys[k]-BT)*t;
        position.setXYZ(a, side * (x + dx), y, z * D / 2 + dz);
        uv.setXY(a, end ? x : u, v);
        if (fresh && j < rows && i < segments) {
          const b = a + segments + 1;
          if (side * (end || -1) > 0) idx.push(a, a+1, b, b, a+1, b+1);
          else idx.push(a, b, a+1, b, b+1, a+1);
        }
      }
    }
  }
  if (fresh) geo.setIndex(idx);
  position.needsUpdate = uv.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}

// The reader's eye adapts to the candle. The light on the pages (room.js: the key, the glow and
// the warm fill, together about R:G:B 1.7 : 1 : 0.55 there) keeps all its warmth on the desk,
// the boards and the gilt; on the paper half of its cast is taken back (a partial white balance
// that keeps the luminance), so the illustrations keep their own blues, greens and reds on a
// page that still reads cream and candle-lit. Retune PAGE_LIGHT if the lights in room.js change.
const PAGE_LIGHT = [1.7, 1, 0.55]; // linear
const PAGE_ADAPT = 0.5; // 0: the full candle cast on the paper, 1: a neutral page
const PAGE_BALANCE = (() => {
  const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const gain = PAGE_LIGHT.map((c) => Math.pow(c, -PAGE_ADAPT));
  const k = lum(PAGE_LIGHT) / lum(PAGE_LIGHT.map((c, i) => c * gain[i]));
  return gain.map((g) => (g * k).toFixed(4)).join(", ");
})();

// The candle's falloff across the paper. The key light is directional and lights the spread
// evenly, and the eye-adapted paper (PAGE_ADAPT) under the tone curve flattens what the glow's own
// falloff leaves, so the book read as evenly lit though the candle stands off its left page's head.
// Here the paper and its print (not the desk, the boards or the gilt) take a little light from the
// side away from the candle and give it to the side by it: an inverse square from the candle's glow
// (room.js `glow`, passed in by aimPageFall), softened by a source as wide as the candle's pool
// (FALL_R), so it runs smooth and slow from the left page's head corner to the right page's foot,
// with no hot spot and no edge, and one page alone still reads lit from the candle's side. The
// spread's middle keeps today's light. The falloff scales the colour after the tone curve, so it
// changes only how bright the paper and the pictures are, never their hue or saturation (the same
// light before the curve would deepen the far side's colours and pale the near side's), and by the
// candle it stops where a channel would reach white (nothing clips). A strength is the difference
// in the brightness factor it makes between the middles of the two pages' outer edges; the farthest print, the
// right page's foot, loses about 0.7 of a strength: its text contrast is the gate.
export const PAGE_FALLS = { 0: 0, a: 0.07, b: 0.12, c: 0.19 };
const FALL_R = 1.6; // the soft source's radius (world units: a page is 1 wide)
const FALL = {
  uFallSrc: { value: new THREE.Vector4(0, 1, 0, FALL_R * FALL_R) }, // xyz: the glow, w: R²
  uFallK: { value: new THREE.Vector2() }, // x: light per unit of g, y: g at the spread's middle
};
export function aimPageFall(source, strength) {
  // a reference height just above the paper (the middle spread lies a little lower, so at c its
  // middle reads about 0.8 % darker than before: under any threshold, and what the gates measured)
  const y = BT + HT;
  const g = (x, z) => 1 / (1 + new THREE.Vector3(x, y, z).distanceToSquared(source) / (FALL_R * FALL_R));
  FALL.uFallSrc.value.set(source.x, source.y, source.z, FALL_R * FALL_R);
  const d = g(-W, 0) - g(W, 0); // > 0 while the candle stands on the left page's side
  FALL.uFallK.value.set(d > 1e-4 ? strength / d : 0, g(0, 0));
}

// Paper material: aged edges, a soft gutter shadow and the fibre relief of the sheet,
// so the spread reads as real paper lying in a binding even under flat light.
export function pageMaterial(spineU, { transparent = false, fibre = null } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, transparent });
  if (fibre) {
    m.normalMap = fibre;
    m.normalScale = new THREE.Vector2(0.55, 0.55);
  }
  m.defines = { USE_UV: "" };
  m.userData.uniforms = { uSpineU: { value: spineU }, uGutter: { value: 1 } };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, m.userData.uniforms, FALL);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPageW;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvPageW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uSpineU;\nuniform float uGutter;\nuniform vec4 uFallSrc;\nuniform vec2 uFallK;\nvarying vec3 vPageW;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        // edges of the leaf: warmer and darker, like paper handled for years
        float eF = abs(vUv.x - (1.0 - uSpineU));
        float eHT = min(vUv.y, 1.0 - vUv.y) * 1.38;
        float edge = min(eF, eHT);
        float aged = 0.5 * (1.0 - smoothstep(0.0, 0.03, edge)) + 0.2 * (1.0 - smoothstep(0.0, 0.11, edge));
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.8, 0.66, 0.48), aged);`
      )
      .replace(
        "#include <opaque_fragment>",
        `float dS = abs(vUv.x - uSpineU);
        float gut = uGutter * (0.5 * exp(-dS / 0.022) + 0.16 * exp(-dS / 0.09));
        outgoingLight *= mix(vec3(1.0), vec3(0.42, 0.3, 0.2), gut);
        outgoingLight *= vec3(${PAGE_BALANCE}); // the eye adapted to the candle (see PAGE_ADAPT)
        #include <opaque_fragment>`
      )
      .replace(
        "#include <tonemapping_fragment>",
        `#include <tonemapping_fragment>
        // the candle's falloff (see PAGE_FALLS), after the tone curve: brightness only
        vec3 dF = vPageW - uFallSrc.xyz;
        float fall = 1.0 + uFallK.x * (1.0 / (1.0 + dot(dF, dF) / uFallSrc.w) - uFallK.y);
        gl_FragColor.rgb *= min(fall, 1.0 / max(max(gl_FragColor.r, gl_FragColor.g), max(gl_FragColor.b, 1e-3)));`
      );
  };
  m.customProgramCacheKey = () => (fibre ? "book-page-f" : "book-page");
  return m;
}

// Gold title lettering for the cover's cartouche. Splits the title into balanced lines.
function titleLines(title) {
  const words = title.split(" ");
  if (words.length <= 2) return words.length === 2 && title.length > 16 ? words : [title];
  if (words.length === 3) return words;
  // "The Book of Magical Tales" -> "The Book" / "of Magical" / "Tales"
  const lines = [];
  const per = Math.ceil(words.length / 3);
  for (let i = 0; i < words.length; i += per) lines.push(words.slice(i, i + per).join(" "));
  return lines;
}

// The front cover: generated tooled-leather art (with its normal and ORM maps) plus the
// title set in gold leaf at runtime, pressed into the normal map and metallic in the ORM.
function coverMaps(art, title, subtitle) {
  const w = art.map.width;
  const h = art.map.height;
  const canvas = () => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  };
  const cA = canvas();
  const cN = canvas();
  const cO = canvas();
  const gA = cA.getContext("2d");
  const gN = cN.getContext("2d", { willReadFrequently: true });
  const gO = cO.getContext("2d");
  gA.drawImage(art.map, 0, 0);
  gN.drawImage(art.normal, 0, 0);
  gO.drawImage(art.orm, 0, 0);

  // the cartouche of the art: centre and inner size, as fractions of the board
  const cx = w * 0.5;
  const cy = h * 0.455;
  const maxW = w * 0.44;
  const lines = titleLines(title);
  let size = lines.length > 2 ? 74 : 84;
  const setFont = (g, s) => (g.font = `600 ${s}px "EB Garamond", Georgia, serif`);
  setFont(gA, size);
  while (size > 44 && Math.max(...lines.map((l) => gA.measureText(l).width)) > maxW) setFont(gA, --size);
  // A wide first line ("The Book") needs room under the two scallops.
  // Spread the inset over the gaps, keeping the subtitle baseline fixed.
  const inset = gA.measureText(lines[0]).width > w * 0.24 ? size * 0.18 : 0;
  const lh = size - inset / lines.length;
  // the subtitle as large as the cartouche lets it (a phone shows the cover small), under the title's size
  const setSub = (g, s) => (g.font = `italic 600 ${s}px "EB Garamond", Georgia, serif`);
  let subSize = Math.round(size * 0.56);
  setSub(gA, subSize);
  while (subSize > 24 && gA.measureText(subtitle).width > w * 0.42) setSub(gA, --subSize);
  const subGap = subSize * 1.5;
  // centre the block (cap height of the first line .. subtitle baseline) on the cartouche
  const capH = size * 0.66;
  const blockH = (lines.length - 1) * size + subGap + capH;
  const y0 = cy - blockH / 2 + capH;
  const drawText = (g, fill) => {
    g.save();
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    g.fillStyle = fill;
    setFont(g, size);
    lines.forEach((l, i) => g.fillText(l, cx, y0 + inset + i * lh));
    setSub(g, subSize);
    g.fillText(subtitle, cx, cy + blockH / 2);
    g.restore();
  };
  drawText(gA, "#dc9a3e");
  // ORM: gold leaf is metal and fairly smooth
  drawText(gO, "rgb(255,80,245)");
  // The die recesses the leaf, leaving the grain of the calf on the bed.
  const rx = Math.round(cx - maxW * 0.7);
  const ry = Math.round(cy - blockH / 2 - size * 0.5);
  const rw = Math.round(maxW * 1.4);
  const rh = Math.round(blockH + size * 1.2);
  const cm = document.createElement("canvas");
  cm.width = rw;
  cm.height = rh;
  const gm = cm.getContext("2d", { willReadFrequently: true });
  gm.fillStyle = "#000";
  gm.fillRect(0, 0, rw, rh);
  gm.translate(-rx, -ry);
  gm.filter = "blur(1.2px)";
  drawText(gm, "#fff");
  const hm = gm.getImageData(0, 0, rw, rh).data;
  cm.width = cm.height = 0; // iOS returns a canvas's memory at once only when it is sized to nothing
  const nd = gN.getImageData(rx, ry, rw, rh);
  // height at (x, y), clamped to the region: the red channel, 0..1 (rows and columns indexed
  // directly, the arithmetic as it was)
  for (let y = 0; y < rh; y++) {
    const row = y * rw * 4;
    const up = Math.max(0, y - 1) * rw * 4;
    const down = Math.min(rh - 1, y + 1) * rw * 4;
    for (let x = 0; x < rw; x++) {
      const left = Math.max(0, x - 1) * 4;
      const right = Math.min(rw - 1, x + 1) * 4;
      const dx = hm[row + right] / 255 - hm[row + left] / 255;
      const dy = hm[down + x * 4] / 255 - hm[up + x * 4] / 255;
      if (dx === 0 && dy === 0) continue;
      const k = (y * rw + x) * 4;
      const nx = dx * 1.15 + (nd.data[k] - 127.5) / 127.5;
      const ny = -dy * 1.15 + (nd.data[k + 1] - 127.5) / 127.5;
      const l = Math.hypot(nx, ny, 1);
      nd.data[k] = (nx / l) * 127.5 + 127.5;
      nd.data[k + 1] = (ny / l) * 127.5 + 127.5;
      nd.data[k + 2] = (1 / l) * 127.5 + 127.5;
    }
  }
  gN.putImageData(nd, rx, ry);
  const tex = (c, srgb) => {
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  return { map: tex(cA, true), normal: tex(cN, false), orm: tex(cO, false) };
}

// ---------- the binding ----------
// Colours, relief and finish of these surfaces are baked in Blender (prototypes/book/blender); the
// shaders below hold what a bake cannot: how each metal and hide answers the one candle.

// a material with its occlusion, roughness and metalness in one map
const ormMat = (set, extra = {}) =>
  new THREE.MeshStandardMaterial({ map: set.map, normalMap: set.normal, roughnessMap: set.orm, metalnessMap: set.orm, roughness: 1, metalness: 1, ...extra });

// The calf of the boards' edges: dark, rubbed pale at the corners and along the arrises, tooled with
// a line on each edge. Its grain is the leather scan's, laid along the edge.
function calfMaterial(L) {
  for (const t of [L.map, L.normal, L.rough]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const mat = new THREE.MeshStandardMaterial({ map: L.map, normalMap: L.normal, normalScale: new THREE.Vector2(0.32, 0.32), roughnessMap: L.rough, roughness: 0.83, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = "varying vec4 vBoard;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvBoard = vec4(position, sign(dot(modelMatrix[3].xyz - vec3(0.0, 0.0825, 0.0), modelMatrix[0].xyz)) * position.x);"
    );
    shader.fragmentShader = "varying vec4 vBoard;\n" + shader.fragmentShader
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float y = vBoard.y * 1000.0;
        vec2 uv = mat2(0.8, 0.6, -0.6, 0.8) * vec2(vBoard.x + vBoard.z, vBoard.y) * 1.76;
        float grain = texture2D(map, uv).r;
        float tooth = texture2D(roughnessMap, uv * 0.47).g;
        float corner = max(0.535 - abs(vBoard.x), 0.748 - abs(vBoard.z));
        float scrape = exp(-34.0 * abs(corner - 0.147 + 0.018 * (tooth - 0.5)));
        float worn = smoothstep(6.0, 15.0, abs(y) + 1.8 * tooth) * (0.09 + scrape * (0.37 + 3.0 * grain));
        float roll = y + 0.44 * (tooth - 0.5);
        float tooling = 0.12 * exp(-abs(roll - 6.0)) - 0.08 * exp(-abs(roll - 4.0));
        vec3 calf = mix(vec3(0.079, 0.022, 0.008), vec3(0.34, 0.14, 0.042), clamp(worn + tooling + scrape * tooth * 0.25, 0.0, 1.0));
        // the hinge, out of sight, does not rub against the desk
        calf *= mix(vec3(0.16, 0.12, 0.1), vec3(1.0), smoothstep(-0.535, -0.516, vBoard.w));
        float nap = 0.54 + grain * 3.1 + tooth * 0.33;
        float bounce = smoothstep(6.0, 14.0, abs(y));
        totalEmissiveRadiance = calf * nap * 0.26 + vec3(0.008, 0.004, 0.002) + vec3(0.003, 0.004, 0.004) * bounce;
        diffuseColor.rgb = calf * nap;`
      )
      .replace("#include <normal_fragment_maps>", "#define vNormalMapUv uv\n#include <normal_fragment_maps>\n#undef vNormalMapUv");
  };
  mat.customProgramCacheKey = () => "board-calf";
  return mat;
}

// The mark each fitting leaves in the hide it is nailed to: pressed in and dark round its outline,
// read from the spare margin of the fittings' own occlusion map. `front`: the cover, else the
// inside of a board.
function pressFittings(shader, orm, front) {
  shader.uniforms.uDie = { value: orm };
  shader.fragmentShader = "uniform sampler2D uDie;\n" + shader.fragmentShader.replace(
    "#include <map_fragment>",
    `#include <map_fragment>
    vec2 p = vec2((1.0 - vMapUv.x) * 1058.0 + 6.0, abs(vMapUv.y - 0.5) * 1484.0);
    float edge = 748.0 - p.y;
    bool corner = ${front ? "p.x + edge < 283.0" : "min(p.x, edge) < 53.0 && max(p.x, edge) < 205.0"};
    if (corner || (p.x < ${front ? "104.0" : "52.0"} && p.y < 70.0)) {
      vec2 uv = corner ? ${front ? "vec2(168.0 + 0.432 * (p.x - edge), 241.0 + 0.36 * (p.x + edge))" : "vec2(10.0 + p.x, 10.0 + edge)"}
                       : ${front ? "vec2(222.0, 82.0)" : "vec2(280.0, 215.0)"} + p;
      float press = texture2D(uDie, vec2(uv.x / 336.0, 1.0 - uv.y / 340.0)).r;
      diffuseColor.rgb *= mix(0.16, 1.0, smoothstep(0.18, 0.84, press));
    }`
  );
  // the gilt rule inside the boards runs through the plates' two trefoils: bare recessed hide in
  // their sockets, its shine too
  if (!front) shader.fragmentShader = shader.fragmentShader.replace(
    "#include <opaque_fragment>",
    `vec2 leg = vec2(min(p.x, edge), max(p.x, edge));
    float socket = 1.0 - smoothstep(17.0, 25.0, length(leg - vec2(22.0, 97.0)));
    outgoingLight = mix(outgoingLight, vec3(0.044, 0.014, 0.005) + 0.1 * outgoingLight, socket);
    #include <opaque_fragment>`
  );
}

// The tooled cover: calf with gold leaf pressed into it and painted flowers. The leaf folds over the
// sloping walls of each impression: one broad lobe along the grain, a finer one on its bed, so the
// gold catches the candle as the camera or the board moves. The title is stamped into the same maps
// (coverMaps), its leaf brighter. `die`: the fittings' map, when they are on the book.
function coverMaterial(die) {
  const mat = ormMat({ map: null, normal: null, orm: null }, { normalScale: new THREE.Vector2(1.12, 1.12) });
  mat.onBeforeCompile = (shader) => {
    if (die) pressFittings(shader, die, true);
    shader.vertexShader = "varying vec3 vAcross;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvAcross = -modelViewMatrix[0].xyz;");
    shader.fragmentShader = "varying vec3 vAcross;\n" + shader.fragmentShader
      .replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
        float foil = smoothstep(0.07, 0.88, metalnessFactor);
        float radius = length((vMapUv - vec2(0.5, 0.545)) / vec2(0.24, 0.109));
        float title = 1.0 - smoothstep(0.97, 1.08, radius);
        float coat = texelMetalness.r;
        float petal = (1.0 - foil) * smoothstep(0.064, 0.22, max(diffuseColor.b, diffuseColor.r));
        diffuseColor.rgb *= mix(vec3(0.69, 0.88, 1.04), vec3(1.0), foil);`
      )
      .replace(
        "#include <opaque_fragment>",
        `vec3 candle = normalize(pointLights[0].position - geometryPosition);
        vec3 halfRay = normalize(candle + geometryViewDir);
        float facet = dot(normal - nonPerturbedNormal, vAcross);
        float slope = dot(halfRay, vAcross) - 0.16 * facet;
        float lip = (slope + 0.664) / (0.029 + 0.045 * roughnessFactor);
        float bottom = slope / 0.18;
        float reflection = (exp(-lip * lip) + 0.74 * exp(-bottom * bottom)) * pointLights[0].color.r * 0.24;
        // Keep the glint on the scalloped border. Inside it, the two slopes
        // of the pressed letters face into the candle and away.
        float shine = mix(0.079 + 1.16 * reflection, 0.94 + 0.27 * reflection, title);
        float bevel = dot(normal - nonPerturbedNormal, candle);
        float stamp = (0.42 + 0.41 * reflection) * max(0.24, 1.0 + 2.0 * bevel);
        shine = mix(stamp, shine, smoothstep(0.9, 0.95, radius));
        vec3 leaf = vec3(1.0, 0.486, 0.124) * shine * mix(0.10, 1.0, diffuseColor.r);
        leaf *= clamp(1.38 - roughnessFactor, 0.54, 1.2);
        outgoingLight /= 1.0 + outgoingLight.r * 0.56;
        outgoingLight = outgoingLight * (1.0 - 0.42 * foil) + leaf * foil;
        // the foliage between the inner fillet and the title is quieter; the beaded border and the
        // title keep the full gold
        vec2 inset = min(vMapUv, 1.0 - vMapUv) * vec2(1058.0, 1484.0);
        vec2 type = abs(vMapUv - vec2(0.5, 0.545)) / vec2(0.23, 0.11);
        float field = smoothstep(64.0, 73.0, min(inset.x, inset.y)) * smoothstep(1.0, 1.09, max(type.x, type.y));
        outgoingLight *= mix(vec3(1.0), vec3(0.53, 0.395, 0.27), field * smoothstep(0.03, 0.6, foil));
        outgoingLight += diffuseColor.rgb * petal * 0.35 * field;
        outgoingLight *= coat;
        outgoingLight /= 1.0 + max(0.0, outgoingLight.r - 1.0) * 0.39;
        #include <opaque_fragment>`
      );
  };
  mat.customProgramCacheKey = () => `tooled-cover-${Boolean(die)}`;
  // the tooled cover lies 0.4 mm off the board's face: from the far, steep opening view of a
  // phone held upright that is under the depth buffer's resolution, and the bare board showed
  // through it in patches; pulled forward in depth it always wins
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -1;
  mat.polygonOffsetUnits = -4;
  return mat;
}

// The back is one sheet seen from both sides: outside, tooled calf over the cords; its faces turned
// into the book (front-facing; the strip under the fold of an open book, seen through the gap
// between the leaves as the cover lands) are the lining: a plain warm brown linen, matte, with only
// the faintest mottle (the strip is a few px wide: no weave fine enough to shimmer).
function spineMaterial(set) {
  // (the calf is on the reverse of the sheet: the negative scale keeps the tool marks recessed when
  // three.js flips the tangent frame to face the camera)
  const mat = ormMat(set, { side: THREE.DoubleSide, normalScale: new THREE.Vector2(-1.06, -1.06) });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nif (gl_FrontFacing) roughnessFactor = 0.92;")
      .replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
        if (gl_FrontFacing) {
          float mottle = sin(vMapUv.y * 37.0 + 1.3) * sin(vMapUv.x * 9.0 + vMapUv.y * 5.0);
          diffuseColor.rgb = vec3(0.12, 0.078, 0.05) * (1.0 + 0.06 * mottle);
          metalnessFactor = 0.0;
        }`
      )
      .replace("#include <normal_fragment_maps>", "vec3 liningNormal = normal;\n#include <normal_fragment_maps>\nif (gl_FrontFacing) normal = liningNormal;")
      .replace(
        "#include <opaque_fragment>",
        `if (gl_FrontFacing) outgoingLight *= 0.11;
        else {
          // the candle's reflection crosses the rounded back as the board lifts; the leaf in the bed
          // of a tool mark and on its lip sees a different half-angle
          vec3 candle = normalize(pointLights[0].position - geometryPosition);
          vec3 halfRay = normalize(candle + geometryViewDir);
          float spec = max(0.0, dot(halfRay, normal));
          float glint = pow(spec, 46.0) * pointLights[0].color.r * 0.135;
          vec3 leaf = vec3(1.0, 0.486, 0.124) * (0.185 + glint) * (1.36 - roughnessFactor);
          outgoingLight *= mix(vec3(0.59, 0.68, 1.12), vec3(0.49), metalnessFactor);
          // a little of the oak's bounce reaches the underside of the calf
          outgoingLight += diffuseColor.rgb * (1.0 - metalnessFactor) * 0.108;
          outgoingLight /= 1.0 + outgoingLight.r * 0.83;
          outgoingLight = (outgoingLight + leaf * metalnessFactor) * texelMetalness.r;
        }
        #include <opaque_fragment>`
      );
  };
  mat.customProgramCacheKey = () => "corded-spine";
  return mat;
}

// The gilded edges of the leaves, rubbed where the paper shows through.
function edgeMaterial(set, env) {
  const mat = ormMat(set, {
    aoMap: set.orm, normalScale: new THREE.Vector2(0.92, 0.92), side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.82,
    emissiveMap: set.map, emissive: 0x806250, emissiveIntensity: 0.44,
  });
  // the leaves' lines are averaged out before their spacing goes below two pixels (no shimmer);
  // the folds of the gatherings stay, even at the reading camera
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      `vec3 foldNormal = normal;
      #include <normal_fragment_maps>
      normal = normalize(mix(normal, foldNormal, smoothstep(0.34, 0.61, 70.0 * fwidth(vMapUv.y))));`
    );
  };
  mat.customProgramCacheKey = () => "leaf-edges";
  return mat;
}

// The fittings' cast latten, nailed through the hide. `outer`: the plates on the outside of the
// front board, polished by handling. `flame`: where the candle burns.
function lattenMaterial(set, env, flame, outer) {
  const mat = ormMat(set, { aoMap: set.orm, normalScale: new THREE.Vector2(1.18, -1.18), envMap: env, envMapIntensity: outer ? 0.89 : 1, side: THREE.DoubleSide });
  if (outer) mat.defines.OUTER_PLATE = 1;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFlame = { value: flame };
    // vStud: the plate's own plane round the boss (xy), the height over the plate (z), how near the
    // flame is (w). vTurn: 1 on the inside of a front board standing or lying closed
    shader.vertexShader = "uniform vec3 uFlame;\nvarying vec4 vStud;\nvarying float vTurn;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vec3 local = position;
      vTurn = smoothstep(0.1, 0.8, -modelMatrix[1].y) * step(0.5, abs(modelMatrix[3].z));
      #ifdef OUTER_PLATE
        local /= vec3(1.25, 2.0, 1.25);
      #endif
      vStud.xyz = vec3((mat3(modelMatrix) * (local - vec3(0.028, 0.0, -0.028))).xz, local.y);
      vStud.w = 1.0 - smoothstep(0.05, 2.1, distance(uFlame.xz, (modelMatrix * vec4(position, 1.0)).xz));
      if (abs(modelMatrix[3].z) < 0.5) vStud.xz = vec2(1.0); // no boss at mid fore-edge (the clasp)`
    );
    shader.fragmentShader = "varying vec4 vStud;\nvarying float vTurn;\n" + shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `// the candle's reflection softened on the broad faces; angled rims and polished heads keep a
      // small strong glint
      float brass = smoothstep(0.3, 0.72, metalnessFactor);
      float patina = smoothstep(0.30, 0.48, roughnessFactor);
      vec3 latten = outgoingLight * mix(vec3(1.0, 1.24, 1.25), vec3(0.36, 0.6, 0.7), vStud.w);
      latten /= 1.0 + 1.8 * latten.r * patina;
      latten += diffuseColor.rgb * ambientOcclusion * vec3(0.072, 0.112, 0.17);
      outgoingLight = mix(outgoingLight, mix(latten, vec3(latten.r), 0.061), brass);
      #ifdef OUTER_PLATE
        outgoingLight *= vec3(0.97, 0.86, 0.68) * mix(0.65, 1.0, ambientOcclusion);
      #endif
      // the deep return round each board's edge reflects the oak below it
      outgoingLight *= mix(vec3(1.05, 0.74, 0.62), vec3(1.0), smoothstep(-0.012, 0.001, vStud.z));
      // on the closed cover the inside skirt turns upwards: the burnished arris faces the room, the
      // lower bend sees only the dark leaves
      float wrap = vTurn * (1.0 - smoothstep(-0.003, 0.0, vStud.z));
      float roll = smoothstep(0.009, 0.026, -vStud.z);
      outgoingLight *= mix(vec3(1.0), vec3(0.19, 0.13, 0.09) + vec3(0.86, 1.08, 1.23) * roll, wrap);
      // the boss's own shadow, close to its socket (the key light's normal bias is nearly as deep as
      // a whole boss, so its shadow map lets it go), on the plate only
      float d = length(vStud.xy - vec2(0.010, 0.006));
      outgoingLight *= 0.42 + 0.58 * max(smoothstep(0.018, 0.028, d), smoothstep(0.0036, 0.005, vStud.z));
      // the hottest grazing glints near the flame's own, less coloured reflection
      float peak = max(outgoingLight.r, outgoingLight.g);
      float excess = max(0.0, peak - 0.56);
      float glint = excess / (0.94 + excess);
      outgoingLight = mix(outgoingLight, vec3(peak), 0.32 * glint);
      outgoingLight *= (min(0.56, peak) + 0.94 * glint) / max(0.0001, peak);
      #include <opaque_fragment>`
    );
  };
  mat.customProgramCacheKey = () => "latten";
  return mat;
}

// The clasp's tongue, fastened over the closed book: as the cover starts to lift its keeper lifts it
// off its seat, then the strap swings out on the bottom pin. The bend stays in the leather between
// the pin and the shoe. Returns its pose for a cover angle (-PI closed .. 0 open).
function claspTongue(mesh, reduced) {
  mesh.position.x += 0.008;
  mesh.position.y -= 0.009;
  const p = mesh.geometry.attributes.position;
  const lifted = p.clone();
  for (let i = 0; i < p.count; i++) {
    const u = THREE.MathUtils.clamp((-p.getX(i) - 0.007) / 0.079, 0, 1);
    lifted.setXY(i, p.getX(i) - 0.009 * u, p.getY(i) + 0.004 * Math.sin(u * Math.PI));
  }
  mesh.geometry.morphAttributes.position = [lifted];
  mesh.updateMorphTargets();
  const ss = THREE.MathUtils.smoothstep;
  return (angle) => {
    // the share of the cover's ease already run (its cubic start, inverted): no time of its own, so
    // closing the cover, or scrubbing it, takes the same path back. Reduced motion: shut or undone
    const d = reduced ? Number(angle > -Math.PI) : Math.cbrt(angle + Math.PI);
    mesh.rotation.z = THREE.MathUtils.lerp(Math.PI / 2, 0.024, ss(d, 0.07, 0.63));
    mesh.morphTargetInfluences[0] = ss(d, 0, 0.099) * (1 - ss(d, 0.19, 0.44));
  };
}

// `fittings`: the model of the cast fittings (made/binding.glb), or null when it did not come: a book
// without them, its hide unmarked. `env`: the environment they mirror, `flame`: where the candle
// burns, `reduced`: reduced motion.
export function createBook({ tex, fittings, env, flame, reduced = false }) {
  const root = new THREE.Group();
  root.name = "book";

  // ----- materials -----
  const calfMat = calfMaterial(tex.leather);
  const boardInMat = ormMat(tex.boardIn);
  if (fittings) {
    boardInMat.onBeforeCompile = (shader) => pressFittings(shader, tex.latten.orm, false);
    boardInMat.customProgramCacheKey = () => "board-inside";
  }
  const spineMat = spineMaterial(tex.spine);
  const coverMat = coverMaterial(fittings && tex.latten.orm);
  const edgeMat = edgeMaterial(tex.edges, env);

  // ----- boards -----
  const boardW = W + SQUARE + HINGE;
  const boardD = D + SQUARE * 2;
  const boardGeo = new RoundedBoxGeometry(boardW, BT, boardD, 2, RAD);
  const rightBoard = new THREE.Mesh(boardGeo, calfMat);
  rightBoard.position.set(boardW / 2, BT / 2, 0);
  rightBoard.castShadow = rightBoard.receiveShadow = true;
  root.add(rightBoard);

  // left side lives in a pivot so the front cover can swing open in the intro
  const yA = BT + HT / 2;
  const leftPivot = new THREE.Group();
  leftPivot.position.set(0, yA, 0);
  root.add(leftPivot);
  const leftSide = new THREE.Group();
  leftSide.position.set(0, -yA, 0);
  leftPivot.add(leftSide);
  const leftBoard = new THREE.Mesh(boardGeo, calfMat);
  leftBoard.position.set(-(boardW / 2), BT / 2, 0);
  leftBoard.castShadow = leftBoard.receiveShadow = true;
  leftSide.add(leftBoard);

  // inside of each board: tooled leather turn-ins (u = 0 at the spine on both sides)
  const innerGeo = new THREE.PlaneGeometry(boardW - 2 * RAD, boardD - 2 * RAD);
  innerGeo.rotateX(-Math.PI / 2);
  const innerR = new THREE.Mesh(innerGeo, boardInMat);
  innerR.position.set(boardW / 2, BT + 0.0004, 0);
  innerR.receiveShadow = true;
  root.add(innerR);
  const innerGeoL = innerGeo.clone();
  const iuv = innerGeoL.attributes.uv;
  for (let i = 0; i < iuv.count; i++) iuv.setX(i, 1 - iuv.getX(i));
  const innerL = new THREE.Mesh(innerGeoL, boardInMat);
  innerL.position.set(-boardW / 2, BT + 0.0004, 0);
  innerL.receiveShadow = true;
  leftSide.add(innerL);

  // tooled cover on the outside of the front board
  const coverPlane = new THREE.Mesh(new THREE.PlaneGeometry(boardW - 2 * RAD, boardD - 2 * RAD), coverMat);
  coverPlane.geometry.rotateX(Math.PI / 2);
  coverPlane.geometry.rotateY(Math.PI);
  coverPlane.position.set(-(boardW / 2), -0.0004, 0);
  leftSide.add(coverPlane);

  // ----- fittings: corner plates at the fore-edge corners, and a clasp at mid fore-edge -----
  // Low ones inside the boards, tall bosses on the front board's outside only: that board lies face
  // down under the open book, so its plates are left out before they would reach the desk.
  const outside = new THREE.Group();
  leftSide.add(outside);
  let swingClasp = null;
  if (fittings) {
    const inner = lattenMaterial(tex.latten, env, flame, false);
    const outer = lattenMaterial(tex.latten, env, flame, true);
    // side: the board's fore-edge (+1 right, -1 left); end: head (-1) or tail
    const fit = (type, parent, side, end = 1) => {
      const out = parent === outside;
      const mesh = new THREE.Mesh(fittings.getObjectByName(type).geometry, out ? outer : inner);
      mesh.name = type;
      mesh.position.set(side * boardW, out ? 0 : BT, type === "Corner" || type === "Outside" ? (end * boardD) / 2 : 0);
      mesh.scale.set(-side, out ? -1 : 1, end);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    for (const end of [-1, 1]) {
      fit("Corner", root, 1, end);
      fit("Corner", leftSide, -1, end);
      fit("Outside", outside, -1, end);
    }
    fit("Pin", leftSide, -1);
    fit("Catch", outside, -1);
    fit("Strap", root, 1);
    swingClasp = claspTongue(fit("Tongue", root, 1), reduced);
  }

  // ----- spine: calf drawn over a rounded back and five cords, tooled in gold -----
  // Rows across the back, close together over each cord (CORD: offset along the book and rise over
  // the back, in thousandths of the board's length and of a unit), so the hide dips on either side of
  // it, with slopes that match, and the mesh's normals stay continuous as the back flexes.
  const CORD = [[-25, 0], [-19, -1.2], [-15, 1], [-10, 8.2], [-3, 12.4], [3, 12.4], [10, 8.2], [15, 1], [19, -1.2], [25, 0]];
  const depth = 1000 * boardD;
  const spineN = 18;
  const zRows = [0.012, 0.024];
  const bump = [0, 0];
  CORDS.forEach((cord, i) => {
    zRows.push(((CORDS[i - 1] ?? 0) + cord) / 2);
    bump.push(0);
    for (const [offset, height] of CORD) {
      zRows.push(cord + offset / depth);
      bump.push(height / 7.5);
    }
  });
  zRows.push((CORDS.at(-1) + 1) / 2, 0.976, 0.988);
  bump.push(0, 0, 0);
  const nZ = zRows.length;
  // past both ends the hide rolls over a cord and turns back into the hollow by the leaves (CAP: how
  // far in from the end, how high over the back, in thousandths)
  const CAP = [[13, 1], [9, 4], [5, 4.6], [2, 3], [0.6, 0], [1, -4], [4, -9], [9, -11], [25, -12], [56, -12]];
  const stride = spineN + 1;
  const capRow = (end, j) => (nZ + (end < 0 ? 0 : CAP.length) + j) * stride;
  const spineGeo = new THREE.BufferGeometry();
  const spineRows = nZ + 2 * CAP.length;
  spineGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(spineRows * stride * 3), 3));
  const spineUv = new THREE.BufferAttribute(new Float32Array(spineRows * stride * 2), 2);
  spineGeo.setAttribute("uv", spineUv);
  for (let j = 0; j < nZ; j++) for (let i = 0; i <= spineN; i++) spineUv.setXY(j * stride + i, i / spineN, 1 - zRows[j]);
  const sIdx = [];
  for (let j = 0; j < nZ - 1; j++) {
    for (let i = 0; i < spineN; i++) {
      const a = j * stride + i;
      const c = a + stride;
      sIdx.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
  for (const end of [-1, 1]) {
    let last = end < 0 ? 0 : (nZ - 1) * stride;
    for (let j = 0; j < CAP.length; j++) {
      const row = capRow(end, j);
      // (the return ends inside the first fillet, so it stays plain)
      const inset = j < 5 ? 0.009 - 0.002 * j : (2 + 0.4 * CAP[j][0]) / depth;
      for (let i = 0; i <= spineN; i++) {
        spineUv.setXY(row + i, i / spineN, 0.5 - end * (0.5 - inset));
        if (i === spineN) continue;
        const a = i + (end < 0 ? row : last);
        const b = i + (end < 0 ? last : row);
        sIdx.push(a, a + 1, b, a + 1, b + 1, b);
      }
      last = row;
    }
  }
  spineGeo.setIndex(sIdx);
  const spine = new THREE.Mesh(spineGeo, spineMat);
  spine.castShadow = true;
  root.add(spine);
  const P = new THREE.Vector2();
  const T = new THREE.Vector2();
  function updateSpine(theta) {
    const closed = clamp01(-theta / Math.PI);
    const p = spineGeo.attributes.position.array;
    const pr = new THREE.Vector2(HINGE, 0.001);
    const rel = new THREE.Vector2(-HINGE, 0.001 - yA).rotateAround(new THREE.Vector2(0, 0), theta);
    const pl = new THREE.Vector2(rel.x, rel.y + yA);
    const ctrl = new THREE.Vector2(-0.16 * Math.sin(closed * Math.PI * 0.5), yA * closed);
    for (let i = 0; i <= spineN; i++) {
      const t = i / spineN;
      P.set((1 - t) * (1 - t) * pr.x + 2 * (1 - t) * t * ctrl.x + t * t * pl.x, (1 - t) * (1 - t) * pr.y + 2 * (1 - t) * t * ctrl.y + t * t * pl.y);
      T.set(2 * (1 - t) * (ctrl.x - pr.x) + 2 * t * (pl.x - ctrl.x), 2 * (1 - t) * (ctrl.y - pr.y) + 2 * t * (pl.y - ctrl.y)).normalize();
      // outward normal of the back; the cords stand out only across the rounded back of a closed book
      const lift = 0.0075 * closed * Math.pow(Math.sin(Math.PI * t), 0.6);
      for (let j = 0; j < nZ; j++) {
        const k = (j * (spineN + 1) + i) * 3;
        const o = lift * bump[j];
        p[k] = P.x - T.y * o;
        p[k + 1] = P.y + T.x * o;
        p[k + 2] = -boardD / 2 + zRows[j] * boardD;
      }
    }
    // the caps follow the end rows: rolled over the cord while the book is shut, folded flat into the
    // joint as it opens
    const flat = 1 - THREE.MathUtils.smoothstep(closed, 0, 0.19);
    for (const end of [-1, 1]) {
      const start = (end < 0 ? 0 : nZ - 1) * stride;
      for (let i = 0; i <= spineN; i++) {
        const a = 3 * (start + Math.max(i - 1, 0));
        const b = 3 * (start + Math.min(i + 1, spineN));
        const k = 3 * (start + i);
        const dx = p[b] - p[a];
        const dy = p[b + 1] - p[a + 1];
        const crown = Math.sin((i / spineN) * Math.PI);
        for (let j = 0; j < CAP.length; j++) {
          const [inward, height] = CAP[j];
          const rise = height * (1 - flat) - flat * (BT * 1000 - 5 + 4.9 * crown) * Math.min(1, j / 6);
          const at = capRow(end, j) + i;
          const s = (0.001 * rise) / Math.hypot(dx, dy);
          // (its grain keeps its scale as the hollow narrows to the width of the open joint)
          spineUv.setX(at, 0.5 + (i / spineN - 0.5) * (1 - flat * 0.9));
          p[at * 3] = p[k] - dy * s;
          p[at * 3 + 1] = Math.max(0.0004, p[k + 1] + dx * s);
          p[at * 3 + 2] = end * (boardD / 2 - 0.001 * inward);
        }
      }
    }
    spineUv.needsUpdate = true;
    spineGeo.attributes.position.needsUpdate = true;
    spineGeo.computeVertexNormals();
    spineGeo.computeBoundingSphere();
  }

  // ----- leaves -----
  const rightBlock = new THREE.Mesh(new THREE.BufferGeometry(), edgeMat);
  const leftBlock = new THREE.Mesh(new THREE.BufferGeometry(), edgeMat);
  rightBlock.castShadow = leftBlock.castShadow = true;
  rightBlock.receiveShadow = leftBlock.receiveShadow = true;
  root.add(rightBlock);
  leftSide.add(leftBlock);

  const fibre = tex.paperNormal;
  const rightMat = pageMaterial(0, { fibre });
  const leftMat = pageMaterial(1, { fibre });
  const rightPage = new THREE.Mesh(pageGeometry(1), rightMat);
  const leftPage = new THREE.Mesh(pageGeometry(-1), leftMat);
  rightPage.receiveShadow = leftPage.receiveShadow = true;
  rightPage.castShadow = leftPage.castShadow = false;
  rightPage.name = "page-right";
  leftPage.name = "page-left";
  root.add(rightPage);
  leftSide.add(leftPage);

  // overlay pages for the reduced-motion crossfade
  const fadeRightMat = pageMaterial(0, { transparent: true, fibre });
  const fadeLeftMat = pageMaterial(1, { transparent: true, fibre });
  const fadeRight = new THREE.Mesh(rightPage.geometry, fadeRightMat);
  const fadeLeft = new THREE.Mesh(leftPage.geometry, fadeLeftMat);
  fadeRight.visible = fadeLeft.visible = false;
  fadeRight.renderOrder = fadeLeft.renderOrder = 2;
  fadeRightMat.polygonOffset = fadeLeftMat.polygonOffset = true;
  fadeRightMat.polygonOffsetFactor = fadeLeftMat.polygonOffsetFactor = -2;
  root.add(fadeRight);
  leftSide.add(fadeLeft);

  // ----- turning leaves: front shows a right page, back shows the next left page -----
  // Leaf 0 is the ordinary page turn; all LEAVES fly together when the book riffles to a tale.
  const sheetCount = (NS + 1) * (NZ_SHEET + 1);
  const uvF = new Float32Array(sheetCount * 2);
  const uvB = new Float32Array(sheetCount * 2);
  for (let j = 0; j <= NZ_SHEET; j++) {
    for (let i = 0; i <= NS; i++) {
      const k = j * (NS + 1) + i;
      uvF[k * 2] = S[i] / W;
      uvB[k * 2] = 1 - S[i] / W;
      uvF[k * 2 + 1] = uvB[k * 2 + 1] = 1 - j / NZ_SHEET;
    }
  }
  const sheetIdx = new THREE.Uint16BufferAttribute(gridIndex(NS, NZ_SHEET, false), 1);
  const uvFAttr = new THREE.BufferAttribute(uvF, 2);
  const uvBAttr = new THREE.BufferAttribute(uvB, 2);
  function makeLeaf() {
    const pos = new THREE.BufferAttribute(new Float32Array(sheetCount * 3), 3);
    const norm = new THREE.BufferAttribute(new Float32Array(sheetCount * 3), 3);
    const geo = (uv) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", pos);
      g.setAttribute("normal", norm);
      g.setAttribute("uv", uv);
      g.setIndex(sheetIdx);
      return g;
    };
    const frontGeo = geo(uvFAttr);
    // the turning leaf glows a little with candlelight passing through the paper
    const frontMat = pageMaterial(0, { fibre });
    const backMat = pageMaterial(1, { fibre });
    for (const m of [frontMat, backMat]) {
      m.emissive.set(0xffd2a0);
      m.emissiveIntensity = 0;
    }
    backMat.side = THREE.BackSide;
    const front = new THREE.Mesh(frontGeo, frontMat);
    const back = new THREE.Mesh(geo(uvBAttr), backMat);
    front.castShadow = back.castShadow = true;
    front.receiveShadow = back.receiveShadow = true;
    front.frustumCulled = back.frustumCulled = false;
    const group = new THREE.Group();
    group.add(front, back);
    group.visible = false;
    root.add(group);
    return { group, frontMat, backMat, pos, norm, frontGeo };
  }
  const LEAVES = 7;
  const leaves = Array.from({ length: LEAVES }, makeLeaf);
  const sheet = leaves[0].group;
  const sheetFrontMat = leaves[0].frontMat;
  const sheetBackMat = leaves[0].backMat;

  const state = { hL: 0.01, hR: HT - 0.01, profL: null, profR: null };

  function setThickness(hL, hR) {
    state.hL = hL;
    state.hR = hR;
    state.profL = sideProfile(hL);
    state.profR = sideProfile(hR);
    writePage(rightPage.geometry, 1, state.profR);
    writePage(leftPage.geometry, -1, state.profL);
    writeBlock(rightBlock, 1, state.profR);
    writeBlock(leftBlock, -1, state.profL);
  }

  // Writes the sheet shape. e: 0 = resting on the right, 1 = resting on the left.
  // bend: curl amount (+ = free edge leads towards the left), lean: corner lift.
  const angF = new Float32Array(NS + 1);
  const xs = new Float32Array(NS + 1);
  const ys = new Float32Array(NS + 1);
  function shapeSheet(leaf, e, bend, lean, profFrom, profTo, lift) {
    const aR = profFrom.angles;
    const aL = profTo.angles;
    const y0 = profFrom.y0 + (profTo.y0 - profFrom.y0) * e;
    const p = leaf.pos.array;
    for (let j = 0; j <= NZ_SHEET; j++) {
      const zn = (j / NZ_SHEET) * 2 - 1; // -1 head .. +1 tail
      const rowBend = bend * (1 + lean * zn);
      for (let i = 0; i <= NS; i++) {
        const u = S[i] / W;
        const rest = aR[i] * (1 - e) + (Math.PI - aL[i]) * e;
        angF[i] = rest + rowBend * Math.pow(u, 1.35);
      }
      integrate(angF, y0, xs, ys);
      const z = -D / 2 + (j / NZ_SHEET) * D;
      for (let i = 0; i <= NS; i++) {
        const k = (j * (NS + 1) + i) * 3;
        p[k] = xs[i];
        p[k + 1] = ys[i] + lift;
        p[k + 2] = z;
      }
    }
    leaf.pos.needsUpdate = true;
    leaf.frontGeo.computeVertexNormals(); // writes into the shared normal attribute
    leaf.norm.needsUpdate = true;
  }

  // Page-turn pose of one leaf. t: 0..1 animation time, dir: +1 forward (right → left), -1 back.
  // `flutter` (riffle leaves) varies the curl a little so the leaves in flight never look stamped.
  function poseLeaf(leaf, t, dir, profFrom, profTo, flutter = 0) {
    const tt = clamp01(t);
    // the spine side swings with an S-curve; the free edge leads at first, then trails and lands last
    const e0 = leafSwing(tt);
    const e = dir > 0 ? e0 : 1 - e0;
    const curl = Math.sin(Math.PI * Math.pow(tt, 0.85) * 2) * (0.62 + flutter * 0.18) * (1 - tt * 0.25);
    const bend = dir * curl;
    const lean = (0.32 + flutter * 0.1) * Math.sin(Math.PI * tt);
    const lift = 0.0015 + 0.004 * Math.sin(Math.PI * tt);
    shapeSheet(leaf, e, bend, lean, profFrom, profTo, lift);
    const g = 1 - Math.sin(Math.PI * clamp01(tt * 1.1)) * 0.85;
    leaf.frontMat.userData.uniforms.uGutter.value = g;
    leaf.backMat.userData.uniforms.uGutter.value = g;
    // none while it lies on a block (as the page under it), so a leaf lifts off and lands unseen
    const glow = 0.28 * Math.sin(Math.PI * tt);
    leaf.frontMat.emissiveIntensity = glow;
    leaf.backMat.emissiveIntensity = glow;
  }
  const poseTurn = (t, dir, profFrom, profTo) => poseLeaf(leaves[0], t, dir, profFrom, profTo);

  // The right leaf tried while it is held down (a choice not made yet): a hand peels up its tail
  // corner by k (0..1), the head and the spine stay put. At k = 0 it lies exactly on the page.
  function poseHeld(k, profR, profL) {
    const leaf = leaves[0];
    shapeSheet(leaf, 0, 0.5 * k, 0.9, profR, profL, 0.0015 + 0.0015 * k);
    leaf.frontMat.userData.uniforms.uGutter.value = 1;
    leaf.backMat.userData.uniforms.uGutter.value = 1;
    leaf.frontMat.emissiveIntensity = leaf.backMat.emissiveIntensity = 0.08 * k;
  }

  function setCover(theta) {
    leftPivot.rotation.z = theta;
    updateSpine(theta);
    outside.visible = theta < -0.064;
    swingClasp?.(theta);
  }
  setCover(0);

  return {
    root,
    leftPage,
    rightPage,
    leftSide,
    leftPivot,
    fadeLeft,
    fadeRight,
    sheet,
    sheetFrontMat,
    sheetBackMat,
    leaves,
    rightMat,
    leftMat,
    coverMat,
    state,
    setThickness,
    poseTurn,
    poseLeaf,
    poseHeld,
    setCover,
    get cover() {
      return leftPivot.rotation.z;
    },
    pivotY: yA,
    // the title set on the cover art (`art`: { map, normal, orm }, images or bitmaps; main.js lets
    // their pixels go after the bake and decodes them again for the next one)
    makeCover(title, subtitle, art = tex.cover) {
      for (const k of ["map", "normalMap", "roughnessMap"]) coverMat[k]?.dispose();
      const t = coverMaps(art, title, subtitle);
      coverMat.map = t.map;
      coverMat.normalMap = t.normal;
      coverMat.roughnessMap = coverMat.metalnessMap = t.orm;
      coverMat.needsUpdate = true;
    },
    bounds: { x: W + SQUARE + HINGE, z: D / 2 + SQUARE },
  };
}
