# Scoffee walkthrough: plan and handover

Last updated 5 Nov 2026, branch `version_3`. This is the single source of truth for the rebuild. Read it first when you pick the project up on another machine or in a new Claude Code session.

The original brief and reference-image guide are in [resources/reference/brief.md](resources/reference/brief.md). The old one-page site is preserved at the git tag `v3-brochure`. [README.md](README.md) still describes that old site and needs rewriting (section 13).

**What changed on 26 Oct:** the owner rewrote the flow (section 1). The walk-in is now **one continuous shot** with no photo crossfades: the door opens with a bell, and the camera turns right straight to the cabinet. The café overview is no longer part of the walk-in; it becomes a separate view reached by a button. The product scene splits the scone into three layers in 3D, with floating ingredients, and the visitor can turn it. Sections 1, 2, 6, 8 to 11 are rewritten for this.

**What changed on 5 Nov:** the owner wants a site people can simply browse. `/` is now a scrolling home page (`resources/views/home.blade.php`, motion in `src/home.ts`, styles in `src/styles/home.css`): a hero, a pinned story of a Classic scone (Gather → Mix → Shape → Bake, giant word behind the scone, scrubbed by scroll), the flavours (each tints the section in its `accent` colour from `src/data/flavours.json`), ordering with a Checkout button, and a "Step inside" section at the bottom. The walkthrough is unchanged but moved to `/visit` (and `/visit/flavours/{id}`). Reference videos are in `resources/source/references/`. Still no prices. Checkout opens Instagram until the receipt-style checkout is built. Heavy motion assets tell the making of one Classic and never depend on the flavour; a new flavour needs only its JSON entry and one photo. The story's videos are in section 10.9.

**How to use this plan:**

- Section 2: where things stand.
- Section 3: the step-by-step order, and who does what (owner or Claude), including what can happen at the same time.
- Section 10: the asset production guide, with the platforms, the images to upload and the prompts to paste.
- Section 11: what to hand over to Claude, and where to put it.

---

## 1. What we're building

A cinematic, interactive website for **scoffee**, a homemade artisan scone bakery. It feels like a visit to the café, never a scrolling page.

