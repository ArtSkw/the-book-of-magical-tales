// The room all round the desk (docs/pilot/CHAMBER_DIRECTION.md, direction B, "the painted room").
// The hearth's painting (room.js, "the chamber") is one bay of a real, low room: a box of 17 x 12.9
// x 7.4 units round the desk, its back wall the one the painting hangs on (more bays left and right
// of it, at oak posts on its edges), two side walls, a ceiling with three beams across it, and the
// floor running on into the dark. A camera anywhere in the trailer's envelope (§1.2) sees the room,
// never the clear colour behind it; the app's own poses see what they saw.
//
// The room is a shell: one merged geometry, one unlit material, one draw. Its walls are
// single-sided and face into the room, so a camera that leaves the box sees in through a wall, and
// the app's upright openings, which stand above the ceiling, see down through it. Every vertex
// carries the light the room is painted in (lightAt, §3.5): warm, dark, brown, never black, the
// hearth's terracotta on the plaster beside it. The three flames breathe on it there, each at its
// own pace (the hearth slow and near it, the lantern almost still, the candle a faint, quicker
// answer on the left wall), a multiply per vertex. The walls' paintings (the bays left and right of
// the hearth's, the hearth bay's upper part, both side walls) come from one atlas
// (textures/room_shell.webp, bake_room_shell.py), fetched once the book lies open (paint) and faded
// in over the vertex colours; those carry each panel's colours seen very much out of focus
// (PANELS, grid), so the room is whole from its first frame at no cost in bytes, and stays so on a
// weak device and with Save-Data, which never fetch it. Its code comes after the book is ready,
// so the room fades in from the clear colour when it arrives (arrive), its two programs built
// before its first frame; where the desk fills the frame (the reading pose) it is not drawn (cull).
// The beams' faces, the wall plate along the top of the back wall and the two curved braces that
// arch over the hearth's bay are cards: soft-edged oak drawn here, shown only while the camera is
// below ROOF_BELOW.
import * as THREE from "three";

