## Template guide: Pure Kinetic (HyperFrames)

A short motion-graphics film (a launch film, an ad, an announcement, an
explainer) written as data. You write one small file, `source/film.json`: a
look, and scenes of a type with their words and a length in beats. The kit
draws everything, sets every time and colour and writes the soundtrack. You
never write HTML, CSS or animation (the one exception: a device's screen or a
clip you draw yourself, `draw`). Everything you need is on this page;
do not search `source/lib/` to discover parameters.

### Keep the request intact

Before writing, identify the required words, actions, format, seconds,
font, colours and musical beats. Quoted copy stays exact. Choose scenes
for those actions; ready shapes are optional starting points. Never pad a
duration with repeated end cards, restated slogans or invented claims.

- Font: `brand.font`, exactly one of the bundled families listed under
  `brand.font` below; an uploaded font uses the object described there.
- Exact colours for the whole film: `brand.tokens` with `background`,
  `foreground`, `accent`, `accent2`, each a #hex. Example:
  `"tokens": {"background":"#101828","foreground":"#f7f7f2","accent":"#b9f24a"}`.
  Omit roles not requested. This keeps one background and exact accents.
  `brand.colors` plus `palette:"brand"` instead adapts a look's palette;
  it preserves the look's changing backgrounds and creates related tints.
- Exact duration: `seconds`, at `pace:"normal"`. Give every scene the beats
  it usually takes and stop there: `fit` shares the film's beats out among
  the scenes to make it that long, inside each scene's usual length, and
  says what it set. Never work beat counts out yourself and write no script
  that tries them. If `fit` says the scenes cannot be that long, add or take
  out a scene as it says. Do not add filler to meet the clock.
- Letter backs flipping into a line → `letterflip`; a circle changing
  into other shapes with echoes → `polar`; labels scanned into categories
  → `scan`; connected cards with travelling focus → `accordion`; a card
  separating into perspective layers → `explode`; a slider → `dial`.
  Use their fields in the library below. A `morph` changes UI controls,
  not geometric shapes.
- A final line held for two seconds needs its entrance time too: reserve
  at least 3.3 seconds for `endcard` at normal pace (6 beats at 108 BPM).
- A person typing a search query and submitting it → `glass-search`. Supply the
  actual query. After submission, the field folds into a round button.
  Its spinner turns into a checkmark when the search completes.
- A process of five to ten steps, or how far along somebody is in one →
  `glass-stepper`; two to four steps read at once → `glass-steps`.
- Somebody asking a question and getting an answer → `glass-ask`.
- Two such moments that belong together, one after the other with no cut
  (somebody searches, then asks) → one `glass-ride` whose `steps` are those
  scenes, instead of two scenes with a transition between them. A ride takes
  only the scenes its line below names; its `beats` are the steps' beats and
  two beats of travel between each two.
- An AI assistant thinking, searching, listening or composing → `thinking-orb`.
  Choose its state to match that action; pair it with the user's exact words.
  It illustrates a process and does not prove a result. Do not add it to
  unrelated scenes as decoration. The older `orb` is a different abstract scene.
  Use it only if the project's `source/lib/components/catalog.json` lists
  `thinking-orb`; an older copied project needs a component/template upgrade
  before this type can be used. A refreshed guide alone does not install it.
- Keep one look, font and colour motif across the sequence. A transition
  should carry attention to the next action; do not change style just to
  make a scene different. Use exact supplied words as the visual proof.
- Liquid metal, polished reflective type, metallic rims or a premium metal
  finish ("металл", "жидкий металл", "металлический") → `style:"metal"`.
  Choose `metalVariant:"silver"` for cool silver/steel ("серебро", "сталь"),
  `"gold"` for warm gold ("золото"), or `"chromatic"` for iridescent colour
  ("переливы", "радужный металл"). Silver is the default. "Premium" alone
  is not a request for metal: compare Glass and the other calm looks too.
  Keep an explicit requested style and brand tokens as the base colours;
  do not turn a Glass brief into Metal because it mentions a silver product.
  Chrome remains the sharper Y3K look; Metal uses calm motion and soft sound.
  The Metal look adds animated material to supported headings and rims;
  the reflective finish overlays heading ink. Body/button text and the user's
  screenshots keep their original colours and readable content.
  Shared 3D panels display the finish on their existing surfaces.
  Use it only if the installed `source/lib/compiler/plan.cjs` lists `metal`
  in its exported looks and `source/lib/components/metal/metal.mjs` exists.
  Older copied projects need a template upgrade; a refreshed guide alone
  does not install the material.

### The whole job

