# scoffee

A one-page brochure site for **scoffee**, a small handmade scone and coffee brand.

*Handmade Bakes | Honest Ingredients | Baked Fresh Daily*

> **How it was built:** this site is vibe-coded. Lim Soo Yi set the idea, the page flow, the scenes and the brand look, made the 3D scone models with AI tools and reviewed every version; Claude Code, an AI coding agent, wrote the code. The current version uses React, TypeScript, three.js and GSAP on a Laravel host. It is not deployed yet. The notes below describe the first version.

The landing page is a short, hands-on **baking journey**: gather the ingredients, mix, roll, cut two scones, bake them, and they end up on a slate plate with one split open to show its cream and jam. Below it, the menu is a **flavour lab**: every flavour stands in a lineup as its own 3D scone, studded with its cranberries, raisins, chocolate or tea. Pick one and it glides up close, splits open, and what goes into it floats out around it with a caption under each ingredient.

- **Front end:** Vite, vanilla JavaScript (ES modules), plain CSS with custom properties. No framework.
- **Logo:** the scone-and-bunny mark sits beside the wordmark in the header ([public/images/logo-mark.png](public/images/logo-mark.png), cut from the logo artwork with a transparent background). **The 3D version is switched off for now** (`SHOW_HERO_LOGO` in [src/three/scene.js](src/three/scene.js)); set it to `true` to bring it back. When on, it is rebuilt in 3D in the hero ([src/three/logo/logoMark.js](src/three/logo/logoMark.js)): the baking journey ends with the plate giving way to it, the bunny sleeps and breathes, twitches an ear now and then, perks up on hover, wakes with a hop and a burst of crumbs when clicked or tapped, and the logo makes one turn as the hero scrolls away.
- **Libraries:** [three](https://threejs.org), [gsap](https://gsap.com) + ScrollTrigger, [lenis](https://lenis.darkroom.engineering). Nothing else.
- **Host:** a Laravel 13 app that serves a single Blade view. There is no backend logic in v1 (no ordering, cart, login or CMS).

## Running it

Requirements: PHP 8.4, Composer, Node 20.19+.

```bash
composer run setup   # first time only: dependencies, .env, app key, database, first build
npm install && npm run dev
```

Then open the site:

- **Laravel Herd:** it is already served at `http://scoffee.test`.
- **Without Herd:** use `composer run dev` instead of `npm run dev`. It starts the PHP server and Vite together; open `http://localhost:8000`.

`npm run dev` starts the Vite dev server (hot reload). The page itself is always served by Laravel.

```bash
npm run build              # production assets -> public/build
php artisan test --compact # feature tests
```

To watch the journey again in the same tab, use **bake again** in the hero, or clear the tab's session storage (completion is remembered per tab session).

## Look and feel

Taken from two references: the printed scoffee menu, and a product photo of a filled scone on a slate plate.

**From the printed menu:** cream paper with fine dark speckles; a lowercase wordmark in a heavy serif with open tracking; uppercase, widely tracked sans-serif headings with a thin rule; a light humanist sans for body copy.

**From the product photo:** low, warm window light from the upper left and slightly behind, soft shadows falling toward the viewer, a warm orange-brown wood table, a dark slate plate with a hand-cut rim, a blurred cream wall behind, and a slightly muted, filmic colour.

| Role | Colour | Where it comes from |
| --- | --- | --- |
| Paper | `#F1E9DA` | Menu background |
| Ink | `#3A2318` | Menu headings and wordmark |
| Muted ink | `#6A5345` | Secondary text (darkened for AA contrast on the tinted menu) |
| Copper accent | `#B5651D` | Rules, focus details, oven knobs |
| Wood | `#B47B4F`, planks `#AA7247` to `#BC8456` | Table in the photo |
| Slate | `#2B2A28` | Plate in the photo |
| Crust | `#E6C98F` sides to `#C8914E` browned top | Scone in the photo (the Classic flavour is `#E9B25A`) |
| Clotted cream | `#F4ECD9` | Filling in the photo |
| Jam | `#8E1B2C` | Filling in the photo |
| Wall | `#D9CCB9` | Background of the photo |

**Mood:** cozy, editorial, flat-lay food photography. Matte "soft clay" 3D (simple rounded shapes, roughness around 0.9, no attempt at realism), long soft shadows, a gentle vignette and moving film grain while baking, and small lowercase captions ("flour", "cold butter", "fresh milk", "egg").

## The baking journey

Six stages, about 20 to 30 seconds with a visitor's help. The page is locked to the top (Lenis stopped) while it plays.

| Stage | The visitor... | Idle assist / keyboard |
| --- | --- | --- |
| 01 gather | drags flour, butter, milk and egg into the bowl (puff on landing, contents rise) | drops the next ingredient in |
| 02 mix | stirs in circles inside the bowl; the angle travelled blends the bits into one dough | stirs a quarter turn |
| 03 roll | drags the rolling pin back and forth; distance rolled flattens the ball into a disc | rolls one stroke |
| 04 cut | aims the cutter and taps twice ("two scones, our minimum"); rounds lift onto the tray | stamps at a free spot |
| 05 bake | drags the tray into the oven or holds **hold to bake**; scones rise and brown behind the glass, timer ring fills | slides the tray in, then bakes |
| 06 enjoy | watches: scones hop onto the plate, the kitchen fades, the camera settles at 3/4, the plate gives way to the 3D logo, the wordmark fades in | speeds it up |

**Ways out, all of which unlock the page:** finishing, **skip** (always visible), `Escape`, any in-page link (nav, skip link), an error in a stage, and a failed download of the 3D code. `prefers-reduced-motion` and browsers without WebGL 2 never start it; the hero shows the video backdrop instead.

**Input:** Pointer Events (mouse, pen and touch) on the canvas, raycast onto the table. `touch-action: none` is set on the canvas only while the journey runs. `Space`, `Enter` and the arrow keys advance the current stage. After 4 seconds without input, the stage starts completing itself.

**Memory:** completion is stored in `sessionStorage` (`scoffee:journey`). A repeat visit in the same tab session starts at the 3D logo, with **bake again** to replay.

**Sound:** a toggle exists in the markup but is hidden, and [src/three/journey/sound.js](src/three/journey/sound.js) is a stub. No audio ships in v1.

### Tuning it

| To change... | Look at |
| --- | --- |
| Idle delay, progress easing | constants at the top of [journey.js](src/three/journey/journey.js) |
| How much stirring, rolling or baking a stage needs | constants at the top of each file in [stages/](src/three/journey/stages/) |
| Hints and captions | each stage's `hint` and `captions()` |
| Where things sit on the table (landscape vs portrait) | `LAYOUTS` in [kitchen.js](src/three/journey/kitchen.js) |
| Camera framing per stage | `POSES` in [cameraRig.js](src/three/journey/cameraRig.js) |
| Step labels, skip, bake button | the journey markup in [welcome.blade.php](resources/views/welcome.blade.php) |

Each stage has the same interface: `enter()`, `update(delta, progress)`, `onPointer(info)`, `advance()`, `assist(delta)`, `isComplete()`, `exit()`, `captions()`, plus `hint` and `progress` (0 to 1). The state machine eases `progress` and the stage turns it into visuals; nothing stage-specific lives in the render loop.

## The hero video

[public/videos/hero.mp4](public/videos/hero.mp4) is the whole hero for now: the wordmark, tagline and "See the menu" button are removed (a visually hidden `<h1>` stays for screen readers and search), and the 3D logo is switched off. It is played by [src/sections/heroVideo.js](src/sections/heroVideo.js). Its poster, [hero-poster.jpg](public/videos/hero-poster.jpg), is the video's first frame; if you swap the video, grab a new first frame for it.

- **Layers, bottom to top:** video, petal canvas, a soft vignette, then the shared 3D canvas (used by the journey) and the shop bell.
- **Shop bell:** an SVG brass bell on the glass door's top-right corner, pinned to that spot in the video through its crop and parallax. Hovering nudges it; clicking or tapping (or `Enter` / `Space`, it is a button) swings it, lets the clapper lag behind, plays a synthesised chime, and sends out sound rings that shake the nearby petals. With reduced motion it stays still and only chimes.
- **Portrait screens** frame the video on the door (`object-position: 32%`), so the bell is in view on phones.
- **Mouse:** the video drifts away from the cursor and zooms slightly; hovering the hero slows playback to 0.6x. Petals and leaves sit over the video's own flowers and vines (positions and colours are sampled from a frame); the cursor blows them away and rocks the ones nearby, and springs bring them home.
- **Touch:** no parallax. A tap sends out a ripple that scatters the petals around it; scrolling is never blocked.
- **When it runs:** only while the hero is on screen and the tab is visible. It stays hidden and paused while the baking journey's kitchen covers the hero, and fades in as the table clears.
- **Reduced motion:** paused on the poster, nothing else moves.
- **Devices:** fewer petals on phones and on low-end devices (4 or fewer CPU cores, or 4 GB or less memory).

| To change... | Constant in [heroVideo.js](src/sections/heroVideo.js) |
| --- | --- |
| Parallax distance, zoom, smoothing | `PARALLAX` (`shift` in px, `baseScale`, `hoverScale`, `ease`) |
| Number of petals and leaves | `PARTICLE_COUNT` (`desktop`, `mobile`, `lowEnd`) |
| Petal size, leaf share, shadow | `PARTICLE_SIZE`, `LEAF_SHARE`, `PARTICLE_SHADOW` |
| Which video colours become petals and leaves | `PALETTE` (hue, saturation, lightness ranges, plus `fallback` colours) |
| How hard the cursor blows, and its reach | `WIND` (`radius`, `push`, `gust`, `sway`) |
| How fast they drift back | `SPRING` |
| Idle trembling | `FLUTTER` |
| Tap ripple size, strength, colour | `RIPPLE` |
| Hover slow-motion | `PLAYBACK` (`hovered: 0.6`, `seconds`) |
| Bell position on the door, swing, chime volume and pitch | `BELL` (`anchor` is in video pixels) |
| Bell look | the SVG in [welcome.blade.php](resources/views/welcome.blade.php) (gradients `bell-brass`, `bell-plate`) |
| Portrait framing | `object-position` under `@media (orientation: portrait)` in [layout.css](src/styles/layout.css) |
| Vignette | `.hero__shade` in [layout.css](src/styles/layout.css) |

## The flavour lab (menu)

Modelled on the "pick a flavour" pages of drinks brands such as Ciao Energy.

| View | What happens |
| --- | --- |
| Lineup | A grid of tiles (2, 3 or 4 columns by width). A scone stands on each, idly turning; hover or focus lifts it. |
| Close-up | The picked scone flies to the close-up spot, its lid lifts to show the crumb (and cream and jam on Classic, cream cheese on the cream cheese flavours), and its ingredients pop out around it. Drag to turn it. The section tints to the flavour's colour. |

**Getting around:** click a tile; **All flavours**, `Escape`, **Previous** / **Next**, and `←` / `→` inside the close-up. Focus moves to the flavour's name on opening and back to its tile on closing. On a phone the page scrolls the close-up into view.

**How it is wired:** the DOM is the layout. Every tile has a `[data-tile-spot]` and the close-up has a `[data-focus-spot]`; [flavourLab.js](src/three/lab/flavourLab.js) reads their boxes every frame and draws each scone over its spot, so all sizing is done in CSS. [menu.js](src/sections/menu.js) only writes `labState.selected` and `labState.hovered` ([src/labState.js](src/labState.js)); the scene catches up each frame. The lab uses soft contact shadows, not the kitchen's shadow map.

**Without 3D** (no WebGL, or the 3D code fails to load) the tiles and close-up show the flavour photos instead. Reduced motion keeps the 3D but makes every change instant and holds the scones still.

| To change... | Look at |
| --- | --- |
| Scone size on a tile / up close, ingredient size, where ingredients float | `TILE_FILL`, `FOCUS_FILL`, `INGREDIENT_FILL`, `INGREDIENT_SLOTS` in [flavourLab.js](src/three/lab/flavourLab.js) |
| Timing, spin, lift, how far the lid opens | the other constants at the top of the same file |
| How an ingredient looks | its builder in [ingredients.js](src/three/lab/ingredients.js) |
| How baked-in bits look (size, gloss, how deep they sink) | `BIT_KINDS` in [scone.js](src/three/scone.js) |
| Close-up spot height, columns, panel layout | `.flavour-lab` and friends in [layout.css](src/styles/layout.css) |

## Where things live

```
resources/views/welcome.blade.php   Page markup, static copy, journey controls
resources/views/components/         <x-tagline />
src/
  main.js              Boot order; decides journey vs static hero; loads the 3D chunk
  lenis.js             Lenis smooth scroll, driven by GSAP's ticker
  motion.js            GSAP + ScrollTrigger registration, prefers-reduced-motion flag
  nav.js               Anchor scrolling, focus handling, current-section marker
  reveal.js            Reveal-on-scroll helper
  sconeState.js        Shared state the journey and menu write, the scene reads (hero scone)
  labState.js          Which flavour is open or hovered in the flavour lab
  sections/            hero.js, heroVideo.js (video backdrop, parallax, petals), menu.js, about.js, contact.js
  three/
    scene.js           The one renderer/canvas, lights and shadows, render loop, resize, pause
    scone.js           The procedural scone (the only file that knows its shape)
    particles.js       Drifting flour around the finished scone
    logo/
      logoMark.js      The 3D scoffee logo in the hero: scone, bunny, sleep / twitch / wake, crumbs
    lab/
      flavourLab.js    The menu's lineup and close-up: one scone per flavour, ingredients, captions, drag to turn
      ingredients.js   The 3D ingredients (cranberries, cocoa spoon, tea bag, lemon...); reuses the journey's flour, butter, milk, egg
    quality.js         Phone/desktop budgets and the low-FPS guard
    textures.js        Wood planks and the soft dot, drawn on canvases
    journey/
      journey.js       State machine: stages, idle assist, keyboard, skip, session memory, unlock
      kitchen.js       Builds every prop and the scene hierarchy; layouts per orientation
      cameraRig.js     Camera poses per stage, blended into the page camera at the end
      pointer.js       Pointer Events -> raycast -> point on the table
      ui.js            Steps, hint, captions, bake button, skip / bake again
      sound.js         Sound toggle stub
      stages/          gather, mix, roll, cut, bake, enjoy
      objects/         table, bowl, flour, butter, milk, egg, spoon, rollingPin, board,
                       dough, cutter, tray, oven, plate, particles, materials
  data/
    menu.json          The flavours
    ingredients.json   Ingredient names (captions, lists) and swatch colours
    photos.js          Placeholder -> real photo lookup
  styles/              base.css (tokens, reset), layout.css, components.css
public/images/         SVG placeholders (hero/, scones/, about/)
```

### How the 3D fits together

There is one fixed, full-viewport canvas and one renderer. Three things are drawn on it, each placed every frame over a DOM stage: the "kitchen" group (the journey) and the 3D logo that replaces its plate at the end, both over the hero's stage, and the flavour lab's scones over the menu's tiles. During the journey the camera leaves the page's straight-on view for top-down poses over the kitchen; at the end it eases back to the page view, where the logo then grows in and scrolls away with the page.

Sections never import three.js. They write plain values on `sconeState` (`split`, `plate`, `logo`, `logoTurn`, `color`) and `labState` (`selected`, `hovered`), and the scene reads them each frame. That keeps three.js (about 154 kB gzipped) out of the initial bundle (about 53 kB gzipped).

Rendering pauses whenever neither stage is near the viewport.

## Editing the menu

Flavours live in [src/data/menu.json](src/data/menu.json). The tiles, the close-up and every 3D scone are generated from it.

| Field | Purpose |
| --- | --- |
| `id` | Unique, kebab-case. Also the image basename. |
| `name` | Shown on the tile, in the close-up and in the photo alt text. |
| `price` | A number. Formatted as `RM 5.50`. |
| `description` | One sentence. |
| `color` | Hex colour for the 3D crust and the section tint. The first flavour's colour is also what the journey bakes to. |
| `crumb` | Optional. Colour of the inside; defaults to a paler shade of `color`. |
| `image` | Placeholder path under `public/`, e.g. `/images/scones/classic.svg`. |
| `ingredients` | Ids from [ingredients.json](src/data/ingredients.json), in the order they float out (up to 5 slots). Each id needs a builder in [ingredients.js](src/three/lab/ingredients.js). |
| `bits` | Optional. What is baked into it: `kind` (`berry`, `raisin`, `chunk`, `cookie`, `cheese`, `fleck`), `color`, `count`. |
| `filling` | Optional. What shows when it splits open: any of `"cream"`, `"jam"`. |

To add a flavour, add an entry and give it an image (copy and edit one of the existing SVGs until you have a photo). To add an ingredient, add it to `ingredients.json` and a builder to `BUILDERS` in `ingredients.js`.

The currency symbol is the `CURRENCY_SYMBOL` constant at the top of [src/sections/menu.js](src/sections/menu.js).

## Replacing placeholder photos

Drop the real photo next to its placeholder, **with the same basename**:

```
public/images/scones/classic.svg     placeholder (keep it)
public/images/scones/classic.jpg     your photo  (add this)
```

That is all. No code or JSON changes. `.jpg`, `.jpeg`, `.png`, `.webp` and `.avif` are picked up; if no photo exists the placeholder is used.

The list of real photos is read when Vite starts, so **restart `npm run dev`** after adding one (and run `npm run build` before deploying).

| Photos | Folder | Shape |
| --- | --- | --- |
| Flavour lab: tiles and close-up without 3D, and "the real thing" thumbnail in the close-up | `public/images/scones/<flavour id>.*` | Square, 600 x 600 or larger |
| About: `shaping-dough` | `public/images/about/` | Portrait 4:5 |
| About: `fresh-from-the-oven`, `scone-and-coffee` | `public/images/about/` | Landscape 4:3 |

Photos are cropped to fit. When you replace a photo, update its `alt` text in [welcome.blade.php](resources/views/welcome.blade.php).

Real photos are in for the three About slots, and Classic, Raisin and Matcha Cream Cheese. Cranberry, Chocolate Cream Cheese, Earl Grey, Oreo and Lemon Coffee still use placeholders.

## Swapping in a GLB model

v1 ships no model: the scone is generated in [src/three/scone.js](src/three/scone.js), the only file that knows how a scone is made. `createScone()` returns a scone object that everything else drives:

| Member | Used for |
| --- | --- |
| `root` | The `Group` added to the scene |
| `setFlavourColor(color)` | Tints the crust and crumb (raw dough in the journey, flavours in the menu) |
| `setSplit(progress)` | 0 = closed, 1 = lid lifted |
| `setSpin(angle)` | Rotation about the vertical axis |
| `dispose()` | Frees geometries and materials |

`SCONE_DIAMETER` and `SCONE_BASE_Y` (also exported) size the scone to a stage and rest it on surfaces. Internally `createScone()` builds meshes and passes them to `assembleRig()`, which creates the hinge and spin groups the setters drive. A model only has to supply meshes to that same function.

1. Export a GLB with nodes named `bottom`, `top`, `cream` and `jam`, centred on the cut between the halves, about 2 units wide, Y up. Give the crust a material named `crust` and the cut faces one named `crumb`.
2. Put it at `public/models/scone.glb`.
3. Add this to `scone.js`:

    ```js
    export async function loadSconeModel(url) {
        const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
        const { scene: model } = await new GLTFLoader().loadAsync(url);
        const part = (name) => model.getObjectByName(name);
        const material = (name) => {
            let found = null;
            model.traverse((object) => {
                if (object.material?.name === name) found = object.material;
            });
            return found;
        };

        return assembleRig({
            baseParts: [part('bottom'), part('cream'), part('jam')],
            lidParts: [part('top')],
            cream: part('cream'),
            jam: part('jam'),
            materials: {
                crust: material('crust'),
                crumb: material('crumb'),
                cream: part('cream').material,
                jam: part('jam').material,
            },
        });
    }
    ```

4. [src/three/journey/kitchen.js](src/three/journey/kitchen.js) creates the two scones with `createScone()`. Load them with `await loadSconeModel('/models/scone.glb')` instead, which makes `createKitchen` async; `await` it in [scene.js](src/three/scene.js), make `createScene` async, and `await` that in [main.js](src/main.js).
5. Set `SCONE_DIAMETER` and `SCONE_BASE_Y` to match the model.

This path is designed for but has not been run, because there is no model yet. Expect to adjust the hinge constants (`LID_HINGE_Z`, `LID_OPEN_ANGLE`, `LID_LIFT`) and `SCONE_SCALE` in `kitchen.js` to suit the model's proportions.

## Motion, performance and accessibility

- **`prefers-reduced-motion`:** no journey and no Lenis. The hero video stays paused on its poster, with no parallax or petals; nothing is scroll-scrubbed, reveals are skipped, opening a flavour is instant, and the lab's scones hold still.
- **Initial load:** about 53 kB of JavaScript (gzipped). three.js (about 154 kB) loads right after first paint. The hero copy is hidden before first paint only when the journey is about to play, so it never flashes and vanishes.
- **Phones:** pixel ratio capped at 1.5, a 1024 px shadow map (2048 on desktop), and fewer particles. If the frame rate stays under 30 fps the scene drops to 1x, turns shadows off, cuts the flour and steam, and skips the split-open sequence.
- **Measured:** 56 to 60 fps through every stage at 1440 x 900, and 58 to 60 fps at 375 px with phone emulation and a 4x CPU throttle. Both runs used a laptop GPU (RTX 3050), so this is not a figure for a real mid-range phone; test on one before launch.
- **Keyboard:** skip link, visible focus rings, in-page links move focus to their section, the journey responds to `Space` / `Enter` / arrows / `Escape`, and the flavour lab is plain buttons (`Escape` closes the close-up, `←` / `→` step through flavours).
- **Fonts:** Fraunces, Poppins and Inter are fetched from Google Fonts at build time and self-hosted by `laravel-vite-plugin` (see [vite.config.js](vite.config.js)).

## Placeholder content to replace

Every one of these is marked `TODO(placeholder)` in the source.

| What | Where |
| --- | --- |
| Currency symbol (`RM`, to be confirmed) | `src/sections/menu.js` |
| Brand story and the three "pillar" blurbs | `resources/views/welcome.blade.php`, About section |
| Five flavour photos (cranberry, chocolate cream cheese, earl grey, oreo, lemon coffee) | `public/images/scones/` |
| Ingredient lists per flavour (a best guess) | `src/data/menu.json`, flagged in `welcome.blade.php` |
| Instagram handle and URL | `welcome.blade.php`, Contact section |
| WhatsApp number (`wa.me` link) | `welcome.blade.php`, Contact section |
| Address | `welcome.blade.php`, Contact section |
| Opening hours | `welcome.blade.php`, Contact section |
| Typefaces (Fraunces, Poppins, Inter are stand-ins) | `vite.config.js` |

Also provisional, though not marked in the source: the menu and Contact lead lines, the page `<title>` and meta description, `public/favicon.svg`, and the journey's hint and caption wording. Sound is marked `TODO(v2)`.
