# AWS SBG · VIT Vellore

A cinematic, interactive website prototype for the AWS Student Builder Group at VIT Vellore. Built with React, Vite, Three.js, React Three Fiber, GLSL and GSAP.

## Run locally

The public site is in `main-website/`. Install Node.js 22.12+ and npm, then:

```bash
cd main-website
npm ci
npm run dev -- --port 4208
```

Open http://127.0.0.1:4208/.

The admin page is a separate project in `admin-page/`. Run `npm ci` and `npm run dev` there; it uses port 4209 and presents an authenticated four-card Studio stage (`Create a testing environment`, `Upload a blog`, `Gallery updation`, `Showcase an event`, each currently showing TBA). To connect both projects to Supabase, copy `.env.example` to `.env.local` in the repository root and fill it in.

Production build and local preview, from `main-website/`:

```bash
npm run build
npm run preview -- --port 4208
```

The Windows `main-website/Start Lab.cmd` shortcut serves the generated dist folder on port 4197 after a build.

## Current experience

- **Introduction:** Andy Jassy particle portrait, sequential AWS logo reconstruction and club emblem morph.
- **Hero:** Procedural rotating 3D emblem, depth-interleaved kinetic typography, magnetic interactions and morphing technical illustrations.
- **Events:** Scroll-driven curved WebGL gallery, atmospheric GLSL shaders, reversible camera-to-poster detail transitions.
- **About:** Kinetic manifesto, BUILD image-mask expansion, interactive Learn/Build/Connect environments and editorial identity scene.
- **Dynamic background:** Public pages (`index.html`, `team.html`, `gallery.html`) read the site background colour from Supabase via `src/content.js` and support `?preview-bg=rrggbb` for temporary previews.

Scrollbars are intentionally hidden while scrolling remains enabled. Keyboard controls and reduced-motion alternatives are provided. The later community section is preliminary.

## Project layout

| Folder | Purpose |
| --- | --- |
| main-website/ | Public website |
| admin-page/ | Private admin page and Supabase schema |
| docs/, MarkDown Files/ | Documentation, plans and test records |

Inside `main-website/`:

| Path | Purpose |
| --- | --- |
| src/ParticleLoader.jsx, src/rd/ | Particle introduction and rendering |
| src/HeroExperience.jsx | Shared scroll choreography |
| src/events/ | WebGL gallery and event selection |
| src/AboutManifesto.jsx | About Us timeline and media portal |
| src/BuilderPhilosophy.jsx | Interactive philosophy environments |
| src/vendor/ | Attributed third-party integrations and assets |
| public/notices/ | Source and license notices |
| tests/verify-*.mjs | Browser verification scripts (some are historical or require local review media) |

## Media and content

The standard build includes optimized club photographs and one muted, trimmed reel in
`main-website/public/about-media/`, used exclusively by About Us. Source posts are recorded in
[the media manifest](main-website/public/about-media/sources.json). The Events section retains its concept posters.
Other research media, original photos, recordings and unapproved assets remain excluded.
Do not assume public social posts authorize republication or reuse outside this site.

## Attribution

See [main-website/public/notices](main-website/public/notices/) for complete source credits and license notices, including the adapted CC BY-SA 4.0 Andy Jassy portrait, particle sampling, Studio Dialect geometry techniques, Codrops atmospheric shader, and kinetic typography references. Third-party licenses continue to apply. Club and AWS marks are not licensed by this repository.

## Verification

The current implementation was exercised in desktop and mobile-sized Edge viewports, including reduced motion, event selection, reverse scrolling and rapid philosophy switching. A production bundle-size warning remains; physical mobile and Safari testing are still recommended. No blanket open-source license is asserted for club-specific material.

Run verification scripts from `main-website/` (with the site running on port 4208), for example `node tests/verify-about-v5.mjs`. Older scripts document historical versions and may need updates. Screenshot output stays in the ignored screenshots/ folder.

## Developer handbook

- [Contributing](CONTRIBUTING.md) - branch, test, PR, review and merge.
- [Architecture](docs/ARCHITECTURE.md) - rendering and shared scroll system.
- [Design](docs/DESIGN.md) - creative and interaction principles.
- [Attributions](docs/ATTRIBUTIONS.md) - source credits and licensing.
- [Roadmap](docs/ROADMAP.md) - progress and future work.
- [Changelog](CHANGELOG.md) - development history.
- [Agent guidance](AGENTS.md) - coding agent instructions.
