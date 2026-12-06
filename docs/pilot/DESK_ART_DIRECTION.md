# Desk and chamber: art direction

**Approved by the author on 2026-12-04** (`docs/DECISIONS.md`). Of the extra props (§7) only the
sealing wax and seal is approved; the chamber starts with the new bake, a repaint only if needed.

Scope: the desk top, everything standing on it, the light on it, and the painted chamber behind
it. Out of scope: the book, the runner's art, the camera, sound, the UI.

Units: 1 unit ≈ 27 cm (page width 1.0; the floor is 2.8 below the top). World x runs right, z
towards the reader; the desk top is y = 0 and spans x −2.3…2.3, z −1.77…1.53. The open book covers
about x ±1.1, z ±0.8; closed, x −0.1…1.1. The runner covers x −1.95…1.75, z −0.29…0.33.

Judged from two frozen frames (tablet 1366×1024, `tier=high`), plus phone upright:
- reading: `?tale=dragon-bridge&spread=3&lang=en&still=1&t=3`
- opening: `?tale=dragon-bridge&lang=en&introAt=0.5&gate=0`

What these frames show today: the wood reads as red mahogany with blotches half a unit wide, the
same red as the runner; brass is near black; the apple is 3 cm across; shadows are parallel and
detached; the hearth is a larger and brighter orange area than the candle. In the reading frame
only a rim of desk shows (left x −1.28…−1.1, right 1.1…1.28, a sliver above and below), so the
opening frame and the phone carry most of this work, and the rim round the book must be perfect.

## 1. The feeling

A reader has just stepped away from a desk that four generations have read at. One candle owns the
frame: gold where it falls, ink-brown where it does not, and the wood answers it with a soft
gleam that moves when the flame moves. Every object has an owner and a reason, and each sits in
its own small shadow. Behind, a fire burns low in a room that is felt more than seen. It is a
frame from a film about a kind world: warm, quiet, never empty and never grim.

References, and what we take from each (principles only, no copied designs):

| Reference | What we take |
|---|---|
| Georges de La Tour, *The Penitent Magdalen*, *St Joseph the Carpenter* | One flame owns the picture. Shadows radiate from it. Colour collapses into warm umber with distance. Wax glows near the flame. |
| Pieter Claesz, *Still Life with a Burning Candle* (1627) | Props grouped as a still life with overlaps and a height triangle. Each metal shows the flame exactly once, as a small crisp reflection. |
| *Barry Lyndon* (Kubrick, Alcott), the candle-lit interiors | Exposure for candlelight: creamy highlights, nothing clipped but the flame core, shadows open enough to read. |
| *The Fellowship of the Ring*, Bilbo's study (Lesnie): lighting only | Honey-amber key over waxed wood, a cooler rim from a window, the sense that everything is used daily. |
| Pentiment (Obsidian), the scriptorium | The scribe's tools as honest working objects; the ink-brown, parchment and madder palette our illustrations already use. |
| Kingdom Come: Deliverance (Warhorse), monastery interiors | Period joinery (pegs, wide boards, hand-planed surfaces) and wear where hands actually go. |

Palette anchors shared with the illustrations (`MANUSCRIPT_BIBLE.md` §1.2): desk shadows tend to
the ink contour `#4a2e1c`; the only reds on the desk are the runner, the wax seal and the apple;
gold is brass and gilt only.

## 2. The pick: B with one living thing ("C, disciplined")

Option B (four oak boards) plus exactly one living effect from C: the flame's reflection in the
polish, breathing with the flicker. Boards give scale, perspective lines towards the fire and end
the repetition for free. The reflection is what turns a textured plane into waxed wood, and
because it is tied to the flame it makes the candle feel present on every centimetre of the desk.
The rest of C (wax on the wood glowing) stays as a 3 % detail, not a feature. Option A cannot hide
that the top is one sheet; full C risks a desk that performs. A third pillar is not in A–C and
matters as much: shadows that radiate from the flame, with a tight contact shadow under every
object (§5).

