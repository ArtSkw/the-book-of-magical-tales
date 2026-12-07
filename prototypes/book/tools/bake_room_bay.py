# Bakes one painted panel of the room round the hearth's bay (docs/pilot/CHAMBER_DIRECTION.md §3.3,
# §3.5, §3.7): a bay of the back wall or a side wall, into its panel for the room's atlas: placed on
# the wall at the hearth's painting's floor line, out of focus as the hearth's painting is (the same
# disc, in world units), lit by the room's plan (the fire falling off with distance, darker towards
# the far corners and the open front, the wall above graded down towards the firelit air), its
# darks lifted to that air, the night in bay L's window kept cool and dim, and its edges brought to
# what they meet: the oak post at the hearth's bay, the corner's dark where two walls meet. Writes
# prototypes/graded/<raw's name>.png at the panel's size in the atlas; bake_room_shell.py then puts
# it in its slot.
#   bake_room_bay.py <panel> [raw png] [gain]   (run from this folder)
#   panel: left, right (the bays left and right of the hearth's), side-left, side-right
import os
import sys
import numpy as np
from PIL import Image
from texlib import smoothstep

HERE = os.path.dirname(os.path.abspath(__file__))

# The room (src/book/room.js, chamberRoom.js): the back wall at z = -5.4, its bays from the hearth
# painting's bottom edge to the ceiling; the side walls at x = -8 and 9 from the floor to the
# ceiling, z -5.4..7.5. Every painting draws its floor line 0.68 above the 3D floor, as the hearth's
# does. The fire and the candle's flame, as lightAt has them.
FLOOR, CEIL, BACK, FRONT = -2.8, 4.6, -5.4, 7.5
PAINT_Y0 = -2.8207  # the hearth painting's bottom edge
FLOOR_LINE = PAINT_Y0 + 0.182 * 3.85
FIRE = (0.004, -1.677, -5.4)
FLAME = (-1.19, 0.385, -0.9)
R0 = 6.0 / (1536 / 8.4)  # the hearth's lens disc (6 texels at 183 a unit), in units