1. **The brand.** The film is in the user's own colours and shows their own
   screens, so take them first:
   - A site address: `screenshot_page` with the address and `brand: true`.
     The answer is the brand card: the name, the colours by the job each
     does, the words of the page, and the picture of the page with its path.
   - Uploaded screenshots, photos and videos: open the contact sheet from
     `harness assets --sheet`. Match screens to the features they show,
     photos to the subject of a shot, and clips to the action in their frames.
     Choose the background for each Glass scene when writing the film.
     Follow any placement the user specifies. When a shot has no suitable
     upload, keep its component background.
     Set the chosen file on that scene, for example
     `"background":{"image":"media/<assetId>/original.png"}` or
     `"background":{"video":"media/<assetId>/original.mp4"}`.
     Use the actual filename reported for the upload and the listed SDR copy
     for HDR footage. Check each crop and the readability of the foreground.
   - A reference for the look (only when the user sends a Pinterest link or
     a picture "like this", or asks for references): `find_references` with
     the link or the look in words, `get_reference` for the one that fits,
     then `node source/lib/film.cjs palette <its path>` (any picture's path
     works, an upload's too). It prints `use`: the `style`, `"palette":
     "brand"` and `brand.colors` to write into the film. The picture itself
     never goes into the film: it belongs to its author.
   - A brand named with no address and no files ("a film for Adidas",
     "an ad for Notion"): take the brand's own site once. `screenshot_page`
     with the brand's main address as its name gives it
     (`https://adidas.com` for Adidas) and `brand: true`, then
     `node source/lib/film.cjs brand "<the name>" <the card's json path>`
     (the answer of `screenshot_page` names that path). It says whether the
     page is that brand's. `ok: true`: write its `use` into the film, take
     words from its `words`, and its `picture` is the page's picture for one
     scene that shows the product (`browser`, `laptop`). `ok: false`: put
     nothing of that page into the film, do not try a second address, and
     go on as below. Only for a brand whose name the user wrote; a film
     about an idea, a person or an event has no site to take.
   - Neither: go on with the user's words alone, and say in your answer
     that a site address or screenshots would put their colours and screens
     in the film.
2. Write `source/film.json`: **match the requested actions and words**.
   For an open brief, a ready shape below gives a useful beginning, proof
   and ending. For specified choreography, follow it directly. Short films
   may need only three scenes. Each additional scene must say or show
   something new. Never copy a sample's facts into another product's film.
   From the brand card: `brand.name` the product's name, `brand.url` the
   site, `brand.colors` the accent and one more of its colours (a button's
   fill, a surface) with `"palette": "brand"`, the words from the page's own. With pictures, take the
   shape "A product with its screens" when its scenes fit the brief.

   **Music.** With no track of the user's (and no "no music"), the film
   plays a track of the music library: modern instrumental tracks made for
   films to be cut to. The kit plays no music of its own. List the tracks
   for the film's use and the look's tempo (the Tempo column of "Looks"):

   ```bash
   harness music --use promo --bpm 122 --seconds 15
   ```

   `--use`: `promo` for a launch, an ad or an announcement, `hype` for
   something loud and fast, `bed` for an explainer or under a voice,
   `story` for something calm that tells a story; `--seconds` the film's
   length (15 when nobody said). Pick the first track whose sound fits the
   film and take it from its drop (`--from build` when it has no drop):

   ```bash
   harness music get <id> --from drop
   ```

   and write the path it printed as `"music": { "file": "<that path>" }`.
   Its map is ready, so `fit` lays the scenes on its parts and hits.
3. Run this one command:

   ```bash
   node source/lib/film.cjs fit && harness audio source/music.py && harness publish -m "<what the film is>" && node source/lib/film.cjs book > derived/storybook.json && harness storybook set --file derived/storybook.json
   ```

   Run it as one ordinary command with a timeout of three minutes
   (`timeout: 180000`) and wait for it, never with `run_in_background`: it
   takes up to a minute, and a command cut off at the default half minute
   goes on in the background, where you would have to wait for it again.
   `fit` checks the film and sets its length, size and look, `harness
   audio` writes the soundtrack on the film's own cues, `harness publish`
   shows it to the user, and `book` writes the storybook from the film
   (harness rule 11: this template's tool keeps it, you never write it).
4. **Review once before finishing.** `fit` prints the resolved colours,
   copy and scene timings. Compare them with the request: exact words,
   every requested action, actual length, brand and the final reading hold.
   Run `harness check` once for the rendered layout/runtime diagnostics.
   If your model can see images, also inspect one contact sheet:
   `harness frames 0 <actual-seconds> --fps 1` (split films over 39 seconds).
   If your model cannot see images, use the text diagnostics and do not
   claim a visual review. After a successful publish, make at most one
   targeted repair-and-recheck cycle for a concrete mismatch that a
   supported `film.json` field can fix. Report any remaining warning.
   `first_frame_empty` and `rotation_pivot_drift` describe rendered motion;
   changing a scene's beats cannot set its initial glyph visibility or
   rotation origin. These need component work if no supported recipe field
   controls the cause. Do not repeatedly change beats or transitions to
   silence them, and never claim that such a change fixed the first frame.
   Do not rewrite a correct film just for a subjective script note.
5. Answer briefly in the user's language: describe what the actual film
   shows. Mention any requested feature you could not achieve; never claim
   a colour, exact duration or visual check that the output does not prove.
   Keep planning notes and tool instructions out of the answer. A sketch
   disclaimer applies while required work, stand-ins or approval remain.
   Once the requested recipe, audio, publication and check are complete,
   report the finished artifact and any concrete remaining limitation.
   Do not call a completed film a rough draft merely because its first
   publication was a sketch. Do not narrate an earlier font or JSON repair.

Do not ask the user to approve a plan or search for skills or implementation
files. Ask a question only when the message gives nothing to make a film
about. A successful publish proves the film runs; the review above checks
that it is the film the user requested.

### Voice-over

When the user asks for a voice, a narration or a film said aloud, the film
gets one. The voice is made only with `generate_speech`, never with a
program of the machine (`say`, `espeak`), and never mixed into the track by
hand: the kit lays it.

1. Publish the film without the voice first (the whole job above). Then
   write the narration in the language the user asked for: one short
   paragraph for a scene, about 2.5 words for each second the scene should
   last, said aloud and not the words on screen read again. A film of a
   minute holds about 150 words. The price of the takes goes by harness
   rule 9.
2. Record it by the `speech-recording` skill: one take a paragraph, one
   voice for the whole film.
3. Write each take into its scene, by its path as `generate_speech` saved it,
   seen from `source/`: `"voice": "derived/generated/speech/<file>.m4a"`.
   A scene with no `voice` after one with a voice carries that line on, so a
   long paragraph runs over two or three scenes. A scene before the first
   line is silent. Leave `beats` as they are.
4. Run the same one command. `fit` makes every scene as long as its line
   and a breath after it, holding a scene past its usual length when the
   line needs it, and stops only when the narration is longer than the
   `seconds` asked; `harness audio` lays every take where its scene begins
   and lowers the music under it.

A recording of the user's own voice is written into its scene the same way.

### Workspace workflow

- Do not run `hyperframes preview`, `play`, `present`, `publish`, `cloud`,
  `lambda`, `cloudrun`, `auth`, `init`, `upgrade`, `tts` or `transcribe`,
  `npx hyperframes ...` or `npm run dev`. The harness owns the live preview;
  use `harness publish`. Render only through `harness export`.
- `source/film.json` is the only recipe file you write. A supplied brand font
  may be copied unchanged into `source/assets/fonts/`; no other code or style
  files are edited. `source/index.html` is set by `fit`; `source/lib/` and
  `source/music.py` are the kit: never edit them.
- Never invent a number, a customer, a price or a feature: the film says
  what the user said. A film that explains a topic says what everybody
  knows, in words and with no figure ("your body is mostly water", never
  "75%", never "within an hour"); a number, a share or a time goes in only
  when the user gave it. No scene that shows a figure (`counter`, `dial`,
  `chart`, `winner`, `tabs`, `overlay`, a `caption` chip with digits)
  without the user's own number.

### film.json

```json
{
  "aspect": "16:9",
  "style": "poster",
  "pace": "normal",
  "brand": { "name": "Motion Fab", "url": "motionfab.app", "colors": ["#c6f36b"] },
  "scenes": [
    { "type": "slam", "beats": 4, "lines": ["AN AI", "MOTION DESIGNER"] },
    { "type": "scatter", "beats": 6, "text": "Describe a *video* in chat" },
    { "type": "agent", "beats": 7, "name": "Motion Fab", "steps": ["Picks the fonts", "Animates the title", "Writes the sound"], "done": "Done. All yours." },
    { "type": "marquee", "beats": 4, "words": ["TYPE", "SHAPES", "SOUND"] },
    { "type": "endcard", "beats": 5, "cta": "motionfab.app", "tagline": "Ideas in motion" }
  ]
}
```

- `aspect`: `16:9`, `9:16` (stories, reels, vertical ads) or `1:1`.
- `lang`: the two letters of the language the texts are in (`"en"`, `"ru"`,
  `"ar"`); leave it out for English. Write every text in the user's
  language; Latin, Cyrillic and Arabic letters have their fonts.
- `style`: one look from the table below. It sets the colours, the type, how
  words arrive, the transitions and the music; pick the one that fits the
  product and the mood.
- `material`: the glass scenes are `"dark-glass"` unless you say otherwise:
  smoked, frosted glass whose text reads over any picture. Choose `"glass"`
  for clear thick glass with a round edge that bends the picture behind it
  like a lens (a full-size glass scene with a `background` image or video
  shows it best), or `"metal"` for opaque metal. The finish applies to the 3D surfaces
  throughout the film, including scenes with their own `look`. Brand colours
  and typography come from `brand.tokens` and `brand.font`. Omit these overrides
  to use component defaults. Choose either `material` or `metalVariant`.
- `metalVariant`: with `style:"metal"`, one of `silver` (default), `gold`,
  `chromatic`. A scene with `look:"metal"` can set its own `metalVariant`;
  other Metal scenes inherit the film's choice. `brand.tokens` controls the
  base colours; the Metal finish overlays supported heading ink and rims.
  Body/button text keeps its exact foreground colour.
  Omitting `material` enables these legacy look and variant recipes.
- `pace`: `chill`, `normal` or `hyper`.
- `brand`: `name` always; `url` when the user gave a site; `colors` one or
  two #hex colours only when the user gave them or the brand card has them
  (else leave it out); `logo` the path of the user's own logo, an upload
  (`harness assets`), as seen from `source/`: the end card and the logo
  scenes (`logo3d`, `hive`, `web`) show it in place of the drawn mark. Only
  a file the user gave: never fetch a logo from the web, and never draw one.
- `enter` and `exit`, on the scenes that name them: how that scene begins and
  how it ends, when it can do so in more than one way (a tablet taken away or
  gone into, a glass panel held or folded up). Left out, the first one named in
  its line.
- `draw` of `laptop3d`, `ipad3d`, `phone3d` and `kinetic-swap-words`: the path of a
  module of yours, such as `"assets/screen.mjs"`, that draws what the device's
  screen, or the clip put between the words, shows when there is no picture or
  video of the product, or when it should live: a chart that grows, a counter,
  a line being typed, a list filling up. It
  exports one function, called for every frame of the scene:
  `export function draw(ctx, {t, seen, len, w, h, beat, font, colours, brand, app}) {}`.
  `ctx` is a 2D canvas context, reset before every call: paint the whole
  screen, `w` x `h`, every time. `t` is seconds since anything
  of it could be seen, `seen` when the device lies or stands open (or the clip
  has opened), `len` how long it runs, `beat` a beat in seconds, all four on
  the scene's own clock, which a look's pace may run faster: what
  falls on the music is said by `t / beat`, the beats gone by. Set text in `font`
  (`ctx.font = `600 ${h * .06}px ${font}``), sizes as shares of `w` and `h`,
  nothing smaller than `h / 24` lying or `w / 24` upright. `colours` has `bg`,
  `fg`, `accent` and the look's palette; `brand` and `app` are the film's own.
  The screen is on from the first frame, so
  paint the whole picture at `t` 0 too; what grows or counts starts at `seen`.
  Every move speeds up and slows down again. A frame depends on `t` alone:
  no chance, clock, timer, import, loading, page, or variable kept between
  calls (refused). Only words and figures the user gave.
- `app`: the product's own screen, for the scenes that draw one (`laptop`,
  `browser`, `phones`, `ui-float`, `callouts` and the like, when there is
  no screenshot): `{ "nav": ["Classes", "Waitlist"], "title": "This week",
  "stats": [["Booked", "92%"]], "rows": [["Yoga, Tue 18:30", "12 of 12
  booked"]], "status": ["Full", "Open"], "cta": "New class" }`, every part
  optional, in the film's language, from the brand card's own words or what
  the user said. A part left out is drawn as a grey bar: the kit never makes
  up a menu, a person or a figure.
- `brand.font`: one font for the whole film. Use `"Geist"`, `"Archivo"`,
  `"Geist Mono"` or `"Instrument Serif"`, a family of the font library
  (`"Onest"` neo-grotesk clean, `"Manrope"` geometric modern, `"Unbounded"` wide bold, `"Oswald"` condensed news, `"Tektur"` techno sci-fi, `"Rubik"` rounded friendly, `"Russo One"` sport bold, `"Yeseva One"` high-contrast fashion, `"Gloock"` high-contrast dramatic, `"Caveat"` handwriting notes, `"JetBrains Mono"` code developer, `"Press Start 2P"` pixel 8-bit, `"Comfortaa"` rounded soft), or the user's uploaded brand font:
  first copy the supplied font from the path shown by `harness assets` into
  `source/assets/fonts/` unchanged, keeping its extension, then write
  `{ "family": "Brand Sans", "src": "assets/fonts/brand.woff2",
  "weight": 700 }`. `weight` is optional, from 100 to 900. The uploaded font
  may be WOFF, WOFF2, TTF or OTF. Leave it out for the look's own type.
- `brand.tokens`: exact global `background`, `foreground`, `accent`,
  `accent2` #hex colours. A scene's explicit `bg` or `fg` overrides the
  respective global role. Leave tokens out for the look's colour rhythm.
- `palette`: with `brand.colors`, write `"palette": "brand"` and the whole
  look is repainted in the brand's colours (its grounds and contrast stay).
  Leave it out for the look's own colours.
- `sparks`: dots fly out from behind a word where it lands hard (a slam,
  the end card). The loud and playful looks do it by themselves, the calm
  ones do not; write `"sparks": true` or `false` only when the user asks for
  more or less of it.
- `music`: a track of the music library unless the user gave one (step 2,
  "Music"). The kit plays no music of its own: a film with no file plays the
  sounds of its picture alone, which is right only when the user asked for
  no music: `{ "track": "none" }`.
  The sounds of the picture (taps, whooshes, hits) are the look's own kit; for
  other sounds add `"kit": "soft" | "punch" | "tech" | "play" | "cinema"`.
  A track of the library, of the user's, or one a tool made, is `{ "file": "<its path>" }`
  and nothing else: the film takes that track's tempo, starts where its music
  comes in, and `fit` lays the scenes on it: it moves a scene's length by a
  beat or two so that scenes begin where a part of the music begins (its
  intro ends, its drums come in, it breaks), where the music comes in, where it stops
  and comes back, and on its key hits, and says which. Write the beats each
  scene needs and leave the rest to it; `"lay": false` keeps the lengths as
  written. The same one command lays the track under the picture. `harness
  assets` gives an upload's path; `"from": <seconds>` starts later in the
  track, `"bpm"` only when `fit` says the track has no steady tempo. A track
  the user asks you to have made is `generate_music`'s file, mapped once with
  `harness track-map <its path>` before `fit`. Never
  cut, measure or mix a track yourself, and write no sound script of your own.
- `scenes`: as many as the requested story needs. A beat is 60/bpm seconds
  (half a second at 120). At normal pace, 30 scene beats plus the half-beat
  tail run 15.25 seconds. `chill` expands and rounds each scene's beats by
  1.2; `hyper` multiplies by 0.75. Use normal pace for precise beat timing.
- Each scene may have `sound`: `{ "gain": 0.7, "kit": "soft" }` changes
  only that scene's effects; gain is from 0 to 2. `{ "mute": true }` silences
  its effects while the music continues. `mapping` changes an effect or
  removes it: `{ "mapping": { "tick": "click", "whoosh": false } }`.
  Leave it out for the scene's usual sounds, timed to its visible actions.
- A `dial` slider can move between chosen musical beats:
  `"timing": { "slide": { "startBeat": 1, "endBeat": 3 } }`. It starts on
  beat 1 after this scene begins and lands on beat 3.
  Use `0 <= startBeat < endBeat`; the last beat must fit inside the scene
  at the chosen `pace`. Leave `timing` out for the usual motion.
- In Glass scenes, use `speed` for the rate of the component's motion
  (0.25–4, default 1). The scene keeps its slot. Faster actions can finish
  early and hold. Slower actions can still be in progress at the cut.
  Uploaded background video plays at its original rate.
- `strike`: the beat from a scene's start its one hit falls on, for a hit of
  the music; the same field for every scene that has one (`trash-drop` the
  ball in the bin, `kinetic-burst-words` the burst, `kinetic-matter-words` and
  `synth3d` the first hit, `kinetic-swap-words` with `to` the clip in its
  place, `phone3d` the phone upright). `dock-launch` and a device with `exit`
  "into" strike as they end: the next scene begins on it. Other scenes have
  none: begin them on the hit. Give it instead of `land`, `hits`, `arrive` or
  `full`, never with them.
- To land a particular action on the music, give its `timing` in beats from
  the start of that scene. Beat 0 is the cut. Fractions are allowed. At
  120 BPM and normal pace, this three-second scene opens at 0.25 s, types
  from 0.50 to 1.25 s, presses Send at 1.50 s and starts its reply at 2 s:
  `{"type":"glass-ask","beats":6,"text":"Ready?","reply":"All set.","timing":{"open":0.5,"type":1,"typed":2.5,"send":3,"reply":4}}`.
  Specify just the actions that matter. Their order follows the component's
  choreography. Pinned actions keep their beats when `speed` changes.
  Between pins, the motion fits the interval. After the last pin, an
  explicit speed above or below 1 controls the remaining motion. The sound
  effects follow the actions. Use `fit` to check the recipe and rebuild the audio
  after an edit. The scene library lists the available actions for each type.
- `seconds`: when the user names a length, always write the number.
  `fit` makes the film that long by sharing its beats out among the scenes
  and says which lengths it set; it does not retime the music. Add a scene
  only when there is another meaningful action or fact.
- Pictures (`image`, `images`) are only the user's own: the page picture of
  `screenshot_page` (`derived/generated/screenshots/<name>.png`) and their
  uploads (`media/<assetId>/original.<ext>`), as paths from `source/`. With
  no picture, use scenes that need none and never write `stock:` or `shot`
  values.

### Ready shapes

For an open brief, adapt one of these. For explicit choreography, follow the
requested actions instead. These fictional examples are not product facts.
Replace every text with the user's own (their
product's name for Nook, what it does for the steps, their site for the
address), keep the texts as short as the ones here, and set `aspect`,
`style` (the table below) and `brand`. Plan beats from the requested length and reading time.

**A launch** (any product, no pictures): the pain, the name, the product at
work, before and after, three words, the end card.

```json
{ "aspect": "16:9", "style": "editorial", "brand": { "name": "Nook", "url": "nook.app" }, "scenes": [
  { "type": "caption", "beats": 4, "text": "Still filling classes [by hand]?", "sub": "Every week." },
  { "type": "title", "beats": 3, "text": "Meet *Nook*.", "sub": "Introducing" },
  { "type": "agent", "beats": 7, "name": "Nook", "steps": ["Posts the class", "Fills the waitlist", "Takes the payment"], "done": "Class full." },
  { "type": "compare", "beats": 5, "before": "Chasing people in chats", "after": "A waitlist that fills itself" },
  { "type": "marquee", "beats": 3, "words": ["FULLER", "CALMER", "NOOK"] },
  { "type": "endcard", "beats": 5, "cta": "nook.app", "tagline": "Explore Nook" }
] }
```

**A product with its screens** (the page picture of `screenshot_page`, or
uploads): the request typed into the product, the site opening, the screen with what matters called
out, a switch, a slammed line, the end card.

```json
{ "aspect": "16:9", "style": "mono", "brand": { "name": "Nook", "url": "nook.app" }, "scenes": [
  { "type": "pullback", "beats": 7, "text": "Show me what Nook can do" },
  { "type": "browser", "beats": 4, "url": "nook.app", "image": "<the picture's path>" },
  { "type": "callouts", "beats": 5, "image": "<the picture's path>", "title": "Everything in one place", "notes": ["Classes", "Waitlist", "Payments"] },
  { "type": "toggle", "beats": 3, "label": "Waitlist on", "kind": "switch" },
  { "type": "slam", "beats": 4, "lines": ["EVERY CLASS", "FULL"] },
  { "type": "endcard", "beats": 5, "cta": "nook.app", "tagline": "Explore Nook" }
] }
```

**A developer tool**: the command typed, the name and version, the tool at
work, what it prints, a slammed line, the end card.

```json
{ "aspect": "16:9", "style": "terminal", "brand": { "name": "Shipit", "url": "shipit.dev" }, "scenes": [
  { "type": "typewriter", "beats": 4, "text": "shipit deploy" },
  { "type": "title", "beats": 3, "text": "*Shipit*", "sub": "Deployment tool" },
  { "type": "agent", "beats": 7, "name": "Shipit", "steps": ["Builds the site", "Uploads the files", "Goes live"], "done": "Deployed." },
  { "type": "code", "beats": 5, "lines": ["$ shipit deploy", "building the site", "uploading files", "live at shipit.dev"] },
  { "type": "slam", "beats": 4, "lines": ["ONE COMMAND", "LIVE"] },
  { "type": "endcard", "beats": 5, "cta": "npm install -g shipit", "tagline": "Deploy in one command" }
] }
```

**A calm brand film** (a studio, a brand, a feeling; no features): three
quiet lines, the name last.

```json
{ "aspect": "1:1", "style": "minimal", "pace": "chill", "brand": { "name": "Bloom" }, "scenes": [
  { "type": "typewriter", "beats": 5, "text": "Every small cafe has a story." },
  { "type": "sentence", "beats": 4, "text": "We give it a face" },
  { "type": "append", "beats": 4, "base": "For", "words": ["signs", "menus", "cups"] },
  { "type": "title", "beats": 4, "text": "*Bloom*", "sub": "Identities for cafes" },
  { "type": "endcard", "beats": 5, "cta": "bloom.studio" }
] }
```

**A vertical ad** (stories, reels): the hook, the tools it replaces, a
switch, before and after, the end card.

