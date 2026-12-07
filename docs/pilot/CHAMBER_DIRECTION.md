# The chamber: a room all round the desk

**Status: approved by the author on 2026-12-06, with the answers below.** Follows
`DESK_ART_DIRECTION.md` §6 and the 2026-12-04 entry in `docs/DECISIONS.md` ("the room should exist
all round the desk").

**The author's answers (§6), 2026-12-06:**
1. Direction B, the painted room.
2. The window stays, and gets a small, lovely accent of night light: a thin crescent moon low in
   one pane and a few stars, and a faint cool moonlight on the sill and the top of the settle's
   blanket. The amended rows below (§3.5 Window, §3.6 Window, the bay L prompt, check 9) replace
   "no moon".
3. Every new thing is in: the door, the quilt on its rail, the rug under the desk. The room should be
   cosy, charming and immersive.
4. The trailer camera's limits are not known yet; they are settled when the trailer is made. Stage
   5 (film mode) is not built now.

**At the stage 4 gate, 2026-12-07** (`docs/DECISIONS.md`): no mid-air cards, neither the quilt nor
the bundles (§3.6); the depth they were for comes from stage 5, the film mode's depth of field,
built next as a task of its own (§3.8). The rug stays; the box bed stays as dark as built. Dark
frames round the desk are welcome as long as the room has something in them.

Units as in the desk spec: 1 unit ≈ 27 cm; x right, z towards the reader, desk top y = 0.

## Summary (one screen)

**The problem, measured.** The room is one plane at z = −5.4, x −2.6…5.8, whose top is at y = 1.03,
one unit above the desk. Every in-app pose looks down steeply enough to miss its edges (one
exception: a phone held sideways already sees the left edge as a dark corner). Any camera lower
than y ≈ 2 or turned more than about 15° sees past it: `wide/contact.png` (paths in §7).

**The pick: direction B, "the painted room".** A real box (back wall, two side walls, ceiling,
floor) of 17 × 12.9 × 7.4 units, built from about ten quads that carry out-of-focus paintings in
the style of the hearth painting. The approved hearth painting stays where it is, with its living
fire; new painted bays join it at oak posts. Three things only real time can do are added: true
perspective and parallax as the camera moves, the three flames (hearth, candle, lantern) breathing
on the walls with their own rhythms, and a few soft cards hanging in mid-air between desk and wall
(dropped at stage 4: §3.6).

**What it costs.** Nothing on the critical path (±3 KB), at most 160 KB after the book opens,
2 more draw calls, about 1,200 triangles, no post-processing, an estimated +0.2–0.3 ms on an M4 in
the opening frame and nothing while reading (the room is out of frame there). LOW tier and
Save-Data get the same room coloured by vertex colours alone: 0 bytes.

**What the reader sees change in the app.** Almost nothing, by design: the same hearth band. A
phone held sideways loses its dark corner. If the rug is approved, upright frames show it.

**What a trailer camera may do.** Orbit ±50° round the desk, come down to 0.6 above the desk top,
pull back to 12 units, push in to 3.2. Not allowed: turning past 65°, looking back towards the
reader's side, tilting up more than 6°, or pulling focus onto the room.

**First stage.** The box with painted-light vertex colours, the upper half of the existing
painting (it is already painted, only cropped away), and a larger floor: no new image, about 15 KB,
and no black from any camera in the envelope. A crude version of it rendered in the real scene:
`blockout/contact.png`.

**Questions for the author:** §6 (the window, the limits of the trailer camera, three props).

## 1. The shot envelope

The lens is 24° vertical. Half the horizontal angle is 16° at 4:3, 21° at 16:9, 27° at 2.39:1.

### 1.1 In-app poses (measured on this branch, `introAt=0.5`, and the reading pose)

| Pose | Camera position | Pitch | Sees of the room |
|---|---|---|---|
| Opening, tablet sideways 1366×1024 | (−1.09, 3.16, 4.30) | −33° | wall y −1.8…−0.6, round x = 0 |
| Opening, laptop 1440×900 | (−0.89, 2.64, 3.59) | −33° | the same band |
| Opening, phone sideways 844×390 | (−0.77, 2.33, 3.17) | −33° | the same band, and the wall's left edge (x = −2.6) 48 px inside the frame |
| Opening, tablet upright 1024×1366 | (−1.28, 8.37, 4.74) | −58° | the foot of the wall and the floor behind the desk |
| Opening, phone upright 390×844 | (−1.90, 13.83, 7.18) | −60° | floor, the wall's foot |
| Reading, tablet sideways | (0.00, 3.95, 0.86) | −78° | nothing: desk and book fill the frame |

All view directions are (0.2, −0.55, −0.81) sideways and steeper upright. Two things follow. The
upright cameras stand *above* any believable ceiling (y = 4.6), so the ceiling and everything
hanging from it must vanish from above (§3.2). And no reading pose sees the room: painted flat
green, it covered no pixel in reading on the tablet sideways and upright, the laptop and the phone
both ways. The frustum cannot leave it out (the shell's bounds hold every camera), so the room
skips its own draw whenever the frame's four corners land on the desk top's flat (`cull` in
`chamberRoom.js`), and reading draws as many calls as on `main` in all five.

### 1.2 The envelope for trailer and cover

L is the look-at point, anywhere on the desk top (x ±2.3, z −1.8…1.5, y 0…0.5). C is the camera.
Yaw is the angle of C − L from the +z axis, seen from above.

| | Holds (must pass §5) | Holds with a review of the shot | Breaks |
|---|---|---|---|
| Yaw | −50°…+50° | 50°…65° | beyond 65°: the open fourth side comes in at about 75° |
| Camera height C.y | 0.6…14 | 0.3…0.6 | below 0.3: the underside of the top fills the frame |
| Distance, pitch above −30° | 3.2…12 | 12…16 | beyond 16: the floor's end and the side walls' front ends |
| Distance, pitch below −30° | up to 17 | | |
| Top of the frame against the horizon | up to +8° | +8°…+18° (camera pitch up to +6°): ceiling and beams fill the top | more: the ceiling is a dark gradient with nothing on it |
| View direction | z component below −0.35 | | any view towards +z: nothing is built behind the reader |
| Aspect | 9:19.5 … 2.39:1 | | |
| Lens | 24° or longer | up to 30° | wider |
| Focus | on the desk | | on the room: it has no sharp version |
| Distance to a hanging card | over 2.5 | 1.5…2.5 | closer: the card reads as flat |

The camera may leave the box through a side wall or stand behind z = 7.5: walls are single-sided
and vanish from outside.

### 1.3 The test set

`cam=x,y,z,tx,ty,tz` at 1920×1080 unless noted. T1–T6 exist today as before/after frames (§7).

| Id | Shot | cam |
|---|---|---|
| T1 | hero, low, three-quarter | `1.2,1.9,5.6,0.6,-0.3,-1.8` |
| T2 | eye level, frontal | `0,0.9,7.5,0,0.2,-1` |
| T3 | orbit left, −42° | `-5,2.2,5,0,0,-0.5` |
| T4 | orbit right, +48° | `5.5,2.2,4.5,0,0,-0.5` |
| T5 | establishing, far | `0,3.2,10,0,0.2,-1` |
| T6 | cover 4:3 (1600×1200), from the left | `-2.4,1.5,5.2,0.2,0.1,-1.2` |
| T7 | limit: yaw −50°, far | `-9.2,2.5,7.2,0,0,-0.5` |
| T8 | limit: yaw +50°, far | `9.2,2.5,7.2,0,0,-0.5` |
| T9 | limit: lowest | `0,0.6,6,0,0.3,-1` |
| T10 | limit: 2.39:1 (1920×804) | `1.2,1.9,5.6,0.6,-0.3,-1.8` |
| A1–A6 | the six in-app poses of §1.1 | (their own queries) |

**The mechanical gate.** A dev switch `void=1` sets the clear colour to magenta. No frame of the
test set may contain a magenta pixel, and neither may an orbit from T7 to T8 sampled every 5°.

## 2. Three directions

### A. The long wall (safe)

*What the viewer sees.* Today's picture without edges: the wall carries on to the left and
right, and rises into darkness. Still a backdrop, a good one.

```
            z = -5.4   one painted panorama on a shallow arc, radius 11
   x -9 ___---------------------------------------___ x 10
       /   shelves |  HEARTH   bookcase  cloak | door  \
      /            (the existing painting)              \
                  +--------------------+
                  |        DESK        |      floor: one plane, x -12..13, z -5.4..12
                  +--------------------+
                         (camera)             no ceiling: the top of the arc fades to dark
```

*How it is built.* The existing painting at full height (all 1024 rows instead of the lower 704)
with two new painted wings, on a curved strip of 3 × 8 quads, unlit. Blur baked as today. The
floor plane grows. No layers, no ceiling.
*Assets.* Upper wall from the existing raw, about 15 KB; two wings 1024×1536 baked to 512×768,
about 25 KB each. Total about 65 KB after open.
*Cost.* +1 draw call, about +0.1 ms. LOW: the wings as a vertex-colour gradient.
*Envelope.* Yaw ±30°, C.y ≥ 1.2, no tilt up.
*Risks.* In an orbit the whole room slides as one sheet and the hearth turns with the arc: it
reads as a diorama, which is the complaint. No corners, so it is not a room. It cannot grow into
later camera work in the app.

### B. The painted room (the hybrid; recommended)

*What the viewer sees.* A small low room that is really there. As the camera drifts, the side
walls open and close in true perspective, a quilt on a rail by the fire slides against the wall
behind it, herbs hang from a beam nearer than the plaster. The fire's light breathes on every wall,
strongest by the hearth and gone by the corners; the candle answers faster on the near wall; the
lantern is almost still. Upper left, a small window holds a little blue night. Everything is soft,
as a lens focused on the book would leave it. Plan, build, assets, cost and risks: §3.

### C. The built room (bold)

*What the viewer sees.* A modelled, lit set: every shelf, book and beam is geometry, the hearth is
a real light that throws the beams' shadows, and a depth-of-field pass blurs it by true distance.
The trailer can pull focus from the hearth to the book and fly anywhere, including round the back.

```
   the same plan as B (17 x 12.9 x 7.4), with a fourth wall at z = 7.5
   about 40 modelled objects, 2 shadowed point lights, 1 depth-of-field pass
```

*How it is built.* A glTF kit (gltf-transform, meshopt), PBR materials, baked lightmaps plus live
flicker, a half-resolution depth-of-field pass focused on the book.
*Assets.* 350–600 KB of meshes and 1–1.5 MB of textures after open.
*Cost.* 8–40 draw calls depending on merging; lit pixels over the whole background, an estimated
+2–3 ms on an M4; the depth-of-field pass +1.5–3 ms at tablet resolution (a second render target at
5.6 million pixels, with depth, and the loss of cheap MSAA). That is +40–60 % on a frame already
30 % over `main`. LOW would need direction B as its fallback, so both get built.
*Risks.* The look: a modelled room in focus is exactly the "game asset" the desk has just
escaped, and it gives up the painting the author chose. Weeks of prop work for a background the
brief says stays blurred. It breaks the no-post rule for a gain the app never shows.

### The recommendation

**B.** It keeps the approved painting and fire untouched, makes the room real from every camera in
the envelope, costs a small fraction of C's frame time (about 0.3 ms against 3.5–6), and its first stage fixes the black
edges with no new image. A buys little over B's first stage and stops there. From C, one part is
worth keeping as an option: a depth-of-field pass in a dev-only film mode for trailer captures
(§3.8, stage 5). It never ships, so the no-post rule for the app stands.

## 3. The painted room in detail

### 3.1 The feeling

Late evening in a low room under old beams, part burrow and part scriptorium. Someone reads here
every night and has just stepped out. The room is warm at its heart and dark at its corners, and
the dark is brown, never black. Nothing in it asks to be looked at; at a blur it says shelves,
blankets, a window, a door, and that is enough. The book is the brightest and sharpest thing in
every frame, the candle second, the hearth third.

References, principles only: de La Tour for one warm source and umber falloff (as on the desk);
Bilbo's study in *The Fellowship of the Ring* for the single cool window against amber, lighting
only; Pentiment's scriptorium for honest working objects; the multiplane backgrounds of classic
feature animation for depth made from flat paintings at different distances.

### 3.2 The plan

```
 x = -8.0                    back wall, z = -5.4                              x = 9.0
   +------------+--+-------------------------------------+--+-----------------+
   | BAY L      |p |  BAY C: the existing painting       |p | BAY R           |
   | shelves    |o |  x -2.6 .. 5.8                      |o | low round-topped|
   | settle,    |s |  HEARTH at x = 0, logs, kettle      |s | door, closed    |
   | window     |t |  bookcase + lantern, cloak, staff   |t | satchel, hat    |
   | above it   |  |  (upper part: map, herbs)           |  |                 |
   +------------+--+-------------------------------------+--+-----------------+
   |  == beam 1, z = -3.9: herbs, onions, copper pan hang from it ==          |
   |      [quilt on a rail]  x -4.6..-3.2, z -3.6, turned 25 deg to the fire  |
 L |                                                                          | R
 E |                 +----------------------------+                           | I
 F |   candle        |           DESK             |                           | G
 T |   (-1.19,-0.9)o |   x -2.3..2.3              |                           | H
   |                 |   z -1.77..1.53            |                           | T
 W |                 +----------------------------+                           |
 A |  == beam 2, z = -0.6 ==        rug under the desk, x -3.4..3.4, z -2.9..3.3
 L |                                                                          | W
 L | box bed in an alcove, a stool                     dresser: plates, mugs  | A
   | z -3.5..2.3, a shawl nearer the front             z -4.4..0.5, then pegs | L
   |  == beam 3, z = 2.7 ==                                                   | L
   +- - - - - - - - - - - - - - -  z = 7.5, open - - - - - - - - - - - - - - -+
                                  (the reader)
```

| Part | Position and size |
|---|---|
| Floor | y = −2.8 (as now). Drawn floor as now, x −7…11, z −5.4…4.6; a dark apron round it out to x −12…13, z …13 |
| Back wall | z = −5.4, x −8.0…9.0 (17 units, 4.6 m), y −2.8…4.6 |
| Bays | L: x −8.0…−2.6. C: −2.6…5.8 (the existing painting, y −2.82…2.78 at full height). R: 5.8…9.0. Posts painted at both seams |
| Side walls | x = −8.0 and x = 9.0, z −5.4…7.5 (12.9 units, 3.5 m) |
| Ceiling | y = 4.6 (2.0 m above the floor: low on purpose) |
| Beams | across x, 0.5 thick, undersides at y = 4.0, at z = −3.9, −0.6, 2.7. Each is one card facing +z; its underside is part of the ceiling |
| Braces | a curved oak brace from each post up to beam 1, springing at y = 2.2: the rounded, burrow-like arch over the hearth bay, and the only part of the roof most shots see |
| Window | bay L, x −5.0…−3.6, y 0.9…2.7, round-topped, set deep in the wall |
| Fourth wall | none. z = 7.5 is open |

With a 24° lens the ceiling almost never enters the frame: in T2 and T5 the top of the frame meets
the back wall at y ≈ 2.4. So the wall between y = 1 and 3 matters far more than the ceiling. That
part of the painting already exists (the map and the herbs), and the braces and the hanging bundles
come down into it.

**From above.** The ceiling, beams, braces and hanging cards form one group, shown only while the
camera is below y = 3.4. All walls and the ceiling are single-sided, facing into the room.

### 3.3 How it is built

**Three kinds of surface, in three or four draw calls.**

1. *The hearth bay* is today's mesh, texture and shader, unchanged in place and size. Only its bake
   changes: the falloff into the dark at its top, left and right edges is removed (the room now
   continues there), and the outer 0.25 units at the left and right are blended to the post colour
   `#1f1009`. Same 1536×704, same bytes within 10 %.
2. *The shell*, one merged geometry, one opaque unlit material, one atlas: bay L, bay R, the upper
   part of bay C (y 1.03…2.78, from the existing raw), the wall above it, both side walls, the
   ceiling and the floor apron. Subdivided to about 1 unit per segment (about 1,100 triangles)
   because the light lives in its vertices (§3.5). Parts without a painting (the ceiling, the
   apron, the wall above y = 2.78) use a flat texel of the atlas and are coloured by vertex colour
   alone.
3. *The cards*, one merged geometry, one alpha material (premultiplied, no depth write, drawn
   after the shell and before the dust): the three beam faces, the wall plate and the two braces,
   their oak and soft edges drawn in code (`cardTexture`). The hanging bundles and the quilt rail
   were planned here too and dropped at stage 4 (§3.6).
4. The floor as today, with the rug drawn into `floorTexture`.

**Joining the painting.** Seams sit inside painted oak posts at x = −2.6 and 5.8. The bake brings
both sides of each seam to the post colour over 0.25 units, so a seam is a dark post about 0.5
wide, soft, with no line in it. Along y = 1.03 the upper part of bay C comes from the same raw
image and the same bake, so it joins without a seam once the edge falloff is gone. Before the new
panels are judged, each is graded to the centre: the bake matches its black level and its mean
colour over the post strip to the centre's.

**Blur and focus, without post-processing.** Each painting is made in focus and defocused in the
bake, as now (`bake_room.py lens`: a disc in linear light, so small lights become soft discs).
One rule: the disc radius in world units grows with distance behind the book.

| Layer | Distance behind the book | Disc radius | Stored at |
|---|---|---|---|
| Back wall, all bays | about 5 | r0, today's value (6 texels at 183 px a unit ≈ 0.033 units) | 96 px a unit (bay C stays at 183) |
| Side walls and ceiling | 0…5 | r0 throughout (they are dark; one value keeps the bake simple) | 64 px a unit |
| Cards at z −3.9…−3.6 (dropped at stage 4) | about 3 | 0.6 × r0, alpha too | 96 px a unit |

Sampling uses the existing `smoothSampled` (four taps) on the full tier, plain bilinear on LOW.
The blur is fixed: it does not shrink as the camera pulls back. At 12 units the room is softer
than a real lens would leave it. That reads as a shallow-focus film look and matches the app.

**Loading.** The shell and card geometry are built in a chunk of their own (`chamberRoom.js`),
asked for at `book-ready`, and coloured by vertex colours (the light plan of §3.5 evaluated per
vertex), so the room is complete from its first frame with no texture. Its two programs are built
(`compileAsync`) before it joins the scene, and it fades in from the clear colour over 0.6 s: on a
slow line it comes after the veil (in A3 its top corners show) and rises rather than pops. The
atlas is fetched after the book lies open, with the full-detail props, and fades in over 1.2 s
through a uniform that mixes vertex colour to texture (the fire mask does the same). On LOW and
with Save-Data it is never fetched.

### 3.4 Assets and budgets

| Asset | Size in px | Budget | When |
|---|---|---|---|
| `room_wall.webp` (re-baked, same size) | 1536×704 | 34 KB (31 KB today) | critical path, as now |
| `room_fire.webp` | 128 | unchanged, 4 KB | as now |
| `room_shell.webp`: bay L 518×710, bay R 307×710, upper C 806×168, side walls 826×474 each, 8 px gutters | 2048×1024 | 120 KB | after open; never on LOW or Save-Data |
| `room_cards.webp` (alpha): not shipped. Both its pictures were dropped at stage 4 (§3.6); `bake_room_cards.py` makes it (the quilt rail 232×348 at 96 px a unit, 9 KB). The beams and braces are drawn in code (`cardTexture`) | — | 0 (40 KB budget) | — |
| Rug | drawn in code | 0 | with the floor |

Critical path: +3 KB at most, counted on the wire as `capture.mjs load` counts it (gzip, as the
preview server and GitHub Pages send it), and `capture.mjs load` must show no change in the time to
`book-ready`. After open: 160 KB at most. GPU memory: 8 MB + 2 MB without mipmaps (the paintings
are always magnified).

### 3.5 Light

The paintings carry their own light; nothing in the room is lit by three.js lights. Live light is
a multiplier per vertex, costing one multiply per pixel:

`colour = painting × dim × (1 + 0.10·wFire·(f − 1) + 0.05·wLantern·(l − 1) + 0.39·wCandle·(c − 1))`

where f, l and c are today's `hearthFlicker`, `lanternBreath` and the candle's flicker, and each
weight is 1 at its flame and falls to 0 with distance (fire: 0 at 7 units; lantern: 0 at 2.5).
The candle's weight is on the left wall only: whole out to 6.8 units (the wall's nearest point to
the flame) and gone by 8, so already 0 at the corner. (Approved at the stage 3 gate: the first
value, 0.04 with a linear falloff, left 0.1 % on the wall, never seen; on bay L the answer set the
window's night flickering.) With reduced motion all three stand still.

| Light | Plan |
|---|---|
| **Hearth** | Unchanged in the app: at most 8 % of the tablet opening frame, redder and dimmer than the candle. Its light on the plaster falls to terracotta within 1 m (3.7 units) and to umber by 2 m, as painted. It lights bay L's right edge, the left faces of the door frame, the undersides of beam 1 and the braces, and the floor before it |
| **Above the hearth** | New rule for wide frames: the wall above y = 1.0 is graded down in the bake, to 70 % at y = 1.0, 40 % at y = 2.0 and the room's dark by y = 3.2. The blockout shows why: a tall evenly orange wall competes with the book |
| **Candle** | Owns the desk, as now. In the room it is only a faint, faster answer on the left wall (at most +6 % value near z = −1; measured 5–7 % peak to peak over 10 s in T8), never in bay L or its window |
| **Lantern** | As now, plus a gold edge on the door's left jamb in bay R. Almost still |
| **Window** | The only cool light. Night blue-grey, on screen no brighter than `#1e2740` except the moon and stars, at most 1.5 % of the frame in T1. A thin crescent moon low in one pane, softly out of focus, cool ivory, its brightest pixel below the lantern's glow and below the lit plaster's brightest; three to five stars, the brightest a pin of light, and at most a very slow, faint twinkle (period above 4 s, amplitude a few %); nothing else moves. A cool sill and a cool moonlit wash 0.6 units below it; one cool edge on the settle's blanket |
| **Corners and ceiling** | Fall to `#160c07`…`#1a0e08`. Never the clear colour `#0b0604`, never pure black. The desk keeps the deepest darks in the frame |
| **Order of brightness** | Lit page > candle flame > hearth core > lantern > lit plaster > window > everything else |

### 3.6 Objects

Painted into wall panels unless marked. **(A)** needs the author's approval as a new thing.

| Object | Where | Art note |
|---|---|---|
| Fireside settle with a folded blanket and a cushion | bay L, x −5.4…−3.0, back top at y = 0.4 | A bench wide enough for two, where the reading happens on other nights. Dark shape, fire-lit right edge, blanket in dusty madder |
| Window **(A)** | bay L, above the settle | Small, round-topped, deep reveal, four leaded panes, a clay jug on the sill. Night sky with a thin crescent moon low in one pane and a few faint stars; no full moon, no tree shapes, no landscape |
| Tall shelves | bay L's left end and round the corner | Books, jars, a few gilt points; nearly lost in the dark |
| Map and herbs | upper bay C | Already painted; graded darker |
| Hearth, logs, kettle, bookcase, lantern, bottle, cloak, staff | bay C | Unchanged |
| Door **(A)** | bay R, x 6.5…8.5, top at y = 2.4 | Low, round-topped, plank-built, closed, an iron ring handle. Echoes the hearth's arch. The cloak and staff now hang beside the door they belong to |
| Satchel and a wide-brimmed hat on pegs | bay R, right of the door | The traveller's things; soft dark shapes |
| Box bed in an alcove | left wall, z −3.5…2.3 | A curtained bed built into the wall: a pillow, a quilt in large plain panels, a candle on a stool by its foot (dimmed, under bay L's settle); a shawl on a hook nearer the front. The author's pick at the stage 3 gate (`room-side-left-b`), replacing the scroll racks: out of focus their rows of small scrolls read as blobs. Dark and quiet, because the candle flame stands against this wall in T4 |
| Dresser with pewter plates and mugs | right wall, z −4.4…0.5 | The burrow's pantry corner. The plates catch the fire as a row of soft discs |
| Beams and braces | ceiling; cards | Smoke-dark oak, a warm edge underneath near the hearth |
| Hanging bundles (card) | from beam 1, x −3.4…−1.0, down to y = 2.3 | Dried herbs, a string of onions, one small copper pan with a single glint. **Dropped at the stage 4 gate (the author):** hung here, they entered no test frame but as a blur 13–45 px tall at its top edge (T2, T5, T7, T8); hung lower, they would hang before the hearth's painting, its own painted herbs, and could read as a figure. The depth they were for comes from stage 5. The raw (`room-card-bundles`, four large shapes) and the prompt stay in `prototypes/` |
| Quilt on a wooden rail **(A)** (card) | x −4.6…−3.2, z −3.6, top at y = 0.3 | A quilt warming by the fire for bedtime. Chosen because it is flat in life, so a card cannot betray it. The one object that slides against the wall in every orbit. **Dropped at the stage 4 gate (the author):** the fresh-context review read it as a chequered panel set before the settle in T5 and T8 (its patchwork a grid of squares, its edge the sharpest thing behind the desk), and at the painting's own proportions (2.42 units wide for its 85 cm) it hid the settle's seat. The depth it was for comes from stage 5. Its bake (`bake_room_cards.py`) and prompt stay in `prototypes/` |
| Rug **(A)** | floor, x −3.4…3.4, z −2.9…3.3 | Worn wool, dark indigo-brown with a faded border, much quieter than the runner. Shows in the app's upright frames. Built (stage 4) of a few large shapes: a field dyed in broad uneven bands, a faded border with one guard line, the ghost of a lozenge, worn paler where feet go, fringed short ends; the hearth rug lies over its far edge. Kept at the gate, though it barely shows: the floor under and before the desk is dark by design |

Left out on purpose: anything in mid-air between desk and wall (stage 4), a chair (it would stand
where the camera is), a second candle, anything alive, anything hanging that could read as a figure
(the cloak stays where the author approved it), tools with blades, antlers, trophies.

### 3.7 Prompts

One image at a time through `gen.sh`. Copy `prototypes/raw/room-wall.png` to
`prototypes/refs/room-wall.png` first (keep it untracked, as the raw is). The author approves
`room-bay-left` before the others are generated. The upper part of bay C needs no prompt.

Every prompt ends with the same two paragraphs, written here once:

```
STYLE: a painterly matte painting for a cosy fantasy film interior, in warm oil or gouache: broad confident brushwork, simple readable shapes, a clear plan of light and dark, no ink outlines, no texture noise. Never photographic, never 3D-rendered, never cartoon. Match the attached reference exactly in brushwork, palette, plaster, oak and the scale of things: this picture is another part of the same room.

AVOID: people, animals, faces; any text, letters, numbers or runes (spines, maps and scrolls stay plain); weapons, antlers, skulls; anything copied from a film set; modern objects; strong perspective; a ceiling; lens flare, light rays, floating sparks, smoke; soft focus or blur; busy detail; pure black; white.
```

**`prototypes/prompts/room-bay-left.txt`**

```
REFS: room-wall.png
SIZE: 1024x1536, portrait. OPAQUE (no transparency, no alpha).

USE: the attached picture is the far wall of a small chamber, with its hearth. Paint the part of the SAME wall that lies directly to the LEFT of it: a stretch about 1.45 m wide and 2.2 m tall, from the floor to the ceiling. It is later put out of focus by a lens blur and seen dimly behind a candle-lit desk, so paint it IN FOCUS with clear shapes; do not blur it.

VIEW: a straight-on, flat elevation of ONE wall: no perspective convergence, no side walls. The bottom edge is the floor line: a strip about 5% of the height of warm, worn oak floorboards. The top 8% is a dark oak ceiling beam running across.

THE WALL: the same warm earthen plaster, hand-smoothed and slightly uneven. At the RIGHT edge, the full height of the picture, a dark oak post about 6% of the width: it is the same post that stands at the left edge of the reference.

CONTENT, everything standing on the floor or fixed to the wall:
- from 45% to 90% of the width: a high-backed wooden settle (a fireside bench for two) against the wall, its seat at about 22% of the height and the top of its back at about 45%. A folded woollen blanket in dusty red lies over its right arm, and one plump cushion sits on the seat.
- above the settle, centred at about 68% of the width, from 52% to 76% of the height: a small round-topped window set deep in the thick wall, four leaded panes, a little clay jug on its sill. Through it a deep, quiet night sky, dark blue-grey, with a thin crescent moon low in the lower right pane, soft and cool ivory, and three or four faint stars. The moon is small and gentle, not a bright disc. No trees, no landscape.
- from the left edge to 38% of the width: tall oak shelves from the floor almost to the beam, full of leather-bound books, a few jars and a small wooden box, with two or three thin gilt bands on spines. This side is in deep shadow and half lost.
- under the beam at the top right, a curved oak brace rising from the post towards the beam.

LIGHT AND COLOUR: the fire is OUTSIDE the picture, low on the right. It lights the right faces of things: the post's left side stays dark, the settle's right arm, the blanket and the cushion catch a warm orange rim, the plaster nearest the post is terracotta and falls to deep warm umber by the middle of the picture. The left third is the darkest part. The window is the only cool note: it is DIM, darker than the lit plaster, with a faint cool light on its sill and on the top edge of the settle's back. Overall DARK and calm. Muted palette: terracotta, umber, oak brown, dusty red, brass, and one small dark blue-grey. The top and the left side fall off softly into warm darkness.
```
*(followed by the STYLE and AVOID paragraphs)*

**`prototypes/prompts/room-bay-right.txt`**

```
REFS: room-wall.png
SIZE: 1024x1536, portrait. OPAQUE (no transparency, no alpha).

USE: the attached picture is the far wall of a small chamber, with its hearth and bookcase. Paint the part of the SAME wall that lies directly to the RIGHT of it: a stretch about 1.3 m wide and 2.2 m tall, from the floor to the ceiling. It is later put out of focus by a lens blur, so paint it IN FOCUS with clear shapes; do not blur it.

VIEW: a straight-on, flat elevation of ONE wall: no perspective convergence, no side walls. The bottom edge is the floor line: a strip about 5% of the height of warm, worn oak floorboards. The top 8% is a dark oak ceiling beam running across.

THE WALL: the same warm earthen plaster. At the LEFT edge, the full height, a dark oak post about 6% of the width.

CONTENT:
- from 14% to 56% of the width: a low, round-topped door of wide oak planks, CLOSED, in a plain oak frame, its arched top at about 70% of the height. Two long iron strap hinges on its right side and one iron ring handle on its left at about 35% of the height. A woven draught mat lies on the floor before it.
- from 62% to 80%, at about 60% of the height: two wooden pegs in the plaster. A leather satchel hangs from one and a wide-brimmed felt hat from the other.
- the right 20% of the picture: plain dark plaster, nothing on it.
- under the beam at the top left, a curved oak brace rising from the post towards the beam.

LIGHT AND COLOUR: both lights are OUTSIDE the picture on the left: a fire, far and low, and nearer, a small lantern at about half the height. The door frame's left jamb and the left edges of the planks catch a thin warm gold line; the ring handle has one small glint. Everything else is deep warm umber and oak brown, and it grows darker towards the right and the top. Overall the DARKEST part of the room, calm, nothing hidden in it. No blue, no saturated colour.
```
*(followed by the STYLE and AVOID paragraphs)*

**`prototypes/prompts/room-side-left.txt`** (rejected at the stage 3 gate, kept as `room-side-left-scrolls.txt`; the wall is now `room-side-left-b.txt`, the box bed)

```
REFS: room-wall.png
SIZE: 1536x1024, landscape. OPAQUE (no transparency, no alpha).

USE: the attached picture is the far wall of a small chamber. Paint the LEFT SIDE WALL of the same room: a wall about 3.5 m long, shown here from the floor to 2.3 m. Its RIGHT end is the corner where it meets the far wall with the hearth. It is later put out of focus by a lens blur, so paint it IN FOCUS with clear shapes; do not blur it.

VIEW: a straight-on, flat elevation of ONE wall: no perspective convergence. The bottom edge is the floor line: a strip about 5% of the height of worn oak floorboards. A dark oak beam runs across at about 86% of the height; above it is darkness.

CONTENT, from the right end to the left:
- the right 12%: tall shelves of books and jars coming round the corner, very dark.
- from 45% to 86% of the width: a scribe's wall of oak pigeonholes from the floor to the beam, each holding rolled parchments seen end-on as pale rounds, with a few ribbons hanging from them; on one lower shelf a row of small stoppered ink jars and a bundle of quills in a cup.
- from 28% to 42%: bare plaster with a single shelf at shoulder height carrying three thick books lying flat.
- the left 28%: plain wall falling into deep darkness.
- dark oak posts at about 44% and 87% of the width.

LIGHT AND COLOUR: the fire is OUTSIDE the picture, beyond the right end, low. Only edges that face right catch it, as thin warm lines: the right sides of the posts, the lips of the pigeonholes, the ends of the scrolls nearest the corner. A second, much weaker warm light comes from the front at desk height near the middle of the wall and lifts the pigeonholes there by a little. Everything else is deep warm umber. DARK, quiet and even: this wall stands behind a candle flame and must not draw the eye. No blue, no saturated colour.
```
*(followed by the STYLE and AVOID paragraphs)*

**`prototypes/prompts/room-side-right.txt`**

```
REFS: room-wall.png
SIZE: 1536x1024, landscape. OPAQUE (no transparency, no alpha).

USE: the attached picture is the far wall of a small chamber. Paint the RIGHT SIDE WALL of the same room: a wall about 3.5 m long, shown here from the floor to 2.3 m. Its LEFT end is the corner where it meets the far wall. It is later put out of focus by a lens blur, so paint it IN FOCUS with clear shapes; do not blur it.

VIEW: a straight-on, flat elevation of ONE wall: no perspective convergence. The bottom edge is the floor line: a strip about 5% of the height of worn oak floorboards. A dark oak beam runs across at about 86% of the height; above it is darkness.

CONTENT, from the left end to the right:
- from 8% to 46% of the width: a country dresser of dark oak. Below, two cupboard doors with wooden knobs; above, three open shelves with a row of pewter plates standing on edge, a few earthenware mugs hanging from hooks, a covered crock and a loaf-shaped bread box.
- from 52% to 66%: a low wooden chest against the wall with two folded blankets on it.
- from 70% to 80%, at shoulder height: a peg rail with a small lute hanging by its neck.
- the right 20%: plain wall falling into deep darkness.
- dark oak posts at about 48% and 68% of the width.

LIGHT AND COLOUR: the fire is OUTSIDE the picture, beyond the left end, low. Each pewter plate holds one small soft warm reflection of it, brighter near the left end and fading along the row; the mugs and the dresser's left edges carry thin warm lines. Everything else is deep warm umber and oak brown, darker towards the right and the top. DARK and calm. No blue, no saturated colour.
```
*(followed by the STYLE and AVOID paragraphs)*

**`prototypes/prompts/room-card-bundles.txt`** and **`room-card-quilt.txt`** (alpha cards)

```
REFS: room-wall.png
SIZE: 1536x1024, landscape. TRANSPARENT background (keep the alpha channel); nothing but the objects.

USE: things hanging from a ceiling beam in the room of the attached picture, seen straight on, later put out of focus and placed in front of the wall. Paint them IN FOCUS, as clean shapes with clean edges on full transparency. No beam, no wall, no shadow on any background.

CONTENT, hanging in a loose row from short cords that leave the top edge of the picture: two bunches of dried herbs like the bunch in the reference, a string of six onions, one small copper pan hanging by its handle with a single warm glint, and a bunch of dried lavender. They hang to different lengths; the longest reaches 85% of the height.

LIGHT AND COLOUR: lit from below and behind by a low fire: warm orange rims along the lower edges, the bodies in deep warm shadow. Muted: straw, sage, umber, copper.
```

```
REFS: room-wall.png
SIZE: 1024x1536, portrait. TRANSPARENT background (keep the alpha channel); nothing but the object.

USE: one object standing on the floor in the room of the attached picture, seen straight on, later put out of focus and placed near the hearth. Paint it IN FOCUS, as a clean shape on full transparency. No floor, no wall, no cast shadow.

CONTENT: a simple wooden blanket rail (two turned uprights on small feet joined by two rails), about 85 cm tall, with a thick patchwork quilt folded over the top rail and hanging down both sides almost to the floor. The quilt is hand-sewn in large plain squares of dusty red, ochre, sage and cream wool; no pictures or letters on it. It fills the picture from 6% to 94% of the height.

LIGHT AND COLOUR: lit by a low fire from the RIGHT: the quilt's right edge and its folds facing right glow warm orange, the rest falls to deep warm shadow on the left. Muted colours, nothing saturated.
```
*(both followed by the STYLE and AVOID paragraphs)*

### 3.8 Build plan

Each stage ends with `validate:stories`, `check:pages`, `build`, the test set of §1.3 and
`capture.mjs perf` and `load` against the numbers of the stage before.

| Stage | What | New bytes | Author's gate |
|---|---|---|---|
| **0. Harness** | `void=1` (magenta clear colour), a script that renders T1–T10 and A1–A6 and counts magenta pixels, baseline frame times | 0 | none |
| **1. No black anywhere** | The shell with vertex-colour light (§3.5 evaluated per vertex, live flicker included), single-sided, ceiling group hidden above y = 3.4; floor apron; `room_wall.webp` re-baked without its edge falloff; the upper part of bay C baked from the existing raw as a small texture of its own (806×168, graded as in §3.5); beams and braces as cards with a drawn oak texture | about 15 KB after open, ±3 KB critical | T1–T6 and A1–A6 before and after. This stage alone answers the complaint |
| **2. Bay L** | `room-bay-left` generated, reviewed in a fresh context against §5, approved, baked, graded to the centre; the atlas and its fade-in | about 35 KB | the painting, first variant |
| **3. The rest of the walls** | `room-bay-right`, `room-side-left`, `room-side-right`, one at a time | about 85 KB | each painting in T3, T4, T6 |
| **4. Mid-air** (done) | Built: the rug, drawn into the floor texture. The hanging bundles and the quilt rail were made as cards, judged as before/after pairs and dropped at the gate (§3.6): no mid-air cards | 0 (the rug is code in `room.js`) | passed 2026-12-07: the rug stays, no cards |
| **5. Film mode** (next) | Dev-only `film=1`: a depth-of-field pass for trailer captures, focus on the book; it gives the depth the mid-air cards were for. Never in a build | 0 shipped | the author asked for it at the stage 4 gate, as a task of its own |

Scaling down: LOW and Save-Data stop after stage 1's geometry and never fetch a room texture; LOW
also samples bilinearly. If a full-tier device runs long, the order of giving up is: the beams' cards off, then
bilinear sampling on the shell, then the desk detail steps the author already approved.

### 3.9 GPU cost (estimates, to be measured in stage 1)

| | Today | With the room |
|---|---|---|
| Draw calls for the chamber | 6 | 8 |
| Triangles | 12 | about 1,250 |
| Background pixels | clear colour | one opaque unlit sample (four taps on full tier), drawn after the desk so covered pixels are rejected by depth |
| Overdraw | glows only | plus the cards: under 4 % of the frame in T1 |
| Opening frame, M4 | 9.2 ms | 9.4–9.5 ms; budget +0.3 ms |
| Reading frame | | unchanged: the room covers no pixel there and skips its draw (§1.1); draw calls as on `main` |

### 3.10 Risks, largest first

1. **Panels painted separately do not match.** Different brushwork or a different orange reads as a
   collage even at a blur. The reference image, the grade to the centre and posts at every seam
   are the defence; bay L is approved alone before any sibling exists.
2. **The room competes.** More lit wall means more orange. The falloff above y = 1.0 and the
   brightness order in §3.5 are gates, checked with a colour picker.
3. **Cards read as cut-outs** (rejected once for the illustrations). They are few, flat by nature,
   dark on dark, soft-edged, and each has its own gate; the room is complete without them. (At
   stage 4 the quilt did read as one, and both mid-air cards went.)
4. **The window.** One cool shape in a warm frame pulls the eye. It is dim, small and above the
   candle, and it is question 1.
5. **Sharp against soft.** The desk's far edge and props are sharp against a soft room, as now.
   Nothing sharp may stand between desk and wall; that is why the mid-ground is cards, not models.
6. **The fixed blur at long distance** (§3.3). If the establishing shot looks too soft, the fix is
   stage 5 for captures, not a sharper room.
7. **The re-bake changes the app's frames.** Removing the edge falloff must leave the band the
   poses see unchanged (check 12); only the phone held sideways changes, on purpose.

## 4. What is left out

A fourth wall, a sharp or modelled room, real lights or shadows in the room, post-processing in
the app, anything that moves in the room besides light, weather in the window, changes to the
book, the desk, its lights or the in-app camera.

## 5. Review checklist (pass or fail)

Frames: T1–T10 and A1–A6, full tier, plus T1 and A1 on `tier=low`.

1. With `void=1`, no magenta pixel in any frame of the test set, nor in the orbit from T7 to T8
   sampled every 5°.
2. In no frame is any room pixel darker than `#120a06` or neutral black; the darkest pixels in the
   frame belong to the desk or its props.
3. No straight edge of a painting is visible: cover the desk with a hand, and a cold viewer cannot
   point at where one picture ends and the next begins in T1, T3, T4 and T6.
4. A1, A2 and A4–A6 differ from the same frames before the work by under 2 % anywhere, and the
   page by under 1 %; A3 (phone sideways) differs only in its top left corner. (The rug, if
   approved, is judged apart in A4 and A5.)
5. The hearth licks and flickers as on `main`; in two frames 0.4 s apart the plaster next to the
   hearth differs in brightness and a wall point 7 units from the hearth does not.
6. Three rhythms: over 10 s the brightness curves of a point by the hearth, a point by the lantern
   and a point on the left wall near the candle are visibly different; with reduced motion all
   three are flat.
7. In T1, T5 and T6 the brightness order holds: lit page > candle flame > hearth core > lantern >
   lit plaster > window.
8. In T1 the mean luminance of the room's pixels is at most 45 % of the open page's mean, and
   pixels brighter than `#6a3016` outside the hearth arch cover at most 15 % of the frame.
9. The window covers at most 1.5 % of T1, no pixel of it is brighter than `#1e2740` outside the
   crescent and the stars, the crescent's brightest pixel is below the lantern's and the lit
   plaster's, and it is the only region of the room with more blue than red.
10. In an orbit from T3 to T4 no card (the beams, the wall plate, the braces) shows a hard edge or
    turns visibly flat. (It also asked the quilt rail and the hanging bundles to shift against the
    wall behind them; both were dropped at stage 4.)
11. The tablet upright and phone upright openings (A4, A5) show no ceiling, beam or hanging thing.
12. Critical-path bytes within +3 KB of today, time to `book-ready` unchanged (`capture.mjs load`,
    5 runs, within noise); after-open bytes for the room at most 160 KB; `tier=low` and Save-Data
    fetch no room texture and still pass check 1.
13. Opening frame on an M4 at most 0.3 ms over today's (`capture.mjs perf`, measured alternately);
    reading frame unchanged; draw calls for the room at most 8.
14. A cold viewer shown T5 for five seconds names at least three of: fireplace, bookshelves,
    window, door, bench, beams; and says nothing that means "scary" or "empty".
15. Nothing in the room reads as a figure, a face or a weapon at any blur, in any frame of the set.

## 6. Questions for the author

1. **The window.** A small window with blue night in bay L, upper left of the cover frame, would
   be the room's only cool note. It sits where the void is now, so it is in most trailer shots.
   Yes, or keep the room all warm? (The desk's moon rim comes from the back right; a window there
   would be truer to it but almost never in frame. I would put it left and leave the rim alone.)
2. **How far does the trailer camera go?** The plan holds for an orbit of ±50°, heights from 0.6
   to 14 and no look back. Does any planned shot turn further, look up at the ceiling, or pull
   focus from the hearth to the book? The last one is the only reason to build stage 5.
3. **New things in the room.** Which of these are in: the closed door in bay R, the quilt on a rail
   by the fire, the rug under the desk? The rug is the only one that changes the app's own frames
   (upright openings).

## 7. Evidence

Rendered on this branch on 2026-12-06 while `src/book/room.js` was being edited by another
session, so the desk may differ slightly from the final build. In
`/private/tmp/claude-501/s/333553946199/scratchpad/fable/` (a scratch folder: copy what is worth
keeping):

- `app/*.png`: the six in-app poses with the camera position printed top left; `app/poses.png`
  collects the readouts.
- `wide/T1…T6.png`, `wide/contact.png`: the test set today. The black starts at x = −2.6 and
  y = 1.03 in every frame.
- `blockout/T1…T6.png`, `blockout/contact.png`: the same six cameras with a throwaway blockout of
  direction B injected at run time (`blockout/blockout-eval.js`, passed to `capture.mjs` as `EVAL`;
  no source file was changed). It uses the existing painting at full height and drawn stand-ins for
  everything else. It proves the envelope and the box. It also shows two things to avoid: the upper
  wall left as bright as the lower (too hot, hence the falloff rule) and a window as blue as the
  stand-in (hence the limit in check 9).