## 3. The desk

**Wood (changed by the author after the first build, see `docs/DECISIONS.md`):** the tone and value of the desk on `main` before this work, darker and warmer than the brown oak below; the hue range and the colour table are no longer gates, match the old desk's frames instead.

**Wood.** European oak, riven and quarter-sawn, some 150 years in use, finished with beeswax and
darkened by smoke and hands to a brown oak. Brown, not red: hue 24–32°, never below 20°. It must
be clearly yellower than the madder runner, so the runner reads as cloth on wood.

| Zone (as rendered, after tone mapping) | Colour |
|---|---|
| Hot pool within 0.4 of the candle | `#b9783a` … `#d09a55` |
| Middle of the desk, 1–1.5 from the candle | `#6e4324` … `#84532b` |
| Far right and front corners | `#24130a` … `#3a2010` |
| Joints, pores, deepest shadow | `#1c0f08`, never pure black |

**Boards.** Four boards along x, wide in the middle, as old tops were made. Joints at z = −1.20,
−0.14 (hidden by the runner and book) and 0.96. Widths 0.57, 1.06, 1.10, 0.57. Each board samples
a different region of the scan (offset, and two of the four mirrored), with its own tone (value
±6 %, hue ±2°). A joint is a tight hand-planed seam: a dark line 0.002–0.005 wide that opens a
little towards the ends, with a softened arris that catches a hair of light on the candle side.
No gaps, no bevelled floorboard look. Two oak pegs (ø 0.045, darker end grain, a fraction proud)
at each end of each board at x = ±2.12; they show on a phone and in pan.

**Grain.** Real scale: growth-ring bands 0.01–0.02 wide, pores as fine dark lines 0.001–0.004
wide. No figure larger than 0.4 units; today's half-unit blotches go. Sharpness comes from a
micro-grain layer (tile ≈ 0.45 units along the grain) in normal and roughness. If budget allows,
add the ray flecks of quarter-sawn oak: pale dashes 0.01–0.03 long across the grain, in roughness
only, so they gleam as the reflection passes. They are the surest sign that the wood is oak.

**Polish.** Satin beeswax, never lacquer. Roughness by zone:

| Zone | Roughness | Note |
|---|---|---|
| Untouched fields: back board (z < −1.0), left field round the candle, outer thirds | 0.38–0.48 | where the flame's reflection lives |
| Forearm lobes, drag paths, cup rings | 0.60–0.70 | paler and duller, the wax worn through |
| Front arris, x −1.4…1.4 | 0.32–0.38 | burnished by sleeves: a 0.03 line of light |
| Dust at the back edge and behind the chest | 0.80 | a touch greyer (+3 % value, −10 % saturation) |
| Pores and joints | 0.9 | they break the reflection into grain |

**The flame's reflection (the hero).** A specular lobe from the real flame position
(`room.flamePos`), not from the key or the glow light: seen from the opening camera it is a soft
streak 0.5–0.9 long lying on the wood between the candle and the runner (about x −1.4…−0.9,
z −0.7…−0.3), broken into threads by the grain and cut by the joint at −1.20 where it crosses.
From the reading camera it is a small glint beside the dish. It follows `flicker(t)` in brightness
and sways ±0.003 with the flame's tip. Peak below the flame halo; it must never look wet.

**History map.** Marks are few, each has a cause, and together they cover at most 6 % of the
visible wood. Soft marks live in the baked map; crisp ones (wax, ink) are small geometry or
decals, because 1024 px over the top is only 8 px per cm.

