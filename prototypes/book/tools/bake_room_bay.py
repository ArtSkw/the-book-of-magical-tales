# Bakes one painted bay of the room's back wall (docs/pilot/CHAMBER_DIRECTION.md §3.3, §3.5, §3.7)
# into its panel for the room's atlas: placed on the wall at the hearth's painting's floor line,
# out of focus as the hearth's painting is (the same disc, in world units), lit by the room's plan
# (the fire falling off with distance, darker towards the far corner, the wall above graded down
# towards the firelit air), its darks lifted to that air, the night in its window kept cool and
# dim, and its edges brought to what they meet: the oak post at the hearth's bay, the corner's dark
# at the side wall. Writes prototypes/graded/<id>.png at the panel's size in the atlas;
# bake_room_shell.py then puts it in its slot.
#   bake_room_bay.py left [raw png] [gain]   (run from this folder; raw: ../../raw/room-bay-left.png)
import os
import sys
import numpy as np
from PIL import Image
from texlib import smoothstep

HERE = os.path.dirname(os.path.abspath(__file__))
side = sys.argv[1]
assert side == "left", "only bay L so far"
src = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "../../raw/room-bay-left.png")
out = os.path.join(HERE, "../../graded/room-bay-left.png")
# its exposure against the hearth's painting: further from the fire, clearly darker (set in T3, T6)
GAIN = float(sys.argv[3]) if len(sys.argv) > 3 else 0.8

# The room (src/book/room.js, chamberRoom.js): the bay spans x -8..-2.6 and y from the hearth
# painting's bottom edge to the ceiling; the hearth's painting draws its floor line 0.68 above the
# 3D floor, and so does this one. The fire, as lightAt has it.
X0, X1 = -8.0, -2.6
Y0, Y1 = -2.8207, 4.6
FLOOR_LINE = -2.8207 + 0.182 * 3.85
FIRE = (0.004, -1.677)
TPU = 96  # its texels a unit in the atlas (§3.3)
# The painting (room-bay-left.txt, 1024 x 1536): its painted floor line at row 1378; its oak post
# at the right edge (columns 928..1024) cut at its middle, as the hearth's painting has a post of
# its own there: columns 0..COL_SEAM make the bay's 5.4 units, rows at the same scale up from the
# floor line (its top: the painted beam, under the room's wall plate, cut off).
ROW_FLOOR, COL_SEAM = 1378, 960
PPU = COL_SEAM / (X1 - X0)
R_LENS = 6.0 * PPU / (1536 / 8.4)  # the hearth's disc (6 texels at 183 a unit), in this painting's px
# The window's opening in the painting (columns, rows): its panes are a near-neutral grey there, so
# the night is given its blue here (§3.5: the room's only cool note, on screen no brighter than
# #1e2740 but for the moon and the stars)
WINDOW = (542, 717, 444, 703)

# colours as a painting's texel holds them, in linear light (chamberRoom.js)
AIR = np.array([0.042, 0.022, 0.012], np.float32)
DARK = np.array([0.0349, 0.0199, 0.0132], np.float32)
POST = np.array([0.0495, 0.0247, 0.0152], np.float32)
NIGHT = np.array([0.0437, 0.0571, 0.1095], np.float32)  # #1e2740 on screen (the panes' ceiling)
LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)


def to_linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def to_srgb(c):
    c = np.clip(c, 0, None)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def disc_blur(a, r):
    """A lens out of focus, as bake_room.py: a uniform disc in linear light."""
    k = int(np.ceil(r)) + 1
    yy, xx = np.mgrid[-k : k + 1, -k : k + 1].astype(np.float32)
    ker = np.clip(r + 0.5 - np.hypot(xx, yy), 0, 1)
    ker /= ker.sum()
    p = np.pad(a, ((k, k), (k, k), (0, 0)), mode="reflect")
    h, w = p.shape[:2]
    K = np.zeros((h, w), np.float32)
    K[: 2 * k + 1, : 2 * k + 1] = ker
    F = np.fft.rfft2(np.roll(K, (-k, -k), (0, 1)))
    o = np.stack([np.fft.irfft2(np.fft.rfft2(p[..., c]) * F, s=(h, w)) for c in range(3)], -1)
    return o[k:-k, k:-k].astype(np.float32)


