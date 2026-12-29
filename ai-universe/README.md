# AI Universe — Beyond the Interface

An autonomous, client-side 3D expertise visualization for Sergei's portfolio. The approved visual direction is a cosmic system behind a fractured website surface, with iridescent planets, volumetric lettering, stars and a central AI sphere. It must feel integrated into the page, not like an embedded rectangular image or iframe.

## Status and development log

- 2026-12-29 — Phase 0: repository inspected (React, TypeScript, Vite); dedicated feature branch created from main. Module structure and architecture documented. No production changes.
- Phase 1: isolated orbital prototype — pending implementation and browser verification.
- Phase 2: premium physical materials, animated highlights, internal 3D lettering.
- Phase 3: deep space, constellations, nebula, parallax.
- Phase 4: fractured surface, foreground shards and depth-aware occlusion.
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
