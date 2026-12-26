# Decisions

Directions the author approved or rejected, with the reason, so no session
re-opens them. Newest first. The rules that follow from them live in the
bibles and the prompt builders; this log keeps the why.

- **2026-12-26: on a laptop the open book stays in the middle.** Moving it to the left, clear of the
  corner controls, was published and taken back the same day: the author prefers the book centred,
  with the controls over its brass corners.

- **2026-12-26: the 3D layer goes the way of "made, not modelled", with living gold on the cover.** The
  author asked for the room's models and the book to reach AAA medieval game quality while keeping
  their charm, without a significant loss of smoothness. Of three target pictures (A: the same things,
  sculpted; B: every piece built as its real counterpart was made, Kraków about 1500 to 1550; C: one
  flame, every surface answers) the author took the recommendation: B, plus C's gold on the cover, so
  the tooling catches the candle as the opening camera moves. B because it changes what is seen while
  reading (fittings, page edges, ribbons, the runner's hem). The pictures are goals, not designs to
  copy: the cover's ornament and the book's size stay, and the fittings are smaller and quieter inside
  the open book than outside it. Unchanged: page brightness and colours, no post-processing, the
  painted out-of-focus room. The gate: frame time within 10 % of the start, nothing more to download
  before the book opens. The look is judged in the real scene before it spreads to the other props. Built first behind a
  review switch: binding, cover, spine, ribbons, runner, inkwell, candle, vase, pot, goblet, apple,
  chest. Measured on the author's Mac, finished, against a control page: reading 3 to 6 % more work per
  frame, the opening the same, 0.2 MB less before the book opens, the whole app 1.9 MB lighter. The author then decided: it becomes
  the default; the clasp stays fastened on the closed book and lets go as the cover lifts; the letter,
  seal, stamp, wax stick, key, lavender and quill are remade to the same standard before the release.
  They are then the only version: a model that comes late takes its place when it comes, and one that
  does not come leaves its place empty, with no shadow.

- **2026-12-26: a missing texture never keeps the book shut.** One texture refused by the server left
  the loader up for good. The book now opens with a plain stand-in in that texture's average colour,
  after one more try; a request that hangs is given up after 10 s without a byte. The author approved
  the look with textures missing, one at a time and all at once (the quill without its vane is a bare
  shaft: a flat rectangle would look worse). The gate: `prototypes/capture.mjs blocked`.

- **2026-12-07: the candle's light on the pages changes their brightness only.** The author
  asked for the light on the book to follow the light sources round it (the candle by the left
  page's head) without hurting readability or the tones and colours of the illustrations, which
  read clearly today. The falloff (book.js `PAGE_FALLS`) follows the candle alone: the hearth and
  the lantern stand metres behind the desk and light both pages alike. It scales the colour after
  the tone curve, so hue and saturation hold. Rejected: a warm cast by the candle, and the same
  falloff before the tone curve; both shifted the gilt initial's colours by the candle (ΔE00 1.4
  to 2.2 at equal brightness). The gate: the farthest print, the right page's foot, never drops
  below the weakest text in production today. Of three strengths (a 0.07, b 0.12,
  c 0.19) the author picked c, the most atmospheric, on 2026-12-07; it passes the text-contrast
  and colour gates like the other two.

- **2026-12-06: a room all round the desk (the painted room).** The chamber was one painted,
  blurred plane; a wider or moving camera (a trailer, a portfolio cover) saw black left of the hearth
  and above it. The author approved direction B of `docs/pilot/CHAMBER_DIRECTION.md`: a real box of
  a room (walls, beamed ceiling, floor) carrying out-of-focus paintings in the hearth painting's
  look, the approved hearth and its living fire kept in place, the three flames breathing on the
  walls, a few soft cards in mid-air for parallax, no post-processing, nothing more on the critical
  path, the room's paintings after the book opens and none on LOW or Save-Data. Added by the
  author: a small window with a thin crescent moon and a few stars and a faint cool moonlight
  (the room's one cool note); the door, the quilt warming on a rail by the fire and a rug under the
  desk ("cosy, charming and immersive"). The trailer camera's limits are left for the trailer; no
  film-mode depth of field for now. Rejected: a fully built 3D room (direction C), several
  milliseconds a frame and a game-asset look; a wider flat wall (A), still a backdrop in an orbit.
  Built on its own branch and PR, after the desk PR.
  At the first gate the author approved the left bay painting (the settle, the moonlit window, the
  shelves) as the style for the other walls, and the darkest floor lifted from near-black to a
  very dark brown in the upright openings (the spec's "no black in the room" wins over "the app's
  frames change by under 2 %").
  At the stage 3 gate (2026-12-06) the author rejected the left side wall's scroll racks: out of
  focus, the rows of small scrolls read as strange blobs on shelves, not as anything. A new
  subject is to be found for it, in a medieval room with a hobbit-hole warmth. Approved: the
  candle's answer on the left wall only, at 0.39 (the spec's 0.04 was invisible; on bay L it would
  make the night in the window flicker); the lute and the bench on the right wall and the door as
  painted stay. The left wall is to be darkened about 20 % (so the corner reads deeper than bay L),
  but only once it is repainted.
  Of three drafts for the left wall (a tapestry with an oak, a box bed in an alcove, copper pans
  on a rail; `room-side-left-a/b/c`), the author chose the box bed (2026-12-07): a curtained bed
  built into the wall, a pillow and a quilt, a candle on a stool. It is the one that tells
  something (a room where a child is read to at bedtime). Its candle is dimmed by about half, so
  the pillow's glow does not pull the eye from the book. The tapestry read as almost nothing out
  of focus; the copper read best but made the room a kitchen. The rule behind it: a wall seen out
  of focus carries a few large shapes, never rows of small things.
  At the stage 4 gate (2026-12-07) the author decided: the box bed stays as dark as the review left
  it (the corner deeper than bay L, the bed only half read); no mid-air cards (the quilt read as a
  chequered panel with a hard edge, the bundles as a pale blur at the frame's top), and the depth
  they were for comes from a depth of field in the dev-only film mode, for the trailer; the rug
  stays, though it barely shows. The principle: dark frames round the desk are welcome as long as
  the room has something there. The aim was to remove the void and the black, not the shadows;
  the play of light and shade is right.

- **2026-12-06: the full-detail props stay as shipped until the trailer is recorded.** The apple,
  goblet and vase in full detail differ from the light ones only by 1024 px textures (about 600 KB
  after the book opens, for things under 200 px in the opening frame), and the chest is 1.16 MB.
  The author agreed to slim them, but only after the trailer, which shows them close up.
  Superseded 2026-12-26: the made props replace them.

- **2026-12-04: the desk and the chamber raised to the book's level.** Up close the desk and
  its props read as a game asset (tiled red-brown wood, 512 px props, the chest cut to 12 % of its
  mesh, nothing seated on the wood). The author approved the art direction in
  `docs/pilot/DESK_ART_DIRECTION.md`: a brown oak top of four pegged boards (not red mahogany, so
  the runner, the seal and the apple are the only reds), the flame's own reflection in the beeswax
  as the one living effect, shadows that radiate from the candle with a contact shadow under every
  object, a history where each mark has a cause (wax and ink as crisp geometry or decals, not a
  soft map), full-detail props, the apple and goblet enlarged and grouped with the chest, no
  writing on the sealed letter, one extra prop (a stick of sealing wax with a brass seal bearing
  the choice rosette). The chamber: first a new bake of the current painting (lens blur, a dimmer,
  redder hearth, a breathing lantern); a repaint of the lower wall only if that is not enough.
  Hard limits: no slower to load on a tablet (the critical path gets no more bytes; heavier assets
  stream in after the book opens and never pop in), the book's own light and colour unchanged, no
  post-processing, no new dependencies.
  After the first build the author changed the colour: the brown oak came out too pale and
  light. The desk keeps the darker, warm tone and value of the old desk (its tone was right, its
  low-resolution, tiling texture was the problem); the boards, grain, wax, reflection, shadows
  and marks stay. The micro-grain stays on tablets, kept as cheap as it can be. The scorch and the
  scraped wax spot are softened, not removed.
  On the second build the author asked for the long soft shadows of the vase, apple and chest
  back (radiating from the candle) and for more visible wear and patina up close: the scan's old
  character (rubbed patches, scratches, worn polish) with the new sharpness. The 6 % cap on marks
  in the art direction gives way to that.
  After the props build the author approved the look and decided: the sealing wax and seal move
  to where the opening frame shows them; the cooler lavender violet (`#5e5684`, dried lavender
  read as straw in candlelight) stays; the full-detail props swap in only while off screen, with
  no cross-fade.
  The chamber: the author chose the new Codex painting of the lower wall (lens-blurred, cropped
  to the band the camera sees) over the old one, and asked for one more variant with the bookcase
  lower so the lantern shows in the tablet's landscape opening frame.
  That variant was dropped (2026-12-05): the landscape frame sees the wall only up to about a third
  of its height, so the lantern would need a knee-high bookcase, and the upright frame sees only
  the foot of the wall. The first painting stays; the lantern shows only closer in. The author
  then asked for a performance pass before the PR: the opening frame cost about 9.6 ms on an M4
  against about 6.3 ms on `main`, and the GPU cost should come back near `main` with the look
  unchanged.
  The pass reached opening 9.2 ms against 7.0 on `main` (measured alternately; the rest is the
  approved desk detail). Baking the desk's marks into a texture was rejected: at a size an iPad can
  hold (16 MB) it visibly softens the butterfly key, the split and the seams. The author chose
  (2026-12-06) to let the desk's finest detail go first on a device that can't keep up: the fine
  scratches and the micro-grain switch off before the canvas resolution steps down; on a device
  with headroom the desk stays as approved.
  The author also asked for the room to stop being a flat backdrop: a wider or moving camera (a
  trailer, a portfolio cover) shows the painting's edges as black, left of the hearth and in a
  strip at the top. The room should exist all round the desk, as a full 3D room or a 3D room
  built from 2D layers, in the painting's look; the desk and the book stay the focus, the room
  mostly out of focus. Ideation goes to Fable first.

- **2026-11-19: Node 26 for CI and local work.** After the November 2026 Node security release
  (HIGH on 26.x, 24.x and 22.x) the author chose to move to the 26 LTS line. CI built on 22 and
  local work ran on 24; now `.nvmrc` holds `26` and CI reads it with `check-latest: true`, so every
  deploy builds on the newest patch. Checked on 26.13.1: install, validate:stories, check:pages,
  build and the dev server.

- **2026-11-04: the Dragon and the Bell rewritten by the same rules.** The author approved the new
  Forest Oath and asked for the two older tales to follow. Every page after a choice now differs
  through all three paragraphs (each variant with its own discovery and spoken line), close
  repetitions are gone, and the shared-paragraph gate is an error for every tale (the warning
  list is removed). The author allowed pictures to be regenerated where the text is better
  served; the candidates are listed in the PR, to be made after the text is approved.
  After reading both tales the author approved the text and kept every picture (the chicks read
  clearly when zoomed). One fix: the Bell's crescent weathervane was "sierp", which reads as a
  farm sickle; now "żelazny półksiężyc" on p1 and "księżyc na dachu" on p2.

- **2026-11-04: name groups exactly; clear, not poor.** Reading the Forest Oath in the book, the
  author found "the Heartwood, where the animals are safe… no pigs" unclear (pigs are animals too)
  and p3's endings thin: "żołędzie" four times and "jeleniom" three times in a paragraph, short flat
  clauses. Clarity for a child must not make the language poor. Now `WRITING_BIBLE.md` §1 rules 14
  and 15, and a warning in `validate:stories` for a content word three times in one paragraph. The
  author chose: "schronienie dzikich zwierząt. Świniom ze wsi…", Oliwia's understanding told in
  narration on the follow-piglets path, "To dlatego mgła dziś nie zeszła" on the call-back path, and
  the saying "Co obiecane lasowi…" (the oath was made with the forest).

- **2026-11-03: no shared paragraph after a choice; a choice page states the need; learning from
  the masters.** After rereading "Leśna przysięga", the author found p4 did not say why the heroes
  must talk to Marcin or what they need from him (p3 had already told what he would confess), and the
  page after the choice repeated its last paragraph in both variants. A scan showed 11 of the 12
  pages after a choice, across all three tales, ended on a paragraph shared by both variants: the
  rule "the choice runs through all three paragraphs" had no gate. Now: no paragraph may be the same
  in two variants (error in `validate:stories`; a warning for the Dragon and the Bell until they are
  rewritten), and a choice page says what the heroes need before the seals (`WRITING_BIBLE.md` §2).
  The bible named Tolkien and Rowling in one line and said nothing of their techniques; §5 now lists
  what we take from them and from Konopnicka and Leśmian, with a per-page check. Order agreed: the
  Forest Oath is rewritten first by these rules; if it reads well, the two older tales follow.

- **2026-11-01: "Leśna przysięga" approved.** The author accepted the tale's text and every picture
  after reading the whole book on both paths. A detail that must look the same on several pages (the
  old gate's split star) is copied from one approved page in the same view, not regenerated or redrawn:
  three regenerations and two hand-painted versions each came out different.

- **2026-11-01: "Leśna przysięga" after reading the whole book.** (1) The two variants of a page
  must differ in content, layout and perspective, each drawn from its own text, as in the earlier
  tales. Rejected: one camera per pair with small changes (our rhythm rule had said "a variant pair
  keeps the same shot"; the rule in `MANUSCRIPT_BIBLE.md` §3 now says the opposite). (2) Gustaw carries
  his shield only while he walks or stands. When his hands are busy (lifting, holding, pulling,
  kneeling) he sets it down nearby, still in view; it is equipment, not welded to him. (3) The old
  gate's split star has one form on every page: the crossbar snapped through the centre of the star,
  each half carrying half the star (the approved p3 follow-piglets take is the detail reference).
  Rejected: a whole star with a crack beside it.

- **2026-10-31: "Leśna przysięga" after the author's first reading.** (1) The charcoal burner is
  Agata, not Dobrochna (too foreign for today's children); the deer's place is the Matecznik /
  the Heartwood, the folk "heart of the forest" where animals are safe, not the "Dębowy Kąt"
  (too generic, a third "oak" name). (2) The oath's star is on ONE thing: the gate's crossbar.
  The storm broke the gate, the piglets went in through it, the heroes find the cracked star,
  build a new gate and Marcin carves the star again; the rest of the fence is plain. Rejected:
  a star on every post, then one new post with a new star (no reason for it to be special).
  (3) A choice label says one concrete act: "Pokaż Marcinowi ślady raciczek", not "show him
  gently". (4) The two options of a choice must be different kinds of action: p8 is "step
  back, the hind will lead it" (trust the animal's nature) or "pull the branch away with
  Koniczynka" (practical help); rejected "make way" / "move the branch", which were one act.
  Choice ids stay; the pictures with fence stars are regenerated.
  Pictures (fresh-context review): the new gate has ONE design on every page (three pale planks
  under one broad crossbar with the carved star); the old cracked gate shows only on p7 as
  Marcin's pattern, so later pages hold one star; on p8 the branch must truly cut the fawn off
  from the doe; Marcin carves with a mallet and chisel, so the tool cannot read as a knife.

- **2026-10-31: one type scale by role.** The pages used 17 different sizes (eight of them
  between 30 and 38) and six separate phone multipliers; the same element had one size under a
  plate and another on a text page. Now every text has a role on one modular scale (house body
  42, ratio 1.125): display, title, body, quote, label, small, caption, caps. Only the body is
  fitted per tale; on a phone, label and small print go one step up. The interface has four
  tokens. The note is `small` (33), a step under the labels. Rejected: keeping today's values
  as named tokens only (no hierarchy); a screen-pixel floor before it can be measured on devices.
  Table: `docs/TYPE_SCALE.md`.

- **2026-10-31: the "Did you know" note reads as a gloss.** Its body was small italic
  in a light brown on a darker tint, hard to read. Now: upright in the main ink, one step of
  the body scale under the small print of the choices (35 against 37), a rubric rule at its left like a manuscript gloss,
  on a soft lighter patch of paper with feathered edges and gently rounded corners; the red
  italic title stays. Rejected: a heavier italic (C), a solid pasted-in slip (E).

- **2026-10-31: heroes reason out loud, and refrains are concrete** (author's review of the
  dragon tale, p3). "Idźmy łagodnie" read as an order with no clear meaning. Heroes now
  show notice → understand → help in their own words (Oliwia: the dragon guards the mice
  because it cannot tell anyone they live there), and a refrain names an action and its reason
  ("Powoli i cicho, przy moście śpią myszki"). Rules 9–10 in `docs/WRITING_BIBLE.md`.

- **2026-10-31: the tales are one journey.** Gustaw and Oliwia travel on from tale to
  tale; Oliwia's bag collects one keepsake per tale (a reed basket from the bridge, a
  pear leaf from Moonhill), the same on every path. Every tale still reads alone and in any
  order. Craft for wonder without animating objects: a law of magic, a world beyond the page,
  a mystery with a clue in a picture, a gentle clock, a refrain, an origin
  (`docs/WRITING_BIBLE.md`).

- **2026-10-31: the tale text is rewritten for logic and craft.** The first
  tales held details with no reason in the story (Gustaw's sword gleaming, the
  baker's rolls, Oliwia's tummy), ornamental similes, and objects that "hear"
  or "want". The cause was partly our own rules (BRIEF asked for "bells
  remember, trees listen" and for echo lines saying "the book remembered").
  Approved: (1) the book is not a character or a narrator inside a tale; it
  stays only in the frame (dedication, title pages); (2) a choice rewrites the
  whole consequence page for each path, the italic echo line goes, and an
  earlier choice may return later as one concrete detail (most of all on the
  ending); pictures still vary only on the choice just before them;
  (3) the Moonhill page 6 choice "remember the bell's name" becomes a real,
  different way to mend the bell, with new pictures as needed. Both languages
  follow. Rejected: animating inert things for decoration; mid-tale morals;
  a choice whose two paths end the same.

- **2026-10-30: a choice is sealed for good.** Once made, a choice cannot be
  changed by going back to its page; only "Start over" on the tale's last page
  clears the choices. The reader should feel the tale answer a decision and
  live with it, as in a classic role-playing game. The other seal no longer
  answers a click or a touch at all; pressing the chosen one only makes it glow
  once (no words, no tone). Rejected: re-choosing at will, which made the
  choices feel like a toggle; a glow answering a press on the other seal.

- **2026-10-21: production sound via ElevenLabs.** The Openverse placeholder
  sounds were removed as not good enough. Sound was then made with the author's
  ElevenLabs account through `scripts/sfx/`.
- **2026-10-21: the 3D book replaces the 2D v1.0.** The pilot, theatre and
  canvas explorations were deleted.
- **2026-10-19: style A v2** (Pentiment-like ink and watercolour, simple muted
  palette). Rejected: style B, painterly in the manner of KCD2, as
  oversaturated and generic, with slips in logic.
- **2026-10-19: tone is graded chroma-only** to the author-approved tone
  anchors (`prototypes/grade.py`). Rejected: full Lab colour transfer, which
  greyed the copper dragon. The location sheet is for layout only; its washed-out
  colours never drive tone.
- **2026-10-19: images must look finished and rich.** An over-constrained
  "flat, no shading, plan view" prompt produced banal clip-art (dragon p4
  top-down). The bar is the dragon tale's p5-lantern.
- **2026-10-19: 3–4 characters per scene, faces visible.** The earlier "at most
  two faces" rule produced scenes of hands and backs.
- **Rejected: paper-theatre cut-outs**, because of errors in scale and logic.
- **Rejected: illustrations drawn in code**, because each image cost too much.
