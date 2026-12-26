# Makes the binding's maps light enough to load before the book opens: what no view shows is
# painted plain (a flat field costs a WebP almost nothing), then each is saved again.
#   python3 prototypes/book/tools/trim_maps.py      after a bake, once: every save loses a little
import io, json, os, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

here = os.path.dirname(os.path.abspath(__file__))
base = os.path.join(here, "../../../public/assets/book3d")

def load(name):
    return np.asarray(Image.open(os.path.join(base, name + ".webp")).convert("RGB")).copy()

def save(name, a, q):
    p = os.path.join(base, name + ".webp"); was = os.path.getsize(p)
    b = io.BytesIO(); Image.fromarray(a).save(b, "WEBP", quality=q, method=6)
    if b.tell() < was:
        open(p, "wb").write(b.getvalue())
    print(f"{name:22s} {was / 1024:4.0f} -> {min(was, b.tell()) / 1024:4.0f} KB")

def grow(mask, px):
    return np.asarray(Image.fromarray(mask.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(2 * px + 1))) > 0

# The fittings' sheet: the space between the pieces (8 px round each stay, for the mipmaps).
uv = np.array(json.loads(subprocess.check_output(["node", os.path.join(here, "uv_islands.mjs"), os.path.join(base, "made/binding.glb")]))).reshape(-1, 3, 2)
alloy = load("made/alloy")
h, w = alloy.shape[:2]
im = Image.new("L", (w, h)); draw = ImageDraw.Draw(im)
for tri in uv:
    draw.polygon([(x * w, y * h) for x, y in tri], fill=255, outline=255)
used = grow(np.asarray(im) > 0, 8)
# (its occlusion also presses the plates' outline into the hide around them: book.js pressFittings)
shaded = used | grow(alloy[..., 0] < 241, 4)
flat = alloy[shaded].mean(0).round(); flat[0] = 255
alloy[~shaded] = flat
save("made/alloy", alloy, 88)
for name, fill in (("made/relief", (128, 128, 255)), ("made/latten", None)):
    a = load(name)
    a[~used] = a[used].mean(0).round() if fill is None else fill
    save(name, a, 90)

# The boards' insides: under the leaves only (the leaves begin 0.058 in from the board's edge).
for name in ("boardin_nor", "boardin_orm"):
    a = load("textures/" + name)
    h, w = a.shape[:2]
    y, x = np.mgrid[0:h, 0:w]
    hidden = np.minimum(np.minimum(y, h - 1 - y), w - 1 - x) / (w / 1.058) > 0.11  # u = 0 at the spine
    a[hidden] = a[hidden].mean(0).round()
    save("textures/" + name, a, 90)

for name, q in (("made/tooling", 84), ("made/calf", 84), ("made/leaves", 90), ("made/pewter", 86)):
    save(name, load(name), q)