raw = np.asarray(Image.open(src).convert("RGB"), np.float32) / 255.0
# the panes: inside the opening, grey or bright (the night, the moon, the stars), never the brown
# of the glazing bars or the jug
c0, c1, r0, r1 = WINDOW
ry, rx = np.mgrid[0 : raw.shape[0], 0 : raw.shape[1]].astype(np.float32)
inside = smoothstep(c0, c0 + 6, rx) * smoothstep(c1, c1 - 6, rx) * smoothstep(r0, r0 + 6, ry) * smoothstep(r1, r1 - 6, ry)
grey = np.maximum(smoothstep(0.06, 0.01, raw[..., 0] - raw[..., 2]), smoothstep(0.35, 0.55, raw @ LUMA))
pane = inside * grey
lin = disc_blur(to_linear(raw), R_LENS)
pane = disc_blur(np.repeat(pane[..., None], 3, -1), R_LENS)[..., 0]
# placed: the floor line at FLOOR_LINE, scaled (in linear light) to the panel's size
top = ROW_FLOOR - (Y1 - FLOOR_LINE) * PPU
bot = ROW_FLOOR + (FLOOR_LINE - Y0) * PPU
W, H = round((X1 - X0) * TPU), round((Y1 - Y0) * TPU)
box = (0, top, COL_SEAM, bot)
fit = lambda m: np.asarray(Image.fromarray(np.ascontiguousarray(m, np.float32)).resize((W, H), Image.BOX, box=box))
L = np.stack([fit(lin[..., c]) for c in range(3)], -1) * GAIN
cool = np.clip(fit(pane), 0, 1)
# world coordinates of each texel
x = X0 + (np.arange(W) + 0.5) / TPU
y = Y1 - (np.arange(H) + 0.5) / TPU
XX, YY = np.meshgrid(x, y)
# the light's plan, as the hearth's painting has it (bake_room.py lens): the fire's light falls
# away within about 3 units, and the far corner is the room's darkest (lightAt), so the shelves
# there are half lost
d = np.hypot(XX - FIRE[0], YY - FIRE[1]) / 3.0
far = 1 - 0.5 * smoothstep(-3.8, -7.6, XX)
L = L * (np.minimum(1.0, 0.6 + 0.4 * np.exp(-(d**2))) * far)[..., None]
# the night: the panes' own light and dark in a cool blue-grey (§3.5): their median at #151b2c on
# screen, their darkest no darker than #0e1220 (never black), nothing but the moon and the stars
# over #1e2740 (NIGHT), and those a pale, cool ivory, held well under the lit plaster
Yl = L @ LUMA
m = cool > 0.5
Yn = Yl * (0.0403 / max(np.median(Yl[m]), 1e-6) if m.any() else 1.0)
Yn = 0.028 + 0.006 * np.logaddexp(0, (Yn - 0.028) / 0.006)
hi = np.maximum(Yn - 0.052, 0)
Yn = np.minimum(Yn, 0.052) + hi * 0.11 / (0.11 + hi)
tint = 0.6 * NIGHT / (NIGHT @ LUMA) + 0.4  # (a blue-grey: NIGHT's hue, less of it)
pale = smoothstep(0.07, 0.14, Yn)[..., None]
night = Yn[..., None] * (tint + (np.array([0.97, 1.0, 1.08], np.float32) - tint) * pale)
# firelit air: the darks lifted softly towards it (a smooth max), as the hearth's painting; never
# the night
air = to_srgb(AIR)
a = to_srgb(L)
kk = 0.25 * air
a = air + kk * np.logaddexp(0, (a - air) / kk)
L = to_linear(a)
L = L + (night - L) * cool[..., None]
# its faint cool light on the sill and the wall just under it (§3.5)
wx, wy = X0 + (0.5 * (c0 + c1)) / PPU, Y1 - (r1 - top) / PPU
wash = 0.35 * np.exp(-(((XX - wx) / 0.75) ** 2 + ((YY - (wy - 0.2)) / 0.4) ** 2)) * (1 - cool)
L = L + (L @ LUMA)[..., None] * (tint * 0.9 - L / np.maximum((L @ LUMA)[..., None], 1e-6)) * wash[..., None]
# the wall above graded down towards the air, more gently than above the hearth (§3.5: there the
# wall is a tall plain plaster; here the window and the shelves keep a little of themselves); the
# window dims towards its own darkest
g = np.interp(y, [0.4, 1.0, 2.0, 3.2, 4.6], [1.0, 0.85, 0.65, 0.45, 0.35]).astype(np.float32)
T = AIR + (0.028 * tint - AIR) * cool[..., None]
L = T + (L - T) * g[:, None, None]
# its edges: the oak post at the hearth's bay (the outer 0.25 units, as the hearth's painting's
# own), the corner's dark where the side wall meets it (chamberRoom.js lightAt at x = -8)
dk = np.minimum(1.0, 0.8 * smoothstep(2.6, 4.6, y) + 0.5 * smoothstep(5.0, 9.0, abs(X0 - 0.5)))
corner = AIR[None, :] + (DARK - AIR)[None, :] * dk[:, None]
post = smoothstep(X1 - 0.25, X1, x)
L = L + (POST - L) * post[None, :, None]
wc = smoothstep(X0 + 0.6, X0, x)
L = L + (corner[:, None, :] - L) * wc[None, :, None]
a = to_srgb(L)
Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)).save(out)
print(f"{out}: {W}x{H} ({X1 - X0} x {Y1 - Y0:.4f} units at {TPU} a unit); the raw's columns 0..{COL_SEAM}, "
      f"rows {top:.1f}..{bot:.1f}, {PPU:.1f} px a unit, lens {R_LENS:.2f} px; window at x {wx:.2f}, sill y {wy:.2f}")