1. **Outside the door.** The storefront is alive: leaves and flowers move in the breeze (a looping video, like the old `public/videos/hero.mp4`). Moving the mouse gives a subtle response (slight parallax and warmer light). After a moment the door starts to pulse, so the visitor knows to click it.
2. **The door.** On click, a fast, montage-like push towards the door (speed ramp: quick start, easing out). The door swings open, the brass bell above it swings, and a bell rings. The door opens onto exactly the view of `public/images/walk_in.png`.
3. **One take to the cabinet.** No cut and no separate clips visible: from the doorway the camera turns right towards the pastry cabinet and slowly pushes in. The last frame is exactly the cabinet still, `resources/source/images/cabinet_v3.png`.
4. **The cabinet.** One scone at a time pulses, chosen at random and changing every few seconds, so the visitor sees that the scones can be clicked. A button in the top-left corner goes to the café overview: a 360° photo of the café that the visitor can look around in (`public/experience/stills/overview-pano.jpg`). Later, the overview may let the visitor click other parts of the café or move to other spots in it; that is not part of this plan.
5. **The scone.** The visitor clicks a scone. The camera focuses on it and slowly enlarges it while the cabinet blurs, then moves it to the left. As it grows, the scone breaks open into two halves along its own split line (the owner's choice on 2 Nov; it was three layers before), its ingredients float around it in 3D with a gentle idle motion, and the visitor can drag (or swipe, or use the arrow keys) to turn it. The flavour card with the description appears on the right. The visitor can switch flavours without replaying the walk-in, and can always get back to the cabinet.

Brief rules that always apply: no prices, no Chinese text on the site, no add-to-cart, no unrelated icons on the card. Never invent ingredients or nutritional claims. Keep the café renders, cabinet and brand unchanged. Use labelled placeholders for anything missing. All timings come from one config file (`src/config/timings.ts`).

## 2. Status at a glance

| Milestone | Status |
| --- | --- |
| M0 Sign-off | Done (25 Oct; flow revised 26 Oct, section 1). |
| M1 Shell and state machine | **Done**, committed as `af19c1d`. |
| M2 New flow, code only | **Done, not committed yet** (section 8). The owner's first takes already play in it. |
| M3 Video and sound | **Done with first takes, not committed yet** (section 9). Open: a 1080p clip B and a watermark-free clip A from the owner, then a check on real iOS and Android phones. |
| Café overview, 360° view | **Done, not committed yet** (2 Nov, section 8 item 6). Open: a check on real iOS and Android phones. |
| M4 Earl Grey 3D (gate) | **3D scone in the site, not committed yet** (2 Nov, section 9): opening Earl Grey shows `public/experience/models/earl-grey.glb`, which breaks open into two halves, with stand-in shapes for its ingredients floating round it, and turns under the visitor's hand. Open: the ingredients' real models, tuning against the reference, the owner's review on real devices. |
| M5 Other seven flavours | **Classic in the site, not committed yet** (12 Nov): `classic.glb` from Hyper3D Rodin Gen-2.5. Images A and B are ready for the other six (`resources/source/3d/<flavour>/`); their Rodin models wait on the owner's look at the Classic. |
| M6 Testing | Not started. |
| M7 Deploy | Not started. Host still to be named. |

Checked 26 Oct 2026:

| Command | Result |
| --- | --- |
| `npx tsc --noEmit` | passes |
| `npx vitest run` | 4 files, 307 tests passed |
| `php artisan test --compact` | 11 tests, 40 assertions passed |
| `npm run build` | passes; JavaScript before the door responds is 108 KB gzipped |

Checked 29 Oct 2026 in headless Chrome against `https://scoffee.test` (desktop 1440 × 900, phone 390 × 844, reduced motion): the loop, hover, door, one-take walk-in, cabinet pulse, overview and back (button, Escape, the browser's Back) and opening a scone all work, with no console errors. Door click to cabinet takes 11.2 s with the current clips (A is 5 s, B is 6 s).

Checked 2 Nov 2026: `npx tsc --noEmit` passes; `npx vitest run` 5 files, 324 tests passed; `npm run build` passes, with 112 KB of JavaScript gzipped before the door responds and 130 KB for the 360° view's own chunk (three.js). In headless Chrome (desktop 1440 × 900, phone 390 × 844 with touch, WebGL off, reduced motion): into the overview and back (button and Escape), drag, flick, arrow keys, wheel, swipe, pinch, the look-up limit, the doorway fallback without WebGL, and asking for the overview before the photo has loaded all work, with no console errors.

Checked 3 Nov 2026 (the cabinet morph): `npx tsc --noEmit` passes; `npx vitest run` 7 files, 385 tests passed; `npm run build` passes. In headless Chrome (desktop 1440 × 900, phone 390 × 844 with touch), recording every frame: into the overview, back with the button, into it again, and back by clicking Earl Grey in the photo. Brightness changes smoothly through every move, with no dark frame; the clicked scone pulses and has focus at the cabinet; the cursor turns to a pointer over the cabinet; no console errors.

**This Mac:** `.env` now uses `SESSION_DRIVER=file` and `CACHE_STORE=file`, so the site runs without MySQL. A leftover `public/hot` (from a dev server stopped uncleanly) breaks the page: delete it, or run `npm run dev`. `ffmpeg` 9.0 is installed with Homebrew at `/opt/homebrew/bin` (29 Oct).

## 3. Step-by-step order

Two lanes run side by side: the **owner** makes the assets on the AI platforms, while **Claude** builds the code. Each Claude step lists what it needs before it can finish.

| Step | Who | What | Needs first | Unblocks |
| --- | --- | --- | --- | --- |
| 1 | Owner | Fix the local site (section 2, "This Mac"), and commit M1 (ask Claude). | nothing | everything |
| 2 | Claude | **M2: the new flow in code**, using the stills as stand-ins: one-take walk-in states, cabinet scone pulse, overview button and view, exterior hover, bell playback ready for a sound file. | step 1 | step 6 |
| 3 | Owner | **Exterior master and loop video** (10.1, 10.2). | nothing | step 6 |
| 4 | Owner | **Door clip and cabinet clip** (10.3, 10.4). Try several platforms and prompts; keep the best take of each. Optional: overview clip (10.5). | step 3's master image | step 6 |
| 5 | Owner | **Bell sound** (10.7). | nothing | step 6 |
| 6 | Claude | **M3: video and sound.** Install ffmpeg (with OK), compress, join the door and cabinet clips into one take, apply the speed ramp, extract the handoff frames, wire them in, fall back to stills if playback fails. | steps 2 to 5 | owner review |
| 7 | Owner | **Earl Grey 3D scone** (10.6): photograph or scan a real one broken in two, or try AI image-to-3D. Can start any time. | nothing | step 9 |
| 8 | Claude | **M4 groundwork on a placeholder:** React Three Fiber scene, the explode into two halves, floating ingredient placeholders, drag to turn, the card layout, the photo-to-3D handoff. Can start after step 2, without the real model. | step 2 | step 9 |
| 9 | Claude | **M4 with the real Earl Grey:** compress the model, fit it to the reference composition, lighting, the static fallback. Owner approves on desktop, tablet and phone. **Gate: no other flavour starts before this.** | steps 7, 8 | step 10 |
| 10 | Owner, then Claude | **M5: the other seven scones** and any extra ingredients (10.6, 10.8), then Claude wires each in. | step 9 approved | step 11 |
| 11 | Claude | **M6 testing, M7 deploy.** | step 10 | launch |

**What to do first:** steps 1 and 3 today. The exterior master and loop are the base of every later clip, and the loop is the first thing visitors see. Start step 7 early too, because buying, cutting and photographing a real scone takes time.

**What Claude can do while the owner works:** steps 2 and 8 need no assets. Claude does not need to wait for videos or models to build the code around them; each asset then drops into a slot that already works with a labelled stand-in.

**Decisions the owner still owes** (Claude uses the default until told otherwise):

| Decision | Default |
| --- | --- |
| Overview: a camera move (clip C) or a crossfade? | Settled 2 Nov: a 360° view, and no clip C (section 8 item 6). |
| Bell sound on by default, with a small mute button? Browsers allow it because the click starts it. | On, with a mute button in the corner. |
| How often the cabinet pulse moves to another random scone. | Every 2.4 s, never the same scone twice in a row. |
| Re-render the cabinet with puck-shaped scones so the 2D-to-3D handoff matches exactly? | No; the handoff is a crossfade during the blur. |

## 4. Content

**Order** (brief, cabinet and hotspots): Classic, Cranberry, Raisin, Oreo, Earl Grey, Matcha Cream Cheese, Chocolate Cream Cheese, Lemon Coffee. The A-frame board and the café's flavour wall in the renders swap Earl Grey and Oreo; they stay as rendered, but the site follows the brief.

**Recipe** (owner, 25 Oct 2026). Every scone starts from the same dough: flour, baking powder, sugar, salt, whipping cream, Anchor butter and egg.

1. Sift the flour and baking powder.
2. Add the salt and a little sugar.
3. Add the butter, egg and whipping cream.
4. Add the flavour (table below).
5. Mix evenly, then cut into shape.
6. Bake.

| Flavour | Adds | Notes |
| --- | --- | --- |
| Classic | nothing | |
| Cranberry | cranberries | |
| Raisin | raisins | |
| Oreo | Oreo cookies | No chocolate chips (owner). |
| Earl Grey | Earl Grey tea, from tea bags | |
| Matcha Cream Cheese | matcha powder, cream cheese, cranberries | The cranberries go in the cream cheese. |
| Chocolate Cream Cheese | cream cheese, melted chocolate, chocolate chips | Chocolate chips are only in this flavour. |
| Lemon Coffee | lemon, coffee | |

All of this lives in [src/data/flavours.json](src/data/flavours.json), which both Laravel and TypeScript read. Descriptions are the printed menu's lines until the owner writes final copy. The card lists the flavour's own ingredients first, then the base dough. Shop details are in [src/data/shop.json](src/data/shop.json).

## 5. Assets

### Have

| File | Role | Notes |
| --- | --- | --- |
| `public/experience/stills/exterior.jpg` | Storefront still, first frame and fallback | 1280 × 720. A 2560 px or larger master is still needed (10.1). |
| `public/images/walk_in.png` | The view through the open door | 1670 × 942. End frame of clip A, start frame of clip B. Never shown on the site directly. Regenerated in ChatGPT on 11 Nov to match the 360° photo (`pano_v18`): the left wall, the bookshelf, the reading nook, the rug, the floor, the walls, a bare cabinet top, the cabinet's pastry shelf and the coffee corner. `public/experience/stills/doorway-v2.jpg` is its web copy (sips JPEG quality 64, 346 KB). Clips A and B were generated again from it the same day (`clipA_kling3_v2.mp4`, `clipB_kling3_v2.mp4`). |
| `public/images/cabinet.png` | Front-facing cabinet, the approved render | 1672 × 941. End frame of the current clip B take. Its shelves were pasted into the 360° photo. Not shown on the site since 3 Nov: `cabinet_v3.png` is. |
| `resources/source/images/cabinet_v3.png` | The cabinet still (3 Nov) | 1672 × 941. `cabinet.png` from row 212 down (the marble top's edge, the shelves and the base, identical pixels, so the hotspots stay put); above that, the 360° photo's own counter behind the cabinet, unrolled through the morph's mapping and blurred (σ 8 px), so the top is as bare as in the photo. `public/experience/stills/cabinet.jpg` is its web copy (sips JPEG quality 64, 342 KB). The end frame for the next clip B. |
| `public/experience/stills/overview-pano.jpg` | The café overview: a 360° photo | 4096 × 2048, 2.2 MB, JPEG quality 82. The web copy of `resources/source/images/pano_v18_4x.png` (7096 × 3548), the owner's final retouched panorama. |
| `public/experience/stills/overview.jpg` | An earlier café overview, a side view from the cabinet | 1280 × 722. Not shown on the site; the source of `cabinet_v2.png`'s background (section 13). |
| `public/experience/photos/{id}.jpg` | Stand-ins for the 3D scone | Square crops of the owner's photos. |
| `resources/reference/scones/`, `resources/reference/menu.jpeg` | The owner's product photos and the printed menu | Shapes and copy follow the menu. |
| `resources/reference/exploded-earl-grey.png` | The target look for the product scene | Composition, spacing, lighting and the parchment card. |
| `resources/reference/pulsing-effect.mov` | The owner's reference for the pulsing cue | A solid dot with rings growing out of it and fading, one every 2.1 s. |
| `public/videos/hero.mp4` | The old site's video | Reference for the feel of the exterior loop only; it is a different storefront render, so it is not reused. |

### Still needed

| Asset | Spec | Who | Guide |
| --- | --- | --- | --- |
| Exterior master | Same render, 2560 × 1440 or larger, PNG | Owner | 10.1 |
| Clip L, exterior loop | 5 to 8 s, seamless loop, 1080p | Owner | 10.2 |
| Clip A, door | `exterior` → `walk_in.png`, 3 to 5 s, 1080p | Owner | 10.3 |
| Clip B, to the cabinet | `walk_in.png` → `cabinet.png`, 4 to 6 s, 1080p | Owner | 10.4 |
| Clip C, overview | Not needed any more: the overview is the 360° view (2 Nov) | | 10.5 |
| Bell sound | 1 to 2 s, WAV or MP3, licence allows commercial use | Owner | 10.7 |
| Earl Grey 3D scone | The whole scone (Claude splits it in two), GLB or source files | Owner (scan or AI) or a 3D artist | 10.6 |
| Ingredient models | One per ingredient, shared between flavours | CC0 libraries or AI, each approved by the owner | 10.8 |
| Seven more scone models | After M4 approval | As above | 10.6 |
| Vector logo, brand typefaces, contact details, final descriptions | As before | Owner | |

## 6. Architecture

**Host.** Laravel 13 (PHP 8.4, Herd at `scoffee.test`). Two routes, both in [ExperienceController](app/Http/Controllers/ExperienceController.php): `GET /` (`experience`) and `GET /flavours/{flavour}` (`flavours.show`, constrained to the ids in `flavours.json`). [FlavourCatalogue](app/Support/FlavourCatalogue.php) reads the JSON. [experience.blade.php](resources/views/experience.blade.php) renders the head per page, a hidden `h1`, the mount point `#experience` with a server-rendered first frame, and a `<noscript>` menu.

**Front end.** React 19.3, TypeScript 7.0, Vite 8, GSAP 3.15 for every timeline, and three 0.186 used directly: each three.js module (the 360° view, the 3D scone) is a `.js` file with a hand-written `.d.ts`, fetched with a dynamic import as its own chunk, and they share one three.js chunk. `@react-three/fiber` and `@types/three` were approved in decision 1 but are not installed.

**One state machine owns the experience** ([src/machine/experience.ts](src/machine/experience.ts), types in [types.ts](src/machine/types.ts)). It is pure: `transition(snapshot, event)` returns the same object when an event doesn't apply. Scenes render from the state and never call each other. M2 changes it to the new flow:

```mermaid
stateDiagram-v2
    [*] --> exterior: page load
    [*] --> cabinet: second visit this tab
    [*] --> loading: deep link /flavours/{id}
    exterior --> entering: DOOR_OPENED (one take, clip A then B)
    entering --> cabinet: ENTRANCE_FINISHED
    exterior --> cabinet: SKIP_INTRO
    entering --> cabinet: SKIP_INTRO
    cabinet --> toOverview: SHOW_OVERVIEW
    toOverview --> overview: MOVE_FINISHED
    overview --> toCabinet: BACK
    toCabinet --> cabinet: MOVE_FINISHED
    cabinet --> zooming: SELECT
    zooming --> revealing: ZOOM_FINISHED (assets ready)
    zooming --> loading: ZOOM_FINISHED (not ready)
    loading --> revealing: ASSETS_READY / ASSETS_FAILED
    revealing --> product: REVEAL_FINISHED
    product --> switching: SWITCH
    switching --> revealing: SWAP_FINISHED (ready)
    switching --> loading: SWAP_FINISHED (not ready)
    product --> returning: BACK
    zooming --> returning: BACK
    loading --> returning: BACK
    revealing --> returning: BACK
    switching --> returning: BACK
    returning --> cabinet: RETURN_FINISHED
    product --> exterior: RESTART
    cabinet --> exterior: RESTART
```

Rules:

- **Locked states:** `entering`, `toOverview`, `toCabinet`, `zooming`, `revealing`, `switching`, `returning`. They drop `SELECT`, `SWITCH`, `DOOR_OPENED` and `SHOW_OVERVIEW`. Skip intro, Escape and Back always work and cancel the running timeline.
- **Completion events** are accepted only in their own state, and the stage kills every timeline (and pauses every clip) on state change.
- **Assets:** `ASSETS_READY` and `ASSETS_FAILED` are accepted in any state. A failed flavour, or a device without WebGL 2, shows the static render with the same card, switching and Back.
- **Address bar:** `/flavours/{id}` while a flavour is opening or open, `/` otherwise (the overview stays on `/`). Selecting pushes an entry marked `HISTORY_MARKER`; switching replaces it; the on-screen Back calls `history.back()` on a marked entry. A deep link seeds `/` behind itself.
- **Session:** `sessionStorage['scoffee:visited']` is set at the cabinet; a second visit in the tab starts there.

**Timings** ([src/config/timings.ts](src/config/timings.ts), the only place durations live). With video, the clip's own length applies; the numbers below drive the still fallback.

| Key | Value | Note |
| --- | --- | --- |
| doorCueDelay | 1.2 s | before the door starts to pulse |
| walkIn | 5.0 s | still fallback for the whole door-to-cabinet take |
| beaconPulse | 2.1 s | the beacon sends out a new ring this often (measured from the reference) |
| sconeCueInterval | 4.2 s | the cabinet's beacon moves to another random scone: two rings each |
| overviewMove | 1.2 s | the crossfade to and from the doorway view, when the 360° view cannot show |
| panoramaPreloadDelay | 1.5 s | new 2 Nov: the 360° view starts loading this long after the cabinet appears |
| panoramaLoadTimeout | 10 s | still loading after this, the doorway view stands in |
| panoramaMorph | 1.3 s | new 3 Nov: the cabinet in the 360° view unfolds into the cabinet still, or folds back into the photo |
| panoramaFade | 0.2 s | the 360° view's layer fades in as the fold starts and out as the unfold lands; both show the same picture then |
| panoramaReveal / panoramaReturn | 2.0 / 1.4 s | the camera pulls back to the café once the cabinet has folded back; the longest turn back to the cabinet (shorter turns take less, down to a quarter) |
| panoramaGlide / panoramaKeyStep | 0.35 / 0.25 s | how quickly a flick slows down, and one arrow-key step |
| zoom | 1.2 s | |
| zoomBlurLevels | 4, 8, 14 px | |
| explode | 1.4 s | the scone grows out of the cabinet to its place on the left (this is the move to the left); a 3D scone's layers split over the same length |
| explodeDelay / explodeStagger | 0.4 / 0.08 s | new 2 Nov: the split starts this far into the reveal, each layer this long after the one above |
| cardDelay / cardIn | 0.5 s / 0.6 s | |
| switchCollapse / cardSwap / switchExplode | 0.5 / 0.4 / 1.0 s | a 3D scone closes its layers over switchCollapse and splits again over switchExplode |
| returnToCabinet | 0.9 s | |
| reducedMotionFade | 0.3 s | every camera move becomes a crossfade of this length |
| playbackStallTimeout | 1.5 s | a clip that won't play or stalls hands over to the still fallback |
| assetLoadTimeout | 10 s | a flavour still loading after this shows its static render |

`overviewHold` and `approach` go away in M2. `doorOpen` goes away when clip A arrives.

**Video playback** (M3). Clips play in `<video muted playsinline preload="auto" disablepictureinpicture>`; the bell is a separate audio file started by the same click, so the video can stay muted (which iOS needs) and the sound stays in sync and can be muted.

- The exterior loop plays muted on load, over the exterior still (the first frame stays the still, so the page paints without waiting for video). It pauses when the tab is hidden and does not play with reduced motion.
- The door click starts the take (clip A joined to clip B, one file) in the same gesture as the bell.
- Each clip is revealed on its first `requestVideoFrameCallback`, and the cabinet still replaces the video on `ended`, after it has decoded. The handoff stills are the video's own first and last frames, so there is no visible cut.
- If `play()` is refused or playback stalls for `playbackStallTimeout`, the still fallback takes over.

**Config** ([src/config/](src/config/)): `flavours.ts` (ids, cabinet hotspots, stand-in photos), `scenes.ts` (stills, focus points, `DOOR`, `DOORWAY_CABINET`, `PANORAMA`, `CLIPS`), `shop.ts`. **Design tokens:** [tokens.css](src/styles/tokens.css); [experience.css](src/styles/experience.css) imports `tokens.css`, `stage.css` and `ui.css`.

## 7. Project structure

```
app/Support/FlavourCatalogue.php, app/Http/Controllers/ExperienceController.php, routes/web.php
resources/views/experience.blade.php
resources/reference/                     brief, exploded-view reference, original doorway view, the owner's scone
                                         photos (scones/), the printed menu, the logo
tests/Feature/ExperienceTest.php, ExampleTest.php
src/
  main.tsx, Experience.tsx               mount point, chrome, live region
  data/flavours.json, shop.json          single sources, read by Laravel too
  config/flavours.ts, models.ts, scenes.ts, timings.ts, shop.ts
  machine/types.ts, experience.ts, history.ts, useExperience.ts (+ tests)
  lib/capabilities.ts, flavourAssets.ts, coverRect.ts (+ test)
  scenes/Stage.tsx, CabinetHotspots.tsx, ProductScene.tsx, layout.ts (+ test), timelines.ts, useViewport.ts,
        PanoramaScene.tsx, panoramaCamera.ts (+ test), SconeViewer.tsx, sconeTurn.ts (+ test), ingredientDrag.ts (+ test)
  ui/DoorCue, SkipIntro, BackToFlavours, FlavourDetails, FlavourSwitcher, Loader, FindUs, PlaceholderStamp
  styles/tokens.css, stage.css, ui.css, scone.css, experience.css
  three/panorama.js (+ .d.ts)            the café overview's 360° view (three ships without types)
  three/sconeViewer.js (+ .d.ts)         the 3D scone in the product scene
  three/ingredientShapes.js              the ingredients round it, built from code ("Mid-air")
  three/scone.js, quality.js             kept from the old site; unused since the real Earl Grey model
public/experience/stills/, photos/, clips/, audio/, models/
resources/source/                        the owner's raw files, not in git (section 11)
  images/                                the café pictures in use: exterior master, cabinet_v3, pano_v18_4x
  video/, audio/, story/, references/    chosen clip takes, the bell, the home page story, reference recordings
  3d/<flavour>/                          ChatGPT images A and B (<flavour>_whole.png, _crumb.png), one subfolder
                                         per Rodin download (e.g. earl-grey/rodin-1.5/)
  3d/ingredients/<ingredient>/           ingredient models (10.8)
  3d/pipeline/                           rebuilds the scone model (section 9, M4)
  archive/                               superseded files (12 Nov): earlier panoramas, cabinet v2, walkable-spot
                                         guides, first clip takes, screen recordings, the old site's images
```

Planned: `public/experience/{basis,fallback}/` for the web-ready exports.

## 8. M2: the new flow (done 29 Oct)

What was built:

1. **State machine:** the walk-in is `exterior` → `entering` → `cabinet` (one take; the old `overview` hold and `approaching` are gone). New: `toOverview` → `overview` → `toCabinet`, with `SHOW_OVERVIEW` and `MOVE_FINISHED`. The overview gets its own history entry (address stays `/`), so the button, Escape and the browser's Back all return to the cabinet. Tests cover every state and event pair.
2. **Exterior** ([ExteriorScene.tsx](src/scenes/ExteriorScene.tsx)): the still first (matches Laravel's first frame), then the breeze loop over it once it plays. The loop garbles the chalkboard, the door lettering and the banner, so those parts of the still are laid over it (`LOOP_STILL_PATCHES`). A mouse makes the storefront drift slightly and warms the light where it points. No loop and no drift with reduced motion; no drift on touch screens.
3. **One-take walk-in** ([clipPlayback.ts](src/scenes/clipPlayback.ts)): clip A starts fast and eases to normal speed (`doorRampFrom`, `TIMINGS.doorRamp`), clip B fades in over A's last frame, and the cabinet still takes over from B's last frame. On screens not 16:9 the video's crop moves from the door to the doorway view to the fitted cabinet. If a clip won't play or stalls, the still fallback takes over. With reduced motion: one crossfade.
4. **Bell** ([bell.ts](src/lib/bell.ts)): `public/experience/audio/bell.m4a`, the first 3 s of the owner's `door_bell_sound_effect.mp3` (AAC, 96 kbps, 40 KB), with a 0.3 s fade-out in code. Unlocked by the door click; starts 0.45 s into clip A, so its strike (1.3 s into the sound) lands at about 1.9 s, as the door opens (checked in Chrome: starts at 0.47 s). Sound switch top right, remembered.
5. **The beacon** ([Beacon.tsx](src/ui/Beacon.tsx), after `resources/reference/pulsing-effect.mov`, 29 Oct): a cream dot with amber rings that grow to about twice its size and fade, a new ring every 2.1 s, sized with the screen. It sits on the door handle once the door cue is due (the warm glow round the door is now for hover and focus only), and on one random scone at the cabinet, moving every 4.2 s, never the same scone twice in a row. It rests while the visitor points at a scone or moves between them with the keyboard. With reduced motion it is a steady dot and halo. The owner can change its colours in `ui.css` (`.beacon__core`, `.beacon__ring`).
6. **Overview** ([OverviewToggle.tsx](src/ui/OverviewToggle.tsx); the 360° view in [PanoramaScene.tsx](src/scenes/PanoramaScene.tsx), 2 Nov): "Café overview" top left at the cabinet; "Back to the cabinet" in the overview. The overview is a 360° photo of the café (`PANORAMA` in `scenes.ts`), drawn by three.js on the inside of a sphere ([panorama.js](src/three/panorama.js)).
    - Going there, the 360° view opens on the cabinet still, laid flat where it lies, and folds it back into the curved cabinet in the photo, as if the camera rose from the shelf, while the rest of the café fades in round it; then the camera pulls back and turns to the coffee bar's arch and the wall of scones. Coming back (the button, Escape, or a click on the cabinet in the photo), the camera turns the short way round to the cabinet and the cabinet unfolds into the cabinet still (3 Nov; it replaced a dissolve that dimmed and doubled the picture halfway).
    - The photo's shelves are the still's own pixels, bent round the curved cabinet, so a mesh carries every scone from one view to the other ([cabinetMorph.ts](src/scenes/cabinetMorph.ts); the mapping is `CABINET_IN_PANORAMA` in `scenes.ts`). Above the shelves, the photo's marble top collapses into its front edge and the counter behind it settles behind the cabinet, which is why the cabinet still's background is that counter (`cabinet_v3.png`). A scone clicked in the photo pulses first and takes focus at the cabinet; the cursor turns to a pointer over the cabinet.
    - The visitor drags or swipes to look around (a flick glides on), pinches or scrolls to zoom up to 2×, and uses the arrow keys and + and − once the view has focus. The view's top and bottom edges stay within 60° of the horizon, where the generated photo is still clean. The camera's maths ([panoramaCamera.ts](src/scenes/panoramaCamera.ts)) has unit tests.
    - Three.js (its own chunk) and the photo load 1.5 s after the cabinet appears, or at once if the visitor asks sooner, with the loader showing.
    - Without WebGL 2, on a GPU that cannot hold a 4096 px texture, or if the photo has not arrived within 10 s, the doorway view stands in, reached by clip B played backwards, as before. With reduced motion, both moves are crossfades and a flick does not glide.
7. **Labels:** "First takes · not final" during the walk-in; "Doorway view stands in for the café overview" in the overview, only when the 360° view cannot show.

## 9. Milestones M3 to M7

- **M3: Video and sound** (done 29 Oct with the first takes).
  - The owner's raw files are in `resources/source/` (`video/`, `audio/`, `images/`), out of `public/`. The web copies are in `public/experience/clips/`, `public/experience/audio/` and `public/experience/stills/`.
  - | Web file | From | Size |
    | --- | --- | --- |
    | `clips/door-v2.mp4` | clip A (`clipA_kling3_v2.mp4`, 11 Nov), KlingAI watermark blurred with `delogo` | 2.1 MB |
    | `clips/to-cabinet-v3.mp4` | clip B (`clipB_kling3_v2.mp4`, 11 Nov), the same, 1276 → 1280 px wide, exposure evened out (12 Nov, below) | 2.0 MB |
    | `clips/to-overview-v3.mp4` | clip B reversed | 1.2 MB |
    | `clips/exterior-loop.mp4` | the loop, its seam crossfaded over 0.75 s (it jumped before) | 1.7 MB |
    | `stills/exterior.jpg` | `exterior_master.jpeg` at 1920 × 1080 (was 1280 × 720; Blade view and test updated) | 276 KB |
    | `audio/bell.m4a` | the first 3 s of the bell MP3 | 40 KB |
  - Walk-in: 4.1 MB. Since 11 Nov both clips are second takes made from the new doorway still, delivered at 720p only, so every screen gets 720p until clean 1080p downloads arrive (then clip A gets a 1080p `src` and its 720p `smallSrc` again, as before).
  - **Scroll-driven walk-in (9 Nov, branch `walkthrough`):** the walk-in follows the visitor's scroll (wheel, swipe up, arrow keys) instead of playing by itself; scrolling back walks out to the street, and a click on the door still plays it through. The clips are seeked frame by frame, so clip A and clip B carry a keyframe every 6 frames (`$SCRUB` below): a seek never decodes more than five frames. That costs about 1.7 MB over the old encodes. The bell plays from just before its strike (`BELL.strikeAt`), so it strikes as the door opens however fast the visitor scrolls. Code: `src/scenes/walkScrub.ts`.
  - Remaking a clip: run these from the project root with the new take in `resources/source/video/` (bash, not zsh):
    ```bash
    X264="-c:v libx264 -preset slow -pix_fmt yuv420p -movflags +faststart"
    # The walk-in clips are scrolled frame by frame: a keyframe every 6 frames and no B-frames keep each seek short.
    SCRUB="-g 6 -keyint_min 6 -bf 0 -sc_threshold 0"
    # Clip A (clipA_kling3_v2.mp4 today, 1280 x 720): no audio; delogo covers the KlingAI mark (drop it for a clean download).
    ffmpeg -i resources/source/video/clipA.mp4 -map 0:v:0 -an -vf "delogo=x=1120:y=668:w=140:h=36" $X264 $SCRUB -crf 26 public/experience/clips/door-v2.mp4
    # At 1080p (a clean download): door-1080.mp4 at -crf 28, plus the 720p copy with scale=1280:720:flags=lanczos.
    # Clip B (clipB_kling3_v2.mp4 today, 1276 x 720, scaled to 16:9), and clip B backwards for the move to the overview, which plays normally.
    ffmpeg -i resources/source/video/clipB.mp4 -map 0:v:0 -an -vf "delogo=x=1116:y=668:w=140:h=36,scale=1280:720:flags=lanczos" $X264 $SCRUB -crf 26 public/experience/clips/to-cabinet-v3.mp4
    ffmpeg -i resources/source/video/clipB.mp4 -map 0:v:0 -an -vf "delogo=x=1116:y=668:w=140:h=36,scale=1280:720:flags=lanczos,reverse" $X264 -crf 24 public/experience/clips/to-overview-v3.mp4
    # The loop, D seconds long: the last F seconds fade into the first F, so it loops without a jump.
    D=5.875; F=0.75
    ffmpeg -i resources/source/video/loop.mp4 -filter_complex "[0:v]split[a][b];[a]trim=start=$F:end=$D,setpts=PTS-STARTPTS[body];[b]trim=start=0:end=$F,setpts=PTS-STARTPTS[head];[body][head]xfade=transition=fade:duration=$F:offset=$(echo "$D - 2 * $F" | bc),format=yuv420p[v]" -map "[v]" -an -c:v libx264 -preset slow -crf 24 -movflags +faststart public/experience/clips/exterior-loop.mp4
    ```
    **Clip B's exposure (12 Nov):** the take brightens by about 10% between 0.5 s and 2.5 s (its shadows lift too) and settles again by 3 s, so it looked washed out next to clip A. Each frame was scaled so its mean brightness runs in a straight line from the first frame's to the last frame's (gain about 0.89 at 1–1.5 s, exactly 1 at both ends, smoothed over five frames), so both joins are untouched. Done in Python on RGB frames piped through ffmpeg, then encoded with the clip B commands above, the input converted with `scale=flags=accurate_rnd+full_chroma_int,format=yuv420p` (and decoded likewise with `full_chroma_inp` added): ffmpeg's default YUV ↔ RGB conversion darkens a round trip by about 1%. Check a new take for the same bump before encoding it.
    Give each new take the next version in its file name (`door-v3.mp4`, ...) and update `CLIPS` (`src/config/scenes.ts`): the server sends no cache headers, so on 12 Nov a browser that had the old `to-cabinet.mp4` went on playing it under the same name. Update the sizes there too if they changed. A new clip B at 1080p also gets a 720p copy (`smallSrc`), like clip A.
  - Still open: clean 1080p downloads of clips A and B, and a check on real iOS and Android phones (autoplay, the bell, the joins). *Done when* door click to cabinet plays as one shot with no visible cut on desktop and phones.
- **M4: Earl Grey prototype, the gate.** Built straight on the real model (2 Nov), which arrived before the placeholder work began; the ingredients are stand-in shapes until their models arrive (10.8).
  - **The model (2 Nov):** `public/experience/models/earl-grey.glb`, 2.3 MB, 54k triangles.
    - Source: Hyper3D Rodin Gen-1.5, from a GPT product image of the real scone (`resources/source/3d/earl-grey/earl_grey_whole.png`). The raw download is in `resources/source/3d/earl-grey/rodin-1.5/`.
    - Two halves, the nodes `layer_bottom` and `layer_top`, each pivoting at its own centre (the owner asked for two instead of three layers on 2 Nov; `bash resources/source/3d/pipeline/run.sh 3` still makes three). The cut follows the scone's own split line and is wavy, so the faces look broken rather than knife-cut.
    - Material `crust`: Rodin's textures, with two flaws painted out, metal removed and the sides made more matte.
    - Material `crumb` (the cut faces): the light and dark of `resources/source/3d/earl-grey/earl_grey_crumb.png`, tinted pale cream with warm shadows in the holes, plus a normal map made from it.
    - Animation `explode`: 0 s assembled, 1 s apart. The top half lifts 12.8 mm and tips its glazed dome towards the camera; the bottom half drops 9.8 mm and tips its crumb face up to it. The viewer takes the first and last keyframes and moves each half between them itself, so the halves can start one after the other. The end pose is still to be tuned against the reference.
    - Real-world scale, assumed 7.5 cm across and 48 mm tall, resting on y = 0. The cleanest side faces +Z. Visitors turn it only about 30° either way, so the back, which keeps a lighter patch, never shows.
    - Stored with `KHR_mesh_quantization` (GLTFLoader supports it) and JPEG textures. It has no Meshopt or KTX2 yet (section 13).
    - Rebuild: `SCONE_MODEL=rodin-1.5 bash resources/source/3d/pipeline/run.sh`, about 2 minutes. It also loads the result with the project's three.js and renders previews. The site uses this model: on 12 Nov the owner tried the cabinet's own scone below and went back to this one.
  - **The cabinet's own scone (12 Nov):** `public/experience/models/earl-grey-v3.glb`, 2.45 MB, 61k triangles. Built and tried on 12 Nov, then shelved: the owner preferred the 2 Nov model, so `src/config/models.ts` points at that again and this file stays for comparison. The owner had wanted the 3D scone to have the shape of the Earl Grey scone in the cabinet still, not the neat round one.
    - Source: the front Earl Grey scone cropped from `cabinet_v3.png` (`resources/source/3d/earl-grey/earl_grey_cabinet_crop.png`), redrawn by ChatGPT as a clean product photo, then Hyper3D Rodin Gen-2.5 (Best Quality, 400k triangles, PBR, de-lit). The downloads are in `resources/source/3d/earl-grey/rodin-2.5-cabinet/`.
    - Its tiers stand apart: the gap under the top tier runs nearly to the middle, and only a narrow band of dough, front to back, joins them. So the cut runs through the gap wherever there is one, the gap's torn floor and ceiling take the crumb material, and only the joining band gets a cut face (ear-clipped, as it is long and narrow).
    - Its lumps are fine, so decimating to about 50k triangles left them faceted. Decimation now also slides vertices along texture seams (its atlas has many small charts), and `bake_normals.py` bakes the full 400k-triangle surface into the normal map in three.js's own tangent frame, so it shades like the full mesh.
    - Rodin kept few of the photo's tea flecks, so `paint_flecks.py` paints them in, placed on the 3D surface: about 3 flakes of leaf (0.6-1.6 mm) and 10 fine specks per cm². The golden-brown glaze is half as rough as the rest, so it shines. The gap's invented surfaces are smoothed, as their sharp folds showed as creases under the crumb texture.
    - Pose: its halves are wide and low, and tipped towards the camera they read as flat discs. So the top half tips its dome 4° towards the camera and the bottom half tips 5° away, showing its side and thickness, like the slabs in `resources/reference/exploded-earl-grey.png`. The owner then found it thin and the halves too far apart: it now stands 20% taller than the download (57.5 mm), and the halves part by 18% of its width instead of 28%.
    - Its photographed side has a pointed foot and smeared strands, so the side opposite faces +Z. About 69 × 73 mm across.
    - Rebuild: `bash resources/source/3d/pipeline/run.sh` (the default model), a few minutes.
    - Checked 12 Nov in headless Chrome (1440 × 900, `/flavours/earl-grey`): it loads, splits, and the ingredients float round it, with no console errors.
    - Still open: the owner felt on 12 Nov that it does not quite look like the scone yet (flecks, glaze, smoothing and pose came after that); the new crumb photo (`earl_grey_crumb_v2.png`) to match its flakes.
  - **The scene (2 Nov):** [SconeViewer.tsx](src/scenes/SconeViewer.tsx) draws the open flavour's scone with [sconeViewer.js](src/three/sconeViewer.js) on a transparent canvas, a little larger than the photo's frame so the layers never clip.
    - Flavours without a model (`SCONE_MODELS` in [models.ts](src/config/models.ts)) keep their photo, stamped "3D scone arrives in M5". "Stand-in ingredients" marks the stage's corner while a 3D scone shows.
    - Ingredients ([ingredientShapes.js](src/three/ingredientShapes.js)): since 12 Nov, the "Mid-air" style the owner chose with layout C, still built from code for each ingredient listed in `SCONE_MODELS`: a puff of flour, an egg cracked open after the owner's reference (`resources/reference/cracked-egg.jpg`, 12 Nov: two glossy white half shells, a puddle of white with a raised edge and a domed lemon-gold yolk, drops of white), a steel whisk tipped up to the right, lifted out of whipped cream, after the owner's reference (`resources/reference/whisk-cream-inside.png`, 12 Nov: ivory cream filling the balloon from the collar up, the wires pressing into it and coated in places, the cream swelling out between them, a peak carried on past the balloon's end and hooking over at its tip; the whisk's tilt and wires were fixed first, after several other cream shapes), three butter curls, and dry Earl Grey leaves (dark, twisted black tea, not the green leaves of 2 Nov) spiralling up, plus crumbs from the scone. Each is named beside it on a leader line once it settles ([ingredientLabels.ts](src/scenes/ingredientLabels.ts); hidden on narrow screens, where the list names them). Baking powder, sugar and salt float nowhere, as in the reference. Photo-real versions would come from ChatGPT product photos and Hyper3D Rodin, as the scone did; the prompts are in the redesign artifact.
    - Layout C, "night counter" (chosen 12 Nov from three layouts in the artifact https://claude.ai/artifact/ViNy8xjKrTrf9vmKHPBfzR), over the same blurred cabinet and scrim as before: [FlavourDetails.tsx](src/ui/FlavourDetails.tsx) replaces the parchment card with light type straight over the scrim (its place in the cabinet, name, description, what goes in), and the switcher becomes a strip of the eight flavours with small photos along the foot (`FlavourSwitcher` variant "strip", thumbnails in `public/experience/photos/thumbs/`). Pointing at an ingredient in the list (hover, focus or tap) grows it on the scone and lights its name. Checked in headless Chrome at 1440 × 900 and phone width, with no console errors.
    - Moving the ingredients (owner, 12 Nov): once the scone is apart, the visitor can pick up a named ingredient (mouse or finger) and put it down anywhere in a frame round the scone, but never on the scone, which keeps its place in the middle. The frame is as tall as the layout and as wide on both sides of the scone as the side whose ingredients reach further, so any of them can cross to the other side (12 Nov: it was the layout's own box at first, which left the Classic's egg no room right of the scone); the camera still frames the layout as it is. Dragged onto the scone, an ingredient stops at its edge on the side it came from and slides round it; a drop clear of the scone is taken as it is ([ingredientDrag.ts](src/scenes/ingredientDrag.ts), the scone a rounded rectangle). It floats on where it is put, its name following, until the flavour closes; the next opening starts from the layout again. A mouse over an ingredient, or a hand holding one, grows it and lights its name, as pointing in the list does. A name that would leave the screen even with no leader goes on the scone's side instead ([ingredientLabels.ts](src/scenes/ingredientLabels.ts)). Still open: the leader starts a fixed distance from the middle of an ingredient, so a wide one (the butter's three curls) moved to the edge of the frame can have its name over its outer piece. A drag that starts anywhere else still turns the scone. On a phone a finger on an ingredient stops the page scrolling, so it moves every way; elsewhere a vertical swipe still scrolls. Pointer only: the scone's spoken label leaves it out. The hint says so: "Drag the scone to turn it, or an ingredient to move it" ("Swipe to turn it, or drag an ingredient" on touch). Checked in headless Chrome at 1440 × 900 (mouse) and 390 × 844 (touch).
    - Loading: three.js and the model are fetched with the photo as soon as the visitor points at a scone ([flavourAssets.ts](src/lib/flavourAssets.ts)). A model that fails to load, or WebGL failing when the scene starts, leaves the photo with "Static render".
    - The reveal: the frame grows out of the shelf scone as before. 0.4 s in, the layers split over 1.4 s, top first, 0.08 s apart, while the camera pulls back from framing the whole scone to framing it apart. The timelines drive the split through `SconeHandle`. Switching closes the layers as the frame folds away. Once apart, the layers float gently. With reduced motion: a crossfade, the scone arrives already apart, and it does not float.
    - Turning: a drag or swipe turns it up to 30° either way, with resistance near the limit, and it eases back when let go. The left and right arrow keys turn it 15° a press and ease back 0.7 s after the key comes up. A hint ("Drag, or use the arrow keys, to turn it"; on phones "Swipe to turn it") shows until the first turn. Swiping up and down still scrolls the product on a phone. The maths is in [sconeTurn.ts](src/scenes/sconeTurn.ts), with unit tests.
    - Light: a warm key from the front left, a rim from behind on the right, a soft fill and neutral room reflections, with Khronos PBR Neutral tone mapping.
    - Checked 2 Nov in headless Chrome (desktop 1440 × 900, phone 390 × 844 with touch, WebGL off, reduced motion, the deep link `/flavours/earl-grey`): opening, the split, dragging, swiping, the arrow keys, switching to a photo flavour and back, and Back to the cabinet all work, with no console errors.
  - The click: the camera focuses on the chosen scone in the cabinet still and enlarges it while the cabinet blurs (built in M1), then slides it to the left (`slideLeft`).
  - The handoff: the 2D scone crossfades into the 3D scone during the blur, because the cabinet render's domed scones don't match the real puck shapes.
  - The explode: the scone breaks open into two halves with a small tilt each, scrubbed from the model's `explode` animation; ingredients rise into place around it and keep a gentle float.
  - Interaction: drag or swipe turns the scone up to about 30° either way and eases back; the arrow keys do the same; no zoom.
  - The card on the right; on portrait, the scone above the card.
  - *Done when* the owner approves it on a desktop, a tablet and a mid-range phone. Composition, spacing and lighting match `resources/reference/exploded-earl-grey.png`; the shape matches the real Earl Grey; no ingredient overlaps the card.
- **M5: Other seven flavours.** One scone model per flavour (no videos are needed per flavour: everything after the click is real-time 3D). Ingredients are shared where flavours share them. Matcha Cream Cheese and Chocolate Cream Cheese break open differently (owner, 12 Nov): a vertical cut, 7:3, so the larger piece turns its cut face to the camera and shows the cream cheese centre: a deep, bowl-shaped pocket of baked cream cheese with dried cranberries in it, about two thirds of the scone's height, in matcha-green crumb that is thick underneath and thin at the sides (`resources/reference/scones/matcha_cream_cheese_bitten_*.jpg`). The chocolate one is built the same way (owner): a pocket of chocolate cream cheese in cocoa-brown crumb, chocolate chips on top, no cranberries. Their image B is a straight-on photo of that cut face, mapped onto it as a picture, not a repeating crumb texture. *Done when* every flavour switches without replaying the walk-in, within budget.
  - Classic (12 Nov): `public/experience/models/classic.glb`, 1.45 MB, 56k triangles, from Hyper3D Rodin Gen-2.5 (`resources/source/3d/classic/rodin-2.5/`); `SCONE_MODEL=classic bash resources/source/3d/pipeline/run.sh` rebuilds it. Its split line is an open gap, like the cabinet scone's, so it is cut in gap mode (the gap's floor and ceiling take the crumb). The de-lighting left three salmon-pink patches on its top rim; a hue floor in `fix_texture.py` turns them back to golden. Its crumb is tinted pale golden cream with no specks (`crumb` in `MODELS`). Checked in headless Chrome at 1440 × 900 (`/flavours/classic`): it loads, splits and the four base ingredients float round it, with the same console messages as Earl Grey.
  - Cranberry (13 Nov): Rodin Gen-2.5 from `cranberry_whole.png` turned its flaky sides into three stacked tiers and its cranberries into big smooth orange-red lumps (`resources/source/3d/cranberry/rodin-2.5/`). So `public/experience/models/cranberry.glb` (1.6 MB, 56k triangles) is the Classic's model (same dough, same cutter) with 14 cranberries laid round its side in two rows by `paint_berries.py`, cut out of `cranberry_whole.png` by their colour (glints filled from the fruit round them, a soft shadow where they sink in); its crumb keeps the photo's red fruit (`fruit` in the crumb settings). `SCONE_MODEL=cranberry` builds it. For comparison, `SCONE_MODEL=cranberry-rodin` builds the Rodin one as `cranberry-rodin.glb` (3.8 MB, 101k triangles, over budget; not in the site). The owner is choosing between them.
  - Raisin (14 Nov): Rodin Gen-2.5 from `raisin_whole.png` tore its sides into flaps, made its raisins big dark lumps and left a loose piece floating above the top; it was not downloaded. So `public/experience/models/raisin.glb` (1.6 MB, 56k triangles) is built like the Cranberry: the Classic's model with raisins cut out of `raisin_whole.png` (dark red-brown, darker than any of the dough; only the four seen face on, not those at the scone's outline or the dark line along its base), 14 round the side and 4 on the top (`FRUIT` in `paint_berries.py`). `SCONE_MODEL=raisin` builds it.
  - The owner's second tries (14 Nov), all in the site: **Raisin** and **Cranberry** now use their own Rodin models (`raisin-rodin.glb` 1.8 MB, `cranberry-rodin.glb` 1.8 MB; the owner chose them over the painted ones, which stay as `raisin.glb` and `cranberry.glb`), plus **Oreo** (`oreo.glb`, 2.5 MB, square, a corner to the camera, cut level at half its height; the owner asked for it more golden and its side cookie darker: `tone` in `slice_scone.py`) and **Chocolate Cream Cheese** (`chocolate-cream-cheese.glb`, 1.6 MB, darkened from Rodin's salmon by `GAIN` in `fix_texture.py`, stretched 30% taller). These downloads are a million triangles each with their atlas in thousands of pieces (62% of the vertices on seams, the Classic's 7%), which decimation could only bring down to 420k triangles (17 MB). So `REBAKE` in `run.sh`: `decimate.py free` decimates by shape alone (45k triangles in about 3 minutes), then `rebake.py` gives the mesh a new atlas (charts by facing direction, packed in rows) and bakes the full mesh's colour, roughness and normal onto it, about a minute. The Matcha goes the same way (3.9 MB before, 1.7 MB now). The preview renderer (`render_scene.py`) shows gold specks on the Oreo's thin flakes that three.js does not; check new models in the browser.
  - **Lemon Coffee** (14 Nov): `lemon-coffee.glb`, 2.1 MB, built from the owner's first download (its second, with dark smudges on the top and cross-hatching on the sides, replaced it in `rodin-2.5/`, so rebuilding it now would use the second). Colour lifted to the photo's (`GAIN`), its photographed side to the camera, its crumb photo's contrast toned down (`contrast`).
  - **Matcha and Chocolate Cream Cheese** are cut upright 7:3 (`'split': 'upright'` in `slice_scone.py`): the larger piece turns its cut face to the camera, which is the cut-face photo (image B) mapped on whole, its grey background filled from the face's edge; the smaller piece floats up behind it on the right, showing its face mirrored, so the pair is no wider than a round scone (side by side, the ingredients were pushed off the canvas).
  - **Each flavour's own ingredients float with it** (14 Nov, owner): cranberries, raisins, a chocolate sandwich cookie twisted open, a puff of matcha, a block of cream cheese with a scoop out, a broken piece of chocolate, chocolate chips, a lemon slice with a curl of zest, coffee beans, all built in code like the others (`ingredientShapes.js`), at about their real size. Every named ingredient, the four every scone has included, is dealt a place round the scone afresh each time it is shown (owner, 14 Nov: "the flour top left for one, bottom right for another"): three places down each side, dealt alternately left and right so the sides stay even, and one below the scone only for a seventh (`PLACES`, `dealPlaces`); the whisk is mirrored on the right so it leans away from the scone. A scone wider than a round one pushes everything out by the difference. Each needs the owner's approval.
- **Owner's changes of 14 Nov to the cabinet and the product.**
  - The café sells only the top shelf's scones, so the bottom shelf's name plaques are painted out of the cabinet still (`resources/source/images/cabinet_v4.png`, each row under a plaque filled between the wood either side) and of the 360° photo (`pano_v19_4x.png`, the plaques found inside measured boxes, as they lean round the curve). `cabinet_v3.png` and `pano_v18_4x.png` keep them.
  - No frame round a scone in the cabinet: pointed at or focused, the scone lifts towards the visitor (a copy of the still's pixels under the button, faded at its edges, raised and brightened) under a warm light, its shadow on the shelf; keyboard focus adds a ring of lamp light on the shelf. The cued scone breathes with its beacon.
  - The way back from a flavour (and its walk-in offer), the sound switch and Find us are off for now (`SHOWS_CORNER_CONTROLS` in `Experience.tsx`); Escape and the browser's back button still leave a flavour. The strip of flavours starts at the left edge while Find us is off.
  - The strip's thumbnails are each flavour's whole scone, cut out of its image A (`public/experience/photos/whole/`), floating over a soft shadow, each on its own beat; the open flavour's is larger in warm light. The old square thumbnails (`public/experience/photos/thumbs/`) are no longer used.
    - A later Rodin run was downloaded on 14 Nov (`resources/source/3d/raisin/rodin-2.5/`): tall and flaky like the photo, with raised raisins and a glossy top, much closer to the photo when whole. `SCONE_MODEL=raisin-rodin` builds it as `raisin-rodin.glb`, but the download has a million triangles in an atlas of very many small charts (62% of its vertices on seams, the Classic's 7%), so decimation stops at about 420k triangles and the model comes out at 17 MB. It is not in the site. Split open, its top half's front edge also hangs in ragged flaps. Still open: a download with fewer triangles and a cleaner atlas, or re-unwrapping and baking it with a tool the project doesn't have yet.
- **M6: Testing.** Continuity at each handoff, the budgets in section 12, every breakpoint, keyboard and screen reader, reduced motion, WebGL 2 off, video blocked, sound muted.
- **M7: Deploy.** To the owner's host, or Laravel Cloud if there's none. Long cache lifetimes on media. Models then need versioned URLs: until then the viewer asks the server on every visit whether a model has changed (`fetchModel` in sconeViewer.js), because a browser otherwise keeps showing an old model for a while after a rebuild (seen 2 Nov).

## 10. Asset production guide (owner)

> Platform notes are from searches on 26 Oct 2026. Models and prices change quickly: **before paying, check in the app that the model takes a start frame and an end frame, outputs 1080p without a watermark, and that your plan allows commercial use.**

### 10.0 Platforms

| Platform | Models to use | Start + end frame | Notes |
| --- | --- | --- | --- |
| **Higgsfield** (recommended place to start) | Kling 3.0, Veo 3.1 Fast, Wan | Yes: Kling 3.0 takes a start frame, an end frame or both; Veo 3.1 on Higgsfield has a "Start & End Frame" mode on the Fast variant. | Everything in one place, so it's easy to compare. Veo is expensive there (about 80 credits for 8 s at 1080p; a 5 s Kling 3.0 clip at 720p is about 10). Kling's multi-shot mode may not take an end frame: use single-shot. |
| **Kling** (kling.ai, direct) | Kling 3.0 Pro | Yes ("Add End Frame" in Image to Video) | Strong camera moves. Kling 4.0 (up to 10 keyframes, 30 s) was announced in late Sept 2026 but is in limited beta; if you have access, it can do the whole walk-in in one generation (10.4, option K4). |
| **Google Flow** (Veo 3.1) | Veo 3.1 | Yes ("Frames to Video" / "First and Last Frame") | Good at stable architecture and realistic light. Clips of 4, 6 or 8 s. It adds audio; Claude strips it. Check Google's terms for commercial use on your plan. |

**Recommendation:** start on Higgsfield with **Kling 3.0** for every clip (cheap enough to make many takes), then run the best two prompts again on **Veo 3.1** and keep whichever is better. Use the same input images on both.

**General tips for every clip:**

- Upload the images at full size. 16:9, 1080p.
- One clip, one camera move. Say exactly where the camera goes, and that everything else stays the same.
- If the platform has a negative prompt, use: `people, hands, cars, animals, text changes, label changes, warping, morphing, flicker, extra objects, camera shake, cuts, transitions, fade`.
- Make 3 to 8 takes per prompt. **Reject** any take where a label, scone, lamp, sign or piece of furniture changes, appears or disappears, or where the end does not land on the end frame.
- Download the original file (MP4), never a screen recording, and keep the platform, model and prompt in the file name, e.g. `clipB_kling3_v2_take4.mp4`.

### 10.1 Exterior master (do first)

The 1280 × 720 exterior is too small for 1080p video and large screens.

- **Best:** re-export the original render at 2560 × 1440 or larger from the tool that made it.
- **Otherwise:** upscale `public/experience/stills/exterior.jpg` 2× with an upscaler such as Topaz Gigapixel or Magnific, set to keep detail and not invent new detail. Check that the door, the signs, the chalkboard text and the bell are unchanged.
- Save as `exterior_master.png`. Use it as the start frame of clips L and A.

### 10.2 Clip L: the exterior loop

- **Upload:** start frame `exterior_master.png`; end frame `exterior_master.png` (the same image, so the clip loops).
- **Length:** 5 s (Kling) or 6 to 8 s (Veo).
- **Prompt L1 (Kling 3.0):**
  > Locked-off static camera, no camera movement at all. A gentle breeze moves the orange flowers and the ivy leaves on the café front, a few petals drift down slowly, the wall lamps glow and flicker very slightly, and the dappled sunlight on the pavement shifts a little. The door, the windows, the signs, the chalkboard menu, the furniture and all text stay exactly as they are. No people, no cars. The last frame matches the first frame for a seamless loop.
- **Prompt L2 (Veo 3.1):**
  > A calm, cinematic still shot of a café storefront in warm late-afternoon light. The camera does not move. Only nature moves: orange trumpet flowers and ivy sway softly in a light breeze, a couple of petals fall, leaf shadows flicker on the wall and pavement. Everything else is perfectly still and unchanged. No people. Seamless loop.
- **Prompt L3 (shorter, for any model):**
  > Static camera. Light breeze through the flowers and leaves, soft flickering sunlight. Nothing else moves. No people. Loop.
- **If the loop jumps at the seam,** generate without an end frame and tell Claude; Claude can make it loop with a crossfade.

### 10.3 Clip A: the door

- **Upload:** start frame `exterior_master.png`; end frame `public/images/walk_in.png`.
- **Length:** 4 to 5 s. Generate at normal speed; Claude adds the speed ramp (fast start, easing out at the door) when editing, so you don't have to get the timing right in the generator.
- **Prompt A1 (Kling 3.0):**
  > One continuous first-person shot at eye height. The camera moves quickly and smoothly towards the café's wooden front door, slowing as it arrives. The door swings open inward, the small brass bell above the door frame swings, and the camera glides through the doorway into the warm café interior, ending exactly on the final image. Keep the storefront, the door, the signs and the interior exactly as in the images. No people, no camera shake, no cuts.
- **Prompt A2 (Veo 3.1, more cinematic):**
  > Cinematic dolly-in from the street to a wooden café door with a glass panel and a brass bell above it. The door opens inward on its own, the bell sways, and the camera passes through the doorway into a cosy café with brick arches, armchairs and a lit pastry cabinet on the right. One continuous take, steady and smooth, warm golden light. No people.
- **Prompt A3 (montage energy):**
  > Energetic push-in: the camera rushes from the pavement to the café door, the door swings open as the bell above it jingles, and the camera slows down and drifts gently into the café interior. Smooth, no cut, no people. Everything matches the start and end images exactly.
- **Check:** the door opens inward and on its hinge side; the bell is the one already above the door, not a new one; the last frame matches `walk_in.png`.

### 10.4 Clip B: from the door to the cabinet

- **Upload:** start frame `public/images/walk_in.png`; end frame `resources/source/images/cabinet_v3.png` (the cabinet still since 3 Nov, with a bare top).
- **Length:** 5 s.
- **Prompt B1 (Kling 3.0):**
  > Continue the same first-person shot without a cut. From just inside the doorway, the camera turns smoothly to the right towards the pastry cabinet, glides forward across the café floor and slowly pushes in until it faces the cabinet straight on at the height of the top shelf, ending exactly on the final image. The eight scones and their labels stay exactly the same: Classic, Cranberry, Raisin, Oreo, Earl Grey, Matcha Cream Cheese, Chocolate Cream Cheese, Lemon Coffee. No people, no new objects, no camera shake.
- **Prompt B2 (Veo 3.1):**
  > Smooth steadicam move inside a warm café: the camera pans right from the entrance to a wooden pastry cabinet with glowing shelves, then gently dollies in and straightens until the cabinet fills the frame, front-on. Every pastry and every label stays unchanged and readable. One continuous take. No people.
- **Prompt B3 (slower, if B1 and B2 are too fast):**
  > Slow, graceful camera move: turn right towards the pastry cabinet, then drift closer and settle straight in front of it. Calm and steady. Nothing in the café changes. No people.
- **Option K4 (only if you have Kling 4.0 with multiple keyframes):** one generation with keyframes `exterior_master.png` at 0 s, `walk_in.png` at about 3 s and `cabinet_v3.png` at about 8 s, using prompt A1 followed by B1. This gives the one take directly.
- **Check:** the camera turns right (the cabinet is on the right of `walk_in.png`); the labels are readable and unchanged at the end; the last frame matches `cabinet_v3.png`.

Clips A and B share `walk_in.png`, so Claude joins them on that frame into one file. It plays as one shot.

### 10.5 Clip C: to the overview (optional)

- **Upload:** start frame `public/images/cabinet.png`; end frame `public/experience/stills/overview.jpg`.
- **Length:** 4 s.
- **Prompt C1:**
  > The camera slowly pulls back from the pastry cabinet and turns slightly left to reveal the whole café: brick arches, the reading nook with armchairs, the lit flavour wall and the long counter. One smooth continuous move, ending exactly on the final image. Nothing changes. No people.
- Claude plays it backwards to come back to the cabinet, so one clip covers both directions.

### 10.6 The 3D scone (Earl Grey first)

Everything after the click is real-time 3D, so **no video is needed per flavour**: one 3D model per flavour, and the code does the zoom, split, float and rotation.

**Option 1, recommended: scan a real scone.**

1. Bake (or pick) a good-looking Earl Grey scone, and a second one to cut.
2. Break the second one open by hand along its natural split line (the ring round its middle), so the crumb shows on the broken faces.
3. Scan each half, and the whole scone, with a phone app: **Polycam**, **RealityScan** or **Scaniverse** (photo mode). 60 to 120 photos per piece, all the way round and from above and below, on a plain matte background, with soft even light (by a window, no direct sun, no flash).
4. Export each scan as GLB or OBJ with textures and send them to Claude, or hand them to a 3D artist for cleanup in Blender.

**Option 2: AI image-to-3D** (faster, less accurate; try several and compare).

- **Platforms:** Tripo, Meshy, Hunyuan3D and Rodin (all four are also on 3D AI Studio, which makes comparing easy).
- **Photos to upload:** the whole scone and each cut layer on a plain white or grey background, soft light, sharp focus; if the tool accepts several views, give front, side, back and top. `resources/reference/scones/earl_grey_1.jpeg` has a busy background and works poorly on its own.
- **Prompt (when a text prompt is allowed):**
  > A single round Earl Grey scone, golden-brown glossy top, pale crumb flecked with dark tea leaves, realistic bakery product, photorealistic PBR textures.
- **For the layers, one generation per layer:**
  > The top third of a round Earl Grey scone cut horizontally: golden-brown domed crust on top, a flat cut face underneath showing soft pale crumb flecked with tea leaves. Photorealistic.
- Expect to need cleanup: AI meshes usually need it before use in production.

**What Claude needs, either way** (Claude or a 3D artist can do the cleanup): the whole scone, which Claude splits in two along its own split line (as for Earl Grey), or two halves named `layer_top` and `layer_bottom`; real-world scale; at most 40k triangles in total; textures (base colour, normal, roughness). Claude adds the `explode` animation and compression (gltf-transform with Meshopt and KTX2).

### 10.7 The bell sound

- **Free libraries:** search "shop door bell", "door bell jingle" or "brass bell" on **Freesound** (filter: CC0) or **Pixabay Sound Effects**. Keep the licence page.
- **Or generate one with ElevenLabs Sound Effects:**
  > A small brass shop bell above a wooden café door jingles twice as the door opens. Warm, close, natural room tone, no music, about 2 seconds.
- Try two or three; Claude trims, levels and fades it, and syncs it to the door in clip A.

### 10.8 Ingredient models

The Earl Grey reference shows a flour mound, egg yolk in a glass dish, whipped cream in a glass bowl, butter cubes, a tea bag with string, and loose tea leaves and crumbs. Baking powder, sugar and salt can be added because they are in the recipe. The other flavours add: cranberries, raisins, Oreo cookies, matcha powder, cream cheese, melted chocolate, chocolate chips, lemon, coffee beans.

- **First choice: CC0 libraries** such as Poly Haven and Sketchfab (filter by CC0 or a licence that allows commercial use).
- **Otherwise AI text-to-3D** on the platforms in 10.6, for example:
  > A small pile of fresh cranberries, realistic, photorealistic PBR textures, game-ready.
- Each model: at most 8k triangles, 512 px textures. **The owner approves every model before it's used.**

### 10.9 The home page story (5 Nov)

Four clips, chained so that each one starts on the last frame of the one before. First make five keyframes in GPT, all in one conversation: make K4 first with `resources/reference/scones/classic.jpg` as the reference, then make the others by editing it, so the bowl, the camera and the light match. Check the five before making any video. Then make the clips in Google Flow: click the model name in the prompt box, then Video, then Frames, and drag the keyframes onto "+ Add start frame" and "+ Add end frame". Use Veo 3.1 Quality (Google retires it and Veo 3.1 Fast on 5 Dec 2026; Veo 3.1 Lite also takes both frames), 16:9, 8 s, downloaded at 1080p. Veo adds sound, which is dropped. If the end-frame slot is missing, the chosen model does not take one: switch to a Veo 3.1 model. Only the Classic's ingredients may appear (flour, baking powder, sugar, salt, whipping cream, butter, egg), and no butter packaging. Put the files in `resources/source/story/`: `k0.png` to `k4.png`, `1-gather.mp4`, `2-mix.mp4`, `3-shape.mp4`, `4-bake.mp4`, and the optional `hero-loop.mp4`. Claude extracts the frames, cuts out the scone so the giant word can sit behind it, matches the page colour, and compresses them.

Add this to every keyframe prompt:

> Product commercial still, locked-off static camera, front view from slightly above (about 25 degrees). The subject is centred and fairly small in the frame, filling only the middle third of the width, with lots of empty space around it. Seamless plain warm cream background, one even colour, no texture, no gradient, no vignette, no table edge, no horizon line. Soft warm daylight from the upper left, a soft contact shadow under the subject. Photorealistic, everything in sharp focus. No text, no logos, no packaging, no hands, no people.

| Keyframe | Prompt |
| --- | --- |
| K4 (first, with classic.jpg) | A single freshly baked classic scone, matching the reference photo: tall and round with straight sides, pale golden sides with a natural horizontal split around the middle, a glossy deep-golden egg-washed top with a few sparkles of sugar. It sits on a small square of parchment paper. |
| K3 (edit K4) | Same image, same camera, same background, same lighting, same parchment square in the same place. Replace the baked scone with the same scone before baking: raw pale cream-coloured dough cut into a neat tall round with straight sides, the top lightly brushed with egg wash, a light dusting of flour on the parchment. |
| K2 (edit K4) | Same image, same camera, same background, same lighting. Replace the scone and parchment with a wide, shallow matte off-white ceramic mixing bowl in the same place, holding a rough, shaggy scone dough: pale cream dough with small visible pieces of butter and a little loose flour. |
| K1 (edit K2) | Same image, same bowl, same camera, same background, same lighting. The bowl now holds the unmixed ingredients in separate small heaps: a mound of white flour, cubes of cold pale-yellow butter, a cracked egg with a bright yolk, a small pool of whipping cream, a small heap of white sugar. Nothing else. |
| K0 (edit K1) | Same image, same bowl, same camera, same background, same lighting. The bowl is empty. Above it, the ingredients float in mid-air in a loose arc: a soft cloud of falling flour, cubes of cold pale-yellow butter, a whole egg in its shell, a ribbon of whipping cream suspended in the air, a few grains of sugar. |

**Keyframes delivered (7 Nov):** `k0.png` to `k4.png` are in `resources/source/story/`, all 1672 × 941. The backgrounds differ by only a few shades (K0 is a little peachier), which the cut-out removes. K1 to K4 share one framing, but K0's bowl sits lower, so clip 1 tilts down to the bowl instead of holding still.

Each clip prompt below ends with: *Soft warm daylight from the upper left, everything in sharp focus. The plain warm cream background stays exactly the same throughout. No hands, no people, no tools, no text, no other ingredients.*

| Clip | First frame → last frame | Prompt |
| --- | --- | --- |
| 1-gather | K0 → K1 | Product commercial. Flour, cubes of butter, a cracked egg, a ribbon of cream and a sprinkle of sugar float above an empty cream ceramic bowl. They all fall into the bowl together in one smooth, steady motion at natural speed: the flour drops in as a soft cloud, the butter cubes tumble in, the egg slides out of its shell and the empty shell drifts away, the cream pours in and pools, the sugar sprinkles down. Everything settles into separate small heaps in the bowl. The camera tilts down slowly and smoothly until the bowl is centred, then holds still. Nothing new enters the frame. |
| 2-mix | K1 → K2 | Product commercial. A cream ceramic bowl holds separate heaps of flour, butter cubes, a raw egg, a pool of cream and a small heap of sugar. As if by magic, with no one touching them, the ingredients swirl and fold together: the egg and cream run into the flour, the butter cubes break into smaller pieces, and everything clumps into a rough, shaggy, pale yellow dough with small pieces of butter showing and a little loose flour on the sides of the bowl. Smooth, continuous motion. Locked-off static camera, the bowl does not move. |
| 3-shape | K2 → K3 | Product commercial. A cream ceramic bowl holds a rough, shaggy scone dough. As if by magic, the dough gathers itself into a soft ball and rises gently out of the bowl. The empty bowl slides smoothly down and out of the bottom of the frame, and a small square of parchment paper slides in underneath in the same spot. The dough settles onto the parchment, presses itself down into a thick round, and its sides straighten into a neat, tall round scone with straight sides and a smooth top. The top turns glossy as if brushed with egg wash, and a light dusting of flour falls onto the parchment. Locked-off static camera. |
| 4-bake | K3 → K4 | Time-lapse product commercial. A raw, unbaked scone with an egg-washed top sits on a square of parchment paper. It bakes in place: the dough puffs up slightly taller, the split around the middle of its side opens a little, the top slowly turns from pale yellow to a glossy deep golden brown, and the sides turn a warm pale golden. The lighting stays the same, no oven. Locked-off static camera, the scone and the parchment stay in exactly the same place. |
| hero-loop (optional) | K4 → K4 | Product commercial. A freshly baked golden scone on a square of parchment paper sits completely still. Thin, delicate wisps of steam rise slowly from its top and fade away. Nothing else moves. Locked-off static camera. (The same first and last frame makes it loop.) |

**First take of clip 1 (7 Nov, Flow, 720p):** it looked choppy and has to be made again. It ends on its own picture instead of K1 (no flour heap, the bowl still low), so clip 2 cannot start from it: put K1 in Flow's last-frame slot. Veo makes video in chunks of 8 frames, and the whole picture, background included, jumps slightly at each join, 3 times a second. The background also changes from peach to a yellower cream at 5.3 s, just as a new pour of cream comes in from the top. The movement is uneven too: almost still for the first 0.7 s, everything falling at once from 1 to 2.3 s, then 3 slow seconds. The new prompt asks for one steady movement at natural speed (not slow motion), with nothing entering the frame. When Claude builds the frame sequences, the cut-out removes the background jumps. Blending neighbouring frames hides the 8-frame jump, but it smears fast-falling flour, so it is used only on calm stretches.

**The ending (8 Nov):** after Bake, the finished scone lands on the café table in `resources/reference/Golden Scones with Jam and Iced Latte.png` (dark table, two scones, jam, clotted cream, iced latte), cropped to 16:9 as `resources/source/story/hero-end.png`. No video crosses from the cream background to the dark table. The page does the hand-off instead: K4's cut-out scone lifts out of the top of the screen as the stage turns dark, then clip 5 shows the scones falling into the plate from above. K5 is `hero-end.png` with the plate empty: no scones, no crumbs; everything else stays. Clip 5 runs K5 → `hero-end.png`, 6 s, with this prompt: *Slow-motion product commercial on a dark, moody tabletop. Locked-off static camera. Two freshly baked golden scones fall from above, out of frame, onto the empty plate: the first lands upright in the middle of the plate with a soft bounce, and a few crumbs scatter onto the plate and the table; a moment later the second lands behind it and comes to rest leaning against the first. Then everything holds still. Soft warm light from the left, exactly as in the frames. The background, table, stone slab, plate, iced latte, jam, cream, knife and linen never move or change. No hands, no people, no text.* Slow motion here gives the fall enough frames to scrub; a real fall lasts under half a second.

**Tabletop take (8 Nov, `Product_commercial_tabletop_setup_cc769b7a.mp4`):** `hero-start.png` → `hero-end.png`, setting the whole table in 8 s. Flow used both frames this time, so the end frame works. Replaced by the ending above: the first scone fades in like a ghost instead of falling, the second scone, jam and cream pop in together at about 4.5 s, jugs reach in from the top, and the last 3 s stand still. Flow's frames carry a thin black bar along the top, which is cropped off.

Clip 3 is the hardest: the bowl has to become a scone. If a few takes still melt the bowl into the scone, the page can crossfade from K2 to K3 for that step instead, or a middle keyframe (a ball of dough on the parchment) splits it into two easier clips.

## 11. Handing assets to Claude

- Put raw files in `resources/source/` (not served to visitors), in these folders: `video/` (the chosen takes; rejected takes can stay on your computer), `audio/`, `3d/<flavour>/` (ChatGPT's images A and B as `<flavour>_whole.png` and `<flavour>_crumb.png`, and each Rodin download in its own subfolder), `3d/ingredients/<ingredient>/`, `images/` (the café pictures). Superseded files go to `archive/`. Claude makes the web versions in `public/experience/{clips,audio,models}/`.
- Raw videos are large: Claude adds `resources/source/video/` to `.gitignore` (with your OK) and commits only the compressed web versions.
- Tell Claude which take is the chosen one for each clip, e.g. "clip A: `clipA_veo31_v2_take3.mp4`".
- Claude then reports back with the result in the browser before moving on.

## 12. Performance budgets

| Measure | Target |
| --- | --- |
| First frame (exterior still) | Rendered by Laravel, needs no JavaScript |
| JavaScript before the door responds, gzipped | at most 130 KB (now 114 KB, 2 Nov) |
| 3D code, gzipped, loaded when the cabinet appears | at most 300 KB, plus the KTX2 transcoder (about 260 KB, cached). Now 167 KB (2 Nov): three.js 149 KB, shared by the 360° view and the 3D scone, plus the scone and its ingredient shapes, 18 KB. |
| Café overview photo | 2.2 MB at 4096 × 2048, loaded 1.5 s after the cabinet appears |
| Exterior still at 1920 px | at most 300 KB |
| Exterior loop | at most 2.5 MB at 1080p; does not delay the first frame |
| Walk-in take (A + B) at 1080p | at most 6 MB, with a 720p version for phones |
| Bell | at most 50 KB |
| Each scone model / shared ingredient set | at most 2.5 MB / 2 MB |
| Largest contentful paint on 4G | 2.5 s or less |
| Frame rate | 60 fps on desktop, 30 fps or more on a mid-range phone |

## 13. Known issues and open questions

- **Delivered assets (29 Oct):**
  - Clip A (`clipA_kling_v1.mp4`, Kling, 1080p): good. Its KlingAI watermark is removed with `delogo` (a soft patch shows if you look for it); a clean download would remove the patch. The chalkboard text garbles while the camera moves.
  - Clip B (`clipB_grok_v1.mp4`, Grok): only 752 × 416, so it is soft on large screens and phones, its labels are unreadable, and the counter top and background swap partway through (section 10.4). Regenerate it, ideally on a tool that pins the first and last frame (Kling 3.0 on Higgsfield), at 1080p.
  - Exterior loop (`locked_off_static.mp4`, 1364 × 768): loops seamlessly and lines up with the still; garbled text is covered from the still.
  - Bell: the first `.mov` had no audio track; `door_bell_sound_effect.mp3` (29 Oct) replaced it and is in use.
- **Cabinet background (29 Oct):** `cabinet.png`'s background above the countertop did not match `overview.jpg`, the one true interior, so clip B swapped the counter-top objects partway. `cabinet_v2.png` (now in `resources/source/archive/cabinet-v2/`) fixes it: the background is a crop of `overview.jpg`'s back wall (coffee corner, flavour tiles, plants, grinders, window), scaled to the straight-on view and blurred like the original depth of field; the two glass domes and everything from row 210 down are the original pixels (checked identical), so the hotspots do not move. It becomes the cabinet still and clip B's last frame together, once clip B is regenerated from `walk_in.png` to `cabinet_v2.png` on a tool that pins both frames (Kling 3.0). Swapping the still before that would show a background change where clip B hands over.
- **Cabinet still with a bare top (3 Nov):** superseding the note above, the owner wanted the cabinet still's top as bare as the 360° photo's, so the morph between them stays one picture. `cabinet_v3.png` is the cabinet still now. Until clip B is regenerated to end on it (10.4), the walk-in's last 0.25 s shows the counter top change where clip B hands over: the glass domes and the old background fade out.
- **Walk-in length:** 11.4 s door to cabinet with the current clips. The move into the 360° overview takes about 3.1 s (the 1.3 s fold back, then the 2.0 s pull back, overlapping) and back 1.65 to 2.7 s (a turn of 0.35 to 1.4 s, then the 1.3 s unfold); only the doorway fallback still plays all of clip B (about 6 s each way). Faster: shorter takes, or raise `rate` on a clip in `CLIPS`.
- **Earl Grey model (2 Nov):**
  - **Licence:** the model was made during Hyper3D's 7-day trial. Its terms tie commercial use to the plan, and only the paid Creator plan says "any use". Before launch, get written confirmation from Deemos (`hello@deemos.com`) or download the final model during a paid month. TRELLIS.2 (MIT licence) is the free fallback.
  - **Triangle count:** 54k against the 40k target in 10.6. Claude's own decimator keeps texture-seam vertices fixed, which sets that floor. glTF Transform (Meshopt, KTX2, better simplification) would roughly halve the file, but downloading it needs the owner's OK.
  - **Crumb specks:** the crumb photo's specks are round, like poppy seeds. A regenerated `earl_grey_crumb.png` drops straight into `run.sh`.
  - **Folded triangles:** about 56 tiny triangles at the rim of the cut face the wrong way, because the cut folds through the groove. Both materials are double-sided, so they leave no gaps.
- **Raw files in git:** `resources/source/` holds about 33 MB of raw takes. Decide whether to commit them or add `resources/source/video/` to `.gitignore` and keep them elsewhere.
- **The dark flash on the way back to the cabinet (fixed 3 Nov):** GSAP writes into the vars object it is given (a timeline's `set()` adds its `parent` and `duration`), and `showOnly` handed it the shared `IDENTITY`. After the first move that ended at the cabinet, every later `gsap.set(…, { ...IDENTITY })` carried that finished timeline as its parent and never ran. Coming back from the 360° view, the cabinet layer therefore stayed hidden under the dissolve, and the screen went dark until the cabinet state faded the cabinet in. That is the flash the owner saw. `IDENTITY` is frozen now (handing it to GSAP as is would throw) and is only ever spread into a fresh object.
- **The 360° overview (2 Nov):**
  - Check it on real iOS and Android phones: swipe, pinch, how smooth the moves are, and memory (the photo takes about 43 MB of GPU memory with its mipmaps).
  - On a phone the cabinet still is a small fitted strip, so the photo's cabinet shrinks into it as it unfolds while the rest of the photo dissolves into the blurred backdrop; on a desktop it unfolds to fill the screen.
  - The photo is 4096 px wide, the largest every WebGL 2 device in use can hold, so it is soft when zoomed in on large retina screens. A 6144 px copy for large screens (about 2 MB more) would be sharper.
  - `clips/to-overview.mp4` (clip B played backwards) now plays only in the doorway fallback.
- **README.md** describes the old site. Rewrite it after M2.
- **Completion events** carry no flavour, so the scenes kill timelines on every state change. A durable fix is to add the flavour to `ZOOM_FINISHED`, `REVEAL_FINISHED`, `SWAP_FINISHED` and `RETURN_FINISHED`.
- **A failed flavour stays static** even if a later retry loads. Decide whether a retry should switch back to 3D.
- **Cabinet scone shapes:** the cabinet render's scones are domed, the real ones are pucks, so the 2D-to-3D handoff is a crossfade (section 3, decisions).
- **Landscape phones:** only about 240 px of height is left for the card, so it scrolls inside itself. Revisit with the M4 layout.
- **Phones in portrait:** Find us sits over the bottom of a long card while it scrolls.
- **Open with the owner:** final descriptions; WhatsApp, address and hours; the vector logo and typefaces; the deploy host; the decisions in section 3.

## 14. Working on this repo

**Setup on a new machine:**

```bash
git fetch --tags && git checkout version_3
composer install
cp .env.example .env && php artisan key:generate   # if .env is missing
npm install            # .npmrc sets ignore-scripts=true
npm run build          # or: npm run dev
```

The site is served by Herd at `https://scoffee.test`. A leftover `public/hot` file from another machine makes the page load scripts from a dev server that isn't running: delete it, or run `npm run dev`.

**Checks:**

```bash
npx tsc --noEmit
npx vitest run
php artisan test --compact
vendor/bin/pint --dirty --format agent   # after any PHP change
npm run build
```

**On the original Windows machine,** node, npm, php and git are not on Claude Code's shell PATH. Prefix commands with:

```powershell
$env:Path = "C:\Users\User\.config\herd\bin;C:\Program Files\nodejs;C:\Users\User\AppData\Local\GitHubDesktop\app-3.6.9\resources\app\git\cmd;" + $env:Path
```

**Conventions** (see also `CLAUDE.md`): 4-space indent, single quotes, JSDoc on exports, UPPER_CASE constants at the top of a module. No new dependencies or top-level folders without the owner's approval. Pest for PHP, Vitest for TypeScript. Run Pint after PHP changes. Pin npm packages to releases at least two weeks old.