# Each panel: the wall it lies on and its extent; `u`: the world coordinate at the painting's left
# and right edges (x on the back wall, z on a side wall, seen from inside the room); its texels a
# unit in the atlas (§3.3); the raw's floor line (row) and the columns that make the panel; `seam`
# and `corner`: which end meets the hearth's bay's post and which the corner's dark; its exposure
# against the hearth's painting (set in T3, T4, T6; further from the fire, clearly darker).
PANELS = {
    # (room-bay-left.txt, 1024 x 1536): its oak post at the right edge (columns 928..1024) cut at its
    # middle, as the hearth's painting has a post of its own there; its top, the painted beam, under
    # the room's wall plate, cut off
    "left": dict(raw="room-bay-left.png", wall="back", u=(-8.0, -2.6), y=(PAINT_Y0, CEIL), tpu=96,
                 row_floor=1378, cols=(0, 960), seam="right", corner="left", gain=0.8,
                 # the window's opening in the painting (columns, rows): its panes are a near-neutral
                 # grey there, so the night is given its blue here (§3.5: the room's only cool note,
                 # on screen no brighter than #1e2740 but for the moon and the stars)
                 window=(542, 717, 444, 703),
                 # the far corner the room's darkest (lightAt), and the shelves there half lost:
                 # lifted from the dark (2.2x, painted very dark) so their books and jars read, still
                 # well under the settle; the corner's own dark kept to the last 0.35 units, as the
                 # side wall's shelves come round it
                 far=(-3.8, -7.6, 0.3), lift=(-5.9, -6.4, 2.2), corner_w=0.35),
    # (room-bay-right.txt, 1024 x 1536): the door, the satchel and the hat in its left two thirds;
    # columns 0..680 make the bay's 3.2 units (its own post, at the left edge, stands beside the
    # hearth's painting's), the corner just right of the satchel; its corner's dark kept narrow,
    # clear of them
    "right": dict(raw="room-bay-right.png", wall="back", u=(5.8, 9.0), y=(PAINT_Y0, CEIL), tpu=96,
                  row_floor=1358, cols=(0, 680), seam="left", corner="right", corner_w=0.4, gain=0.52,
                  far=(6.4, 9.0, 0.3),
                  # its red brought to the hearth wall's (red to green about 2 on screen, not 2.4);
                  # the lantern's glow on the jamb and the floor before it kept under the hearth
                  # wall's right third, so no brighter band stands at the seam
                  sat=0.75, seam_dim=(0.8, 0.5), floor_dim=0.7),
    # (room-side-left-b.txt, 1536 x 1024; the author's pick at the stage 3 gate, docs/DECISIONS.md):
    # the whole wall, from the open front (the painting's left edge) to the corner with bay L (its
    # right edge, where bay L's shelves come round): a plastered stretch with a shawl on a hook, the
    # box bed in its alcove, a stool with a lit candle by its foot; its painted beam at the ceiling;
    # falling into the dark towards the front
    "side-left": dict(raw="room-side-left-b.png", wall="left", u=(7.5, -5.4), y=(FLOOR, CEIL), tpu=64,
                      row_floor=922, cols=(0, 1536), corner="right", corner_w=0.35, gain=0.85,
                      front=(0.5, 7.0, 0.6),
                      # The author asked for the wall a fifth darker than the scroll racks (exposure
                      # 0.4) and the candle's glow halved. At 0.4 the painting sinks under the room's
                      # firelit air (the smooth max below) and the bed is gone: on screen its shapes
                      # span 28-31 of 255. So the exposure stays at 0.85, where its shapes part,
                      # and the fifth comes from a lower air on this wall (`air`, below): on screen
                      # (k = 1) the wall's mean 29.8 -> 24.7, its corner's end under bay L's, its
                      # brightest under bay L's settle. And the stool's candle and the warm pocket it lights under the pillow down
                      # to 0.55 of their painted value, the pillow to 0.6 (at 0.55 the bed no
                      # longer read in T8), the bare plaster panel at the front to 0.8, the shelves
                      # at the corner left as painted (no lift)
                      dim=[(1100, 1290, 620, 780, 0.55, 30), (1065, 1270, 460, 620, 0.6, 30),
                           (1212, 1258, 640, 760, (0.75, 0.56, 0.5), 14), (300, 525, 160, 905, 0.8, 30),
                           # (the box bed's review: the sheet's turned-down corner, which out of focus
                           # made a bright V with the pillow, brought down, clear of the pillow; the
                           # flame turned from yellow towards the umber round it, so it no longer
                           # reads as a second flame beside the desk's; the bed's back board, lit
                           # over the pillow, kept darker than it)
                           (920, 1060, 550, 690, 0.7, 30), (1060, 1200, 625, 690, 0.7, 20), (1170, 1290, 250, 470, 0.75, 30)],
                      # and darker than bay L where it meets it: the room's air on this wall at 0.82
                      # of its own, so its darks are not all lifted to one level (a further 0.85 at
                      # the corner's end took it under the room's floor, #120a06, in T8)
                      air=0.82,
                      # its painted floorboards (the wall's foot, under FLOOR_LINE) down to half, so
                      # they meet the 3D floor near its value and stand as no lit band over it (the
                      # in-app review)
                      floor_dim=0.5),
    # (room-side-right.txt, 1536 x 1024): the whole wall, from the corner with bay R (the painting's
    # left edge) to the open front (its right edge); as the left wall
    "side-right": dict(raw="room-side-right.png", wall="right", u=(-5.4, 7.5), y=(FLOOR, CEIL), tpu=64,
                       row_floor=904, cols=(0, 1536), corner="left", corner_w=0.4, gain=0.5,
                       front=(0.5, 7.0, 0.6),
                       # from its review: the crock's glint under the first plate's (the plates are
                       # the wall's focus); the middle plaster panel and the lit strip beside the
                       # corner post down to the plaster round them (it lies far from the fire)
                       dim=[(125, 220, 500, 625, 0.6), (725, 995, 150, 930, 0.82), (34, 95, 140, 930, 0.8)],
                       floor_dim=0.5),
}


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


name = sys.argv[1]
P = PANELS[name]
src = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] != "-" else os.path.join(HERE, "../../raw", P["raw"])
out = os.path.join(HERE, "../../graded", P["raw"])
GAIN = float(sys.argv[3]) if len(sys.argv) > 3 else P["gain"]
ua, ub = P["u"]
Y0, Y1 = P["y"]
TPU = P["tpu"]
ROW_FLOOR = P["row_floor"]
C0, C1 = P["cols"]
PPU = (C1 - C0) / abs(ub - ua)
R_LENS = R0 * PPU  # in this painting's px