| # | Mark | Where (x, z) | Size | How it reads |
|---|---|---|---|---|
| 1 | Three wax drips on the wood, book side of the dish | CANDLE + (0.21, 0.06), (0.26, −0.03), (0.19, 0.15) | ø 0.020–0.035, 0.004 high | Real domed wax, same material as the candle, roughness 0.3, emissive ≤ 0.03 |
| 2 | An old wax spot scraped off | CANDLE + (−0.05, 0.27) | ø 0.05 | Pale matte disc with one clean scraped edge |
| 3 | Arc scratches from the dish being turned | round CANDLE, radius 0.16–0.20, book side, 2–3 arcs of 40–70° | hair-fine | Roughness and normal only; seen only in the reflection |
| 4 | Two cup rings, overlapping | (1.36, −0.62) and (1.42, −0.55) | ø 0.13, line 0.008 | Pale and dull, a third of each ring missing |
| 5 | Ink: a flick of five dots | (1.22, 0.42) → (1.42, 0.52) | ø 0.004–0.012 | Iron-gall brown-black `#1c1410`, crisp, a faint sheen |
| 6 | Ink: one blot with a thumb smudge | (1.52, 0.46), tail 0.06 towards +x | ø 0.035 | Darkest at the rim, as dried ink is |
| 7 | Ink: two dots in the cloth by the well | (1.27, 0.27), (1.10, 0.30) | ø 0.008 | Soaked into the weave, soft-edged |
| 8 | Forearm lobes at the reading edge | (±0.70, 1.25), inside the band x ±1.3, z 0.95…1.53 | ellipse 0.5 × 0.3 | +8–10 % value, yellower, roughness 0.65, soft edges |
| 9 | Drag scratches where the book is pulled close | x −0.9…0.9, z 0.80…1.15, 5 strokes along z | 0.2–0.35 long | Roughness and normal only |
| 10 | One small scorch from a candle that once tipped | (−1.36, −0.56) | teardrop 0.05 × 0.08 | Dark umber `#2a170c` with a soft halo; never black, never a crater |
| 11 | A shrinkage split mended with a butterfly key | split at z 1.08, x −2.0…−1.0; key at (−1.38, 1.08) | key 0.11 × 0.05 | Darker oak, grain across; "mended, not replaced", as in the tales. Slide along x until it sits inside the tablet opening frame |
| 12 | Dust in the lee of the chest | behind and right of the chest | band 0.08 | See the polish table |

Nothing reads as dirt: no grey grime, no spills with volume except wax, no stains on the rim
round the open book other than marks 8 and 9.

## 4. The props

Shared rules. Every round form has at least 64 segments on its silhouette; no visible facets at
the opening frame's closest view. Every brass piece shows the flame once, as a crisp warm streak
on its candle side, and is rubbed bright where hands go (rims, bellies) and brown in the
recesses. Brass must read as gold-brown `#a8752e`…`#e0b060` in the light, not near black as now;
give the environment a pale warm panel where the open pages are, so metal facing the book picks
up cream. Contact shadows: §5.

