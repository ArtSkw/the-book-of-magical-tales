# Bakes the painted far wall of the room behind the desk (prompts/room-wall.txt) into the texture
# the book loads (textures/room_wall.webp, see CHAMBER_ART in src/book/main.js and "the chamber" in
# src/book/room.js): softly out of focus, a touch darker (the first painting: its edges falling off
# into the dark; the lower-wall painting, lens: its edges meeting the room all round it).
# Prints where the fire's bright centre sits, for HEARTH in room.js.
#   bake_room.py <raw png> <out webp> [blur]   e.g. bake_room.py ../../raw/room-wall.png ../../../public/assets/book3d/textures/room_wall.webp
#   bake_room.py <raw png> <out webp> lens [radius] [quality] [upper png]   the lower-wall painting (spec §6,
#       DESK_ART_DIRECTION.md; the upper part for the room's atlas, CHAMBER_DIRECTION.md §3.3)
import sys
import numpy as np
from PIL import Image
from texlib import save, blur, smoothstep

src, out = sys.argv[1], sys.argv[2]
W, H = 1536, 1024
im = Image.open(src).convert("RGB")
if im.size != (W, H):
    im = im.resize((W, H), Image.LANCZOS)
a = np.asarray(im, dtype=np.float32) / 255.0
Y = np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)


def to_linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def to_srgb(c):
    c = np.clip(c, 0, None)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def disc_blur(a, r):
    """A lens out of focus: every texel spread over a uniform disc of radius r (its rim
    antialiased), in linear light, so a small bright point becomes a soft disc, not a smudge."""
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


