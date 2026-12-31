# AI Universe — Beyond the Interface

An autonomous, client-side 3D expertise visualization for Sergei's portfolio. The approved visual direction is a cosmic system behind a fractured website surface, with iridescent planets, volumetric lettering, stars and a central AI sphere. It must feel integrated into the page, not like an embedded rectangular image or iframe.

## v0.17.2 — Interactive navigation integration complete

The portfolio hero on `feature/ai-universe` uses the orbital menu in place of the portrait. Six planets open project collections. The central AI sphere, desktop launcher and mobile Ask AI tab open the existing portfolio assistant. Visitors can also use the topic picker, pause motion or expand the scene.

[Reviewed Vercel preview](https://sergei-luna-j3aghzmh7-sergeis-projects-36bee0a3.vercel.app) · [Application commit](https://github.com/SeJay134/Portfolio-JS-HTML-CSS-AI/commit/abacd9f28768b1ac4c09e8386171e61698c74846)

Vercel built the preview successfully. The owner confirmed that the assistant answered on mobile after Google sign-in. Use the reviewed URL for repeat checks because Supabase redirect permissions depend on the deployment hostname.

This milestone ends at preview acceptance. Production rollout remains separate. Develop future assistant features and unrelated portfolio upgrades in dedicated branches.

## Previous status — v0.11.0 Interactive Experience

The mobile sheet snaps to 25%, 50% and 85% of dynamic viewport height.
Drag the handle, tap it or use arrow keys. The desktop panel replaces the
heading without moving the scene. Cards use local images from the portfolio.
The standalone deployment includes the portfolio's api/chat.js, api/ready.js,
server/authGuard.js and server/chatBridge.js alongside the static build.
Configure NGROK_TUNNEL_ORIGIN and LOCAL_FLASK_API_KEY in server-side Vercel
settings to enable the existing bridge. Local fallback remains available.
No credentials are included. Device review is pending.

## Previous status — v0.10.0 Interactive AI Universe

Selection moves the camera forward, brings the active sphere into focus and
dims the other bodies. Repeat selection, Close or Escape restores the view.
Six directions link to curated public SeJay134 repositories. The AI core
opens a chat panel using an already available on-device LanguageModel.
Otherwise it offers keyword-based project search and follow-up links.
No private server, automatic model downloads or cloud inference are used.
The separate local Qwen/RAG service is not connected to this preview.

## Previous status — v0.9.3 Shattered Reality

Thin broken edges, folded glass panes and branching highlights surround
the aperture. Screen-space transmission and environment reflections are
used for the panes and ten floating fragments (2.3–2.7x previous scale).
Feathered contact shadows approximate occlusion without shadow maps.
The camera, orbit fit, planets and particle pulses are unchanged.
Mobile performance and visual acceptance require device review.

## Previous status — v0.9.2 Realistic Fracture

The outer surface uses a continuous dark tint. The offset back lip and
faceted cut reflect blue light. Branching additive cracks and ten rotating
glass fragments sit behind the orbits. Staggered blue particle pulses travel
from the nucleus. Orbital depth modulates interior brightness, reflections
and halo intensity. The 0.9.1 camera and zoom limits are unchanged.
Preview only. Mobile visual acceptance pending.

## Previous status — v0.9.1 Immersive Universe

The camera drifts with the scene clock. Perspective plane checks cap enlargement
at 18% and reduce it near the frame edges. The nucleus lights the surrounding
glass and sends staggered pulses to satellites. Focus hides pulses. The violet
fracture has brighter facets and deeper walls. Long labels use taller glyphs.
Tests cover the maximum zoom and adaptive fitting. Mobile visual review pending.

## Previous status — v0.9.0 Cinematic Space

Steeper orbits have depth-weighted lines. The sky has slower distant stars
and a drifting constellation layer. A violet point light illuminates shells,
with directional shading inside. The nucleus has softer rings and filaments.
The fractured violet surround and fewer shards sit behind the orbital envelope.
Compact layouts pair Pause with Expertise and use taller long labels.
Preview only. Check mobile readability, depth and frame rate on hardware.

## Previous status — v0.8.0 (2026-12-30)

AI now has a pulsing corona, an instanced neural lattice, two tilted rings
and smaller cool-white lettering. Six local GLSL motifs distinguish the
satellites: web grid, agent lights, nested app frames, Python streams,
RAG nodes and automation pulses. All animation uses the existing scene clock.
Camera, orbital timing and selection remain unchanged. No added dependency.
Run npm test for shader assembly and core animation checks. Browser shader
compilation and mobile performance require separate verification.

## Previous status — v0.7.0 (2026-12-30)

Standalone preview source only. The desktop camera uses an asymmetric frustum
centered at 71% of the canvas width. Compact layouts stay centered. The fit
uses the maximum orbital radius including the shell. Each path has its own
inclination and line of nodes. A common 72-second period keeps navigation
targets separated. Selection slows the orbital clock to 25% without slowing
material animation. Trails follow the same clock.

Local verification: 8 orbit and interaction tests passed, including 7 canvas
sizes and 720 samples at each of 9 camera positions in the unselected scene.
These geometry checks exclude decorative debris, halos and focus transitions.
Browser review and performance measurements remain open. Production unchanged.

## Historical development log (earlier status notes are snapshots)

- 2026-12-29 — Phase 0: repository inspected (React, TypeScript, Vite); dedicated feature branch created from main. Module structure and architecture documented. No production changes.
- 2026-12-29 — Phase 1: isolated orbital prototype source added. Six configurable orbits, central AI sphere, physical materials, procedural stars, temporary camera-facing labels, pause control, reduced-motion support and static fallback. Orbit radius invariant checked in JavaScript; browser rendering and Node test suite not yet verified. npm registry unavailable in the development environment; dependency installation and lockfile generation remain open.
- 2026-12-29 — Phase 2 / v0.2.0: source implemented; bevelled internal lettering, dark animated energy interiors, translucent iridescent shells, revised lighting, more inclined orbits and compact mobile layout. Browser review and new CI verification pending.
- 2026-12-29 — Phase 3 / v0.3.0: procedural galaxy texture, decorative constellation lines, multiple star layers, pointer parallax, irregular animated nebula interiors, specular rim accents, fading trails and revised orbital inclinations. Source committed; browser review pending.
- 2026-12-29 — Phase 4 / v0.4.0: fracture surface, recessed edge, rotating foreground shards, debris particles and sharper glass accents. Source implemented; browser review pending.
- Phase 5: accessible navigation, focus, touch, hover and selection.
- Phase 6: integrate into the Home hero, performance testing, preview deployment and review.

Update this log after each commit. Distinguish implemented, verified and planned work.

## Architecture

Keep all feature-specific source, configuration, styles, assets, tests and documentation inside this directory. Start with a standalone prototype at the repository root; later expose a single mount/dispose entry point for the existing React hero. The host owns its navigation and accessible content. No database or backend is required. Avoid external runtime asset URLs and iframes. Keep production untouched until preview approval.

| Directory | Responsibility |
| --- | --- |
| core/ | Renderer lifecycle, resize, timing, cleanup |
| scene/ | Camera, lighting and scene composition |
| planets/ | Sphere geometry, orbit and planet construction |
| typography/ | Volumetric letters and readable labels |
| materials/ | Physical materials and reflections |
| shaders/ | Custom GPU effects, optional |
| environment/ | Stars, nebula and constellations |
| fracture/ | Surface mask, shards and depth occlusion |
| animations/ | Orbital and parallax motion |
| interactions/ | Pointer, touch and keyboard behavior |
| assets/ | Local textures, models, fonts, HDRI and references |
| styles/ | Scoped UI and composition styles |
| config/ | Central scene and content settings |
| fallback/ | Accessible static alternatives |
| tests/ | Feature-specific tests |

Git does not track empty directories, so placeholders mark planned modules. Remove each placeholder as actual source is introduced.

## Integration contract

One canvas behind the hero content with a camera and transparent or coordinated background. Compose rear space, planets, fracture mask/shards and foreground objects with depth-aware rendering. Keep host text and controls accessible and unobstructed. Mount only when the hero is active; stop animation when hidden, offscreen or reduced motion is requested. Dispose GPU resources and listeners on unmount. Provide a fallback if WebGL is unavailable. Never replace the existing portrait until the prototype is approved.

## Quality gates

- No changes to main or production during prototype development.
- Desktop/mobile layouts and both themes reviewed.
- Keyboard and touch access equivalent to pointer access.
- Reduced motion and WebGL fallback tested.
- Frame rate and GPU load measured on representative devices; 60 FPS is a target, not a guarantee.
- Dependencies pinned; lockfile generated and committed before integration; asset licenses recorded.
- Existing build, typecheck, lint and regression tests pass before merging.

## Workflow

Develop on `feature/ai-universe`. Commit small phases. Keep this README current. Review a preview before merging. Keep large source artwork backed up separately if it cannot reasonably be versioned. Never commit credentials, node_modules or generated build output.

## Run the isolated Phase 1 prototype

From the repository root, change into `ai-universe`, run `npm install`, then `npm run dev`. Open http://127.0.0.1:5174. Run `npm test` for the orbital math tests. Commit the generated package-lock.json after a successful installation. The standalone server is for local development only. The main site's package.json, Vite configuration and hero remain unchanged.

Phase 1 uses Three.js 0.179.1 as an isolated pinned dependency. The prototype uses procedural geometry and stars and a generated reflection environment; no third-party assets or external runtime URLs. Current text labels are temporary 2D sprites, not the final internal 3D typography. Glass transmission, moving surface highlights, nebula, parallax, fracture and click-through navigation are not implemented yet. The preview uses a split layout solely for scene testing; final integration must span the hero, not retain a rectangular preview. Visual and browser testing is required before proceeding to Phase 2.

## Dependency verification (2026-12-29)

Node.js 22.16.0 and npm 10.9.2 were available in the assistant's environment. The three committed orbit unit tests passed when run against local copies of the source and configuration using npm test. Direct npm install failed with EAI_AGAIN (DNS resolution of registry.npmjs.org). A branch-scoped GitHub Actions check is configured to attempt the install, print the generated lockfile, import Three.js, and run the tests. The workflow has read-only repository permissions; it cannot publish or commit. Its definition is the only feature-related file outside this directory, as GitHub requires workflows under .github/workflows. Installation and browser verification remain unconfirmed until evidence is available.

### Verified installation — 2026-12-29

GitHub Actions run [52606376685](https://github.com/SeJay134/Portfolio-JS-HTML-CSS-AI/actions/runs/52606376685) completed successfully. npm installed Three.js 0.179.1; the import reported revision 179. All three orbital unit tests passed (zero failures). The exact npm-generated package-lock.json was recovered from the successful job log and committed. Subsequent installations should use npm ci, including the branch-scoped dependency check. Browser rendering, actual visual quality and WebGL performance are still unverified; the main site and its dependencies have not been changed.

## Static browser preview

Build the independent prototype with `npm ci` followed by `node scripts/build-preview.mjs`. The static output is `dist/`, including the required local Three.js build and environment helper, with the MIT license. The intended deployment is an isolated Vercel preview project, separate from the existing portfolio. No homepage integration or production promotion is authorized at this stage. Browser testing is still required.

## Phase 2 — Materials, Lighting & 3D Typography (v0.2.0)

Phase 1 was confirmed rotating on the user's iPhone screenshot and report. The screenshot revealed tiny, partly occluded labels and excessive vertical whitespace. Phase 2 replaces sprites with actual bevelled TextGeometry meshes, positioned inside the spheres, independent of the animated energy surfaces. The new material is a lightweight glass approximation (translucent physical shell, dark curved procedural interior, animated Fresnel rim); it does not use expensive screen-space transmission or ray-traced refraction. Each planet has distinct tint, size, orbit inclination and speed. Mobile puts the scene directly below a compact heading and moves controls and expertise below it.

The font is Helvetiker Bold from the Three.js r179 repository, stored locally with its original font license in assets/fonts. All geometry and shader effects are generated in the browser. No new npm dependency was introduced. Tests include a geometry containment and depth check for every label. Performance, label contrast and shader rendering on Safari/iPhone still require review. Full nebula, constellations, parallax, fracture and interactive navigation remain later phases. The main portfolio is untouched; deploy only to the existing standalone test project.

### Phase 2 verification — 2026-12-29

Vercel deployment [v0.2.0](https://sergei-ai-universe-preview-pfzg788w5-sergeis-projects-36bee0a3.vercel.app) is READY, built from commit ebf66cca4d270cf5be22b0e71a4c17f6a8813707. npm ci and all four unit tests passed, including the 3D label containment test for all seven spheres; static preview build succeeded. GitHub Actions [AI Universe checks](https://github.com/SeJay134/Portfolio-JS-HTML-CSS-AI/actions/runs/52609093572) and [Portfolio checks](https://github.com/SeJay134/Portfolio-JS-HTML-CSS-AI/actions/runs/52609093604) both completed successfully. Actual visual appearance and performance on the user's iPhone remain pending review. The deployment updates only the standalone demonstration project, not the portfolio production project.

## Phase 3 — Deep Space & Premium Materials (v0.3.0)

User reported smooth motion in v0.2.0. This iteration adds a seeded, one-time generated canvas galaxy texture (no downloaded artwork), decorative rather than astronomical constellations, two independent 3D star layers, subtle pointer parallax, and fading orbital trails. Sphere interiors now use domain-warped fractional noise instead of regular sine bands; the translucent glass approximation has a lower opacity and sharper reflective highlights. Orbit inclinations were adjusted to reduce projected overlap with AI (occlusion remains possible). The canvas edge fades into the preview surface. DPR is capped at 1.75 for sharper mobile rendering with bounded cost. Touch scrolling is not intercepted; reduced motion and pause still stop animated updates. No dependencies added. Full fracture and foreground shards remain Phase 4. Visual quality, FPS and Safari shader behavior must be checked on the deployed preview; unit tests do not validate GPU output.

### Phase 3 verification — 2026-12-29

Vercel deployment [v0.3.0](https://sergei-ai-universe-preview-187b4xv1j-sergeis-projects-36bee0a3.vercel.app) is READY, built from commit eaed43a08c9b7b20b676d0ea01621aedc7821486. The build log confirms npm ci, all four unit tests passing with zero failures, and successful static preview packaging. Browser rendering, actual visual quality and iPhone frame rate have not yet been verified for this revision. The standalone demonstration project was updated; the main portfolio was not deployed. No new dependency or downloaded image was added.

## Phase 4 — Reality Fracture & Cinematic Glass (v0.4.0)

The v0.3.0 iPhone screenshot confirmed that the galaxy, stars, orbiters and lettering render. This iteration introduces a camera-aligned irregular aperture with an opaque depth-writing surface, recessed walls, edge highlights and cracks. The surface is placed at 90% of the camera-to-core distance, allowing nearer planet geometry to occlude the surface while farther objects are hidden by it. Twenty-six rotating extruded shards use three shared geometry and material variants, and 100 lightweight dust particles drift near the edge. All motion is driven by the existing paused/reduced-motion-aware clock. The layout remains an isolated proof of concept; the aperture is not yet integrated with the actual portfolio hero. The procedural energy is softened, glass opacity and specular response increased, and the galaxy palette enriched. These are still approximated glass effects, not full optical refraction. No new external dependencies or images. A deterministic fracture-outline test supplements the existing orbit and text geometry tests. Browser appearance and GPU frame rate remain to be checked.

### Phase 4 verification — 2026-12-29

Vercel deployment [v0.4.0](https://sergei-ai-universe-preview-b1iykrg96-sergeis-projects-36bee0a3.vercel.app) is READY. Source commit: ba1228559a6cbca6ae9387fb23777f33f7fe5ce9. The build log confirms successful npm ci, five passing unit tests with zero failures, and successful static packaging. The deployment uses the standalone demonstration project only. The orbit source and its unit test were supplied with the same intended content from the preceding version when preparing the deployment payload. Browser appearance, depth occlusion and frame rate on iPhone still require review. The main portfolio remains untouched.

## Phase 5 — Reality Dissolution & Interactive Planets (v0.5.0)

The v0.4.0 iPhone screenshot confirmed the scene and showed an overly regular circular aperture. This revision uses an 80-point asymmetric outline, vertex-alpha hashed depth-writing edge bands, interrupted edge highlights and fewer irregular cracks. It adds 34 rotating large fragments, 180 instanced micro-shards and 240 drifting points on both sides of the surface. These are bounded procedural effects, not a live physics destruction simulation. Clicking or tapping a sphere selects it using a raycaster; its group moves toward a camera-space focus position and enlarges, then returns to its moving orbit when cleared. The raycaster tests planet meshes, not the stochastic alpha-hashed surface, so partially obscured planets may still be selectable. Accessible HTML buttons provide the same selection, including when WebGL is unavailable. Enter/Space work via native buttons; Escape and Close clear selection. Reduced motion and manual pause use immediate selection updates rather than animated motion. The information panel contains provisional capability descriptions, not project links or claims about delivered work; actual portfolio destinations will be mapped during integration. Glass remains an approximate reflective material, not full physical refraction. New tests cover selection, focus convergence, direction coverage and asymmetric geometry. GPU output, touch picking and device performance still require browser verification. No new dependencies, and no changes to the main portfolio.

### Phase 5 verification — 2026-12-30

Vercel deployment [v0.5.0](https://sergei-ai-universe-preview-qd54pt5ch-sergeis-projects-36bee0a3.vercel.app) is READY. Source commit: cd92e1a7a395467fcbb42652b4a84580d1713987. Build logs confirm npm ci, all eight unit tests passing (zero failures), successful static packaging and deployment. Four unchanged source/test files were supplied from the preceding version's known content in the deployment payload rather than fetched again due to the tool-call limit. The main portfolio was not deployed. Actual browser picking, alpha-hash rendering, accessibility behavior and iPhone frame rate remain to be verified. Descriptions remain provisional until portfolio integration.

## Phase 6 — Cinematic Refinement (v0.6.0)

The v0.5.0 desktop screenshot revealed a hard vertical boundary, alpha-hash noise, and a still schematic portal. The wide desktop breakpoint (900px and viewport aspect ratio 6:5 or higher) now uses one absolute, full-bleed canvas behind the hero content. A continuous gradient veil preserves text contrast without a solid left panel. Camera framing shifts the orbit system to 68% of the viewport and aligns the aperture and focus target with it. Narrow/mobile layouts retain a dedicated height-budgeted scene row with feathered edges to limit GPU load and keep the content readable. The fracture removes alpha hashing, replacing it with smooth transparent vertex-alpha bands and discontinuous opaque depth-writing slabs. Soft additive billboards behind each sphere, especially AI, provide an inexpensive halo; orbits are subdued, selected spheres receive emphasis, and labels have deeper bevels and subtle angular motion. Fine-pointer desktop devices use Three.js screen-space transmission with a reduced-resolution transmission buffer; mobile/coarse-pointer devices use the prior lightweight reflective approximation. This is not ray-traced glass or full volumetric lighting. The revised palette adds warm and cool nebula regions. No new packages or external images. The visual concept is not yet verified against the original reference, and desktop/mobile browser rendering, transparency sorting, interaction and FPS require review. The main portfolio remains untouched.

### Phase 6 verification — 2026-12-30

Standalone Vercel deployment [v0.6.0](https://sergei-ai-universe-preview-n449zynmd-sergeis-projects-36bee0a3.vercel.app) is READY. Source commit: 7cc41e9fa7b51b0e133d7881202297d4a5fb3be4. GitHub Actions universe check [52781638778](https://github.com/SeJay134/Portfolio-JS-HTML-CSS-AI/actions/runs/52781638778) succeeded before deployment. Vercel logs confirm successful npm ci, static packaging and deployment. This deployment contains the exact fetched runtime sources; unit tests were run separately by GitHub Actions rather than included in the Vercel source payload. Full browser rendering, desktop transmission, mobile performance and visual correspondence with the earlier concept remain unverified. The main portfolio was not deployed.
