# PROJECT BRIEF: SCOFFEE CINEMATIC INTERACTIVE WEBSITE

## 1. Project vision

Design and develop a premium, cinematic, interactive website for **Scoffee**, a homemade artisan scone bakery.

The website should feel like an immersive visit to a real café rather than a conventional product catalogue. The user begins outside the storefront, clicks the door, enters the café through a cinematic camera movement, pauses to experience the interior, moves toward the pastry display, and selects one of eight scone flavours to discover its ingredients and story through an interactive 3D exploded view.

The visual identity must remain consistent with the supplied Scoffee reference images: rustic Mediterranean farmhouse character, exposed brick arches, textured plaster, natural timber, warm amber lighting, plants, cream upholstery, and an inviting bakery atmosphere.

## 2. Technical stack

Use:
- Next.js App Router, React, and TypeScript for the website and routing.
- GSAP timelines for cinematic transitions and synchronised animation sequences.
- Three.js with React Three Fiber for the interactive exploded scone viewer.
- Blender for modelling, texturing, separating, and animating the scone and ingredients.
- HTML video for carefully matched café walkthrough clips where appropriate.
- HTML/CSS for typography, layout, parchment-style product cards, and responsive UI.
- Optimised GLB models, WebP/AVIF images, and compressed MP4/WebM video assets.

Avoid unnecessary dependencies and avoid implementing the entire café as a real-time 3D environment.

## 3. Experience flow

### Scene 01 — Exterior entrance
Use the approved Scoffee storefront image as the opening scene. Keep the storefront architecture, wooden door, signage, flowering vines, plants, and outdoor seating unchanged.

Show a subtle interaction cue inviting the user to click the door. On click, begin the entrance animation.

### Scene 02 — Walk into Scoffee
Simulate the door opening and a smooth forward camera movement into the interior. Use an edited video clip or matched image transitions to create a convincing walkthrough.

The transition must preserve visual continuity with the supplied interior render. Do not invent new furniture, windows, shelving, decorative objects, or architectural elements.

### Scene 03 — Café overview
Reveal the full interior and hold for approximately two seconds so users can appreciate the space.

Then automatically move the camera toward the pastry display cabinet and settle into a stable, front-facing composition.

The transition should feel like a continuous cinematic camera move, not a slideshow or abrupt page change.

### Scene 04 — Eight-flavour selection
Present eight distinct, individually clickable scone flavours:

1. Classic
2. Cranberry
3. Raisin
4. Oreo
5. Earl Grey
6. Matcha Cream Cheese
7. Chocolate Cream Cheese
8. Lemon Coffee

Use realistic, recognisably different baked textures and flavour-specific appearances. Preserve the approved display cabinet design and the café's warm lighting.

Provide subtle hover, focus, and tap feedback. Do not duplicate flavours or invent additional flavours.

### Scene 05 — Automatic zoom transition
When the user selects a flavour, smoothly push the camera toward the selected scone.

The background should progressively blur while retaining the warm Scoffee atmosphere. The selected scone should become the focal point and transition naturally into the product-detail scene.

Prevent repeated clicks from interrupting or duplicating an active transition.

### Scene 06 — Interactive 3D exploded scone
Display a realistic 3D scone in a floating exploded composition, inspired by the supplied reference image.

The composition should include:
- A photorealistic baked scone with an irregular golden crust and believable crumb texture.
- Multiple separated scone mesh layers with controlled spacing and subtle rotation.
- Relevant ingredient objects arranged around the scone with generous negative space.
- Natural depth, realistic shadows, warm highlights, and soft ambient lighting.
- A blurred café background that matches the existing interior renders.

The ingredients should float independently without overlapping excessively with the scone or product information card.

Use Three.js/React Three Fiber for real-time product interaction. Prepare the model and separated meshes in Blender and export optimised GLB assets.

Do not use a flat illustration as a substitute for the intended 3D experience.

### Scene 07 — Flavour information card
Place an elegant vintage parchment-style card on the right side of the screen, with the exploded scone on the left.

Use Scoffee's logo-inspired serif typography, compact text spacing, dark chocolate-brown text, warm cream paper, subtle paper texture, and restrained decorative rules.

Include:
- Flavour name.
- A concise, verified product description.
- Verified flavour notes or ingredients where appropriate.
- Scoffee branding.

Do not add Chinese text, prices, add-to-cart buttons, or unrelated icons unless explicitly requested.