// The box (§3.2): the side walls, the open front where the reader sits, the ceiling (2 m over the
// floor: low on purpose); the back wall and the floor are the hearth painting's (WALL_Z, FLOOR)
const BOX = { x0: -8, x1: 9, z1: 7.5, y1: 4.6 };
const BEAMS = [-3.9, -0.6, 2.7]; // the beams across the room: their faces' z (0.5 deep behind them)
const BEAM_Y = 4.0; // their undersides, and the wall plate's
const ROOF_BELOW = 3.4; // beams and braces only while the camera is lower (§3.2)
const APRON = { x0: -12, x1: 13, z1: 13 }; // the floor in the dark round the drawn one (room.js floorTexture)
// The room's atlas (bake_room_shell.py): each painted panel's slot (px from its top left), and its
// colours seen very much out of focus, columns x rows from the top left, corners included, sRGB
// as the painting holds them (printed by the bake).
const ATLAS = { w: 2048, h: 1024 };
const PANELS = {
  // the bay left of the hearth's, x -8..-2.6, from the painting's bottom edge to the ceiling
  // (prompts/room-bay-left.txt, bake_room_bay.py)
  bayL: {
    slot: [0, 0, 518, 712],
    grid: "12x16:38281e3a291d3b291d3a291d3b291d3b291d3b291d3b291d3c291d3c291d3d291d3d2a1e38281e3b291d3b291d3c291d3b291d3b291d3c291d3d291d3d291d3e291d3e291d3e2a1e38281d3b291d3c291d3d291d3c291d3c291d3e291d402a1e412a1d432a1d422a1d3f2a1e39281d3b291d3d291d3d291d3c291d3e291d402b223a2d2d3c2c28462a1e492a1d422a1e3a291d3d291d402a1d402a1d3e291d402a1d3e2d2935323a3830344b2b20542b1d482b1e3a291d3d291d402a1d402a1d3f291d412a1e402e283a343a3d3335542d20642e1d522c1e3a291d3f2a1d452a1d422a1d402a1d402a1e412c244534324c332f61302271311e5c2e1f3a291d3e2a1d422a1d432b1d412a1d402a1e422b21462d254f2e245e2e2070311e66301f3b291d3f2a1d452b1d4e2d1d412a1d402a1d432b1e472b1e4a2b1e4d2b1d632e1d652f1e3b291d412a1d462b1d4a2c1d432b1d492c1d58301d542e1d492b1d4a2b1d612e1d65301f3a291d3e2a1d422a1d412a1d422a1d482b1d58301d552f1d462b1d4b2a1d582d1d602f1e3a291d3e2a1d452a1d412a1d412a1d442b1d492c1d4d2e1f4c2d1e502b1d5f2c1d602e1e3a291d3e2a1d442a1d412a1d412a1d422a1d452a1d482b1d492b1d4c2b1d5f2d1d622e1e3b291d3f2a1d432a1d412a1d412a1d402a1d422a1d452a1d472a1d4c2b1d5c2d1d612e1e3d291d432a1d482b1d4b2b1d482b1d452a1d482a1d4e2b1d552c1d622d1d71301d6c301e3f291d472a1d4c2b1d512c1d4d2b1d492a1d4c2b1d522b1d5b2c1d672e1d702f1d672f1e",
  },
  // the upper part of the hearth's bay, y 1.03..2.78 (bake_room.py lens)
  upperC: {
    slot: [0, 720, 806, 168],
    grid: "18x5:3c2a1e3a291d3a291d3b291d3b291d3b291d3b291d3b291d3b291d3b291d3b291d3a291d3a291d3a291d3a291d3a291d3a291d3c2a1e3c2a1e3b291d3b291d3c291d3c291d3c291d3c291d3c291d3b291d3c291d3c291d3b291d3b291d3b291d3a291d3a291d3a291d3c2a1e3d2a1e3c291d3e291d402a1d412a1d402a1d402a1d3e2a1d3d2a1d3e2a1d3f2a1d3e2a1d3d2a1d3c2a1d3b291d3b291d3b291d3c2a1e3e2a1e402a1d462a1d492b1d4a2c1d4a2c1d482c1d432b1d402b1d452c1e462d1e452d1e412c1e3e2b1d3d2a1d3c291d3b291d3d2a1f3f2a1e442a1d4e2b1d522d1d522f1d552f1d522e1d4a2d1d452d1e4c2e1f51301f4e2f1f472e1f412c1e3e2b1d3d2a1d3c291d3d2a1f",
  },
  // the bay right of the hearth's, x 5.8..9: the door, the hat and the satchel (room-bay-right.txt)
  bayR: {
    slot: [526, 0, 307, 712],
    grid: "8x16:3c2a1f3a291d3b291d3a291d3a291d3a291d39291d37281e3c2a1f3b291d3b291d3b291d3a291d3a291d39291d37281e3c2a1f3b291d3b291d3b291d3b291d3a291d3a291d37281e3c2a1f3b291d3b291d3b291d3b291d3b291d3a291d38281d3d2a1f3c291d3e291d3d291d3c291d3c291d3a291d39281d3d2a1f402a1d422a1d402a1d3e2a1d3d291d3b291d39281d3f2a1f442b1e432a1d3f2a1d3e2a1d3e2a1d3b291d39281d402b1f432a1e412a1d3f2a1d3e2a1d3e2a1d3b291d39281d422b1f472b1e472b1e412a1d3e2a1d3e2a1d3c291d39281d442b1f492c1e492c1e432a1d402a1d3f2a1d3c291d39281d422b1f452b1e462b1e432a1d402a1d3e2a1d3b291d39281d3f2b1f432a1e442b1e412a1d3f2a1d3f2a1d3c291d39281d3e2a1f402a1d422a1d3f2a1d3d2a1d3e2a1d3c291d39281d3e2a1f3f2a1d412a1d3f2a1d3e2a1d3d2a1d3b291d39281d402b1f432b1e442b1d412a1d3f2a1d3d291d3b291d39281d402b1f432a1d432a1d412a1d3e2a1d3d291d3b291d39281d",
  },
  // the left side wall, its picture from the open front (z 7.5) to the corner: a shawl on a hook,
  // the box bed in its alcove, a stool with a candle (room-side-left-b.txt, the author's pick)
  sideL: {
    slot: [841, 0, 826, 474],
    grid: "14x9:34251934251934251935251935251935251935251935251935251935251935251935251935251935251b35251935251935251936251936251935251936251936251935251935251935251935251936251935261b35251935251936251937251938261937251937251938251935251935251935251936251937251937261a35251936251937251937251939261938251939251938251936251936251937261939261938261938261b3625193725193826193725193926193926193926193b27193a26193a271a3f291a3e281a39261a39261b36251937251939261a3826193a26193b26193c261a43281a42281a3e271a3d27193f271a39261a39271b36251937251939261a3a271a3c271a3b26193c261a3c261a3d271a3b271a3b261a3a261a38261a39271b35251936251937261939261a3a261a39251939251939261a39261a39261a39261a39261a37261a39261b3525193525193525193625193725193825193926193b26193b26193b26193b261939261937251937261a",
  },
  // the right side wall, from the corner (z -5.4) to the open front: the dresser (room-side-right.txt)
  sideR: {
    slot: [841, 482, 826, 474],
    grid: "14x9:39281d3a291d3a291d3a291d3a291d3a291d3a291d3a291d3a291d3a291d3a291d3a291d3a291d3a291d39281d3b291d3b291d3b291d3b291d3b291d3b291d3b291d3b291d3b291d3b291d3a291d3a291d3a291d3c291d402b1d3f2a1d3c2a1d3b291d3b291d3c291d3e2a1d3d2a1d3c291d3c291d3a291d3a291d3a291d3e2a1d402a1d3e2a1d3c291d3c291d3b291d3e2a1d412b1d3f2a1d3d2a1d3d291d3b291d3a291d3a291d422b1d422b1d3e2a1d3d291d3e2a1d3c291d3f2a1d432c1d402b1d3f2a1d3e2a1d3c291d3b291d3b291d432b1d442b1d3f2a1d3e2a1d3e2a1d3c291d3e2a1d402b1d3e2a1d3f2a1d3f2a1d3c291d3b291d3b291d402a1d432a1d402a1d3e2a1d3d2a1d3c291d3c291d3c291d3c291d3d2a1d3f2a1d3c291d3b291d3b291d3d291d3f2a1d3f2a1d3d2a1d3d2a1d3c291d3c291d3c291d3b291d3b291d3c2a1d3c291d3b291d3b291d3e291d402a1d3e2a1d3d2a1d3c291d3c291d3c291d3c291d3b291d3b291d3b291d3b291d3a291d3a291d",
  },
};
// Colours as a painting's texel holds them, in linear light: on screen (after the room's dim and the
// renderer's ACES) AIR reads #1a0e08 (the firelit air, bake_room.py), DARK #160c07 (the corners and
// the ceiling), POST #1f1009 (the oak posts at the bays' seams); the floor's dark (at.floorDark) #150b06
const AIR = [0.042, 0.022, 0.012];
const DARK = [0.0349, 0.0199, 0.0132];
const POST = [0.0495, 0.0247, 0.0152];
const WARM = [1, 0.1, 0]; // the hearth's light on plaster, as the painting has it (deep red-orange)
// the clear colour round the painting before the room comes (room.js, #0b0604), as a colour that
// reads #0b0604 after the renderer's ACES: where the room fades in from
const CLEAR = [0.01184, 0.00766, 0.00577];
const CORNERS = [-1, -1, 1, -1, 1, 1, -1, 1]; // the frame's corners, x y in turn (cull)