if len(sys.argv) > 3 and sys.argv[3] == "lens":
    # The lower wall alone (spec §6): the painting's 1536 x 1024 over 8.4 x 5.6 units (~183 texels a
    # unit), painted in focus; the in-app cameras only ever see its lower part, so only the lower
    # CROP rows ship on the critical path (8.4 x 3.85 units). 704, not the spec's 640: the painted
    # lantern stands higher than asked (its ring at ~66 %), and 640 would cut it. The rows above it
    # are the upper part of the hearth's bay in the room all round the desk (CHAMBER_DIRECTION.md
    # §3.3): written whole to [upper png] for bake_room_shell.py, which puts them in the room's atlas.
    #   bake_room.py <raw png> <out webp> lens [radius] [quality] [upper png]
    CROP = 704
    TOP = H - CROP
    # out of focus as a lens renders it: a disc in linear light (radius in texels of this size)
    r = float(sys.argv[4]) if len(sys.argv) > 4 else 6.0
    lin_full = disc_blur(to_linear(a), r)
    lin = lin_full[TOP:]
    h = CROP
    # the fire: the brightest patch in the hearth's mouth (low in the left half, above the floor
    # line: the boards before it shine as brightly); the lantern: the brightest point in the
    # right half's upper part
    s0 = to_srgb(lin)
    lum = s0[..., 0] * Y[0] + s0[..., 1] * Y[1] + s0[..., 2] * Y[2]
    low = blur(lum, 18)
    low[: int(h * 0.55)] = low[int(h * 0.78) :] = 0
    low[:, W // 2 :] = 0
    iy, ix = np.unravel_index(np.argmax(low), low.shape)
    lan = blur(lum, 4)
    lan[: int(h * 0.1)] = lan[int(h * 0.55) :] = 0
    lan[:, : W // 2] = 0
    ly, lx = np.unravel_index(np.argmax(lan), lan.shape)
    # the light's plan (spec §6.2), which the painting only half keeps: the fire's light falls away
    # within about a metre (3.65 units), so the furniture beyond it goes darker, its side towards
    # the fire still lit; the lantern keeps a small pool of its own (in linear light; distances in
    # texels, 1536 / 8.4 a unit; rows from the crop's top, the upper part above it negative)
    y, x = np.mgrid[-TOP:h, 0:W].astype(np.float32)
    tu = W / 8.4
    d_fire = np.hypot(x - ix, y - iy) / (3.0 * tu)
    d_lan = np.hypot(x - lx, y - ly) / (0.9 * tu)
    plan = np.minimum(1.0, 0.6 + 0.4 * np.exp(-d_fire**2) + 0.3 * np.exp(-d_lan**2))
    a = to_srgb(lin_full * plan[..., None])
    # firelit air (spec §6.6): the darkest values lifted softly towards warm umber, a smooth max
    # that leaves everything above it as painted. #1a0e08 is what it should read as on screen,
    # after the room's dim (room.js ROOM.dim) and the renderer's ACES, which crushes the darks: in
    # the texture that takes linear (0.042, 0.022, 0.012), about #3a291d
    air_l = np.array([0.042, 0.022, 0.012], dtype=np.float32)
    air = to_srgb(air_l)
    kk = 0.25 * air
    a = air + kk * np.logaddexp(0, (a - air) / kk)
    # The room goes on past the painting (CHAMBER_DIRECTION.md §3.3): its edges no longer fall off
    # into the dark. Above the hearth (§3.5) the wall is graded down instead, in linear light
    # towards the firelit air: 70 % at y = 1.0, 40 % at 2.0, the room's dark by 3.2 (a tall, evenly
    # lit wall competes with the book in wide frames). It starts at y = 0.4: the app's poses see
    # the wall to about -0.6, and the lantern (0.27) stays as painted.
    wy = -2.8207 + (h - 0.5 - y[:, 0]) / tu  # the wall's height of each row (room.js WALL)
    g = np.interp(wy, [0.4, 1.0, 2.0, 3.2], [1.0, 0.7, 0.4, 0.0])
    gk = np.exp(-0.5 * (np.arange(-60, 61) / 22.0) ** 2)
    g = np.convolve(np.pad(g, 60, mode="edge"), gk / gk.sum(), mode="valid").astype(np.float32)
    L = to_linear(a)
    L = air_l + (L - air_l) * g[:, None, None]
    # The painting's lower part ships with its hearth alive in the wall's shader (room.js HEARTH_MAP),
    # which also dims the plaster round the fire and lays the lantern's faint pool over it. The
    # upper part has no such shader: it gets the same, as still light (the lantern's breath and the
    # intro's dimming aside), so the two meet without a step at y = 1.03. Texels y up, as HEARTH_TX.
    sx, sy = x[:TOP], (h - 0.5 - y[:TOP])
    near = ((sx - 476) / 375.0) ** 2 + ((sy - 209) / 285.0) ** 2
    lq_x, lq_y = (sx - 950) / 2.2, (sy - 564) / 2.2
    ld = lq_x**2 + lq_y**2
    pool = (np.array([1.0, 0.62, 0.26], np.float32) * (0.35 * np.exp(-ld / 50) + 0.05 * np.exp(-ld / 900))[..., None]
            + np.array([0.5, 0.26, 0.1], np.float32) * (0.05 * np.exp(-((0.8 * lq_x) ** 2 + (1.2 * lq_y) ** 2) / 9000))[..., None])
    L[:TOP] = L[:TOP] * (1 - 0.38 * np.exp(-near))[..., None] + pool
    # and its left and right ends, the outer 0.25 units, come to the colour of the oak posts the
    # room's other panels meet it at (#1f1009 on screen: in the texture linear (0.0495, 0.0247,
    # 0.0152), as the air above)
    post = smoothstep(0.25 * tu, 0.0, x[0]) + smoothstep(W - 1 - 0.25 * tu, W - 1, x[0])
    L = L + (np.array([0.0495, 0.0247, 0.0152], dtype=np.float32) - L) * post[None, :, None]
    a = to_srgb(L)
    q = int(sys.argv[5]) if len(sys.argv) > 5 else 88
    save(a[TOP:], out, q=q)
    if len(sys.argv) > 6:
        Image.fromarray(np.clip(a[:TOP] * 255 + 0.5, 0, 255).astype(np.uint8)).save(sys.argv[6])
        print(f"{sys.argv[6]}: {W}x{TOP}, the upper part of the hearth's bay (bake_room_shell.py)")
    print(f"{out}: {W}x{h}; fire at u={ix / (W - 1):.3f}, v={1 - iy / (h - 1):.3f} (HEARTH in room.js); "
          f"fire texel ({ix}, {h - iy}), lantern texel ({lx}, {h - ly}) (y up)")
    sys.exit()

# The painting's own 1536 x 1024 over the wall's 12.6 x 8.4 units (~122 texels a unit). A phone
# held upright opens on a far, steep view that frames only the hearth and the bookcase, a third of
# the painting each way, a texel to 1.5 canvas px; the wall's shader (room.js, smoothSampled)
# then melts what magnification is left like a lens out of focus, never showing the texel grid.

# out of focus: the wall stands some ten units behind the desk the camera is focused on; soft
# enough to stay quiet behind the book, sharp enough that the hearth's stones, the kettle and the
# books still read on a phone (sigma in texels of this size)
a = blur(a, float(sys.argv[3]) if len(sys.argv) > 3 else 2.4)
# a little darker and warmer overall, the fire kept bright (the room's own dimming is in room.js)
lum = a @ Y
a = a * (0.86 + 0.14 * smoothstep(0.55, 0.9, lum))[..., None]
a = a * np.array([1.0, 0.96, 0.9], dtype=np.float32)
# the edges fall off into the dark (#0b0604), the floor line kept
y, x = np.mgrid[0:H, 0:W].astype(np.float32)
u, v = x / (W - 1), 1 - y / (H - 1)  # v up from the floor
edge = smoothstep(0.0, 0.12, u) * smoothstep(0.0, 0.12, 1 - u) * smoothstep(0.0, 0.25, 1 - v)
dark = np.array([11, 6, 4], dtype=np.float32) / 255.0
a = dark + (a - dark) * edge[..., None]
# high quality: smooth, blurred gradients are where WebP's blocks show once magnified
save(a, out, q=90)

# where is the fire? the brightest warm patch in the lowest third
low = blur(lum, 18)[int(H * 0.66):, :]
iy, ix = np.unravel_index(np.argmax(low), low.shape)
print(f"{out}: {W}x{H}; fire at u={ix / (W - 1):.2f}, v={1 - (iy + int(H * 0.66)) / (H - 1):.2f} (HEARTH in room.js)")