Keep the composition visually balanced and uncluttered. The product card must remain readable over the blurred background.

### Scene 08 — Switch flavours
Allow users to switch between the eight flavours without restarting the storefront entrance sequence.

Transition the selected product and its flavour-specific ingredients, model appearance, description, and notes smoothly. Reuse the same detail-page template.

Use verified product information. Never invent recipe ingredients or nutritional claims.

## 4. Animation direction

Use a cinematic, hybrid interaction model:
- The entrance and movement to the pastry display run automatically after the user initiates the experience.
- The café overview holds for approximately two seconds.
- The user controls which flavour is selected.
- Selecting a flavour automatically initiates the camera zoom.
- The exploded scone animation and information card appear in a coordinated sequence.
- Switching flavours remains interactive.

Use smooth easing, deliberate timing, natural camera movement, restrained parallax, and subtle environmental motion. Avoid excessive particles, glitter, exaggerated bounce, or distracting transitions.

Keep the animation timings configurable rather than hard-coded throughout the codebase.

## 5. Design constraints

The supplied café renders are the visual source of truth.

Do not change the established architectural design, camera composition, shelf arrangement, furniture positions, brick arch geometry, lighting fixtures, pastry cabinet layout, or decorative objects during visual asset preparation unless a change is explicitly requested.

Maintain the established warm brown, toasted amber, cream, and natural timber palette.

The 3D product scene should feel like a premium extension of the café, not a separate futuristic interface.

## 6. Performance and usability

- Optimise images, video clips, 3D geometry, and textures.
- Load the detailed 3D model on demand.
- Provide a loading indicator while the product scene initialises.
- Prevent animation overlap and duplicate transitions.
- Provide a static fallback if video or WebGL is unavailable.
- Support desktop, tablet, and mobile.
- Use responsive layouts and touch-friendly controls.
- Support keyboard navigation, visible focus states, and reduced-motion preferences.
- Never require sound for the experience to work.
- Preserve a clear way to return to the flavour selection.

## 7. Implementation workflow

Build the project in this order:

1. Inspect and catalogue all supplied reference images.
2. Approve the scene storyboard and matching transition frames.
3. Build the static responsive website and experience-state controller.
4. Implement the entrance and café camera transitions.
5. Implement the front-facing pastry display and clickable flavour selection.
6. Build and optimise the Earl Grey exploded scone model.
7. Implement the 3D product scene and parchment information card.
8. Add the other seven flavour variants.
9. Test animation continuity, performance, responsiveness, and accessibility.
10. Deploy the finished experience.

Complete and validate the Earl Grey prototype before scaling the 3D system to all eight flavours.

## 8. Definition of done

The project is complete when a user can:
1. Open the Scoffee storefront experience.
2. Click the door and experience the entrance transition.
3. See the café overview for approximately two seconds.
4. Automatically arrive at the pastry display.
5. Select any of the eight scone flavours.
6. Watch the camera zoom toward the selected scone.
7. Explore the exploded 3D composition and read the corresponding flavour card.
8. Switch flavours without restarting the walkthrough.
9. Use the experience reliably on desktop and mobile.

Prioritise visual consistency, realistic product rendering, cinematic continuity, responsive performance, and maintainable code over unnecessary technical complexity.

Before implementation, provide a project structure, asset requirements, animation-state diagram, and development milestones. Do not replace the specified interaction flow with a conventional scrolling website.

---

# SCOFFEE WEBSITE — REFERENCE IMAGE GUIDE

Please treat the attached images as the authoritative visual references for this project.

- **Exterior image:** Use as the source of truth for the opening storefront scene.
- **Interior image:** Use as the source of truth for the café overview after entering.
- **Pastry display image:** Use as the source of truth for the front-facing cabinet scene, layout and scone positions.
- **Exploded-view image:** Use as the reference for the 3D exploded scone presentation, ingredient spacing and visual style.
- **Flavour card image:** Use as the reference for the vintage parchment layout and typography.
- **Scoffee logo:** Preserve the original logo design and proportions.
- **Individual scone and ingredient photos:** Use as product-specific visual references.

Do not combine different reference images into one new design indiscriminately. Each image has a specific role.

Do not redesign or invent a different café interior, storefront, pastry cabinet or brand identity when approved references are provided.

If a required asset is missing, use a clearly labelled placeholder and ask for the missing asset rather than inventing a final design.

The website should reproduce the approved visual direction while implementing the required transitions, interactions and responsive behaviour.

