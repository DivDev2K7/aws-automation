# Phase 1C for Antigravity: four cards, then clean the project

The background colour changer was only a trial. Replace it on the admin page with four animated cards, then clean the project so it is ready for GitHub.

## Rules

- Read `AGENTS.md` first and follow it.
- Do not build what is behind the cards. Each one only shows **TBA** for now.
- Do not change the database, `schema.sql`, `.env` files, logins or Supabase settings.
- Do not add packages. Use CSS, the Web Animations API and one 2D canvas.
- **Do not commit, push or deploy.** The user does that after testing.
- Do not edit `Tests_done.md` or `plan.md`.
- Do not change how the main website looks or works.
- Keep login, session, logout and their error messages as they are, including the existing `data-testid` values for login, `dashboard` and `logout`.

## Part A: remove the colour changer from the admin page

1. Remove the whole colour section from `admin-page/src/StudioApp.jsx`: presets, picker, preview, publish, undo, the unpublished warning and all state used only by them. After login, do not read `site_settings` any more.
2. Remove its unused CSS, and delete `admin-page/src/color.js` if nothing else uses it.
3. Leave `main-website/src/content.js` and the main website's colour support alone. Later features can reuse that connection to Supabase.

## Part B: the four cards

After login, show a full-screen dark stage with a small header (AWS SBG Studio, the admin's name, Log out) and four tall playing cards. Use these exact labels, in this order:

1. Create a testing environment
2. Upload a blog
3. Gallery updation
4. Showcase an event

Each card has its own simple line icon, drawn as inline SVG, and its own accent colour that matches the club's look: orange `#ff9900`, purple `#b497ff`, blue `#8bcbff` and green `#9de5c6`. The card back shows a simple pattern with the club mark. Keep it cinematic and polished, not like a casino or a stock dashboard.

### Animations

All of them must feel smooth and connected, with natural easing and no sudden jumps.

- **Pop up (about 1.5 seconds in total):** the cards start as one face-down deck in the centre. They are dealt out one after another along a slight curve, flip to their front and settle with a soft bounce. A burst of particles in the card's colour appears as each one lands.
- **Waiting:** a few slow particles drift in the background. The cards float very slightly.
- **Hover and keyboard focus:** the card lifts and tilts in 3D towards the pointer. A soft light follows the pointer across it, its border glows and particles rise from its edges. The other cards dim a little. Everything eases back when the pointer leaves.
- **Selection (about 1.2 seconds):** the chosen card presses in slightly, then moves to the centre and grows. The other three fly away and break into particles. Particles are pulled into the chosen card, it flips, and a ring of particles bursts out as the back shows **TBA** in large letters, with the card's label above it.
- **Going back:** a **Back** button and the Escape key play it in reverse, and the four cards return to their places.

### Behaviour

- Use real `<button>` elements. Tab, Enter, Space and Escape must work, with visible focus. When a card opens, move focus to **Back**. When it closes, return focus to that card.
- Ignore clicks on cards until the pop up has finished. Fast double clicks, clicking two cards, pressing Escape halfway through and logging out halfway through must never leave the screen stuck.
- Announce TBA to screen readers. The canvas is decorative: `aria-hidden="true"` and `pointer-events: none`.
- On touch screens there is no hover, so give a short press effect with particles.
- At 390px wide, show the cards as 2 by 2, with all labels readable and no sideways scrolling. At 1440x900 show them in one row. Short screens may scroll up and down but must not cut anything off.
- With `prefers-reduced-motion: reduce`, use short fades only: no particles, flight, tilt or floating. Everything must still work.
- Play the full pop up after login and after a refresh, but not after **Back**.

### Performance

- Use one canvas and one `requestAnimationFrame` loop for all particles. Reuse a fixed pool of at most 400, with fewer on phones. Do not create objects every frame.
- Limit the canvas pixel ratio to 2. Animate only `transform` and `opacity` on the cards.
- Keep pointer and animation values in refs, not React state.
- Pause when the tab is hidden. Remove every listener, animation, timer and frame on logout and unmount.

### Names used by the tests

- `data-testid="studio-card"` on each of the four card buttons
- `data-testid="card-tba"` on the TBA view
- `data-testid="card-back"` on the Back button
- On the element with `data-testid="dashboard"`, set `data-stage` to `dealing`, `ready`, `opening`, `open` or `closing`

Put the cards and particles in their own files, for example `CardStage.jsx` and `particles.js`, instead of making `StudioApp.jsx` bigger.

## Part C: tests

1. Remove the admin page part from `main-website/tests/verify-background.mjs`. Keep its main website checks.
2. Create `main-website/tests/verify-admin-cards.mjs` with `playwright-core` and Microsoft Edge. Answer every `/auth/v1/` and `/rest/v1/` request with fake data, and never contact the real Supabase or read `.env.test.local`. Check:
   - login shows exactly four cards with the exact labels, and no colour controls;
   - each card opens TBA, and Back and Escape both return;
   - focus moves as described, and the keyboard alone is enough;
   - fast double clicks, Escape while opening and logout while opening do not get stuck;
   - reduced motion works, and there is no sideways scroll at 390px;
   - there are no page errors.

   It must exit with an error code on failure, always close the browser and finish in about one minute.

## Part D: clean the project for GitHub

Before deleting anything, look inside it. Delete **only** what is listed here. If you find something else that looks unnecessary, list it in your report and leave it.

Delete:
- `MarkDown Files/phase_1_agy_prompt.md`, `phase_1_supabase_prompt.md`, `phase_1_fix_prompt.md` and `phase_1b_background_prompt.md`: used instructions
- `MarkDown Files/change_background_color.md`: a guide for the removed feature
- the `supabase/` folder in the repository root, **only if it contains no files**. Do not touch `admin-page/supabase/`
- any temporary files you created during this task

Do not delete:
- `.env.local`, `.env.test.local`, `node_modules/`, `dist/` or `main-website/screenshots/`. Git already ignores them, and testing needs them
- anything else in `main-website/`, including old tests and unused-looking files. `AGENTS.md` says not to assume they are safe to remove
- `plan.md`, `Tests_done.md`, `admin_change_process.md` or this file

Then:
1. Update `README.md`, `docs/ARCHITECTURE.md`, `CHANGELOG.md` and the admin row in `AGENTS.md` so they describe the four cards. Remove links to deleted files.
2. Check that `.gitignore` still covers `.env` files, `node_modules/`, `dist/` and `screenshots/`.
3. Confirm that no file Git would include contains a password, secret key or token. Report only file names, never the values.

## Before you finish

1. Run `npm run build` in both projects.
2. Start both built sites. Run `verify-admin-cards.mjs`, `verify-background.mjs` and `verify-about-v5.mjs`. Stop only the servers you started.
3. Watch the pop up, hover, selection and return animations yourself at 1440x900 and 390x844. Fix anything jerky, cut off or hard to read.
4. Review `git status` and `git diff`.

Report: files changed and deleted, each test result, what you watched yourself, the choices you made, and anything unfinished or suspicious. Do not say something was tested if it was not.