const lerp = (a, b, k) => a + (b - a) * k;
const smooth01 = (a, b, x) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
// The wall above the hearth graded down as the painting is (bake_room.py, §3.5): 70 % at y = 1.0,
// 40 % at 2.0, nothing by 3.2
const grade = (y) => (y <= 0.4 ? 1 : y < 1 ? 1 - (0.3 * (y - 0.4)) / 0.6 : y < 2 ? 0.7 - 0.3 * (y - 1) : Math.max(0, (0.4 * (3.2 - y)) / 1.2));

// `at`: where things are in the room (room.js): floor, wallZ, wall (the hearth bay: x0, x1, its
// bottom y0, top y1, the whole painting's top y2), fire, lantern and flame (Vector3s), floorDark
// (the drawn floor's darkest, linear: the apron round it), desk (its top at y = 0: half width x,
// back and front edges z0, z1; flat to 0.025 of them, where its edges round off).
// `smooth`: the GLSL of textureSmoothGrad (room.js BSPLINE). `weak`: no atlas, ever.
export function makeChamberRoom({ at, smooth, weak, renderer }) {
  const { wall, fire, lantern, flame } = at;
  const Z = at.wallZ - 0.01; // the shell's back wall, just behind the painting: no seam, never a crack
  // (on an edge two panels share, a vertex takes the first one's colour: the hearth bay's upper part
  // first, so the hidden ring behind the painting's top edge, which shows by a hair at its rim from
  // above, has the colours of what is just over it)
  // Each panel lies on a wall ("back": u is x; "left", "right": u is z) between u0 and u1, y0 and y1;
  // its picture runs from u0 to u1 left to right as seen from inside the room, but for the left
  // wall's, which runs from the open front to the corner (flip).
  const F = at.floor;
  const rects = {
    upperC: { on: "back", u0: wall.x0, u1: wall.x1, y0: wall.y1, y1: wall.y2 },
    bayL: { on: "back", u0: BOX.x0, u1: wall.x0, y0: wall.y0, y1: BOX.y1 },
    bayR: { on: "back", u0: wall.x1, u1: BOX.x1, y0: wall.y0, y1: BOX.y1 },
    sideL: { on: "left", u0: Z, u1: BOX.z1, y0: F, y1: BOX.y1, flip: true },
    sideR: { on: "right", u0: Z, u1: BOX.z1, y0: F, y1: BOX.y1 },
  };
  // how far across its picture a point at u lies (0 at the picture's left edge, 1 at its right)
  const across = (r, u) => (r.flip ? (r.u1 - u) / (r.u1 - r.u0) : (u - r.u0) / (r.u1 - r.u0));
  const grids = {};
  for (const [name, p] of Object.entries(PANELS)) {
    const [size, hex] = p.grid.split(":");
    const [nx, ny] = size.split("x").map(Number);
    const c = new Float32Array(nx * ny * 3);
    for (let i = 0; i < c.length; i++) c[i] = toLinear(parseInt(hex.substr(i * 2, 2), 16) / 255);
    grids[name] = { nx, ny, c };
  }
  // a painted panel's colour at (u, y) on a wall, seen very much out of focus (bilinear in its
  // grid); null where no panel is
  const panelAt = (on, u, y) => {
    for (const [name, r] of Object.entries(rects)) {
      if (r.on !== on || u < r.u0 - 1e-4 || u > r.u1 + 1e-4 || y < r.y0 - 1e-4 || y > r.y1 + 1e-4) continue;
      const { nx, ny, c } = grids[name];
      const gx = Math.min(nx - 1.001, Math.max(0, across(r, u) * (nx - 1)));
      const gy = Math.min(ny - 1.001, Math.max(0, ((r.y1 - y) / (r.y1 - r.y0)) * (ny - 1)));
      const i = Math.floor(gx);
      const j = Math.floor(gy);
      const fx = gx - i;
      const fy = gy - j;
      const v = (ii, jj, k) => c[(jj * nx + ii) * 3 + k];
      return [0, 1, 2].map((k) => lerp(lerp(v(i, j, k), v(i + 1, j, k), fx), lerp(v(i, j + 1, k), v(i + 1, j + 1, k), fx), fy));
    }
    return null;
  };
  // The light the room is painted in (§3.5), as a painting's texel would hold it: the air, darker
  // towards the ceiling, the open front and the far corners; the hearth's light on the plaster
  // beside it, falling to the air within about 3.8 units as the painting's does; a little of it on
  // what looks down over the hearth; the candle's faint lift on the left wall; the oak posts.
  // `down`: the face looks down (the ceiling, a beam's underside).
  const lightAt = (x, y, z, down = false) => {
    const dk = Math.min(1, 0.8 * smooth01(2.6, BOX.y1, y) + 0.6 * smooth01(2.5, BOX.z1, z) + 0.5 * smooth01(5, 9, Math.abs(x - 0.5)));
    const d = Math.hypot(x - fire.x, y - fire.y, z - fire.z);
    let w = 0.3 * smooth01(3.8, 2.3, d) ** 1.5 * grade(y);
    if (down) w += 0.03 * Math.exp(-((x - fire.x) ** 2 + (z - fire.z) ** 2) / 6);
    const out = AIR.map((a, k) => lerp(a, DARK[k], dk) + w * WARM[k]);
    if (x <= BOX.x0 + 1e-3) {
      const c = 1 + 0.06 * Math.exp(-((z - flame.z) ** 2 + (y - flame.y) ** 2) / 12);
      for (let k = 0; k < 3; k++) out[k] *= c;
    }
    const p = Math.min(Math.abs(x - wall.x0), Math.abs(x - wall.x1));
    if (z < at.wallZ + 0.1 && p < 0.25) for (let k = 0; k < 3; k++) out[k] = lerp(out[k], POST[k], smooth01(0.25, 0, p));
    return out;
  };
  // how much each flame's flicker reaches a point (§3.5): the fire to 7 units, the lantern to 2.5;
  // the candle on the left wall only (§3.5: its answer there; in bay L it would set the window's
  // night flickering), whole out to the wall's nearest point (6.8 units from the flame) and gone by
  // 8, so that its answer can be seen (LIVE), and so already gone at the corner (8.2)
  const flamesAt = (x, y, z) => [
    Math.max(0, 1 - Math.hypot(x - fire.x, y - fire.y, z - fire.z) / 7),
    Math.max(0, 1 - Math.hypot(x - lantern.x, y - lantern.y, z - lantern.z) / 2.5),
    x <= BOX.x0 + 1e-3 ? smooth01(8, 6.8, Math.hypot(x - flame.x, y - flame.y, z - flame.z)) : 0,
  ];

  // ---- the shell: quads on grids, each with its own four vertices (a painted cell and its unpainted
  // neighbour share positions and colours, not their texture), every seam on a grid line
  const pos = [];
  const col = [];
  const lit = [];
  const painted = [];
  const uv = [];
  const index = [];
  // a grid on a plane: point(u, v) -> [x, y, z]; us, vs its lines; normal: which side it faces;
  // colour(x, y, z); on: the wall it is, if its cells may be painted (v is then y)
  function grid(point, us, vs, normal, { colour, on = null, skip = () => false }) {
    const nrm = new THREE.Vector3(...normal);
    for (let j = 0; j < vs.length - 1; j++) {
      for (let i = 0; i < us.length - 1; i++) {
        const [u0, u1, v0, v1] = [us[i], us[i + 1], vs[j], vs[j + 1]];
        if (skip(u0, u1, v0, v1)) continue;
        const [cu, cv] = [(u0 + u1) / 2, (v0 + v1) / 2];
        const name = on && Object.keys(rects).find((k) => rects[k].on === on && cu > rects[k].u0 && cu < rects[k].u1 && cv > rects[k].y0 && cv < rects[k].y1);
        const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
        const corners = uvs.map(([u, v]) => point(u, v));
        const base = pos.length / 3;
        corners.forEach((p, k) => {
          pos.push(...p);
          col.push(...colour(...p));
          lit.push(...flamesAt(...p));
          if (name) {
            const r = rects[name];
            const [sx, sy, sw, sh] = PANELS[name].slot;
            const pu = across(r, uvs[k][0]);
            const pv = (uvs[k][1] - r.y0) / (r.y1 - r.y0);
            uv.push((sx + pu * sw) / ATLAS.w, 1 - (sy + (1 - pv) * sh) / ATLAS.h);
          } else uv.push(0, 0);
          painted.push(name ? 1 : 0);
        });
        // wound so the face looks along `normal`
        const [a, b, , d] = corners.map((p) => new THREE.Vector3(...p));
        const ccw = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).dot(nrm) > 0;
        index.push(...(ccw ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((k) => base + k));
      }
    }
  }
  const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  // the back wall: the left bay, the hearth's bay (behind its painting, and the painting's upper part
  // above it), the right bay, and the wall up to the ceiling; columns closer near the posts, where
  // the hearth's light falls off within a unit
  const ucols = range(wall.x0, wall.x1, grids.upperC.nx - 1);
  const urows = range(wall.y1, wall.y2, grids.upperC.ny - 1);
  const xs = [BOX.x0 - 0.1, BOX.x0, -7.2, -6.4, -5.6, -4.8, -4.1, -3.6, -3.2, -2.85, ...ucols, wall.x1 + 0.25, 6.5, 7.2, 7.9, 8.5, BOX.x1, BOX.x1 + 0.1];
  const ys = [F - 0.1, wall.y0, -2.2, -1.5, -0.8, -0.2, 0.4, ...urows, 3.2, 3.9, BOX.y1, BOX.y1 + 0.05];
  grid((x, y) => [x, y, Z], xs, ys, [0, 0, 1], {
    colour: (x, y, z) => panelAt("back", x, y) ?? lightAt(x, y, z),
    on: "back",
    // (deep behind the painting: never seen; a ring is kept round its edges)
    skip: (x0, x1, y0, y1) => x0 > wall.x0 + 0.4 && x1 < wall.x1 - 0.4 && y1 < wall.y1 - 0.3,
  });
  // the side walls, from behind the back wall to the open front, the floor to the ceiling; painted
  // from the back wall's own plane (Z), so no sliver of the unpainted strip behind it stands in
  // front of it at the corner (a bright hairline there, the strip's light over a dimmed painting)
  const zs = [at.wallZ - 0.1, Z, -4.6, -3.6, -2.6, -1.6, -0.6, 0.4, 1.4, 2.4, 3.4, 4.6, 5.8, BOX.z1];
  const hs = [F - 0.1, F, -1.8, -0.7, 0.4, 1.5, 2.6, 3.6, BOX.y1, BOX.y1 + 0.05];
  grid((z, y) => [BOX.x0, y, z], zs, hs, [1, 0, 0], { colour: (x, y, z) => panelAt("left", z, y) ?? lightAt(x, y, z), on: "left" });
  grid((z, y) => [BOX.x1, y, z], zs, hs, [-1, 0, 0], { colour: (x, y, z) => panelAt("right", z, y) ?? lightAt(x, y, z), on: "right" });
  // the ceiling, and the beams' undersides under it
  const cx = range(BOX.x0 - 0.1, BOX.x1 + 0.1, 12);
  grid((x, z) => [x, BOX.y1, z], cx, zs, [0, -1, 0], { colour: (x, y, z) => lightAt(x, y, z, true) });
  for (const bz of BEAMS) grid((x, z) => [x, BEAM_Y, z], cx, [bz - 0.5, bz], [0, -1, 0], { colour: (x, y, z) => lightAt(x, y, z, true) });
  // the floor in the dark round the drawn one, just under it where they overlap
  const fy = F - 0.004;
  const apron = () => at.floorDark;
  grid((x, z) => [x, fy, z], range(APRON.x0, -6.9, 2), range(at.wallZ - 0.1, APRON.z1, 4), [0, 1, 0], { colour: apron });
  grid((x, z) => [x, fy, z], range(10.9, APRON.x1, 1), range(at.wallZ - 0.1, APRON.z1, 4), [0, 1, 0], { colour: apron });
  grid((x, z) => [x, fy, z], range(-6.9, 10.9, 4), range(4.5, APRON.z1, 2), [0, 1, 0], { colour: apron });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute("flames", new THREE.Float32BufferAttribute(lit, 3));
  geo.setAttribute("paint", new THREE.Float32BufferAttribute(painted, 1));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeBoundingSphere();
  // the flames' live light (§3.5): colour = painting x dim x (1 + 0.10 wFire (f - 1) + 0.05 wLantern
  // (l - 1) + 0.39 wCandle (c - 1)); uOn: the atlas fading in over the vertex colours; uIn: the room
  // fading in from the clear colour as it arrives. The candle's flicker (main.js) swings at most
  // 0.15 either side of 1, so its answer on the left wall is at most 6 % of the wall's value (§3.5;
  // the first value, 0.04, was never seen)
  const uniforms = { uFire: { value: 1 }, uLantern: { value: 1 }, uCandle: { value: 1 }, uOn: { value: 0 }, uShow: { value: 1 }, uIn: { value: 0 } };
  const LIVE_VERTEX = /* glsl */ `
attribute vec3 flames;
uniform float uFire, uLantern, uCandle;
varying float vLive;`;
  const LIVE = "vLive = 1.0 + 0.10 * flames.x * (uFire - 1.0) + 0.05 * flames.y * (uLantern - 1.0) + 0.39 * flames.z * (uCandle - 1.0);";
  // Weak devices and Save-Data never get the atlas: no map, so the shader never samples one. On the
  // full tier a 1 x 1 stand-in holds its place until it comes (the program then stays the same).
  const stand = weak ? null : new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  if (stand) stand.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({ map: stand, vertexColors: true, fog: false });
  mat.dithering = true;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\n${LIVE_VERTEX}\nattribute float paint;\nuniform float uOn;\nvarying float vPaint;`)
      .replace("#include <color_vertex>", `#include <color_vertex>\n${LIVE}\nvPaint = paint * uOn;`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${smooth}\nvarying float vLive;\nvarying float vPaint;\nuniform float uIn;`)
      .replace("#include <map_fragment>", "")
      .replace(
        "#include <color_fragment>",
        `vec3 roomC = vColor.rgb;
#ifdef USE_MAP
  vec2 roomGx = dFdx(vMapUv), roomGy = dFdy(vMapUv);
  if (vPaint > 0.0) roomC = mix(roomC, textureSmoothGrad(map, vMapUv, roomGx, roomGy).rgb, vPaint);
#endif
  diffuseColor.rgb = mix(vec3(${CLEAR.join(", ")}), diffuseColor.rgb * roomC * vLive, uIn);`
      );
  };
  mat.customProgramCacheKey = () => "chamber-room";
  const shell = new THREE.Mesh(geo, mat);
  shell.renderOrder = 2; // after the desk (1): what it covers is never shaded

  // ---- the cards: the beams' faces, the wall plate, the braces (§3.3)
  const cards = makeCards(lightAt, flamesAt, { wall, Z: at.wallZ });
  const cardMat = new THREE.MeshBasicMaterial({ map: cardTexture(), vertexColors: true, transparent: true, premultipliedAlpha: true, depthWrite: false, fog: false });
  cardMat.dithering = true;
  cardMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\n${LIVE_VERTEX}\nuniform float uShow;`)
      .replace("#include <color_vertex>", `#include <color_vertex>\n${LIVE}`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed *= uShow;"); // hidden: every vertex at one point
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vLive;\nuniform float uIn;")
      // the oak drawn premultiplied (no dark fringe where it is filtered), its colour stored as sRGB
      .replace(
        "#include <map_fragment>",
        `vec4 cardT = texture2D(map, vMapUv);
  diffuseColor.a *= cardT.a * uIn;
  diffuseColor.rgb *= sRGBTransferEOTF(vec4(cardT.rgb / max(cardT.a, 1e-3), 1.0)).rgb;`
      )
      .replace("#include <color_fragment>", "diffuseColor.rgb *= vColor.rgb * vLive;");
  };
  cardMat.customProgramCacheKey = () => "chamber-cards";
  const cardMesh = new THREE.Mesh(cards, cardMat);
  cardMesh.renderOrder = -1; // the first of the see-through things: everything else is nearer
  cardMesh.onBeforeRender = (r_, s_, camera) => (uniforms.uShow.value = camera.position.y < ROOF_BELOW ? 1 : 0);

  const group = new THREE.Group();
  group.add(shell, cardMesh);
  // the atlas, fetched once (paint), faded in over 1.2 s; the room itself, in over 0.6 s as it
  // arrives (at: when it began; null before, Infinity once it is whole or while the atlas loads)
  const fade = { at: null };
  const rise = { at: null };
  function paint(base) {
    if (!stand || fade.at !== null) return;
    fade.at = Infinity;
    new THREE.TextureLoader().load(
      `${base}assets/book3d/textures/room_shell.webp`,
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.generateMipmaps = false; // always seen magnified
        t.minFilter = THREE.LinearFilter;
        renderer.initTexture(t); // uploaded now, not in the frame it first shows
        mat.map = t;
        stand.dispose();
        fade.at = performance.now();
      },
      undefined,
      (e) => console.warn("[book] the room's paintings did not load; it stays in its own colours", e)
    );
  }
  // a fade's share of its way, eased; it ends (Infinity) once whole
  const step = (f, ms) => {
    const k = Math.min(1, (performance.now() - f.at) / ms);
    if (k === 1) f.at = Infinity;
    return k * k * (3 - 2 * k);
  };
  // f, l: the hearth's flicker and the lantern's breath (1 with reduced motion: still)
  function update(f, l) {
    uniforms.uFire.value = f;
    uniforms.uLantern.value = l;
    if (rise.at !== null && rise.at !== Infinity) uniforms.uIn.value = step(rise, 600);
    if (fade.at !== null && fade.at !== Infinity) uniforms.uOn.value = step(fade, 1200);
  }
  // The room is not drawn while the desk fills the frame: the rays through the frame's four corners
  // all land on the desk top's flat (IN inside its edges). The flat is convex, so every ray of the
  // frame lands on it, and nothing of the room stands between it and a camera above it: no pixel
  // of the room can show (the reading poses; the shell's bounds hold every camera, so the frustum
  // never leaves it out). Measured: in every reading pose the room drew no pixel.
  const eye = new THREE.Vector3();
  const ray = new THREE.Vector3();
  const IN = 0.03;
  function cull(camera) {
    camera.updateMatrixWorld();
    eye.setFromMatrixPosition(camera.matrixWorld);
    let covered = eye.y > 0;
    for (let i = 0; covered && i < 8; i += 2) {
      ray.set(CORNERS[i], CORNERS[i + 1], 0.5).unproject(camera).sub(eye);
      const t = ray.y < 0 ? -eye.y / ray.y : -1;
      const px = eye.x + ray.x * t;
      const pz = eye.z + ray.z * t;
      covered = t > 0 && Math.abs(px) < at.desk.x - IN && pz > at.desk.z0 + IN && pz < at.desk.z1 - IN;
    }
    group.visible = !covered;
  }
  return {
    group,
    mats: [mat, cardMat],
    update,
    paint,
    cull,
    arrive: () => (rise.at = performance.now()),
    candle: (c) => (uniforms.uCandle.value = c),
  };
}