| Prop | Full detail means | Meets the wood | Change proposed |
|---|---|---|---|
| **Candle and chamberstick** | Six or seven tapered runs of wax that merge into the pillar (no capsule-and-ball dots), two reaching the dish and pooling; pillar leaning 1–2°; a wick with an ember tip; upper 0.08 of the wax glowing; dish lathe 96 segments with a rolled rim that holds a clean arc of light and a soot-dulled centre | A dark ring 0.008–0.012 wide hugging the dish (the flame is above its own dish), then the brightest wood | Halve the painted orange pool (`pool2`); the real light and the reflection replace it |
| **Inkwell and quill** | Pewter lathe 96 segments, two soft dents, a crust of dry ink at the lip and one run down the side facing the reader; the ink surface holds one spark of the flame. The quill is already the best prop: keep it | It stands on cloth: a tight shadow 0.012 wide and the weave pressed darker beneath; ink marks 7 | None. Its position is tied to the cover's sweep |
| **Key** | Forged iron `#3b332c`, edges rubbed bright, a trefoil bow and a cut bit, built as one bevelled extrusion (today's torus and boxes read as a toy) | Lies in the cloth: shadow 0.006, no gap under the bow | Its metal matches the chest's lock plate, so a child can link them. Position stays |
| **Letter and seal** | A sealed letter shows no writing: remove the scribbled lines. Blank laid paper with crisp folds, a deckled edge, visible thickness at the lifted flap, value at most 80 % of the lit page so it never competes with the book. The seal carries the same rosette as the choice seals on the pages | Shadow 0.01 under the flat panel, widening to 0.03 under the lifted flaps | Flagged: the scribbles hurt the charm most of all the props |
| **Lavender bundle (lying)** | Looser: stems splay 10–15°, two bent, heads of different lengths; twine tied in a bow with two trailing ends; dried colour, buds `#6b6480`, stems straw `#8a8257` | A soft shadow 0.02 under the heads; 10–15 fallen buds within 0.1 | Same place |
| **Vase with lavender** | 1K textures, full mesh; the bunch droops and fans (stems arc outwards, heads nod) instead of standing like a brush; same dried colours | Foot shadow 0.015; 8–12 fallen buds within 0.12 of the foot | Same place: it stands against the hearth as a silhouette, so its outline must be lovely |
| **Goblet** | 1K, full mesh; bright rim, dark bowl inside, the flame once on the bowl | Foot shadow 0.012; cup rings (mark 4) beside it | Scale 0.15 → 0.19 (5 cm across the bowl, a real cup) |
| **Apple** | 1K; a russet orchard apple streaked red over yellow, not a uniform saturated red; a soft broad highlight, never glassy | It rests tilted about 15° on its shoulder; shadow 0.02, darkest at the touch point | Scale 0.12 → 0.20 (it is 3 cm wide today and reads as a cherry); move to (1.66, −0.60) so goblet, apple and chest overlap as one still life |
| **Chest** | Full mesh (no 12 % simplification) and 1K: straps, studs and the lock plate have real edges; iron takes a cool moon rim along the lid | Shadow 0.03 along the front and candle-far side; dust behind (mark 12) | Placement stays |
| **Brass pot** | Flagged as the least characterful prop, and it stands on the runner out of the tablet frames. Upgrade it last, or leave it at 512 px | Shadow 0.015 on the cloth | Lowest priority for bytes |
| **Runner** | Reads as cloth with thickness, not a decal | A soft dark line 0.012 wide on the wood along both long edges (35 % darker), and under the fringe | None |

## 5. Light and colour

The book's own look is approved and stays: key, glow, exposure 1.08 and ACES do not change.
Changes are local to the desk and props.

- **Less fill on the wood only.** The hemisphere fill (0.72) flattens the desk. Scale the desk
  material's indirect diffuse to about 0.55–0.65 (as `indirectOnly` already does the reverse), so
  the candle's falloff reads. Target: wood 1.0 from the candle is 45–55 % as bright as wood 0.3
  from it; the far right is 12–18 %.
- **Shadows radiate from the flame.** The key is directional, so every prop's shadow points the
  same way. Keep the shadow map for the book (its direction is right there), and give each static
  prop its own shadow that leans away from `CANDLE`, short and dense near the candle, long and
  soft far from it. Each shadow has two parts: a contact core (the widths in §4, 70–85 % dark, edge
  0.01 soft) and a cast tail (30–50 % dark, softening with distance). Painted decals are enough
  and already the house method (ribbons, the candle's pool); an analytic version in the desk
  shader is an upgrade, not a requirement. The tails may breathe 2–3 % with the flicker.
- **The book sits.** A dark crease along its edges: 0.03–0.05 on the sides away from the candle,
  0.01 on the candle side, on cloth and wood alike.
- **Warm key, cool rim.** The moon stays faint (0.24–0.30) and must read only as a cool edge on
  the top right of the chest, goblet and apple, never as blue on the wood.
- **One kicker from the hearth (optional, measure first).** A low, unshadowed warm light from the
  fire's direction (`#ff7a30`, about 0.2), driven by `hearthFlicker`, gives the back edges of the
  vase, candle and chest a slow breathing rim. It ties desk and room into one shot. Drop it if a
  tablet loses frame time.
- **Edges.** The CSS vignette stays. The desk's own corners already fall to `#24130a`; do not add
  a second vignette.
- **Post-processing: none.** Bloom needs a full-screen pass at tablet resolution for something
  the halo sprites already give; depth of field has nothing to separate in the top-down reading
  view, and the chamber is painted out of focus. The money is better spent on the reflection.
- **Never scary:** no shadow is pure black, no light is colder than the moon rim, nothing
  flickers faster or deeper than today's candle.

## 6. The chamber

**What stays.** One painted wall, softly out of focus, unlit, with the living hearth exactly as
it works now (licking flames, embers, sparks, the stone breathing, its own slow rhythm), the weak
and reduced-motion paths, and the floor drawn in code.

**What "higher quality" means here.** Not sharper: more deliberate.

1. **Paint only what the camera sees.** Landscape frames show the wall from about 1.0 to 2.2
   units above the floor; today that is some 150 of the painting's 1024 rows, magnified about
   four times, with two thirds of the picture never seen. Repaint the lower wall alone, so the
   same 1536 × 1024 covers about 8.4 × 5.6 units (2.3 × 1.5 m). After the bake, crop to the lower
   1536 × 640. Result: half again the detail where it counts, fewer pixels than today.
2. **Light structure.** Today the plaster is one even brown. The repaint has three values: the
   hearth's glow, plaster falling from lit ochre to deep umber within a metre of the fire, and
   furniture as dark shapes with a fire-lit edge on their left. A second, smaller light (the
   lantern on the bookcase) holds the right side.
3. **Lens blur instead of Gaussian blur.** In `bake_room.py`, blur in linear light with a disc
   kernel (radius 5–7 texels) so small bright points (the lantern, copper, gilt spine bands, a
   bottle) become soft discs, as a lens renders them. No runtime cost. The painting is therefore
   made in focus, with small crisp glints, and the bake defocuses it.
4. **A second living light.** One additive soft disc over the lantern with a nearly still breath
   (±5 %, its own slow period) and a faint pool on the plaster. Three flames, three rhythms:
   candle quick and near, hearth slow, lantern almost still. No bytes.
5. **The hearth is the second light, not the first.** Its visible area in the tablet opening
   frame is at most 8 % of the frame and its colour is deeper than the candle's (core `#ff8a2a`,
   body `#c8480f`), so the eye lands on the candle and the book. A fire burnt low also says "late
   evening".
6. **Air.** Lift the wall's darkest values slightly towards warm umber (`#1a0e08`) in the bake,
   everywhere but the vignette, so the room sits behind a little firelit air and the desk's
   darks stay the deepest in frame.
7. **The floor.** Keep it procedural. Add what the desk now has: boards running towards the
   viewer and a long, soft reflection of the fire on worn boards in front of the hearth, breathing
   with `uFire`. Darker under the desk.
8. **Parallax (optional, last, author's gate).** One dark, defocused layer between desk and wall
   at z ≈ −3.6, such as an oak post with hanging herbs, as a single alpha quad of 512 px or less.
   It slides against the wall as the opening camera rises. Risk: paper-theatre cut-outs were
   rejected for the illustrations; if it reads as a cut-out, drop it.

**Bytes.** `room_wall.webp` at most 60 KB and `room_fire.webp` at most 6 KB on the critical path
(51 KB and 4 KB today). The parallax layer (at most 25 KB) belongs to the post-open wave.
Everything else in this section is code.

**Consequences for the engineer.** A new painting changes `WALL` (x0, x1, h, floor, lift),
`HEARTH`, `FIRE`, the fire mask (`bake_room_fire.py`) and `wallSketch`. Keep the fire's heart at
x = 0 and just above the desk's far edge in landscape.

**Replacement text for `prototypes/prompts/room-wall.txt`** (one image through `gen.sh`; the
author approves the first variant):

```
REFS:
SIZE: 1536x1024, landscape. OPAQUE (no transparency, no alpha).

USE: the lower part of the far wall of a small chamber behind a candle-lit reading desk in a 3D storybook. The picture covers a stretch of wall about 2.3 m wide and 1.5 m tall, from the floor up. It is later put out of focus by a lens blur and seen dimly behind the desk, so paint it IN FOCUS with clear shapes; do not blur it. The camera looks down over the desk, so the LOWER HALF of the picture matters most; the top third is quiet wall falling into darkness.

STYLE: a painterly matte painting for a cosy fantasy film interior, in warm oil or gouache: broad confident brushwork, simple readable shapes, a clear plan of light and dark, no ink outlines, no texture noise. Never photographic, never 3D-rendered, never cartoon.

VIEW: a straight-on, flat elevation of ONE wall: no perspective convergence, no side walls, no ceiling. The bottom edge of the picture is the floor line: a strip about 7% of the height of warm, worn oak floorboards, lit by the fire.

THE WALL: warm earthen plaster, hand-smoothed and slightly uneven, between dark oak posts. A low, hand-built room: the chamber of a reader and traveller in a quiet medieval village with a touch of gentle fantasy. Not any recognisable film set.

CONTENT, left to right, everything standing on the floor:
- centred at about 30% from the left, spanning about 10% to 50% of the width: a low, round-arched stone hearth at floor level, its arch top at about 55% of the picture's height. Inside, a small fire burnt low: a bed of glowing embers and a few modest flames over two logs, its bright heart about 22% up from the bottom edge. A blackened copper kettle hangs above it with one small warm glint on its shoulder. A few split logs are stacked at the left. Each hearth stone is one simple shape.
- from about 56% to 84%: a low oak bookcase, its top at about 50% of the picture's height. Big leather-bound books, some standing, some lying in stacks, a few with thin gilt bands on their spines that catch the firelight as tiny points; rolled maps in one cubby. On top: a small brass lantern with a candle inside, glowing softly, and a little glass bottle with one glint.
- from about 88% to the right edge: deep shadow. A dark red travelling cloak hangs from a peg and a walking staff leans against the wall, both half lost in the dark.
- above 60% of the height (rarely seen, keep it very quiet and dark): bare plaster, the faint edge of a pinned hand-drawn map, a bunch of dried herbs.

LIGHT AND COLOUR: two lights only. The fire is the main one: deep orange-red embers, flames more orange than yellow. It lights the plaster around the hearth to honey ochre, and that light falls away quickly to terracotta and then to deep warm umber within about a metre. The left side of the bookcase and the edges of its books catch the firelight as a warm rim; its right side is in shadow. The lantern is the second, much smaller light: a soft golden glow with a small pool on the plaster behind it. Fire-lit floorboards in front of the hearth, darker to the right. Overall DARK and calm, with three clear values: the glow, the lit plaster, the dark shapes. Small crisp glints on copper, brass, gilt and glass are welcome. Muted palette: honey ochre, terracotta, umber, oak brown, dusty red and muted sage in a few spines, brass. No blue, no saturated colour, no pure black, no white. The top and both sides fall off softly into warm darkness.

AVOID: people, animals, faces; any text, letters, numbers or runes (spines and maps stay plain); a door, a window, a chest; anything copied from a film set; modern objects; strong perspective; a ceiling; lens flare, light rays, floating sparks, smoke; soft focus or blur; busy detail.
```

The window goes because landscape never saw it and the desk's moon rim already carries the cool
note; the chest goes because one stands on the desk.

## 7. Extra props (proposals only)

| Candidate | Where | Why |
|---|---|---|
| **A stick of red sealing wax and a small brass seal** with the choice rosette (recommended) | By the letter, about (1.62, 0.70) | It is the tool that seals the choices in the book: the desk explains the book's own magic. Built in code, no download |
| **A pressed pear leaf** | By the lying lavender, about (−1.50, 0.80) | Oliwia's keepsake from Moonhill, lying on the reader's desk: a find for those who have read the tale. One small alpha card. Later, keepsakes could arrive as tales are finished; not now |
| **A brass candle snuffer** | Left of the chamberstick, about (−1.50, −0.78) | The bedtime object: when the tale ends, the light goes out. One lathe and a handle |

At most one of these in the first build. The desk has ten things on it already.

## 8. Reviewer's checklist (pass or fail, from screenshots)

Frames: the two tablet frames above, the same two on a phone upright, and a close-up of every
contact point.

1. The wood's tone and value in the lit zones match the desk on `main` (sample the same three points in both); the boards and grain are sharper.
2. No grain feature repeats within one frame, and no figure is wider than 0.4 units.
3. Two board joints are visible in the opening frame as thin dark seams; neither touches the edge of the dish, the runner or the book.
4. In the opening frame a broken, grain-threaded reflection of the flame lies between the candle and the runner; in two frames 0.3 s apart its brightness differs.
5. The reflection never clips to white and no area reads as wet or lacquered.
6. Wood 1.0 from the candle is 45–55 % as bright as wood 0.3 from it; the far right corner is under 20 %.
7. Every object has a contact shadow touching its base all round, with no lit gap (check all eleven props and the book).
8. The shadows of the vase, goblet, apple and chest each point away from the candle (draw the lines: they meet at the flame).
9. Every history mark in §3 is present at its place, and marks cover at most 6 % of the visible wood; a cold viewer calls the desk "used", not "dirty".
10. No facet is visible on any round prop at the closest opening frame; brass is gold-brown in the light and shows the flame once per piece.
11. The letter shows no writing, is dimmer than the lit page, and its seal matches the page seals.
12. The apple is about 0.20 across, tilted, streaked; goblet, apple and chest overlap as one group.
13. Page brightness and the book's colours are unchanged against a screenshot from `main` (difference under 2 % on the page).
14. Critical-path bytes are no higher than `main`; frame time on the tablet is no worse (`?perf=1`).
15. Chamber: the hearth's visible area is at most 8 % of the tablet opening frame and it is redder and dimmer than the candle flame.
16. Chamber: three values read at a glance (glow, lit plaster, dark shapes); small lights are soft discs, and no texel grid or compression block shows on a phone upright.
17. Chamber: the hearth still licks and flickers as on `main`; the lantern breathes on a different, slower rhythm; `tier=low` and reduced motion still work.
18. Chamber: the desk's darkest darks are deeper than the wall's, and a warm rim or reflection on the desk or floor answers the fire.

## 9. Left out, and the risks

Left out on purpose: post-processing; any change to the book, the camera, the runner's art, the
key and glow lights or the exposure; new downloaded models; a 3D room; moving objects on the desk;
keepsakes that appear with progress; knots and heavy figure in the wood (they need more texels
than the budget has).

Build order suggested: wood colour, boards and fill → reflection → contact and radiating shadows →
prop geometry in code → chamber bake and lantern → wave 2 (1K props, history map) → chamber
repaint → optional kicker, parallax, extra prop.

Risks, largest first:
1. **The polish reads as plastic or wet.** A uniform sheen is worse than none. The wear zones
   and the grain breaking the reflection must be in the first wave, not left to the history map.
2. **History reads as dirt, or as blur.** Soft marks at 8 px per cm are fine; wax and ink at
   that density would bring back the "soft game asset" look. They must be geometry or crisp decals.
3. **Pop-in.** Wave 2 swaps textures after the book opens. Swap each prop while it is off screen
   (the reading view hides most of them) or cross-fade over 600–900 ms; never a visible snap.
4. **The red cast returns.** Orange light on red-brown scan gives mahogany. Check hue with a
   colour picker, not by eye.
5. **The chamber repaint changes a look the author likes.** Do the bake changes first on the
   current painting (lens blur, air, the hearth's level); repaint only if that is not enough.
