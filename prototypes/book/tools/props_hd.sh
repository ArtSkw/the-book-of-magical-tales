#!/usr/bin/env bash
# Full-detail ("wave 2") desk props: public/assets/book3d/models/hd/<name>.glb, built from the
# Poly Haven 1k glTF downloads (CC0). Full meshes (no simplification), WebP textures, meshopt.
# Each file places like the light one in ../models/: origin at the base centre, same bounding box.
#
#   prototypes/book/tools/props_hd.sh [work_dir]
#
# work_dir (default: a new temp dir) gets api/<id>.json and one new, empty folder per asset with
# the download. Downloads are data only: paths and URLs are checked before fetching, and the only
# Python that reads them runs isolated (-I) from code in this file. Needs curl, python3 and npx.
set -euo pipefail

GT_VERSION=4.5.1
UA="props-hd-script/1.0"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/../../.." && pwd)"
OUT="$REPO/public/assets/book3d/models/hd"
WORK="${1:-$(mktemp -d "${TMPDIR:-/tmp}/props_hd.XXXXXX")}"
mkdir -p "$WORK/api" "$OUT"
WORK="$(cd "$WORK" && pwd)"

# name | Poly Haven id | max texture size (px). (The brass pot has none: its light file already
# carries the whole mesh and 512 px textures, the most it needs; spec §4.)
ASSETS="apple food_apple_01 1024
goblet brass_goblets 1024
brass_vase brass_vase_03 1024
chest treasure_chest 1024"

# npx runs from the work dir, never from a download folder (npm reads .npmrc/node_modules from cwd)
gt() { (cd "$WORK" && npx -y "@gltf-transform/cli@$GT_VERSION" "$@"); }

# API listing -> "relative path<TAB>url" lines (the .gltf first), refusing anything unexpected
PY_LIST='
import json, posixpath, re, sys
g = json.load(open(sys.argv[1]))["gltf"]["1k"]["gltf"]
items = [(posixpath.basename(g["url"]), g["url"])] + [(k, v["url"]) for k, v in sorted(g["include"].items())]
ok_path = re.compile(r"^[A-Za-z0-9_][A-Za-z0-9_./-]*\.(gltf|bin|jpg|png)$")
ok_url = re.compile(r"^https://dl\.polyhaven\.org/[A-Za-z0-9_./-]+$")
for p, u in items:
    if not ok_path.match(p) or ".." in p.split("/") or not ok_url.match(u):
        sys.exit("unexpected entry in listing: %r -> %r" % (p, u))
    print(p + "\t" + u)
'

# the downloaded .gltf may only point at files the listing named (gltf-transform would otherwise
# read whatever a uri points at, ../ included, and pack it into a published .glb)
PY_URIS='
import json, posixpath, sys
gltf, listing = sys.argv[1], sys.argv[2]
listed = {line.split("\t")[0] for line in open(listing) if line.strip()}
rel = next(iter(open(listing))).split("\t")[0]
j = json.load(open(gltf))
for kind in ("buffers", "images"):
    for item in j.get(kind, []):
        uri = item.get("uri")
        if uri is None:
            continue
        path = posixpath.normpath(posixpath.join(posixpath.dirname(rel), uri))
        if ":" in uri or path not in listed:
            sys.exit("unexpected %s uri in %s: %r" % (kind, rel, uri))
'

# goblet: keep only brass_goblet_01 in the scene, standing at the origin (its base centre), as
# in the light goblet.glb; gltf-transform prunes the other goblets, meshes and textures
PY_GOBLET='
import json, sys
src, dst, keep = sys.argv[1], sys.argv[2], sys.argv[3]
j = json.load(open(src))
idx = [i for i, n in enumerate(j["nodes"]) if n.get("name") == keep]
if len(idx) != 1:
    sys.exit("expected one node named %s, found %d" % (keep, len(idx)))
n = j["nodes"][idx[0]]
for k in ("translation", "rotation", "matrix"):
    n.pop(k, None)
j["scenes"] = [{"name": "Scene", "nodes": idx}]
j["scene"] = 0
json.dump(j, open(dst, "w"))
'

while read -r name id size <&3; do
  dir="$WORK/$id"
  if [ -e "$dir" ] && [ -n "$(ls -A "$dir")" ]; then
    echo "$dir is not empty: pass a fresh work_dir" >&2
    exit 1
  fi
  mkdir -p "$dir"
  echo "== $name ($id): download"
  curl -fsSL -A "$UA" "https://api.polyhaven.com/files/$id" -o "$WORK/api/$id.json"
  python3 -I -c "$PY_LIST" "$WORK/api/$id.json" >"$WORK/api/$id.list"
  gltf=""
  while IFS=$'\t' read -r rel url <&4; do
    [ -z "$gltf" ] && gltf="$rel"
    mkdir -p "$dir/$(dirname "$rel")"
    curl -fsSL -A "$UA" "$url" -o "$dir/$rel"
  done 4<"$WORK/api/$id.list"

  python3 -I -c "$PY_URIS" "$dir/$gltf" "$WORK/api/$id.list"
  src="$dir/$gltf"
  if [ "$name" = goblet ]; then
    src="$dir/${gltf%.gltf}.brass_goblet_01.gltf"
    python3 -I -c "$PY_GOBLET" "$dir/$gltf" "$src" brass_goblet_01
  fi

  echo "== $name: optimize (no simplification, meshopt, WebP $size px)"
  gt optimize "$src" "$OUT/$name.glb" \
    --simplify false --compress meshopt --texture-compress webp --texture-size "$size"
done 3<<<"$ASSETS"

echo "wrote:"
ls -l "$OUT"