```json
{ "aspect": "9:16", "style": "loud", "brand": { "name": "Nook", "url": "nook.app" }, "scenes": [
  { "type": "caption", "beats": 3, "text": "Your classes are [half empty]." },
  { "type": "dock", "beats": 4, "apps": ["💬", "📅", "📝", "💳", "📧"], "open": 1, "caption": "Five tools for one class" },
  { "type": "toggle", "beats": 3, "label": "Nook on", "kind": "switch" },
  { "type": "compare", "beats": 4, "before": "Copy, paste, remind", "after": "It fills itself" },
  { "type": "endcard", "beats": 4, "cta": "nook.app", "tagline": "Fill your classes" }
] }
```

**An app in liquid glass** (a premium product film; no pictures needed):
the request, what it turns on, the result, the line under a lens, the end
card.

```json
{ "aspect": "9:16", "style": "liquid", "brand": { "name": "Nook", "url": "nook.app" }, "scenes": [
  { "type": "glass-ask", "beats": 8, "text": "When is my next class?", "reply": "Tuesday at 6 pm. One spot is left." },
  { "type": "glass-controls", "beats": 4, "title": "Autopilot", "toggles": ["Reminders", "Waitlist", "Payments"] },
  { "type": "glass-island", "beats": 3, "title": "Class is full", "body": "Waitlist updated", "icon": "check" },
  { "type": "stack", "beats": 3, "words": ["FULLER", "CALMER", "NOOK"] },
  { "type": "glass-lens", "beats": 4, "text": "Every class, full." },
  { "type": "endcard", "beats": 5, "cta": "nook.app", "tagline": "Explore Nook" }
] }
```

**Explaining a topic** ("why drink water", "how sleep works", a lesson; no
product): the question, the answer in one line, the reasons one by one, what
goes wrong without it, the one thing to remember. The brand's name is the
topic in a word or two. For 30 seconds add scenes like the middle ones (one
reason each), never longer ones.

```json
{ "aspect": "9:16", "style": "explainer", "brand": { "name": "Water" }, "scenes": [
  { "type": "typewriter", "beats": 5, "text": "How does water help?" },
  { "type": "orb", "beats": 6, "lines": ["Your body is mostly water.", "It runs on it."] },
  { "type": "steps", "beats": 6, "title": "What it does", "steps": ["Carries oxygen", "Cools you down", "Clears the head"] },
  { "type": "rundown", "beats": 5, "items": ["At your desk", "With a meal", "After a walk"], "punch": "Keep water nearby" },
  { "type": "checklist", "beats": 6, "title": "Make it easy", "items": ["A glass on waking", "A bottle on the desk", "A glass with every meal"] },
  { "type": "gather", "beats": 5, "word": "WATER" },
  { "type": "endcard", "beats": 5, "cta": "One glass now", "tagline": "Then one more" }
] }
```


### Looks

| `style` | What it looks like | Tempo, bpm |
| --- | --- | --- |
| `editorial` | Cream paper, a bold colour per beat, giant black type | 122 |
| `poster` | Street poster that moves: black, magenta, acid green, condensed type | 128 |
| `keynote` | Dark graphite, luminous light, glass and depth | 110 |
| `blueprint` | Drafting table: blueprint blue, cream paper, grid lines, figure labels | 112 |
| `loud` | Cobalt, cream, pink and tangerine. Sunbursts, expanded type | 104 |
| `mono` | Dribbble-level UI motion: warm gray, black and white, one accent | 120 |
| `halftone` | Comic print: cream, primary red, yellow and blue, dots and slams | 118 |
| `terminal` | Dark tech: black, phosphor green, mono type that decodes, scanlines | 126 |
| `glass` | Deep mesh-gradient light, frosted cards, soft depth | 108 |
| `metal` | Liquid metal: polished silver, warm gold or chromatic reflections; calm type, precise rims and soft depth | 106 |
| `minimal` | White space, black type, one red dot. Nothing extra | 116 |
| `riso` | Risograph zine: fluoro pink and blue ink on paper, serif type, misprints | 112 |
| `swiss` | International style: red, white, black, grotesk type and big numerals | 120 |
| `studio` | Premium dark: restrained type, a soft spotlight, real-looking UI in depth | 104 |
| `daylight` | Premium light: white canvas, soft blue light, calm type, crisp UI | 108 |
| `onetake` | One continuous camera move: scenes slide into each other, never a cut | 118 |
| `collage` | Paper cut-outs and halftone print, taped together on kraft paper | 124 |
| `sketch` | Hand-drawn: ink outlines that boil like a cartoon, serif type | 112 |
| `neon` | Synthwave night: hot pink and cyan glow, stars | 124 |
| `cinema` | Film trailer: letterbox, teal and amber grade, light leaks, serif type | 96 |
| `explainer` | Maths-video look: dark slate, chalk type that writes itself | 108 |
| `chrome` | Y3K liquid metal: chrome type, sparks, black and ice blue | 126 |
| `play` | Candy pastels, confetti, elastic type | 116 |
| `haze` | Dreamy pastel haze: soft bokeh, glowing light, type that blurs into focus | 100 |
| `glitch` | Datamosh: black, white and signal red, RGB split on every beat | 130 |
| `soft` | Modern SaaS: mint and pink mesh light, calm medium type, serif accents | 104 |
| `sting` | Brand-agency cut: cream and acid lime, hard cuts on the beat, quiet type, a blue selection caret | 120 |
| `toy` | Glossy pop: white stage, saturated colour rays, chunky bouncy type | 120 |
| `scifi` | Moody sci-fi trailer: black scope, amber glow, drifting haze, wide tracked type | 88 |
| `liquid` | Liquid glass: clear panels that bend the light behind them, bright rims, soft colour drifting under the glass | 106 |
| `frost` | Liquid glass by day: white light, pale blue depth, clear panels with bright rims | 108 |
| `ocean` | Deep navy and aqua: calm water light, white type, one coral spark | 108 |
| `sunset` | Warm dusk: plum, orange and rose light, soft type that comes into focus | 102 |
| `forest` | Deep green, cream and gold: quiet, natural, a serif headline | 104 |
| `sand` | Warm paper and terracotta: an editorial serif, soft shadows, slow moves | 110 |
| `mint` | Fresh mint and dark green with a coral accent: friendly product film | 112 |
| `grape` | Night violet with lilac and lime: a bold launch with a glow | 124 |
| `ember` | Black with orange and amber: sparks, heavy condensed type that slams | 126 |
| `ice` | Cold white and blue: clear, precise, thin light type | 110 |
| `candy` | Pink, yellow and sky blue: confetti and bouncy round type | 116 |
| `noir` | Black and white with one yellow accent: hard light, strict grotesk | 120 |
| `royal` | Navy and gold: a serif headline in a soft spotlight, slow and sure | 98 |
| `lava` | Magenta into orange on black: hot gradients, big type, a bloom | 124 |
| `clay` | Muted terracotta, olive and cream: hand-made warmth, soft bounce | 112 |

### Scene library

Pick from these only: a type or field that is not here is refused by `fit`.
After each name are its fields (`?` may be left out,
`[2-5]` is how many items a list takes), what it shows, and its usual length
in beats. Text longer than a scene fits is refused by `fit` with the limit.
The kit writes no words of its own: every word on screen is one you wrote,
in the film's language. So give the optional labels when a scene should have
them (`compare`: `beforeLabel`, `afterLabel`; `drag`: `label`, `button`;
`morph`: `label`, `text`); left out, the scene shows none.