# colours as a painting's texel holds them, in linear light (chamberRoom.js)
AIR = np.array([0.042, 0.022, 0.012], np.float32)
DARK = np.array([0.0349, 0.0199, 0.0132], np.float32)
POST = np.array([0.0495, 0.0247, 0.0152], np.float32)
NIGHT = np.array([0.0437, 0.0571, 0.1095], np.float32)  # #1e2740 on screen (the panes' ceiling)
LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)

raw = np.array(Image.open(src).convert("RGB"), np.float32) / 255.0
ry, rx = np.mgrid[0 : raw.shape[0], 0 : raw.shape[1]].astype(np.float32)
box_mask = lambda c0, c1, r0, r1, e: smoothstep(c0 - e, c0 + e, rx) * smoothstep(c1 + e, c1 - e, rx) * smoothstep(r0 - e, r0 + e, ry) * smoothstep(r1 + e, r1 - e, ry)
# retouches in the painting before its lens, from its review or the author's gate: `dim`, boxes
# brought down by a factor (a rim lit from the wrong side, a panel of plaster brighter than the
# things round it, a candle's glow), feathered 4 px unless a sixth number says otherwise
# (a factor may be three, one a channel: a flame turned from yellow towards umber)
for c0, c1, r0, r1, k, *e in P.get("dim", []):
    raw = raw * (1 - (1 - np.array(k, np.float32)) * box_mask(c0, c1, r0, r1, e[0] if e else 4)[..., None])
lin = disc_blur(to_linear(raw), R_LENS)
# placed: the floor line at FLOOR_LINE, scaled (in linear light) to the panel's size
top = ROW_FLOOR - (Y1 - FLOOR_LINE) * PPU
bot = ROW_FLOOR + (FLOOR_LINE - Y0) * PPU
W, H = round(abs(ub - ua) * TPU), round((Y1 - Y0) * TPU)
# (a painting that stops short of the ceiling at this scale is carried up by its top row: there, the
# painted beam, under the room's wall plate)
pad = max(0, int(np.ceil(-top)))
if pad:
    lin = np.pad(lin, ((pad, 0), (0, 0), (0, 0)), mode="edge")
box = (C0, top + pad, C1, bot + pad)
fit = lambda m: np.asarray(Image.fromarray(np.ascontiguousarray(m, np.float32)).resize((W, H), Image.BOX, box=box))
L = np.stack([fit(lin[..., c]) for c in range(3)], -1) * GAIN
# world coordinates of each texel: u along the wall (x or z), y up
u = ua + np.sign(ub - ua) * (np.arange(W) + 0.5) / TPU
y = Y1 - (np.arange(H) + 0.5) / TPU
UU, YY = np.meshgrid(u, y)
if P["wall"] == "back":
    XX, ZZ = UU, np.full_like(UU, BACK)
else:
    XX, ZZ = np.full_like(UU, -8.0 if P["wall"] == "left" else 9.0), UU
# the light's plan, as the hearth's painting has it (bake_room.py lens): the fire's light falls
# away within about 3 units (in the wall's plane on the back wall; on a side wall, from the corner
# nearest it, where it comes round); then each panel's own darkening
if P["wall"] == "back":
    d = np.hypot(XX - FIRE[0], YY - FIRE[1]) / 3.0
else:
    d = np.hypot(np.abs(XX - FIRE[0]) + (ZZ - FIRE[2]), YY - FIRE[1]) / 3.0
plan = np.minimum(1.0, 0.6 + 0.4 * np.exp(-(d**2)))
if "far" in P:
    a0, a1, k = P["far"]
    plan = plan * (1 - k * smoothstep(a0, a1, UU))
if "lift" in P:
    a0, a1, k = P["lift"]
    plan = plan * (1 + (k - 1) * smoothstep(a0, a1, UU))
if "front" in P:
    # towards the open front the room's darkest (lightAt: 0.6 of the way to DARK by z = 7.5)
    a0, a1, k = P["front"]
    plan = plan * (1 - k * smoothstep(a0, a1, ZZ))
if P["wall"] == "left":
    # the candle's faint, still light on the left wall (lightAt)
    plan = plan * (1 + 0.06 * np.exp(-((ZZ - FLAME[2]) ** 2 + (YY - FLAME[1]) ** 2) / 12))
L = L * plan[..., None]
if "sat" in P:
    Yd = (L @ LUMA)[..., None]
    L = Yd + (L - Yd) * P["sat"]
