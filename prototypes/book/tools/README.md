# Book texture tools

Rebuild the textures in `public/assets/book3d/textures/` (needed after changing `SQUARE`/`HINGE` in `src/book/book.js`).

- `art/` — source art generated once with Codex (prompts in `prompts/`, generator `gen1.sh <dir> <id>`).
- `bake_art.py art/ ../../../public/assets/book3d/textures/ cover parchment runner boardin spine feather` — derives colour/normal/metal-roughness maps and draws the procedural textures (run from this folder).
- `bake_lib.py` — downscales/converts library downloads (Poly Haven, ambientCG); see `public/assets/book3d/LICENSES.md`.
- `bake_room.py ../../raw/room-wall.png ../../../public/assets/book3d/textures/room_wall.webp lens` — the painted lower far wall of the room (prompt `../../prompts/room-wall.txt`), out of focus as a lens renders it and cropped to the band the camera sees; prints the fire's centre (`HEARTH` in `src/book/room.js`) and the texels for `HEARTH_TX`. (Without `lens`: the earlier whole-wall painting's Gaussian bake.)
- `bake_room_fire.py ../../../public/assets/book3d/textures/room_wall.webp ../../../public/assets/book3d/textures/room_fire.webp` — the hearth's mask (flames, embers, firelit stone) the wall's shader animates; re-run after re-baking the wall (prints `FIRE` for `room.js`).
- `trim_maps.py` — run once after baking `boardin` or anything in `made/` (`../blender/`): paints plain what no view shows (under the leaves, between the pieces on the fittings' sheet, found by `uv_islands.mjs`) and saves the binding's maps again, light enough to load before the book opens.

The book no longer uses what these make, and the files are gone from `public/` (git history has
them): `cover_nor`, `cover_orm` and `spine_*` of `bake_art.py` (`../blender/cover.py` reads
`cover_orm`; it and `materials.py` make the ones in use), its `feather`, `weave_nor` of `bake_lib.py`, and the
props below. `../blender/props/pack.mjs` still measures some of its props against them.

## Library props at full detail, not in the book now (`props_hd.sh`)

`./props_hd.sh [work_dir]` rebuilds `public/assets/book3d/models/hd/<name>.glb` (apple, goblet,
brass_vase, chest; the brass pot's light file is already all it needs) from scratch: it downloads each Poly Haven 1k glTF through the public
API (`https://api.polyhaven.com/files/<id>`) into its own new folder in `work_dir` (default: a new
temp dir), keeps only `brass_goblet_01` of the goblet set (standing at the origin), and runs
`gltf-transform optimize` (pinned 4.5.1, through `npx`) with no simplification, meshopt and WebP
textures (1024 px). Each file keeps the light model's node origin (base centre)
and bounding box, so it places exactly like the file of the same name in `models/`.
Needs only `curl`, `python3` and `npx`. The files use `EXT_meshopt_compression`: three.js
`GLTFLoader` needs `setMeshoptDecoder(MeshoptDecoder)` to load them.