**Signature moments**, the scenes a viewer remembers: one or two a film, three at most, where the story turns or on the strongest hit of the music, with simple scenes around them. The kit's own come first.
- dock-launch {apps?, open?, image?, tile?, pointer?, stands?, enter?, land?}: an app launched from a dock, all vector, with no words. The icons pour out of one another and the bar opens under them, a mouse pointer runs along the dock and every icon grows as it passes, it clicks the app it stops at and that icon hops, the dock closes in behind that icon, and the picture goes into it, through a ring of its light, to black, as an app opens. The scene after it is what the app shows: its screen, a recording, the first scene of the demonstration. apps = 4 to 10 icons of the kit's own, by name, in order: notes, photo, voice, paint, cube, chat, map, spark, film, clock, code, globe, compass, music, chart, heart, folder, palette, rocket, bolt, mail, calendar, pen, record, play, image, terminal; without it ten of them. A tall or square film shows the five or seven round the launched one. open = which of them is launched, from 0 (the middle one by default). image = the launched app's own icon: the user's logo or app icon, or an SVG you draw yourself and save in assets/ (a vector stays sharp as the picture goes into it). tile: "glass" (default) stands the picture in a tile of dark glass like the others, for a mark with no ground of its own; "full" fills the tile with it, for a finished app icon. pointer: false and nobody is seen: the icons grow by themselves. An intro above all: the film's first scene, or the one right after a device whose screen shows the dock (ipad3d, laptop3d), which is then the intro with it. For launching a product among the apps people know, for "all your tools", for the way into a demonstration. stands: where the dock stands, "middle" (default) or "bottom" of the frame; from there the launched icon comes into the middle. enter: how it begins. "pour" (default): the icons pour out and the bar opens. "rise": the whole dock comes up from under the frame. "stood": the dock stands already; it is so by itself after a device whose picture was gone into (ipad3d or laptop3d with exit "into"). land: the beat from the scene's start the clicked icon lands on (any number, such as a hit of the music; about two thirds in by default). Never the film's last scene. 3-6 beats; with enter "stood" 2-6. Opens a film too.
- doc-open {file, pages[1-8 {title?, text?, list?, figure?, caption?, image?, draw?}], mark?, focus?, beside?, apps?, app?, theme?, clock?, pointer?, enter?}: a document opened on a computer and read. A desktop stands: a wallpaper in the film's colours, a bar along the top, a dock, a few files. A mouse pointer comes to one file and double-clicks it, a viewer's window grows out of its icon, the document is leafed page by page down to the place that matters, and the camera closes in on it while a marker goes over the words. file = the file's name as it is written under its icon and in the window's title, up to 22 characters (Report.pdf). pages = the document, in order. A written page: title (up to 60 characters), text (up to 700; a new line starts a paragraph), list (up to 6 lines of 90), figure (a picture of the project inside the page) with its caption; what is left of the sheet is filled with grey lines, as text one does not read, and a page given as {} is all such lines. image in their place: the whole page as one picture (a page of the user's own PDF, a scan, a screenshot of a document), cropped to the sheet. draw in their place: a module of yours that draws the page, 1240 x 1754 (see `draw`). mark = the words the camera comes to and the marker goes over: write them exactly as they stand in a page's title, text, list or caption, a phrase of two to twelve words; the document is leafed to their page, so put them on a later page for more leafing. Without mark, focus says where the camera goes: {page} counted from 1, and for a page that is a picture the part of it to read, x, y, w, h as shares of the sheet (0 to 1). Without both it goes to the first lines of the last written page. beside = up to three other files on the desktop, {name, kind: folder, image or doc}; apps = the dock's icons by name, as in dock-launch. app = the viewer's name in the bar (default Viewer; write it in the film's language). theme: the viewer's, dark (default) or light; the pages are white in both. clock = the time in the bar (default 9:41). pointer: false and nobody is seen: the file opens by itself. Right after laptop3d with exit "into" (and no image, video or draw) the laptop's screen shows this very desktop and the picture goes into it: the two scenes are one, nothing to repeat. Only what the user's document says: never invent the numbers, names or clauses of a real document. For a contract, a report, a brief, a résumé, a research paper, an invoice, terms nobody reads: a document found, opened and one line of it shown. 12-28 beats: about ten for the opening and the reading, and one for every page leafed.
- chat-thread {messages[2-12 {me?, from?, text?, image?, images?, place?}], name, avatar?, people?, theme?, frame?, finish?, camera?, react?, typed?, status?, placeholder?, clock?}: a conversation in a messenger on a phone, cut like an edit. The phone stands whole, then the camera cuts to a close-up of each message a little before it arrives, glides to the reply under it, stands back when the thread scrolls and ends on the whole phone. Typing dots come before a received message; the last message, if it is mine, is typed into the field letter by letter and sent, the word under it appears and a reaction lands on it. messages = the conversation in order: me: true is mine (on the right, in the film's accent), without it theirs (on the left, grey); text up to 90 characters (three lines); image = a picture sent instead of words, images = two side by side, place = {name, address}, a place shared as a card with a drawn map (a name up to 22 characters, an address up to 34; only a place the user named, and never invent the address of a real business). A group chat: give from (who writes, up to 16 characters) on every message that is not mine, and each of them gets a name and a picture of their initial. name = who the conversation is with, or the group's name, up to 18 characters. Everybody has a face without your doing anything: a drawn one picked by their name, the same for the same name. avatar = their face when it should fit the person: one of the kit's drawn faces by name, w1 to w12 (long hair) or m1 to m12 (short hair; m2, m4, m6, m8, m10 with a beard or a moustache), or their own picture (a photo of a person is cut round the face). people = in a group, the faces of those who write: [{name, avatar}], name as in from, avatar as above. A group's own picture is its initial unless avatar is given. theme: light (default) or dark. frame: phone (default) or none, the bare screen. finish: the phone's, silver (default), graphite, orange or blue. camera: edit (default, the cuts and close-ups) or still, the whole phone closing in slowly; a conversation with less than a second a message is still by itself. react: heart (default), like, haha, wow or none: what lands on the last message. typed: false and the last message arrives like the others. status = the word under my last message (default Delivered; write it in the film's language), placeholder = the field's (default Message), clock = the time in the corner (default 9:41). It names no messenger and shows no mark of one. For a conversation with a customer, a story told in texts, a team reacting, what people write to each other about the product. 8-32 beats, at least two beats a message; with three or four a message the camera has time for its close-ups, and a typed reply takes about six more, or it arrives like the others.
- app-roll {items[3-12 {text, icon?, color?}], text?, images?, image?, land?}: names roll up over a drum past the middle of the frame, each with its icon and in a colour of its own, the one in the middle large and bright and its neighbours turning away over the edge; the drum starts slowly, runs fast, slows down and stops on a beat on the one line they are all part of. items = the names in order, up to 22 characters each: apps, features, integrations, tools, cities, people. icon = one of the kit's own for a name: notes, photo, voice, paint, cube, chat, map, spark, film, clock, code, globe, compass, music, chart, heart, folder, palette, rocket, bolt, mail, calendar, pen, record, play, image, terminal. color = the name's own #hex; without it a name is the colour of its icon, and names without one go round the colour wheel. images = the names' own icons or logos instead, one for each item in order (an SVG stays sharp). text = the line it stops on, up to 24 characters ("All in one studio"), white; without it the drum stops on the last name. image = a logo before that line. land: the beat from the scene's start the drum stops on (any number, such as a hit of the music; about three quarters in by default). For everything that is included, what it works with, many things that come down to one. 4-8 beats.
- trash-drop {text, heap?, images?, bin?, land?}: a line is thrown away. It stands in the middle, a real 3D bin of frosted plastic comes out of the dark under it, the line is crumpled into a ball of paper, hangs for a moment and drops into the bin on a beat, and other crumpled sheets fall after it until the bin is full: they are seen through its wall and over its brim, and the bin sways as they land. text = what is thrown away or the order to, 1-4 words, up to 24 characters ("Scrap it.", "Old invoices"). heap = how many other sheets follow, 0 to 12 (default 8). images = 1-6 pictures of the user's that are on those sheets (screenshots of the old tool, the paper forms); without them they are sheets of writing, plans, notes and pictures. bin: "frosted" (default) or "graphite". land: the beat from the scene's start the line's ball drops in (any number, such as a hit of the music; about the middle by default). For the old way, what is over, a draft, a mess, paperwork nobody needs any more. 3-6 beats.
- kinetic-matter-words {text, matters?, hits?}: a short line stands plain, and on a hit it is made of flowers, on the next of water, on the next of stone, each in a cut, the words never moving. flowers: real 3D daisies along every stroke, opening and turning a little. water: the letters swell and run together into clear blue drops, wobble, carry bubbles, and beads of water fly out of them. stone: the letters fall together out of cracked pieces of brown rock, and dust blows past behind. text = the line, 1-3 words, up to 20 characters of any script ("Prompt it.", a name, a promise); the shorter it is the larger it stands and the better it reads in flowers. matters = which and in what order, 1 to 5 (the same may come again, not twice in a row); without it flowers, water, stone. hits = the beats each matter comes on, counted from the scene's start, as many as matters, rising, at least half a beat apart, the last at least half a beat before the end (halves and any number, such as hits of the music); the first may be 0, then the line is never plain. Without hits the scene is shared out evenly on half beats. In the film's own font, on the black ground of its family. For saying that anything can be made of words: generating pictures and video, prompting, imagination, textures, seasons, the elements. 2-8 beats, at least one beat for each matter.
- kinetic-craft-words {text, land?}: a name or a short line in which every letter is made by a different creative tool: one drawn in one line by a pencil that leaves a tube of every colour, one painted with a wet brush, one a sticker on a paper burst, one modelled in clay with a face, one selected by marching dashes, one cropped, one sprayed, one hatched, one written with a broad pen, one a colour wheel, one a sound between two handles, one a frame of a film. They come in out of order, live together for a moment, and out of order turn into the plain letters of the line, the last one on a beat. text = the line, 1-4 words, up to 24 characters of any script; 5 to 16 letters look best. Which tool a letter gets follows from its shape and its place, so the same line always looks the same and neighbours differ. In the film's own font, on the black ground of its family. An intro or an outro and nothing else: the first scene of a film, or its last one (in place of the end card, or right before it), never between other scenes. For the name of a product, a studio, a team or a course about making things: design, video, music, drawing, craft, many tools in one. The moment it turns plain is for a hit of the music: land = the beat it falls on, counted from the scene's start (halves allowed, at least half a beat before the end); without it about three quarters of the way in. 2-5 beats. Opens or ends a film, nothing else.
- kinetic-burst-words {text, land?}: a short line arrives and bursts at the viewer, in real 3D. It comes large and glowing, its outer letters at once and its middle letters growing up to them, its words draw apart for a breath, then it snaps together, smaller and in one solid colour, and a quarter of a beat later, on the beat, its letters break into thick pieces that tumble and fly straight at the camera, changing colour as they come, until one fills the frame and the frame is black. text = the line, 1-4 words, up to 18 characters, Latin or Cyrillic letters, digits and common marks ("Share it."). Always in the scene's own font, on the black ground of its family. The scene ends on black: put it last before a cut, a new part or the film's closing line, with its burst on a hit of the music: the burst is on the scene's last beat but one. land: the beat from the scene's start it bursts on instead (any number, such as a hit of the music), at least half a beat before the scene ends; the later it is, the nearer the last piece is to the next cut. 2-5 beats; with more than 2 the large glowing line is held longer before it snaps.
- kinetic-spin-words {text, turns?}: a short line spins in real 3D. Its letters stand upright on a ring, facing out, and the ring turns about its upright axis under a camera: the line swings off to one side, goes round behind, where it is seen from its back, mirrored and dim, and comes to the front again; a few fast turns that slow into place on a beat. The ring is one size for the frame, so a longer line takes more of it: standing, a long line keeps the curve of its ring, its ends turned a little away, and a short word stands almost flat. text = the line, 1-4 words, up to 28 characters ("Loop it."). turns = how many times it goes round, 1 to 4 (default 2). In the film's own font, white on the black ground of its family. For a line about a loop, a repeat, a turn, a cycle, something that comes round again; its landing is the moment for a hit of the music. 3-6 beats. Opens a film too.
- kinetic-swap-words {text, move, image?, video?, draw?, to?, land?, arrive?}: a short line is edited before the viewer. It stands in the wrong order ("video. Edit a"); the words out of place take the accent colour, glow and lift off the line, are carried over the rest behind a caret and dropped where they belong ("Edit a video."). text = the line as it ends, 2-6 words, up to 40 characters. move = the words that start out of place, exactly as they stand in text, at its beginning or at its end and never all of it ("Edit a"). With image, video or draw (one of them) the line then opens and a strip of that clip, its frames over a band of sound in a selection of the accent, grows out of a caret between the words and takes its place there; a video plays in the strip, from its own beginning as the line opens. image and video are files of the user's; draw is a module of yours that draws the clip instead (see `draw`), when the line is about something a picture can show and there is no file of it: the middle of what it draws is what the strip's narrow frames show, so keep the one thing that matters there. Then the words go out to the sides while the clip grows a fifth larger and the whole line fades to nothing by the end of the scene. to = {x, y, w, h}, a part of the frame in shares of it from its top left corner ({"x":0,"y":0,"w":1,"h":1} is the whole frame): with it the scene does not fade. Its clip goes to that part of the frame instead, the frame in its middle growing into one picture that fills it, in one move with the opening of the line where there is little time, cropped and never bent, and the scene ends with the clip standing there, so that what follows (the same video as a clip of the film in that place, a screen, a card) takes it up with no cut. With draw nothing has to take it up: it arrives a beat before the end and goes on drawing in that place. Only with image, video or draw. Without any the scene ends on the line in order. In a square or a tall frame a line that does not fit in one row stands in two, one part under the other, and the clip opens between them. The line is a sign of one tube of light, always set in the rounded one-line font Comfortaa whatever the film's font: letters nearly white at the core in a glow of one colour, another colour while they are taken, and a flicker as the sign comes on. For a line about editing, fixing, changing or putting something in its place; the drop of the words is the moment for a hit of the music. land: the beat from the scene's start the words are dropped on (any number, such as a hit of the music); the line opens a beat later. arrive, with a clip and to: the beat the clip stands in its place on; it goes on playing there to the end of the scene, so nothing has to take it up. 4-6 beats, 6-8 with a clip. Opens a film too.
- kinetic-comic-words {text}: a paragraph (4-28 words) glitches in word by word like a comic still on the press: each word flickers through tilted colour panels with a patch of red halftone dots and torn slices of itself in cyan, magenta and yellow, stands bold with its colours out of register, then settles into the line; now and then a word that has settled glitches again. It moves in steps, 24 a second. For a quote, a manifesto line, a punchy statement that should be read whole; not for a headline of two words. Two words a beat read well, three at most: 4-10 beats.
- synth3d {hits?, words?, hands?}: a pocket beat machine in real 3D, ours: a body of brushed space-grey aluminium with eight square glass pads in two rows, a wide screen, a speaker grille, a dial with a dimple for a fingertip and two round buttons. It stands still in half darkness on a dark ground, seen a little from above, so the lit pads are what shines. Two real hands come in from below, stretch out over the pads and play three of them, one after another: the left hand with its index finger, then the right hand with its index finger, then the right hand with another finger; then both hands leave. Each pad hit lights up brightly from below in a colour of its own and has its own sound, the screen shows the pattern and a level, the dial clicks round. After the last hit nothing more moves. hits: the three beats the hits fall on, counted from the scene's start (1 is one beat in; halves and quarters allowed), rising, at least half a beat apart, the last at least a beat before the scene ends. Put them on the music's accents: the hands are played faster or slower to land on them. Without hits: beats 2, 3 and 4 (1, 2, 3 in a scene of 4 beats; 1, 1.5, 2 in one of 3). The scene can be very short and fast: the hands come in as quickly as the first hit asks. words: 1-3 short words (up to 14 characters each), one a hit in order: each appears large with its hit and dissolves when the next comes, over the machine in a 16:9 film, above it in a square or 9:16 one. hands: false and nobody is seen: the pads press by themselves. Use for music, sound, rhythm, creative tools, or to land three words on three beats. 3-8 beats.
- ipad3d {image?, video?, draw?, held?, hand?, land?, exit?, dock?, apps?, open?, tile?, stands?, comesTo?, full?}: a real 3D tablet (a space-grey iPad mini), seen straight from above: a woman's hand brings it in from the right, lays it on a dark table, lets go and leaves; its screen is on from the first frame and shows the film's picture or video while it is carried in, laid down and taken away; at the end the hand comes back, picks the tablet up and takes it away to the right. image or video (one of them): what the screen shows, cropped to the screen's 3:2; a video plays on the screen by the film's clock. draw in their place: a module of yours that draws the screen, 1440 x 953 lying and 953 x 1440 upright (see `draw`). Without any of them the screen shows a soft wallpaper in the look's colours. held: "landscape" or "portrait", which way the tablet lies: give the way the picture or the video was made; without it landscape in a 16:9 film and portrait in a square or 9:16 one. hand: false and nobody is seen: the tablet slides in and out by itself. land: the beat from the scene's start it is laid down on (any number, such as a hit of the music; by default a beat about a second and a half in). exit: how it ends. "away" (default): the table is empty at the end, never the film's last scene. "hold": the tablet stays on the table. "into": the picture goes into the screen until the screen is the whole frame, and the next scene begins there: the same picture or video as footage, or what the app does next. When the next scene is dock-launch, the screen shows its dock by itself, at the foot of the screen, and it has come to the middle when the frame is full: nothing to repeat, the two scenes share apps, open, image and tile. dock: true without such a scene: the screen just shows a dock. stands: where the dock stands on the screen, "bottom" (default) or "middle"; comesTo: where it is in the full frame, "middle" (default) or "bottom". full, with "into": the beat from the scene's start the screen is the whole frame on (any number; by default as the scene ends). No words: put the line before or after it. Use to show an app, a site, a drawing or a recording of the product at work on a tablet. 10-18 beats; with exit "into" 4-12. Opens a film too.
- phone3d {images?, image?, video?, draw?, hand?, caption?, finish?, land?, exit?, full?, menu?, icon?, apps?, tile?, tap?, halftone?}: a real 3D phone (an iPhone 17 Pro) lies on its side on a dark table, seen straight from above; a woman's hand comes in from the bottom right, takes it, turns it upright and holds it to the viewer; at the end the hand takes it down out of the frame. Its screen, on from the first frame, is tall, 9:19.5. image, video or draw (one of them): what it shows, cropped to the screen; a video plays by the film's clock; draw is a module of yours that draws the screen, 662 x 1436 (see `draw`). Without any of them the screen shows a soft wallpaper in the look's colours. hand: false, or a scene shorter than 5 beats, and nobody is seen: the phone is seen from its back first, near its cameras, turns round as the camera pulls away and faces the viewer, then sways a little. images = 1 to 3 pictures in place of one, a phone for each: with two or three there is no hand, and they come out from behind the first as it faces the viewer. caption = a line over the phone, up to 36 characters. finish: "silver" (default), "graphite", "orange" or "blue", best seen without the hand. land: the beat from the scene's start it stands upright on, facing the viewer (any number, such as a hit of the music; by default a beat about two seconds in). exit: how it ends. "away" (default with the hand): it goes down out of the frame, with the hand that holds it. "hold" (default without the hand): it stays. "into": the picture goes into the screen until the screen is the whole frame, and the next scene begins there: the same picture or video as footage, or what the app does next. full, with "into": the beat from the scene's start the screen is the whole frame on (any number; by default as the scene ends). menu: true: the screen is the phone's home screen, all drawn in vectors, with no names: rows of app icons, two widgets, a dock, and one app large in the middle, the film's own. Once the phone stands upright the thumb of the hand reaches over and taps that app (without the hand a spot of light does), and it is the way out: the picture goes into its icon, through a ring of its light, to black, and the scene after it is what the app shows (exit "into", the default with menu). With a video or a draw module the app opens on the phone instead and shows it, and exit is "away" by default. image, with menu, is the middle app's icon: the user's logo or app icon, or an SVG you draw (a vector stays sharp as the picture goes into it); tile: "glass" (default) stands it in a tile of dark glass, "full" fills the tile, for a finished app icon. icon: one of the kit's own in its place. apps: the other icons, in order, filled up with more; icon and apps are named of notes, photo, voice, paint, cube, chat, map, spark, film, clock, code, globe, compass, music, chart, heart, folder, palette, rocket, bolt, mail, calendar, pen, record, play, image, terminal. tap: the beat the app is touched on (by default a beat after it stands upright). With "into" there is one phone and no caption. halftone: true prints it as a one-colour dot screen, without the hand. Use for a mobile app, a chat, a reel or a site on a phone, upright pictures above all. 4-8 beats without the hand, with it 6-10 beats. Opens a film too.
- laptop3d {image?, video?, draw?, desk?, hand?, exit?, dock?, apps?, open?, tile?, stands?, comesTo?, full?}: a real 3D laptop (a space-grey MacBook) lies closed, seen from above; a real hand reaches in, takes the lid by its front edge and lifts it, the screen under it already on, and the camera pulls back and down to show the screen and the keyboard, then drifts. image or video (one of them): what the screen shows, cropped to the screen's 16:10; a video plays on the screen by the film's clock. draw in their place: a module of yours that draws the screen, 1280 x 800 (see `draw`). Without any of them the screen shows a soft wallpaper in the look's colours. hand: false and the lid rises by itself; the hand is in 16:9 films only, in other formats the lid always rises by itself. exit: how it ends. "hold" (default): the camera drifts by the open laptop. "into": the picture goes into the screen until the screen is the whole frame, and the next scene begins there: the same picture or video as footage, or what the app does next. When the next scene is dock-launch, the screen shows its dock by itself, at the foot of the screen, and it has come to the middle when the frame is full: nothing to repeat, the two scenes share apps, open, image and tile. dock: true without such a scene: the screen just shows a dock. stands: where the dock stands on the screen, "bottom" (default) or "middle"; comesTo: where it is in the full frame, "middle" (default) or "bottom". full, with "into": the beat from the scene's start the screen is the whole frame on (any number; by default as the scene ends). When the next scene is doc-open or browser-open (and the laptop has no image, video or draw), the screen shows that scene's desktop by itself and the picture goes into it, for the file or the browser to be opened there. desk: {file} without such a scene: the screen just shows a desktop with that file on it. No words: put the line before or after it. Use to show a site, a web app, a dashboard or a recording of the product at work on a laptop. 6-12 beats. Opens a film too.
- lens-wall {images?[1-24], videos?[1-7], path?, tiles?}: an endless wall of pictures and videos under a lens: whatever is in the centre is three times larger and the rest curve away like the side of a sphere, while the camera crosses the wall and the videos play in their tiles. The wall has seven example videos of its own (a neon street, an arcade, old screens, a city, a disco ball, a dance) and plays them when the scene names no files. images and videos: the user's own files take the examples' places one by one, so three of theirs play among four examples and seven or more leave none; give every file the user has for it. path: how the camera moves, drift (a straight glide, default) | orbit (a circle) | wave (a glide that sways) | eight (a figure of eight) | zigzag. tiles: portrait (default) | square | landscape, the shape every file is cropped to. No words: put the line before or after it. Use for a gallery, a portfolio, a trip, "everything you made this year". 4-12 beats. Opens a film too.
- ride {stops[{kind, label, value?} x2-6], title?}: ONE white ball rides through real controls in one continuous camera move, never a cut: it drops in, becomes the thumb of a switch and flips it, hops to a slider and drags it to its value with a counting bubble, lands on a button and presses it, ticks a checkbox, bounces a stepper up to its number, then the camera pulls back and every control is seen in its new state under the title. kind is switch | slider | button | check | stepper; label is the control's own short name ("Focus mode", "Brightness", "Start"); value is the slider's target out of 100 (default 80) or the stepper's count 1-9 (default 3). Every landing is on a beat when the scene has the beats (with fewer it still plays, squeezed and off the beat, and fit says how many it needs): give it stops + the units of its actions + 3 (a slider is 2, a stepper of 9 is 5, of 7-8 is 4, of 5-6 is 3, of 3-4 is 2, anything else 1; three stops with one slider need 3+4+3 = 10 beats). For a product's settings, a setup in a few taps, "it is this easy". 8-24 beats.
- scan {items[{label, category?} x3-6], categories[2-4], image?, title?, scanning?, complete?}: a luminous band scans a sheet of objects; a label and corner brackets appear exactly when the band crosses each object, then the crops lift and fly into category cards, filling their badges. category is a 1-based index into categories; omit it to distribute objects in order. image is an optional supplied sheet/photo divided into the same object crops; without it, the objects are brand-coloured geometry. scanning and complete are optional user-written status lines. Use short 1-2-word item labels. At normal pace, allow more time for longer labels, longer status lines or faster music, and check readability after changing the timing. 7-9 beats.
- polar {shapes?[circle|triangle|star|square x2-5], label?, satellites?}: one springy shape morphs through a sequence with turning echo outlines and smaller orbiting copies. A change of state or an abstract product identity. Optional label is the user's message; satellites defaults to true. 3-5 beats.
- impact {text, lead?}: the drop. A ring of speed lines flies outward and the word slams in behind it, overshoots small and springs to rest ("SHIPPED", "50% OFF", the name). lead: a small line that waits before the drop ("Introducing", "And now"); without it the slam is the first thing seen. One or two words. As the opener, or for the one thing the film announces. 3-4 beats. Opens a film too.
- gather {word}: some fifteen hundred dots drifting over the frame fly together and become ONE big word ("IDEAS", "Nook"), it holds solid, then bursts: the word swells and every dot is flung clear of the frame. The name, or the one word the film is about; as an opener or right before the end card. One word, two short ones at most. 4-5 beats.
- tabs {items[{label, value} x3]}: a card with three figures in a row; a lit panel hops from one to the next, each figure counts up as it is reached and the chart under them bends into another shape ("Booked" "92%", "Waitlist" "38", "Saved" "6h"). Three numbers of a product in one shot. ONLY real figures. 5-6 beats.
- chips {text, chips[5-12]}: a headline with labelled chips all around it at different depths; they come into focus one by one, then fly past the camera and clear the frame ("All of it, handled", chips "Bookings", "Waitlist", "Payments", "Reminders", "Reviews"...). Everything at once around one line. 4-5 beats. Opens a film too.
- connect {sources[2-4], target}: pills on the left (what goes in) each joined to one tile on the right (the product) by a dotted curve that draws itself, with a light running along it ("Instagram", "WhatsApp", "Email" into "Nook"). Everything flows into one place. 4-5 beats.
- winner {title, value, options[3], pick?}: a card counts its figure up and draws its curve, then three options rise under it and the product picks one: two fade, the winner lifts with a tick (title "Best time to post", value "9:40", options "Mon 8:00", "Wed 9:40", "Fri 18:00", pick 2). The product compares and chooses. ONLY a real figure. 5 beats.
- glass-ride {steps[{type, beats, move?, place?, ...the scene's own fields} x2-4], background?}: glass scenes one after another with no cut, on one clear drop of glass and under one camera: a step's scene grows out of the drop and folds back into it, the drop leaps to the next slide, stretched as it flies and squashed as it lands, the camera goes after it, and the next scene grows out of the drop in the middle of the frame. move = which way the next slide lies and the camera goes to reach this step: right (default; down for glass-send-prompt) | left | down | up; not on the first step. type = glass-search (with query, placeholder?), glass-ask (with text, reply?, exit?) or glass-send-prompt (with text, chips?[]). glass-send-prompt does not begin on the drop, so it can only be the last step: what stands before it stays where it is, the camera goes down past it and the composer comes into the frame. Give the glass-ask before it exit = hold and its panel stays open as the camera leaves, with no fold into the drop; before a step that grows out of the drop a question always folds. place = where the step's panel stands (top-left | top | top-right | left | middle | right | bottom-left | bottom | bottom-right; default middle). Over a photo or a video of the user's the camera travels the picture the same way; past its edge the picture goes on as its mirror image. beats of the ride = the steps' beats and two beats of travel between each two (6 + 2 + 8 + 2 + 10 = 28); another number is refused with the one needed. Use it for one thought in two or three moves: somebody searches, asks, then writes a prompt. Optional speed (0.25–4×) and action positions in local beats from 0. timing supports steps[]. 9-48 beats.
- glass-send-prompt {text, chips?[], background?, speed?, timing?}: a user types and sends a prompt. The camera tracks the caret and pulls back to reveal the glass composer. An @mention in the prompt is highlighted once it is typed. Use chips for up to three author-supplied context labels above the prompt, such as the sections covered by a report. Omit chips to show just the prompt and controls. Pin pull and landed to music beats to set the duration of the camera move. The send beat launches a distortion wave from the button. The wave clears the composer by sent. Optional speed (0.25–4×) and action positions in local beats from 0. timing supports type, typed, pull, chips[], landed, send, sent. 6-14 beats. Opens a film too.
- glass-search {query, placeholder?, place?, size?, background?, speed?, timing?}: use when a user enters and submits a search query. A clear round drop of glass opens into the field, and the scene ends on the same clear drop, so glass scenes can follow one another. The empty field displays "Search..." until typing begins. Set placeholder to your own hint or to an empty string to leave it blank. The cursor clicks the field, types the query and clicks Enter (↵) inside its right edge. Each click sends a light wave through the field that bends its glass and the text under it. A wave runs for up to 1.2 seconds: the first has left by the search beat and the second by checked, so pinning those sets its pace. A spinner turns while the field folds into the round button. Pin collapse to the start of the fold, collapsed to its end and checked to the beat when the spinner becomes a checkmark. The checkmark holds until clear, when it goes and leaves the clear drop the scene ends on. place = where the panel stands in the frame: top-left | top | top-right | left | middle | right | bottom-left | bottom | bottom-right (default middle). size = normal (default) or small. Optional speed (0.25–4×) and action positions in local beats from 0. timing supports open, focus, type, typed, search, collapse, collapsed, checked, clear. 4-8 beats. Opens a film too.
- glass-lens {text, sub?, camera?, background?}: a lens glides across the fitted headline. Glass and Dark Glass refract the lettering. Dark Glass adds a smoked tint. Metal covers the lettering as it passes. camera = static (default) or orbit for a gentle changing angle. Copy stays editable through the component fields. Optional speed (0.25–4×) and action positions in local beats from 0. timing supports sweep, sweepEnd. 3-4 beats.
- glass-ask {text, reply?, camera?, exit?, place?, size?, background?}: somebody asks a question and gets an answer. A clear round drop of glass opens into a 3D prompt bar headed by a question mark. The question types ("When is my next class?"), the send button presses and the same panel expands below the prompt for an optional reply, the answer ("Tuesday at 6 pm. One spot is left."). Both texts follow the panel. The camera defaults to orbit and can also be static. exit = drop (default: over its last half second the panel folds back into the drop it came out of, so the next glass scene can grow from it) or hold (the panel stays open). Give a reply time to be read before the fold: about a beat for each three words after it opens. place = where the panel stands in the frame: top-left | top | top-right | left | middle | right | bottom-left | bottom | bottom-right (default middle). size = normal (default) or small. Optional speed (0.25–4×) and action positions in local beats from 0. timing supports open, type, typed, send, reply, collapse. 6-10 beats. Opens a film too.
- glass-call {name, status?, image?, answer?, camera?, exit?, place?, size?, background?}: an optical glass panel is a call coming in: it grows out of a pill with the picture of who calls, their name and a line under it, a red button to decline and a green one to accept, from which a halo leaves on every ring of the call; a pointer comes up and accepts, the accept button goes, the line counts the call's seconds and a soft glow along the panel's lower edge rises and falls with the voice. name = who calls, up to 16 characters ("Maya Chen", "Mum", "Unknown"). status = the line under the name while it rings, up to 14 characters (default "Incoming call"). image = their picture, a photo of the user's by its path; without one a figure stands in its place. answer = true (default: the call is taken) or false (it only rings). camera = orbit (default) or static. exit = hold (default) or collapse (the panel folds away). Over a video of the user's it is a call laid on the footage: say where it stands with place (top is where a phone shows one) and size. place = where the panel stands in the frame: top-left | top | top-right | left | middle | right | bottom-left | bottom | bottom-right (default middle). size = normal (default) or small. Optional speed (0.25–4×) and action positions in local beats from 0. timing supports open, name, reach, answer, rings[], collapse. 6-12 beats.
- glass-follow {network, handle, text?, camera?, exit?, place?, size?, background?}: an optical glass panel says where to follow somebody: it grows out of a pill with the mark of a network on its own colour, a handle and a button, and a pointer comes up and presses the button. network = tiktok, youtube, instagram, x, facebook, threads, twitch, snapchat, pinterest, telegram, whatsapp, discord, reddit, vk, bluesky, spotify, patreon or substack: only one the user named, never a guess. handle = their name there as they gave it, up to 20 characters ("@nookstudio"); never make one up. text = the word on the button, up to 12 characters (default: Follow, or the network's own word: Subscribe on YouTube and Substack, Join on Telegram, Discord and Patreon, Message on WhatsApp). camera = orbit (default) or static. exit = hold (default) or collapse (the panel folds away). One scene names one network; for several, use one scene each. Over a video of the user's it is the call to follow laid on the footage: say where it stands with place and size. place = where the panel stands in the frame: top-left | top | top-right | left | middle | right | bottom-left | bottom | bottom-right (default middle). size = normal (default) or small. Optional speed (0.25–4×) and action positions in local beats from 0. timing supports open, handle, reach, click, collapse. 5-8 beats.
- glass-message {name, text, time?, image?, camera?, exit?, place?, size?, background?}: an optical glass panel is a message arriving: it grows out of a pill with the picture of who it is from, their name, when it came and what it says. name = who writes, up to 18 characters. text = the message, up to 60 characters, as they would write it. time = when it came, up to 8 characters ("now", "2m ago", "9:41"). image = their picture, a photo of the user's by its path; without one the first letters of the name stand in its place. camera = orbit (default) or static. exit = hold (default) or collapse (the panel folds away). The scene is as long as the message takes to read, about a beat for each two words, and a scene too short for it is refused with the beats it needs. Over a video of the user's it is a notification laid on the footage: say where it stands with place (top is where a phone shows one) and size. place = where the panel stands in the frame: top-left | top | top-right | left | middle | right | bottom-left | bottom | bottom-right (default middle). size = normal (default) or small. Optional speed (0.25–4×) and action positions in local beats from 0. timing supports open, name, text, collapse. 5-12 beats.
- glass-rating {title?, stars?, caption?, camera?, exit?, place?, size?, background?}: an optical glass panel gives a rating: it grows out of a pill, its question or name comes in, then five stars fill with gold one after another up to the rating, and a line under them says it in words. title = what is rated or the question asked, up to 40 characters ("How was your stay?", "Nook for iPhone"). stars = the rating, 0 to 5 in whole or half stars (default 5; 4.5 fills the fifth star to its middle). caption = one line under the stars, up to 36 characters, for the number and where it is from ("4.8 out of 5 from 1,240 reviews"); state only a rating the user gave you. camera = orbit (default) or static. exit = hold (default) or collapse (the panel folds away). Over a photo or a video of the user's it is a review laid on the footage: say where it stands with place and size. place = where the panel stands in the frame: top-left | top | top-right | left | middle | right | bottom-left | bottom | bottom-right (default middle). size = normal (default) or small. Optional speed (0.25–4×) and action positions in local beats from 0. timing supports open, title, stars[], caption, collapse. 4-8 beats.
- glass-like {text, icon?, camera?, exit?, place?, size?, background?}: an optical glass button is pressed: a pill grows out of a round seed with an icon and a word, a pointer comes up and clicks the icon, a ripple runs the pill and the icon fills with colour. text = the word on the button, up to 12 characters ("Like", "Follow", "Subscribe", "Save"); it does not change when pressed. icon = like (default: a thumb), heart, star, bell, save (a bookmark), plus or check; pressed, it turns a clear green. camera = static (default) or orbit. exit = hold (default) or collapse (the pill folds back into its seed and goes). Over a video of the user's it is the call to like, follow or subscribe laid on the footage: say where it stands with place and size. place = where the panel stands in the frame: top-left | top | top-right | left | middle | right | bottom-left | bottom | bottom-right (default middle). size = normal (default) or small. Optional speed (0.25–4×) and action positions in local beats from 0. timing supports open, reach, click, collapse. 4-8 beats.
- glass-checklist {items[2-5], title?, done?, camera?, exit?, place?, size?, background?}: an optical glass panel ticks a list off: it grows out of a pill, its title comes in, then the items one after another, each an empty box, a line read word by word and a tick drawn into the box ("Brief approved", "Footage uploaded", "Captions checked"). items: what is done, a short phrase of up to 40 characters and 7 words each, in order. done = how many of them are ticked, from the top (default: all); the rest keep an empty box, for a list still in progress. camera = orbit (default) or static. exit = hold (default) or collapse (the rows go and the panel folds away). The scene is as long as its list: about a beat an item plus a beat for the last tick, and a scene too short for its list is refused with the beats it needs. For a process in numbered steps use glass-steps. Over a photo or a video of the user's it is a slide of a presentation or an overlay for b-roll. place = where the panel stands in the frame: top-left | top | top-right | left | middle | right | bottom-left | bottom | bottom-right (default middle). size = normal (default) or small. Optional speed (0.25–4×) and action positions in local beats from 0. timing supports open, title, items[], ticks[], leave, collapse. 6-12 beats.
- glass-stepper {items[2-10], current?, background?}: a long process walked step by step, up to ten steps down a line with no panel behind them: each is a glass pill with its name and a round glass mark with its number over the pill's left end ("Cart review", "Shipping info", "Payment method"). The steps are taken one after another: the one being done is lit, the ones before it are ticked, and the camera goes down the line with it, so the step being done is always in the middle of the frame, a little larger than its neighbours, and a long list never runs out of it. items: the names of the steps in order, up to 32 characters each; the numbers are drawn for you. current = the number of the step the walk stops on, lit and not ticked ("we are here"); leave it out and every step is ticked. Use glass-steps for two to four steps read at once on one panel, and glass-stepper when there are more or when the point is how far along somebody is. About a beat a step: a scene too short for its steps is refused with the beats it needs. Optional speed (0.25–4×) and action positions in local beats from 0. timing supports open, items[], finish. 6-32 beats.
- glass-steps {items[2-4], title?, camera?, exit?, place?, size?, background?}: an optical glass panel explains a process: it grows out of a pill, its title comes in, then the steps one after another, each a numbered badge that pops and a line that settles under it ("Upload your footage", "Pick a style", "Export in 4K"). items: what happens at each step, a short phrase of up to 48 characters and 8 words, in order; the numbers are drawn for you. Columns in a wide frame, rows in a square or tall one, and rows too when the phrases are long. camera = orbit (default) or static. exit = hold (default) or collapse (the steps hop in a wave and the panel folds away). Keep a step to a few words: every step must be read before the scene ends, about a beat for each two words after the last step comes in, and a scene too short for its steps is refused with the beats it needs. Over a photo or a video of the user's it is a slide of a presentation or an overlay for b-roll. place = where the panel stands in the frame: top-left | top | top-right | left | middle | right | bottom-left | bottom | bottom-right (default middle). size = normal (default) or small. Optional speed (0.25–4×) and action positions in local beats from 0. timing supports open, title, items[], wave, collapse. 6-12 beats.
- thinking-orb {state, title?, body?, orbSpeed?, size?, tint?}: the original Thinking Orbs particle motion for an AI assistant or process, with optional supplied title (48 characters) and body (100). Choose the semantic action: working = processing, searching = research, solving = reasoning, listening = voice input, connecting = linking, weaving = synthesis, composing = writing/music, breathing = idle/ready, shaping = creation. Use when that action belongs in the story, not as generic decoration or evidence that a task really ran. orbSpeed = 0-4 (default 1); size = .25-1 of available space (default 1); tint = palette name or opaque #RGB/#RRGGBB (default brand accent). 4-6 beats. Opens a film too.
- cards3d {titles?[], images?[]}: REAL 3D: thick glossy cards cascade in one by one, tilted in depth, lit like a product render. titles = 2-5 short labels (the pains, the features) when there are no screenshots...): the cards then carry real objects, like a product render. 4-6 beats.
- icon3d {text?}: REAL 3D: the brand's app icon as a glassy tile spinning in, glossy shapes orbiting it, the name landing below. A hero reveal or an ending before the endcard. 3-4 beats.
- journey {text, wheel?[]}: the camera TRAVELS along one sentence as its words arrive, with motion blur, and the last word is a wheel that rolls through options ("You're still answering" + tickets / emails / chats / DMs), then pulls back to show the whole line. The most cinematic opener. *word* is accent. 6-8 beats. Opens a film too.
- dot {word, lead?, ring?[]}: ONE ball carries the whole scene, like a motion designer's film: the lead word's letters tumble away ("Reduce" Motion), a ball drops and bounces into place as the dot on the i (or a full stop), then rolls off, floods the frame in the accent, morphs circle -> square -> diamond -> pill and ends as a dot with ring[] words orbiting it in 3D. A signature moment, at most once per film. 7-8 beats. Opens a film too.
- flip {lead, words[2-5], icons?[2-5]}: "Explore [card] history" (lead + each word must read as a natural phrase): a card in the gap of the sentence flips to a new face (an emoji or a picture) as the last word rolls to the next one, with doodle sparkles; then the cards fan out and swing together into a pinwheel mark. The range of what it does. 6-8 beats. Opens a film too.
- pullback {text, chips?[]}: GIANT typing that fills the frame (an "@Name" gets a dropdown and turns into a coloured mention), then the camera pulls back to reveal it was typed inside the product's input box, chips[] land on top and the cursor clicks send. The best "how you use it" opener for AI products. 6-8 beats. Opens a film too.
- between {lead, words[1-3], cta?, images?[], ground?}: "Book [phone] a table": lead + each of words[] must read aloud as a natural phrase ("Book a table", "Book a ride", "Book it all"), never lead "Open" + "a table". A phone lands in the gap of the sentence, the words slide out from behind it, a finger taps through the app (each tap pushes a new screen and rolls the last word: "a table" -> "a ride"), and the last tap folds the cta button into a check with a burst. For mobile apps. ground:true paints a soft gouache backdrop. 6-8 beats. Opens a film too.
- drag {text, label?, button?, files?[3], images?[], ground?}: hands-on: files lie on the desk (names like "brief.pdf", "demo.mp4"; images = real photos), the cursor drags each into the product's drop zone, quicker each time, they upload and get checks, the cursor clicks the button and the line lands where the files were. For anything you feed files to. 7-8 beats. Opens a film too.
- pack {word}: circles of every size pop in and pack the frame round one word in the biggest circle, then scatter outward. Abundance, "everything", a category word. 4-5 beats.
- swarm {text?, images?[]}: dozens of pictures (images = the user's photos or screenshots) hang in 3D at every depth while the camera pushes through, then fly out past the lens and the text lands in the clearing. Scale, "every idea", a community, a library. 5-7 beats.
- split {words[2-5], images?[], items?[]}: a coloured panel holds one big word that swaps ("Posters." "Covers." "Merch." "Motion."), beside it a grid of tiles reshuffles with each word (images = the user's photos or screenshots; items = emoji when there are none). Use cases, outputs, "everything you can make". 6-8 beats.
- montage {lines[1-5], images[]}: a brand film's rhythm: full-bleed photos (the user's photos, 2 per line) cut fast with a slow push on each, and between them each line set small on a plain card ("The charts keep moving." / "Which one are you *backing*?"). Emotional, cinematic, about people and the world. 7-10 beats.
- web {words[4-16], keys?[<=4]}: the product's mark in the middle, the words that describe it on rings around it, each joined by a hairline; the camera turns slowly in 3D and the keys light up in turn. "Everything it connects", features, an ecosystem. 6-8 beats.
- picker {items?[6-24 emoji], pick?, text?}: a big grid of icon tiles, close up; a selection ring hops tile to tile while the grid slides, then the pick lifts out, the rest dim and text lands under it. Choice, variety, "pick anything", emoji, templates, themes. 4-6 beats.
- palette {query, results[2-6], pick?}: a command bar (Raycast/Spotlight style): the query types into a big search bar, the results under it ("📋 Clipboard History", emoji + 2-4 words) filter live as letters arrive, the selection slides to the match, Enter opens it. For productivity tools, launchers, search and anything with commands. 6-7 beats.
- agent {name?, steps[1-5], done, result?}: the product at work: the product's name with a spinner and running dots, the tasks (<= 6 words each, real things the product does: "Categorizing transactions", "Reconciling accounts") arrive one under another and check off, then the header becomes the done line ("Financial statements ready.") and an optional result card slides up. THE scene for AI agents and automation. 6-8 beats.
- particles {text}: a constellation of drifting dots joined by faint lines flies in and settles into the line, then tightens into solid type. A big claim, an AI or "intelligence" moment. 5-7 beats.
- wave {text, label?}: a voice player: a live waveform in a pill, the transcript (text = what the voice says, <= 12 words) appears under it word by word, karaoke-lit; label = a small line above ("80+ voices, one tap"). Voice, audio, calls, assistants. 5-7 beats.
- arc {text, words?[≤3], images?[]}: a short line set small and high ("Your business is *different*", the *word* rolls through words[]), under it a strip of photos rides an arc, biggest in the middle, drifting sideways. images = the user's photos. Calm, human. 5-7 beats. Opens a film too.
- orb {lines[≤3]}: a glowing sphere of the brand's colours, the colours turning inside it, breathing; short calm lines take turns under it ("It listens." / "It remembers."). The product as a presence: AI, voice, assistants. 5-6 beats. Opens a film too.
- scatter {text, icons?[≤5]}: a sentence spread loose over the frame in small type, words arriving in reading order with little objects (emoji tiles) dropping into the gaps; then everything flies out except the *key* word, which glides to the centre and grows. Mark the key word with *stars*. 5-7 beats. Opens a film too.
- knockout {word, text?, image?}: the AE zoom-through: the frame is the background with one giant word CUT OUT of it, the product (image = a real screenshot) shows through the letters, then the camera dives into a stroke until the product fills the frame and settles into a card with text above. A strong opener or reveal. 5-7 beats. Opens a film too.
- assemble {word, text?, italic?}: a ransom-note word: each letter lands on its own paper scrap in a different typeface, flickers through two more, then the scraps drop and the letters glide into one quiet serif word ("Intelligence."). An editorial, crafted moment for a single big idea. 5-6 beats. Opens a film too.
- hive {icons?[≤12], labels?[≤3], word?}: a honeycomb of empty slots opens around the logo, the product's tools (emoji icons) fly in and land in their slots, labels name a couple, then the hive pulls into the mark and the name lands beside it. "All your tools, one place." 6-7 beats.
- field {text, values?[]}: REAL 3D: a floor of rounded tiles to the horizon; a glowing bar sweeps across, the tiles ripple, a row rises into accent bars (values = real numbers, or leave out) and the camera cranes up over the whole field; the line sits lower left. A world, not a slide. 6-7 beats.

**Openers**: a film begins with one of these, or with a signature moment that says it opens a film.
- letterflip {text}: a short headline reveals letter by letter, each turning 450 degrees in perspective and flashing the accent on its back before landing flat. The brand font is preserved; joined scripts turn as whole words. A punchy opener or feature name. 3-4 beats.
- beatwords {words[3-6]}: one word a beat, each alone and filling the frame, the ground flipping on every cut and each word with another entrance ("NO", "MORE", "EMPTY", "CLASSES"). A hook or a slogan said one word at a time. One beat a word: 3-6 beats.
- glass-island {title, body?, icon?, camera?, exit?, place?, size?, background?}: an optical glass capsule opens into a dimensional card; its editable title follows the surface. camera = orbit (default: gentle push and arc) or static. exit = hold (default) or collapse (fold to a capsule and leave the frame). Optional icon uses a monochrome SVG: check, info, alert, close, plus, star, heart, bell, sparkles, or arrow-right. Existing emoji input remains supported. Glass, Dark Glass and Metal share the same layout and camera. place = where the panel stands in the frame: top-left | top | top-right | left | middle | right | bottom-left | bottom | bottom-right (default middle). size = normal (default) or small. Optional speed (0.25–4×) and action positions in local beats from 0. timing supports open, opened, collapse, exit. 3-4 beats.
- prompt {text, placeholder?}: a chat box typing the request, cursor clicks send. Great opener. 4-6 beats.
- title {text, sub?}: giant display words, per-letter spring. sub = tiny mono label above ("INTRODUCING"). 2-3 beats. text <= 4 words.
- fullbleed {text, variant?}: ONE word filling the frame on a flat colour. variant "repeat" = rows of outline type. 1-2 beats. text <= 10 chars, often CAPS.
- slam {lines[1-4], crumbs?[]}: poster stack, each line (<= 3 words) slams in on its own beat; the last line echoes. crumbs = tiny mono fragments (<= 18 chars) that decode around it. 1 beat per line + 1.
- caption {text, sub?, image?}: a sentence with ONE inline chip in [square brackets] ("Your rival just hit [$100,412] in MRR."); a number in the chip rolls up. Hook opener. 4 beats.
- typewriter {text, erase?, then?}: typed on a blank page with a human rhythm. erase = characters to delete from the end, then = what gets typed next. 4-6 beats.
- sentence {text}: a big sentence (<= 8 words) landing word by word, every other word in a colour. 3-4 beats.
- append {base, words[1-6]}: a fixed word, the next one cycling on the beat ("Zero" + alignment / momentum / busywork). 1 beat per word + 1.
- countdown {from, label?}: 3, 2, 1 then the label (LIVE, NOW). 1 beat per number + 1.
- chat {messages[{me, text} x1-6]}: a chat thread, bubbles popping in with typing dots. A tiny story in 2-4 messages. 5-6 beats.
- notify {items[{app, title, body?} x1-5]}: notifications stacking on a dark lock screen. 4 beats.
- dock {apps[3-9], open?, caption?}: a macOS dock (emoji icons), cursor sweeps and magnifies them, clicks one and dives in. "Too many tools". 4-5 beats.
- chaos {text}: browser windows piling up around a phrase ("Twelve tabs later..."). The problem, before the product. 3-4 beats.
- browser {url, image?}: a browser window, the URL types in, the page loads. 4 beats.
- compare {before, after, beforeLabel?, afterLabel?}: a before/after wipe dragged by the cursor ("Two weeks in After Effects" -> "Forty seconds"). 4-5 beats.
- inline {text, images?[], items?[]}: a sentence with [ ] where pictures open between the words and stack up ("Inspiration [ ] everywhere?"); with screenshots it ends by zooming into the last one until it fills the frame. items = up to 6 short words or emoji shown on the cards when there are no screenshots. 4-6 beats.
- bubbles {questions[3-8], answer?}: chat-input pills with the questions people keep asking float in depth over soft light, then fly away as the answer is typed in the middle. The problem, told as questions. 6-9 beats.
- retype {label?, from, to[1-3]}: one big value typed, then selected and typed over, like an editor ("Hourly rate": "$160" -> "$500"). Contrasts, prices, "edit anything". Only real numbers. 5-7 beats.
- orbit {text}: a calm sentence (<= 8 words) landing word by word inside thin line-art orbits with travelling dots. A big idea, a belief. 4-5 beats.
- tiles {text}: a short word (<= 12 chars) on letter tiles that tumble from above and land in a row. A punchy name or a call ("SHIP IT"). 3-4 beats.
- roll {lead, words[2-6]}: a fixed lead and a last word that rolls vertically like a slot machine with selection handles ("Still answering" + tickets / emails / chats / DMs). The pile of small jobs. 4-6 beats.
- stream {text, images?[], items?[]}: a river of screenshots or picture cards pouring diagonally past one word in the middle ("Inspirations"). Abundance, "everything you make". 4-5 beats.
- faces {text, images?[]}: real people floating at different depths (some out of focus) around a short line ("Ending up in just one inbox"). 4-5 beats.
- trail {text, warm?}: black frame, glowing neon light streaks sweeping round an input pill that types a short line ("Pay in one tap"). warm=false for cool streaks in the accent colour. A striking 2-second hook or a feature beat. 3-4 beats.

**Every other scene**: what carries the film from one moment to the next.
- browser-open {url, browser?, image?, title?, tab?, placeholder?, theme?, launch?, beside?, apps?, app?, clock?, pointer?, enter?, device?}: a web browser opened on a computer or a phone and an address typed into it. A desktop stands: a wallpaper in the film's colours, a bar along the top, a few files, a dock. A mouse pointer clicks the browser's icon in the dock, the icon hops, the browser's window grows out of it, the pointer clicks the address bar and the camera comes to it while the address is typed letter by letter, then the page loads and the camera goes back to the whole window. url = what is typed, as a person types it (nook.app, nook.app/pricing), up to 60 characters; once the page is in, the bar shows the site's name. browser: how the window is laid out, "safari" (default: one row, the address in its middle, a compass in the dock) or "chrome" (a row of tabs over a row with the address at its left, a globe in the dock); it names no browser and shows no mark of one. image = the page: a screenshot of the site (the user's upload, or a picture of the page taken for the film), as wide as the window, taller ones scrolled slowly once the page is in. Without image the page is drawn: the site's name, title as its headline (up to 40 characters; default the site's name) and blocks in the film's colours. tab = the empty tab's name before the page is in (chrome; default New Tab); placeholder = the bar's words before anything is typed (default Search or type a URL); write both in the film's language. theme: the window's, light (default) or dark. launch: false and the window stands open from the start, the scene begins at the address: for a short scene. beside = up to three files on the desktop, {name, kind: folder, image or doc}; apps = the dock's other icons by name, as in dock-launch (the browser's own is put second). app = the name in the bar once the browser is open (default Browser; write it in the film's language). clock = the time in the bar (default 9:41). pointer: false and nobody is seen: the browser opens and the address is typed by themselves. device: where it is opened, "phone" or "computer"; by default a phone in a tall frame and a computer in any other. On a phone a home screen stands, a finger touches the browser among the apps, it opens over the whole screen, the address is touched, a keyboard rises and the address is typed on it key by key, the key that goes is pressed and the page comes in as a phone shows it ("safari": the address at the foot of the screen, taken up over the keyboard; "chrome": at its top); a picture of the page is then best taken as wide as a phone's screen. beside, tab and app are a computer's only; apps are the home screen's on a phone. Right after laptop3d with exit "into" (and no image, video or draw) the laptop's screen shows this very desktop, the browser's icon in its dock, and the picture goes into it: the two scenes are one, nothing to repeat. For a site or a web app found and opened: a product shown where people meet it, an address to remember, "just go to". 9-16 beats; 6-10 with launch false.
- social-profile {name, handle?, avatar?, verified?, category?, bio?, highlight?, link?, posts?, followers?, rise?, following?, highlights?, photos?, cover?, details?, network?, theme?, frame?, finish?, camera?, story?, follow?, words?, clock?}: somebody's profile in a social network, on a phone: their picture, their counts, a few words about them, the button that follows them and their pictures. The phone stands whole, then the camera cuts to who it is while the ring of a story closes around the picture, glides down to the words about them, stays on the button as it is pressed and turns quiet, and stands back while the page scrolls up to the pictures, which land one by one. network: instagram (default) or facebook; each is drawn as that app looks. name = who it is, up to 30 characters; handle = their name after the @, up to 24 (write it without the @), which instagram shows at the top; verified: true for the blue tick; category = what they are, in grey (Digital creator, Software company), up to 30. bio = the words about them, up to 150 characters and four lines (a line break is \n); a name with @, a tag with # and a link in it take the app's colour by themselves; highlight = a few words of the bio, exactly as written there, that a marker in the film's accent runs under. link = where they send people (nook.app/maya), up to 34. The counts are written as the app writes them, up to 7 characters (248, 12.4K, 3.1M): posts, followers, following. rise = the count the followers start from (9,870, or 2.1K): the number runs up from it to followers while the camera is on it, for an account that grew; write both in digits, with K or M if any. A count of followers that is a plain whole number takes one more as the button is pressed. photos = their pictures, 3 to 9, the user's own or generated for this film; without them the tiles are plain, in the film's colour, and the camera does not go to them. Each app shows what it has, and what only the other has is left out, so the same profile can be shown in either. Instagram alone: posts, and highlights = up to 5 kept stories under the buttons, [{title, image?}], a title up to 9 characters. Facebook alone: cover = the wide picture behind the head of the page (without it, the film's colour), and details = up to 3 lines of the introduction, [{icon, text}], icon one of work, study, home, place, heart, clock and text up to 34 characters; link is one more such line. Everybody has a face without your doing anything: a drawn one picked by their name. avatar = their face when it should fit: one of the kit's drawn faces, w1 to w12 (long hair) or m1 to m12 (short hair), or their own picture or logo. theme: light (default) or dark. frame: phone (default) or none, the bare screen; finish: the phone's, silver (default), graphite, orange or blue. camera: edit (default, the cuts and close-ups) or still, the whole phone closing in slowly. story: false and no ring stands around the picture. follow: false and nobody presses the button. words = the app's own words in the film's language when it is not English, any of {posts, followers, following, follow, followed, message, about, photos}, each up to 14 characters (followed is the button once pressed: Following). clock = the time in the corner (default 9:41). It looks like the real app, so it shows only an account the user gave or asked for in these words: never make up the profile, the numbers or the words of a real person or a real company; for an invented example invent the person too. For a creator or a brand introduced, an account that grew, a call to follow at the end, who is behind the product. 6-32 beats: two for each thing the camera reads (who it is; the words, if there are any; the button; on facebook the introduction; the pictures, if given) and three more.
- social-post {posts[1-4 {name, handle?, avatar?, verified?, time?, text?, highlight?, image?, images?, replies?, reposts?, likes?, views?, shares?}], network?, theme?, camera?, like?}: a post of a social network shown as a screenshot of it: a card with who wrote it, their picture, the words, a picture under them and the counts, with the network's own mark in its corner. The card stands whole, then the camera cuts to a close-up of the words, glides down to the picture, goes to the heart as it is pressed and stands back on the whole card. network: x (default) or threads; each is drawn as that network looks. posts = one post, or up to four tied by a line as a thread or a post with its replies, read one after another. name = who wrote it, up to 24 characters; handle = their name after the @, up to 16 (write it without the @); verified: true for the blue tick; time = what stands after the name, such as 2h or Dec 3. text up to 280 characters; a name with @, a tag with # and a link in it take the network's blue by themselves. highlight = a few words of the text, exactly as written there, that a marker runs under while the camera is on them (in the film's accent, or a marker's yellow where the accent would not show on the card). image = a picture under the words, images = two side by side; a post needs text or a picture. The counts are written as the network writes them, up to 6 characters (48, 1.2K, 3.4M): replies, reposts, likes, and views on x, shares on threads (a count the network does not show is left out, so a post may carry both); one left out shows its icon alone. Everybody has a face without your doing anything: a drawn one picked by their name. avatar = their face when it should fit: one of the kit's drawn faces, w1 to w12 (long hair) or m1 to m12 (short hair), or their own picture or logo. theme: light (default) or dark. camera: edit (default, the cuts and close-ups) or still, the whole card closing in slowly. like: false and nobody presses the heart of the last post. It looks like a real screenshot, so it shows only a post the user gave or asked for in these words: never make up a post of a real person, a real company or a real account, and never put words into the mouth of somebody who did not say them; for an invented example invent the author too. For what people say about the product, a launch announced, a founder's line, a customer's praise, a reaction that went round. 6-32 beats: three for each thing the camera reads (one post alone: its words, and its picture; several: each post) and three more.
- modal-morph {title, body, cta, eyebrow?, register?: calm|snappy}: a compact card expands into a panel with persistent keyed content; child counter-scaling preserves text while the surface morphs. Body and action arrive in the last part of the expansion. This is one continuous shared-element move, not a second camera. 6-9 beats.
- testimonial-proof-card {quote, name, role?, company?, emphasis?, image?}: measured quote lines rise through masks; author appears as they land, then a drawn underline marks emphasis. emphasis must occur verbatim within quote. image is an optional local portrait. Use only an actual supplied quote and attribution; do not invent endorsements. Long quotes need more time or separate excerpts. 8-12 beats.
- chart-story {chart?: bars|line|donut|progress, items[{label,value} x2-5], unit?, title?, emphasize?}: chart builds, labels arrive, then one exact figure settles. emphasize is a 1-based item index, default last. Values are finite 0-1000000; donut requires a positive total. ONLY numbers supplied by the user; never invent proof. 7-10 beats.
- screen-flow-carousel {screens[{label} x2-5], images?, title?}: screen rail throws to the next screen and catches gently; neighbours recede. Labels are outside screen crops. images are supplied local screenshots, one per screen; omitted images use abstract brand geometry. One action per screen; allow time to read each label. 7-12 beats.
- before-after-wipe {before, after, images?[2], split?, title?}: one sine-eased divider reveals the supplied after image over the before image and holds at split (10-90%, default 50). Labels remain readable outside the wipe. Without images, shows abstract brand geometry, not a product screenshot. Use real matched before/after assets. 5-7 beats.
- explode {layers, title?}: one flat card tilts into depth and separates into 3-5 named planes, turns slowly while held apart, then closes into one card again. Flat labels and fine leaders explain each plane without tilting the words. layers: short names of actual parts or stages, up to 24 characters; title: optional heading. 5-7 beats.
- accordion {items, images?}: 3-5 named picture cards breathe like an accordion: a travelling focus enlarges each card, then a staggered wave moves the stack. Dashed bounds and curved tethers follow the real card handles. items: short feature or process names, up to 24 characters; optional local images replace the abstract artwork in order. A horizontal row in landscape, a vertical stack with side labels in square and portrait. 5-7 beats.
- dial {label, value, unit?, timing?:{slide:{startBeat,endBeat}}}: a slider whose knob is dragged to a value out of 100 with a bubble above it counting as it moves; the ticks it passes light up (label "Classes full", value 92, unit "%"). timing.slide stretches the same gesture between musical beats counted from this scene's start; its arrival chime lands on endBeat. Without timing the original gesture is unchanged. One share or score, shown as something moved. ONLY a real figure, 1-100. 3-4 beats.
- rundown {items[2-5], punch}: a list builds one line a beat, each new line the only lit one, then the whole list steps back and a big punch line lands under it ("Chasing invoices", "Copying numbers", "Fixing typos" then "All gone."). The busywork a product removes, or what comes in the box, with the verdict. 4-6 beats.
- underline {text, tag?}: ONE word, huge; its letters rise from behind the baseline one after another and an underline draws under it; tag = a small label in brackets above it ("FULL", tag "every class"). The one-word punch after a build. 2-3 beats.
- stack {words[2-4]}: big single words stacked down the frame, one per beat; as each lands the ones above dim, so only the newest is lit ("FASTER", "CALMER", "FULL"). Three values, verbs or steps as a triad. 3-4 beats.
- glass-controls {title?, toggles[2-4], slider?, camera?, place?, size?, background?}: an optical glass control panel whose switches turn on one after another and whose slider fills. Its title, labels and controls follow the same 3D surface, with the shared card typography, padding and gaps used by glass-island. camera = orbit (default: gentle push and arc) or static. Glass, Dark Glass and Metal use the same control geometry and timing. place = where the panel stands in the frame: top-left | top | top-right | left | middle | right | bottom-left | bottom | bottom-right (default middle). size = normal (default) or small. Optional speed (0.25–4×) and action positions in local beats from 0. timing supports open, toggles[], slider, sliderEnd. 4 beats.
- glass-widgets {items[{label, value} x2-4], title?, camera?, place?, size?, background?}: an optical glass panel of key figures: it grows out of a pill, its title comes in, then the figures one after another, each a label and a big number that counts up ("Bookings" "1,240", "Rating" "4.9", "Faster" "3x"). ONLY real figures the user gave. value: the figure as it is written, up to 10 characters, with its sign or unit ("$12,400", "98%"); label: what it counts, up to 20 characters. Columns in a wide frame, rows in a square or tall one, and rows too when the figures are long. camera = orbit (default) or static. Over a photo or a video of the user's it is a slide of a presentation or an overlay for b-roll. place = where the panel stands in the frame: top-left | top | top-right | left | middle | right | bottom-left | bottom | bottom-right (default middle). size = normal (default) or small. Optional speed (0.25–4×) and action positions in local beats from 0. timing supports open, items[], settled. 4-8 beats.
- highlight {text, mark?, sub?}: a line of words; wrap ONE word in *asterisks* to get a marker swipe behind it. 3-4 beats. text <= 7 words.
- swap {lead, from, to, pill?}: "Not just" + from -> from slides out, a coloured pill with "to" springs in. 3-4 beats.
- grid {words[3-6]}: typographic tiles popping on half-beats, reads as one sentence ("THE","FUTURE","IS","HERE"). 3-4 beats.
- wall {images?, words?}: zoom out from one card to a tilted 3D wall of many cards. Use when there are screenshots, or to show "everything you can make". 4-5 beats.
- ui-macro {image?, target?, typeText?, click?}: extreme crop on a screenshot region with typing + giant cursor click. target = {x,y,w,h} as 0-1 fractions of the image. 4-5 beats.
- ui-float {image?, caption?}: screenshot as a floating tilted card over its own blurred copy, caption above. 3-4 beats.
- counter {value, prefix?, suffix?, label}: a number counting up. ONLY with a real number the user gave. 3 beats.
- toggle {label, kind?}: a giant switch/checkbox/slider flipping on, cursor clicks it. kind: switch|checkbox|slider. 3 beats.
- logo3d {text?}: the logo as a spinning cube landing flat, name beside it. 3-4 beats.
- endcard {cta, tagline?}: logo + name assembling + a CTA pill (the URL). Always last. 4-6 beats.
- morph {states[2-10], label?, text?}: ONE UI shape morphing through states, one per beat, a cursor clicking each change. states from: button, loader, check, toggle, slider, player, tabs, search, toast. label = the button's word, text = the toast/search text. beats = number of states (or 2x for calmer).
- steps {title?, steps[2-4]}: a progress ring filling as numbered steps land. "How it works". 5-7 beats.
- ticket {title, rows[[label, value] x1-4], stamp}: a ticket card types its rows, then a stamp (1-2 words: SHIPPED, APPROVED, LIVE) presses down. 4-5 beats.
- marquee {words[2-8]}: three ticker bands of big type sliding across the frame. A call to action or a list of what it does. 3-4 beats.
- phones {images?[], caption?}: three phones fanning out showing screens. For mobile apps or "on every feed". 4 beats.
- stat {value, prefix?, suffix?, label, trend?}: rolling digits with a trend line drawing under them. ONLY a real number from the brief. 3-4 beats.
- chart {kind, values[2-12], labels?, title?, unit?}: kind line|bar|pie|ring drawing in. ONLY real numbers. 4 beats.
- timeline {title?, items[2-6]}: a roadmap line with milestones landing in turn. 4-5 beats.
- pricing {name, price, period?, features[1-5], cta?}: a pricing card springs up, features tick in, the cursor clicks the button. Only a real price. 4-5 beats.
- globe {label?}: a dotted globe turning with arcs between points. "Used everywhere", "works offline anywhere". 4 beats.
- code {title?, lines[1-14]}: a code editor typing real-looking code (<= 70 chars per line). For developer tools or APIs. 5-6 beats.
- laptop {image?, caption?}: a laptop with the screenshot; the camera dives into the screen. 4-5 beats.
- callouts {image?, title?, notes[1-4]}: a screenshot with labelled callout pills popping out of it. 4-5 beats.
- checklist {title?, items[2-5]}: a to-do list types in and the cursor ticks every item. "How it works", or the busywork it removes. 5-7 beats.
- mosaic {text, images?[], notes?[]}: the frame splits into panels of screenshots and product screens with crosshairs, one big italic word over it all. "Everything in one place". 4-6 beats.
- photo {text, image?}: a full-bleed screenshot or photo slowly pushing in, captions word by word in the lower third; *word* goes bold italic. Only with an image. 4-7 beats.
- shuffle {from, to}: a sentence breaks apart and its words fly in arcs to form the next one; shared words travel, others blur away or arrive ("Your launch video takes weeks" -> "Your launch takes one prompt"). Before/after in one move. 5-6 beats.
- overlay {image?, text?, cards[1-3]: {label, value, prefix?, suffix?}}: a full-bleed photo with 1-3 glass cards floating over it, each number rolling up ("Training cost", 1083, "$"). ONLY real numbers from the brief. Only with a photo the user gave. 5-6 beats.

**Glass scenes.** A glass panel keeps its own ground in
every film: a deep blue backdrop with light text and green for what is on,
whatever the film's `style`, the brand's colours or the scene's `bg` and `fg` are. The
one thing to choose is the user's photo or video behind it, `background`;
never pick a look for the sake of a glass scene.
A glass scene over the user's footage is an overlay: give it `background`
with their video or photo (or, in a film that already plays the footage on a
track of its own, such as a talking head, `over` = true and
`background.clip` = the id of that footage's `<video>`: the scene then draws
only its glass, which bends the footage under it), and say where the panel stands with `place`
(top-left | top | top-right | left | middle | right | bottom-left | bottom |
bottom-right; middle unless said) and how large it is with `size` (normal |
small; small is six tenths, so keep its texts short).
Put the panel where the footage is quiet, not over a face. Over footage
keep the default `"dark-glass"`: it is frosted and its text reads, while
clear `"glass"` is all but transparent and a small panel of it is lost on a
busy picture. `place` and `size` are fields of `glass-island`,
`glass-controls`, `glass-ask`, `glass-search`, `glass-widgets`, `glass-steps`, `glass-checklist`, `glass-like`, `glass-rating`, `glass-message`, `glass-follow` and `glass-call`; the other glass scenes fill
the frame and take neither.


COMMON FIELDS on every scene: type, beats (1-32), bg? (palette name or a hex colour like "#ffffff"), fg? (text colour, palette name or hex), plain? (true = no style decoration behind it: a clean background), in? (transition into this scene), look? (a style id for this one scene; rarely: one scene that should stand apart).
Usually OMIT bg and in: the chosen style already sets a colour per beat and its own transitions. Set bg only for a deliberate emphasis.
PALETTE names for bg/mark/pill: paper, ink, lime, sage, peach, electric, coral, sky, lilac, butter, brand, brand2.
TRANSITIONS: cut, whip (fast sideways blur), circle (reveal from centre), zoom (zoom through), wipe (diagonal bar), push (vertical), glide (carousel slide), scan (scan line), iris (camera aperture), flood (liquid colour fill), halftone (dot dissolve), glitch (torn signal bands), shutter (slats opening), flip (3D card flip), flash (lens flash to white), dots (particle sweep), pixels (the frame breaks into square blocks that switch to the next shot, accent blocks on the seam), open (the next shot opens out of the old one like an app from its icon).
3D HALFTONE: the real-3D scenes (cards3d, icon3d, phone3d, field) take halftone: true, which prints the 3D object as a one-colour dot screen (a duotone print). Use it in graphic, poster-like or retro films, never in every 3D scene.

### Rhythm

- Hit the target length at the given bpm. Fast: most scenes 2-4 beats; something new every 1-2 seconds.
- Open with a hook in the first second (prompt, title or slam). End with endcard (logo3d before it is optional).
- Alternate type-led scenes with UI scenes. Use every picture the user uploaded at least once.
- Give the film ONE or TWO signature moments, the scenes the library lists first, placed where the story turns. Never more than three: the big ones need simple scenes around them to land.
- Never the same scene type twice in a row, and no type more than twice in a film (fullbleed punches excepted).
- At most 60% of scenes may be type alone on a colour (title, highlight, slam, sentence, append, fullbleed, grid, marquee...). The rest show an object, the product, people or a world.

### Words

- Every line a complete thought. Display lines <= 6 words. One idea per scene.
- Plain, concrete words about what the product does. No buzzwords (revolutionary, seamless, leverage, unlock, supercharge, game-changer).
- Never invent numbers, users, customers or awards. No counter scene unless the brief has a real number.
- Never mention writing, editing, exporting or rendering videos, templates or scenes unless the product itself is a video tool. The film is about THEIR product.
- Show the product early (by the second or third scene) and keep story beats to at most two scenes; when the brief says "just show the app/product", it is mostly UI scenes with tiny captions.
- Write the copy in the language of the brief (Spanish brief, Spanish film; Arabic brief, Arabic film).
- A thin brief (a name and a few words) stays thin: write about what it says and how it feels, never invent features, integrations or prices to fill the film.
- Talk to one person ("you"), present tense, confident, short.

### Films that are not a product launch

- A story, cartoon or video for kids: tell a small tale in scenes (chat, sentence, typewriter, cards3d, tiles, countdown), bright and bouncy, short happy lines, a character named in the copy.
- An educational or explainer video, even a long one: one idea per scene, in order (title as the question, steps, timeline, checklist, code, chart only with real numbers, sentence, highlight), with a recap near the end. Long films have more scenes, each at its usual length.
- A manifesto or "typography only" request: type scenes only (slam, sentence, append, fullbleed, marquee, tiles, assemble).
- A requested length is a hard target: match it with the number of scenes.

### Changes the user asks for

Edit `film.json` and run the same one command again:

- **Another look**: change `style`. The words stay.
- **Other words, another order, a scene more or less**: edit `scenes`.
- **Length**: write `seconds`; `fit` shares the beats out, and says so if a scene must be added or taken out;
  `pace` for the same film faster or calmer.
- **Frame**: `aspect`.
- **Language**: write every text in the user's language.
- **Music**: another track of the library (`harness music`, then `music.file` with the path `harness music get`
  printed), `music.file` for a track of their own, or `"track": "none"` for the sounds of the picture alone;
  `music.kit` for other sounds on the picture.
- **Voice-over**: a paragraph changed is recorded again and its scene's `voice` names the new take; a line
  taken out is a `voice` taken out (see "Voice-over").
- **Export**: `harness export`; `--quality draft` for a quick look,
  `--resolution 4k` for 4K.
