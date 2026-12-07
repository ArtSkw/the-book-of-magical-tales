"""The room's pictures in mid-air (CHAMBER_DIRECTION.md §3.3, §3.6): the quilt on its rail by the fire,
painted in focus on transparency (prompts/room-card-quilt.txt), put out of focus here as the walls
are (a disc in linear light, 0.6 of the walls' radius: it stands nearer the book), scaled to 96
texels a unit at its size in the room, graded to it (its darks never under the room's firelit air)
and packed into one atlas with alpha, room_cards.webp.

Not in the room: the author dropped the quilt and the bundles under beam 1 (room-card-bundles.txt)
at the stage 4 gate (docs/DECISIONS.md, 2026-12-07; §3.6: the quilt read as a panel before the
settle; the bundles, hung down to y = 2.3, entered no test frame but as a blur 13 to 45 px tall at
its top edge). No mid-air cards: the depth they were for comes from the film mode's depth of field
(§3.8, stage 5). This stays to make the quilt's card again if it is ever tried. (Stage 4 drew it
into the free right part of the cards' texture, chamberRoom.js cardTexture, so that it cost no draw
of its own; that code went out with it.)

Usage: python3 bake_room_cards.py <out.webp> [quality]   (prints each picture's slot and size)
"""

import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "../../raw")
TPU = 96  # texels a unit
R0 = 6.0 / (1536 / 8.4)  # the walls' lens disc, in units (bake_room_bay.py)
AIR = np.array([0.042, 0.022, 0.012], np.float32)  # the room's firelit air, as a texel holds it
LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)

# Each card: its raw, its width in the room (units; the height follows the picture), and its grade.
# `gain`: exposure in linear light; `rim`: the fire-lit edges held under this luminance (linear),
# softly, so no card outshines the lit plaster or bay L's settle (§3.5's order).
CARDS = {
    # a blanket rail with a patchwork quilt over it, 3.1 units (85 cm) from its feet (7.3 % of the
    # picture over its bottom edge) to its top; painted evenly lit and in a neutral light, so the
    # fire on its right is laid on here (`side`: the light at its left and right edges) and its
    # colour (`light`): its cream and sage squares otherwise stand pale and cool in the warm room,
    # a flat panel (the in-app look at T4 and T10)
    "quilt": dict(raw="room-card-quilt.png", width=2.42, gain=0.2, rim=0.045, side=(0.45, 1.0), light=(1, 0.5, 0.25)),
}


def to_linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def to_srgb(c):
    c = np.clip(c, 0, None)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def disc_blur(a, r):
    """A lens out of focus: a uniform disc (bake_room_bay.py), on any number of channels."""
    k = int(np.ceil(r)) + 1
    yy, xx = np.mgrid[-k : k + 1, -k : k + 1].astype(np.float32)
    ker = np.clip(r + 0.5 - np.hypot(xx, yy), 0, 1)
    ker /= ker.sum()
    p = np.pad(a, ((k, k), (k, k), (0, 0)), mode="constant")
    h, w = p.shape[:2]
    K = np.zeros((h, w), np.float32)
    K[: 2 * k + 1, : 2 * k + 1] = ker
    F = np.fft.rfft2(np.roll(K, (-k, -k), (0, 1)))
    o = np.stack([np.fft.irfft2(np.fft.rfft2(p[..., c]) * F, s=(h, w)) for c in range(a.shape[2])], -1)
    return o[k:-k, k:-k].astype(np.float32)


def bake(P):
    im = np.asarray(Image.open(os.path.join(RAW, P["raw"])).convert("RGBA"), np.float32) / 255.0
    h0, w0 = im.shape[:2]
    ppu = w0 / P["width"]  # the raw's px a unit
    a = im[..., 3:4]
    pre = np.concatenate([to_linear(im[..., :3]) * a, a], -1)  # premultiplied, linear
    pre = disc_blur(pre, 0.6 * R0 * ppu)
    # at the room's scale (premultiplied, so the edges average with nothing, not with black)
    W, H = round(P["width"] * TPU), round(P["width"] * TPU * h0 / w0)
    pre = np.stack([np.asarray(Image.fromarray(pre[..., c]).resize((W, H), Image.BOX)) for c in range(4)], -1)
    al = np.clip(pre[..., 3:4], 0, 1)
    # the colour where the alpha is all but gone: the nearest colour around it, so filtering never
    # pulls in a dark fringe
    wide = disc_blur(pre, 6)
    lin = np.where(al > 0.02, pre[..., :3] / np.maximum(al, 1e-6), wide[..., :3] / np.maximum(wide[..., 3:4], 1e-6))
    lin = lin * P["gain"]
    if "light" in P:
        # the room's firelight on a picture painted in a neutral one (its luminance kept)
        t = np.array(P["light"], np.float32)
        lin = lin * (t / (t @ LUMA))
    if "side" in P:
        a0, a1 = P["side"]
        lin = lin * np.linspace(a0, a1, W, dtype=np.float32)[None, :, None]
    # the fire-lit edges held softly under `rim`
    Y = np.maximum(lin @ LUMA, 1e-6)[..., None]
    knee = 0.6 * P["rim"]
    Yc = np.where(Y > knee, knee + (P["rim"] - knee) * (1 - np.exp(-(Y - knee) / (P["rim"] - knee))), Y)
    lin = lin * Yc / Y
    # never under the firelit air (a smooth max, as the walls' bake)
    air = to_srgb(AIR)
    s = to_srgb(lin)
    kk = 0.25 * air
    s = air + kk * np.logaddexp(0, (s - air) / kk)
    rgba = np.concatenate([s, al], -1)
    return (np.clip(rgba, 0, 1) * 255 + 0.5).astype(np.uint8), H / TPU


def main():
    out = sys.argv[1]
    q = int(sys.argv[2]) if len(sys.argv) > 2 else 86
    baked = {n: bake(P) for n, P in CARDS.items()}
    # side by side, 8 px apart, in an atlas of powers of two
    x, slots, hmax = 0, {}, 0
    for n, (px, hu) in baked.items():
        h, w = px.shape[:2]
        slots[n] = (x, 0, w, h, hu)
        x += w + 8
        hmax = max(hmax, h)
    AW, AH = (1 << int(np.ceil(np.log2(v))) for v in (x - 8, hmax))
    atlas = np.zeros((AH, AW, 4), np.uint8)
    for n, (px, _) in baked.items():
        sx, sy, w, h, _ = slots[n]
        atlas[sy : sy + h, sx : sx + w] = px
        Image.fromarray(px).save(os.path.join(HERE, "../../graded", f"room-card-{n}.png"))
    Image.fromarray(atlas).save(out, "WEBP", quality=q, alpha_quality=90, method=6)
    print(f"{out}: {AW}x{AH}, {os.path.getsize(out)} bytes")
    for n, (sx, sy, w, h, hu) in slots.items():
        print(f'  {n}: slot [{sx}, {sy}, {w}, {h}], size [{CARDS[n]["width"]}, {hu:.4f}]')


if __name__ == "__main__":
    main()