// The cards' geometry: each a quad facing the room, coloured by the light where it hangs (relative to
// the room's darkest, so the oak is never darker than drawn), its oak from cardTexture.
const BEAM_V = [1 - 64 / 512, 1]; // the beam's strip in the card texture (v, bottom to top)
const BRACE = { u: [0, 256 / 512], v: [1 - 320 / 512, 1 - 72 / 512], w: 2.15, h: 2.05 }; // the brace's region and its size in units
function makeCards(lightAt, flamesAt, { wall, Z }) {
  const pos = [];
  const col = [];
  const lit = [];
  const uv = [];
  const index = [];
  // a quad from its four corners (counter-clockwise seen from the room) and their uvs
  const quad = (pts, uvs, down = false) => {
    const base = pos.length / 3;
    pts.forEach((p, i) => {
      pos.push(...p);
      const c = lightAt(...p, down);
      col.push(...c.map((v, k) => v / DARK[k]));
      lit.push(...flamesAt(...p));
      uv.push(...uvs[i]);
    });
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  // the beams' faces and the wall plate along the top of the back wall (split along x, so their
  // light follows the room's), a hair into the side walls
  const xs = [BOX.x0 - 0.05, -5.5, -3, -1, 1, 3, 5.5, BOX.x1 + 0.05];
  const u = (x) => (x - xs[0]) / (xs[xs.length - 1] - xs[0]);
  for (const z of [Z + 0.04, ...BEAMS]) {
    for (let i = 0; i < xs.length - 1; i++) {
      const [a, b] = [xs[i], xs[i + 1]];
      quad(
        [[a, BEAM_Y, z], [b, BEAM_Y, z], [b, BOX.y1 + 0.02, z], [a, BOX.y1 + 0.02, z]],
        [[u(a), BEAM_V[0]], [u(b), BEAM_V[0]], [u(b), BEAM_V[1]], [u(a), BEAM_V[1]]],
        true
      );
    }
  }
  // the two braces, springing from the posts at y = 2.2 and curving in to the wall plate: the
  // rounded arch over the hearth's bay. In the wall's plane, a little before it (a timber's depth,
  // and clear of the posts' colour in lightAt); the right one the left one mirrored: the post's side
  // of the drawing (u = 0) always at the post.
  const y0 = 2.2;
  const z = Z + 0.12;
  for (const [xa, s] of [[wall.x0, 1], [wall.x1, -1]]) {
    const xb = xa + s * BRACE.w;
    const pts = [[xa, y0, z], [xb, y0, z], [xb, y0 + BRACE.h, z], [xa, y0 + BRACE.h, z]];
    const uvs = [[BRACE.u[0], BRACE.v[0]], [BRACE.u[1], BRACE.v[0]], [BRACE.u[1], BRACE.v[1]], [BRACE.u[0], BRACE.v[1]]];
    // counter-clockwise from the room: the right one's corners run the other way along x
    if (s > 0) quad(pts, uvs);
    else quad([pts[1], pts[0], pts[3], pts[2]], [uvs[1], uvs[0], uvs[3], uvs[2]]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute("flames", new THREE.Float32BufferAttribute(lit, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeBoundingSphere();
  return geo;
}

// Smoke-dark oak, drawn: a beam's face (a strip, its grain along it, its lower arris catching a
// little light, its bottom edge soft) and one brace (a curved band, its inner edge lit from below).
// Colours as a painting's texel holds them in the room's darkest light (lightAt / DARK brightens
// them where the room is lighter): on screen the beams about #1a0e08 against a #160c07 ceiling, the
// braces about #140b06 against the plaster, their lit edge warmer. Premultiplied, its colours sRGB.
function cardTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  let seed = 31;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // the beam: rows 0..64 (its top at the ceiling), soft over its last 5 px
  const beam = g.createLinearGradient(0, 0, 0, 64);
  beam.addColorStop(0, "#33251c");
  beam.addColorStop(0.7, "#3a2a20");
  beam.addColorStop(0.86, "#4a3022"); // the arris
  beam.addColorStop(0.92, "#3e2a1f");
  beam.addColorStop(1, "#3e2a1f");
  g.fillStyle = beam;
  g.fillRect(0, 0, 512, 64);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = rnd() < 0.5 ? `rgba(70,48,34,${0.15 + rnd() * 0.2})` : `rgba(36,26,20,${0.2 + rnd() * 0.25})`;
    g.fillRect(rnd() * 512, 3 + rnd() * 52, 30 + rnd() * 160, 1 + rnd() * 2);
  }
  g.globalCompositeOperation = "destination-out";
  const edge = g.createLinearGradient(0, 58, 0, 64);
  edge.addColorStop(0, "rgba(0,0,0,0)");
  edge.addColorStop(1, "rgba(0,0,0,1)");
  g.fillStyle = edge;
  g.fillRect(0, 58, 512, 6);
  g.globalCompositeOperation = "source-over";
  // the brace: rows 72..320, cols 0..256 (2.15 x 2.05 units), a quarter of an elliptic band whose
  // centre is the region's bottom right; its inner edge (the arch) faces down into the bay
  const [bx, by, bw, bh] = [0, 72, 256, 248];
  const sx = bw / BRACE.w;
  const sy = bh / BRACE.h;
  const cx = bx + bw;
  const cy = by + bh;
  const t = 0.25; // the brace's thickness in units
  const band = (ox, oy) => {
    g.beginPath();
    g.ellipse(cx, cy, (BRACE.w - ox) * sx, (BRACE.h - oy) * sy, 0, Math.PI, Math.PI * 1.5);
    g.ellipse(cx, cy, (BRACE.w - t + ox) * sx, (BRACE.h - t + oy) * sy, 0, Math.PI * 1.5, Math.PI, true);
    g.closePath();
  };
  const wood = g.createRadialGradient(cx, cy, (BRACE.h - t) * sy, cx, cy, BRACE.h * sy);
  wood.addColorStop(0, "#5a3020"); // the arch's edge, lit from below by the fire
  wood.addColorStop(0.16, "#3c271d");
  wood.addColorStop(1, "#2f221b");
  g.fillStyle = wood;
  band(0, 0);
  g.fill();
  // softened: a slightly larger, fainter band under it
  g.globalCompositeOperation = "destination-over";
  g.fillStyle = "rgba(47,34,27,0.5)";
  band(-0.02, -0.02);
  g.fill();
  // its foot grows out of the post's painted oak (no cut end over the painting)
  g.globalCompositeOperation = "destination-out";
  const foot = g.createLinearGradient(0, cy - 0.45 * sy, 0, cy);
  foot.addColorStop(0, "rgba(0,0,0,0)");
  foot.addColorStop(1, "rgba(0,0,0,1)");
  g.fillStyle = foot;
  g.fillRect(bx, cy - 0.45 * sy, bw, 0.45 * sy);
  // and its head runs on into the wall plate it lies over (no cut end there either)
  const head = g.createLinearGradient(cx - 0.6 * sx, 0, cx, 0);
  head.addColorStop(0, "rgba(0,0,0,0)");
  head.addColorStop(1, "rgba(0,0,0,1)");
  g.fillStyle = head;
  g.fillRect(cx - 0.6 * sx, by, 0.6 * sx, 0.5 * sy);
  g.globalCompositeOperation = "source-over";
  const tex = new THREE.CanvasTexture(c);
  tex.premultiplyAlpha = true;
  tex.colorSpace = THREE.NoColorSpace; // decoded in the shader, after the alpha is taken out
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}
