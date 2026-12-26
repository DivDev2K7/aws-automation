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

The admin page is a separate project in `admin-page/`. Run `npm ci` and `npm run dev` there; it uses port 4209 and opens on a Google login, then a dashboard. Admins can use everything and choose who is editorial; editorial members can only use the blog. Its red "Main website updation" button opens four cards (`Create a quiz`, `Upload a blog`, `Gallery updation`, `Showcase an event`), each with its options. Proctored and Unproctored quizzes open a generator that picks questions from the question bank. Questions can be typed in or imported from a CSV file, and quizzes can be saved as drafts and published. The other options, and the page where students take a quiz, are not built yet. In `admin-page/`, `npm run demo` runs all of this with a local practice database and practice logins, and `npm test` checks the quiz rules, roles and security. To use the real databases, follow [the setup steps](MarkDown%20Files/admin_change_process.md).

Production build and local preview, from `main-website/`:

```bash
npm run build
npm run preview -- --port 4208
```

The Windows `main-website/Start Lab.cmd` shortcut serves the generated dist folder on port 4197 after a build.

## Current experience

`main-website/` is a copy of the official site, [aws-sbg-vit-web](https://github.com/AWS-Student-Builder-Group-VIT/aws-sbg-vit-web), at commit `2b20fda`: intro, hero, About, Events book, board, gallery, reels and the SBG Journal. See [its README](main-website/README.md). The only added file is `tests/verify-admin-cards.mjs`, which tests the admin page.

## Project layout

| Folder | Purpose |
| --- | --- |
| main-website/ | Public website |
| admin-page/ | Private admin page, its server and database schema |
| main-website/docs/ | Website documentation |
| MarkDown Files/ | Admin page plans and test records |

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
- [Architecture](main-website/docs/ARCHITECTURE.md) - rendering and shared scroll system.
- [Design](main-website/docs/DESIGN.md) - creative and interaction principles.
- [Attributions](main-website/docs/ATTRIBUTIONS.md) - source credits and licensing.
- [Roadmap](main-website/docs/ROADMAP.md) - progress and future work.
- [Changelog](CHANGELOG.md) - development history.
- [Agent guidance](AGENTS.md) - coding agent instructions.
