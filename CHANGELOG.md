# Changelog

This log describes the current prototype and historical development milestones. Historical entries are grouped by feature, not fabricated release tags or dates. Git history is authoritative for commits.

## Unreleased

- Blogs can be started from a Word file (.docx): its title, text, links, lists, pictures, code and quotes are read in the browser and appear ready to edit, and the club's own form also fills in the name, topic, summary and tags. Writing is now one page with a toolbar (TipTap) and the settings beside it, instead of a stack of boxes. The Journal shows `**bold**`. Tables become lists, because the Journal has none. Run `npm install` in `admin-page/`. Checks: `npm test` in `admin-page/` and `main-website/tests/verify-blog-editor.mjs`.
- Gave the Studio the main website's look: club and VIT marks, Outfit font, orange page headings and a glowing login page. The dashboard shows live numbers and opens each job directly, a menu switches between them, and the cards preview what is on the website. New `GET /api/summary`. Run `npm install` in `admin-page/` for the font.
- Polished the Studio: no empty gaps under fields, save and publish stay in view on larger screens, shorter forms on phones, even spacing in lists, and the same background on the login page.
- Added the events editor: admins can add online or offline events with an optional poster, and edit, reorder, remove or put back the built-in ones, up to 20 in all. The Events book, its cover text and its scroll length follow the list (`main-website/src/events/events-live.js`); a page with a lot of writing is shown a little smaller. If the Studio cannot be reached, the six built-in events show. Run `admin-page/server/schema.sql` on the Studio database to add `events_book`. When hosted, `vercel.json` needs a rewrite from `/events-live/:path*` to the Studio. Checks: `npm test` in `admin-page/` and `main-website/tests/verify-event-editor.mjs`.
- Added a tile editor to the gallery: move and resize the photo, add text (size, colour, font), draw with a brush, start from a blank tile, undo and redo. What a tile was made from is saved, so it can be edited again. Run `admin-page/server/schema.sql` again to add `design` and `source` to `gallery_photos`.
- Added the gallery editor: admins can replace any photo on the 3D wall (and go back to the original) or add photos, which each get their own tile, up to 132 in all. `main-website/src/gallery-live.js` paints the changes over the built-in wall; if the Studio cannot be reached, the built-in wall shows. Run `admin-page/server/schema.sql` on the Studio database to add `gallery_photos`. When hosted, `vercel.json` needs a rewrite from `/gallery-live/:path*` to the Studio, as for `/journal-live/:path*`. Checks: `npm test` in `admin-page/` and `main-website/tests/verify-gallery-editor.mjs`.
- Added the blog editor: admins and editorial members can write a blog with pictures, save drafts, publish, take it off, and edit the Journal's built-in stories (or go back to the original). Published blogs appear in the Journal without a new build. Run `admin-page/server/schema.sql` on the Studio database to add `blogs` and `blog_media`. Checks: `npm test` in `admin-page/` and `main-website/tests/verify-blog-editor.mjs`.
- Replaced Supabase with Neon and email passwords with Google login. A small server (`admin-page/server/`) now checks every request; the browser no longer talks to a database. Admins come from the club's `users` table, which is only read. Added the editorial role (blog only) and a Members screen. See `MarkDown Files/admin_change_process.md` for the new settings.
- Added a question bank (typed in or imported from CSV), saved quiz drafts and publishing. Run `admin-page/supabase/schema.sql` again in Supabase to add the `questions` and `quizzes` tables; only admins can read them. `npm run demo` in `admin-page/` tries it all without Supabase.
- Added a quiz generator to the admin page: pick topics, difficulty counts and a time limit, then review, swap or regenerate the questions. Checks: `npm test` in `admin-page/` and `main-website/tests/verify-quiz-builder.mjs`.
- Added an admin dashboard with a red "Main website updation" button that opens the four cards. The first card is now `Create a quiz`, and each card shows its options instead of TBA.
- Replaced `main-website/` with the official site at commit `2b20fda`. This removes the trial background colour (`src/content.js` and its test); `admin-page/` is unchanged.
- Split the repository into two separate projects, `main-website/` and `admin-page/`, sharing one root `.env.local`.
- Extended dynamic background colour (`--custom-bg`, `theme-color`, and WebGL scene backgrounds) to Events, Team, and Gallery (`main-website/src/content.js`, `HelixScene.jsx`, `GalleryRotunda.jsx`, `team-main.jsx`, `gallery-main.jsx`), preserved cached colours on Supabase errors, and added `?preview-bg=rrggbb` preview support.
- Replaced the trial colour changer in `admin-page/` with an animated four-card Studio stage (`CardStage.jsx`, `particles.js`) with 3D deal, hover/focus tilt, selection particle bursts, TBA views, and reduced-motion support.
- Added `main-website/tests/verify-admin-cards.mjs` and narrowed `main-website/tests/verify-background.mjs` to public-site checks.
- Fixed circular chunk dependency between `react` and `r3f` in `vite.config.js` (`scheduler` moved to `react` chunk) and updated `tests/verify-about-v5.mjs` scroll math for `BOARD_HOLD`.
- Added `admin-page/supabase/schema.sql` with `public.admins`, `public.site_settings`, RLS policies, and column-level update grants.
- Wired dynamic background colour loading (`main-website/src/content.js`) with CSS variables, `localStorage` startup cache, 2.5s timeout, and default fallback on the main page.
- Added an unlisted admin studio page (`admin-page/src/`) for authenticated admins to preview and publish the main page background colour with WCAG 7:1 contrast enforcement.
- Added developer documentation, contribution workflow, design guidelines, attribution index and roadmap.

## Initial repository snapshot — 2026-12-06

Commit `4dd7e7f` captures the introduction, hero, Events and About V5. The local media review build is intentionally excluded.

### Introduction and hero

- Particle portrait of Andy Jassy, sequential AWS reconstruction, club emblem morph and cinematic handoff.
- Procedural 3D emblem, kinetic headline, depth interleaving, animated side rails, manifesto, magnetic CTA and technical hologram.

### Events V1–V3.4

- Replaced early gallery prototype with curved Three.js meshes, atmospheric shaders, scroll-controlled camera, banking, fog and pointer response.
- Removed visible helix supports and redundant gallery navigation.
- Added depth-aware EVENTS entrance and reversible in-scene poster selection; removed the conventional modal.
- Added interaction hints, transition gating and scrollbar hiding without disabling scroll.

### About V1–V5

- V1: shared scroll stage, manifesto, image expansion and identity.
- V2: real photographs and muted reel in the separate local review build.
- V3: staggered glyph choreography and continuously masked BUILD media surface.
- V4: independent Learn / Build / Connect visual environments replace accordion.
- V5: transition refinements, rapid-switch handling, reduced-motion montage, video lifecycle, fewer redundant DOM writes and optimized review media.

### Repository maintenance

- `662b72c`: moved 18 browser verification scripts into tests/.
- `afc2ded`: added AGENTS.md.

### Known limitations

Event details and standard-build montage remain placeholders. Media redistribution needs approval. Main bundle size warning remains; physical-device and Safari coverage is incomplete. Some historical browser tests target older implementations.