if "floor_dim" in P:
    L = L * (1 - (1 - P["floor_dim"]) * smoothstep(FLOOR_LINE + 0.1, FLOOR_LINE - 0.1, YY))[..., None]
if "seam_dim" in P:
    w, k = P["seam_dim"]
    L = L * (1 - (1 - k) * smoothstep(w, 0.0, np.abs(UU - (ua if P["seam"] == "left" else ub))))[..., None]

cool = np.zeros((H, W), np.float32)
if "window" in P:
    # the panes: inside the opening, grey or bright (the night, the moon, the stars), never the
    # brown of the glazing bars or the jug
    c0, c1, r0, r1 = P["window"]
    inside = smoothstep(c0, c0 + 6, rx) * smoothstep(c1, c1 - 6, rx) * smoothstep(r0, r0 + 6, ry) * smoothstep(r1, r1 - 6, ry)
    grey = np.maximum(smoothstep(0.06, 0.01, raw[..., 0] - raw[..., 2]), smoothstep(0.35, 0.55, raw @ LUMA))
    pane = disc_blur(np.repeat((inside * grey)[..., None], 3, -1), R_LENS)[..., 0]
    pane = np.pad(pane, ((pad, 0), (0, 0)), mode="edge")
    cool = np.clip(fit(pane), 0, 1)
    # the night: the panes' own light and dark in a cool blue-grey (§3.5): their median at #151b2c
    # on screen, their darkest no darker than #0e1220 (never black), nothing but the moon and the
    # stars over #1e2740 (NIGHT), and those a pale, cool ivory, held well under the lit plaster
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
# the night. `air`: a panel's own air, a share of the room's (a wall that must read darker than
# its neighbour, its shapes still parted)
AIR_P = AIR * P.get("air", 1.0)
air = to_srgb(AIR_P)
a = to_srgb(L)
kk = 0.25 * air
a = air + kk * np.logaddexp(0, (a - air) / kk)
L = to_linear(a)
if "window" in P:
    L = L + (night - L) * cool[..., None]
    # its faint cool light on the sill and the wall just under it (§3.5)
    wx, wy = ua + (0.5 * (c0 + c1) - C0) / PPU, Y1 - (r1 - top) / PPU
    wash = 0.35 * np.exp(-(((XX - wx) / 0.75) ** 2 + ((YY - (wy - 0.2)) / 0.4) ** 2)) * (1 - cool)
    L = L + (L @ LUMA)[..., None] * (tint * 0.9 - L / np.maximum((L @ LUMA)[..., None], 1e-6)) * wash[..., None]
    T = AIR_P + (0.028 * tint - AIR_P) * cool[..., None]
else:
    T = np.broadcast_to(AIR_P, L.shape)
# the wall above graded down towards the air, more gently than above the hearth (§3.5: there the
# wall is a tall plain plaster; here the window and the shelves keep a little of themselves); the
# window dims towards its own darkest
g = np.interp(y, [0.4, 1.0, 2.0, 3.2, 4.6], [1.0, 0.85, 0.65, 0.45, 0.35]).astype(np.float32)
L = T + (L - T) * g[:, None, None]
# its edges: the oak post at the hearth's bay (the outer 0.25 units, as the hearth's painting's
# own), the corner's dark where two walls meet (chamberRoom.js lightAt there)
dk = np.minimum(1.0, 0.8 * smoothstep(2.6, 4.6, y) + 0.5 * smoothstep(5.0, 9.0, 8.5))
corner = AIR[None, :] + (DARK - AIR)[None, :] * dk[:, None]
ends = {"left": np.abs(u - ua), "right": np.abs(ub - u)}  # units from each end of the painting
if "seam" in P:
    post = smoothstep(0.25, 0.0, ends[P["seam"]])
    L = L + (POST - L) * post[None, :, None]
wc = smoothstep(P.get("corner_w", 0.6), 0.0, ends[P["corner"]])
L = L + (corner[:, None, :] - L) * wc[None, :, None]
a = to_srgb(L)
Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)).save(out)
msg = f"{out}: {W}x{H} ({abs(ub - ua)} x {Y1 - Y0:.4f} units at {TPU} a unit); the raw's columns {C0}..{C1}, "
msg += f"rows {top:.1f}..{bot:.1f}, {PPU:.1f} px a unit, lens {R_LENS:.2f} px"
if "window" in P:
    msg += f"; window at x {wx:.2f}, sill y {wy:.2f}"
print(msg)
