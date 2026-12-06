# Bakes the room's atlas (textures/room_shell.webp, see "the room all round" in src/book/room.js and
# docs/pilot/CHAMBER_DIRECTION.md §3.3-3.4): the painted panels of the room round the hearth's
# bay, each in its slot of one 2048 x 1024 texture, out of focus as the hearth's painting is. Prints,
# for each panel, a coarse grid of its colours (SHELL_GRID in room.js): the room's vertex colours,
# so the room looks right before the atlas comes in, and on a weak device or with Save-Data,
# which never fetch it.
#   bake_room_shell.py <out webp> [quality]   (run from this folder, after bake_room.py lens)
# Panels, each from prototypes/graded/ when it exists (a panel not yet painted keeps a flat slot):
#   bayL    room-bay-left.png   the bay left of the hearth's, x -8..-2.6 (bake_room_bay.py left)
#   upperC  room-upper-c.png    the upper part of the hearth's bay, y 1.03..2.78 (bake_room.py lens)
#   bayR    room-bay-right.png  the bay right of the hearth's, x 5.8..9 (bake_room_bay.py right)
#   sideL   room-side-left-b.png  the left side wall, z 7.5..-5.4 left to right (bake_room_bay.py side-left)
#   sideR   room-side-right.png the right side wall, z -5.4..7.5 left to right (bake_room_bay.py side-right)
import os
import sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
GRADED = os.path.join(HERE, "../../graded")
AW, AH = 2048, 1024
GUTTER = 4  # (the smooth sampling reaches two texels past an edge; slots stand 8 apart)
# slot: x, y (px from the atlas's top left), w, h; the panel's size in units; its grid of colours
# (columns x rows, corners included). As ATLAS and SHELL_GRID in room.js.
SLOTS = {
    "bayL": dict(rect=(0, 0, 518, 712), units=(5.4, 7.4207), grid=(12, 16), src="room-bay-left.png"),
    "upperC": dict(rect=(0, 720, 806, 168), units=(8.4, 1.7497), grid=(18, 5), src="room-upper-c.png"),
    "bayR": dict(rect=(526, 0, 307, 712), units=(3.2, 7.4207), grid=(8, 16), src="room-bay-right.png"),
    # (the side walls at 64 a unit, §3.3; their grids about a unit a cell, as the shell's lattice there)
    "sideL": dict(rect=(841, 0, 826, 474), units=(12.9, 7.4), grid=(14, 9), src="room-side-left-b.png"),
    "sideR": dict(rect=(841, 482, 826, 474), units=(12.9, 7.4), grid=(14, 9), src="room-side-right.png"),
}


def to_linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def to_srgb(c):
    c = np.clip(c, 0, None)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def resize_linear(a, w, h):
    """Scaled down in linear light (a box filter per channel), so the lights keep their energy."""
    lin = to_linear(a)
    ch = [np.asarray(Image.fromarray(lin[..., c].astype(np.float32)).resize((w, h), Image.BOX)) for c in range(3)]
    return to_srgb(np.stack(ch, -1))


def grid(a, nx, ny):
    """The panel's colours at nx x ny points over it, corners included (rows from the top): each a
    Gaussian average round its point in linear light, about half a cell wide, so the vertex colours
    between them read as the painting seen very much out of focus."""
    h, w = a.shape[:2]
    lin = to_linear(a)
    xs = np.linspace(0, w - 1, nx)
    ys = np.linspace(0, h - 1, ny)
    sx, sy = 0.5 * w / (nx - 1), 0.5 * h / (ny - 1)
    X = np.arange(w, dtype=np.float32)
    Yr = np.arange(h, dtype=np.float32)
    out = []
    for y in ys:
        wy = np.exp(-0.5 * ((Yr - y) / sy) ** 2)
        for x in xs:
            wx = np.exp(-0.5 * ((X - x) / sx) ** 2)
            k = wy[:, None] * wx[None, :]
            out.append(to_srgb((lin * k[..., None]).sum((0, 1)) / k.sum()))
    return np.array(out)


out = sys.argv[1]
q = int(sys.argv[2]) if len(sys.argv) > 2 else 86
# a flat slot or gutter: the room's firelit air (bake_room.py), never seen
atlas = np.empty((AH, AW, 3), np.float32)
atlas[:] = to_srgb(np.array([0.042, 0.022, 0.012], np.float32))
grids = {}
for name, s in SLOTS.items():
    p = os.path.join(GRADED, s["src"])
    if not os.path.exists(p):
        print(f"{name}: no {p}; its slot stays flat")
        continue
    x, y, w, h = s["rect"]
    a = resize_linear(np.asarray(Image.open(p).convert("RGB"), np.float32) / 255.0, w, h)
    # the slot, and its edges carried out into the gutter round it (the smooth sampling reaches two
    # texels past an edge: it must find the same colour there, never the next slot)
    g = GUTTER
    x0, y0, x1, y1 = max(x - g, 0), max(y - g, 0), min(x + w + g, AW), min(y + h + g, AH)
    yy = np.clip(np.arange(y0, y1) - y, 0, h - 1)
    xx = np.clip(np.arange(x0, x1) - x, 0, w - 1)
    atlas[y0:y1, x0:x1] = a[yy][:, xx]
    grids[name] = (s["grid"], grid(a, *s["grid"]))
im = Image.fromarray(np.clip(atlas * 255 + 0.5, 0, 255).astype(np.uint8))
im.save(out, "WEBP", quality=q, method=6)
print(f"{out}: {AW}x{AH}, {os.path.getsize(out)} bytes")
print("SHELL_GRID (room.js):")
for name, ((nx, ny), cols) in grids.items():
    hexes = "".join("%02x%02x%02x" % tuple(int(round(v * 255)) for v in c) for c in cols)
    print(f'  {name}: "{nx}x{ny}:{hexes}",')
