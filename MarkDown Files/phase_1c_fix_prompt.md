# Prompt for agy: fix the card animations (Phase 1C)

The four cards, login, keyboard use, reduced motion and phone layout work. The colour changer is gone and the cleanup is correct. **Do not redo those parts.** The animations do not match `phase_1c_cards_prompt.md` Part B yet, and logging out has one bug.

Work in `admin-page/src/` (`CardStage.jsx`, `particles.js`, `studio.css`, `StudioApp.jsx`) and `main-website/tests/verify-admin-cards.mjs`. Do not change anything else in `main-website/`, the database, `.env` files, `plan.md` or `Tests_done.md`. Add no packages. Do not commit or push.

## What is wrong

The times below come from frame-by-frame recordings at 1440x900.

| ID | Problem | Cause |
| --- | --- | --- |
| Y1 | Card backs never appear. While a card turns, you see its front mirrored, with backwards text | `opacity` is animated on `.studio-card-btn`, the same element that has `transform-style: preserve-3d`. That flattens the 3D, so `backface-visibility` stops working |
| Y2 | After choosing a card, it fades away and the screen has no card for about half a second (roughly 0.7 s to 1.2 s). Then a separate TBA box fades in. The card never flips to show TBA | The card fades to 0, the grid is removed at 1150 ms, and `.card-tba` is a different element |
| Y3 | On Back, all four cards appear at once near the top and TBA jumps down below them. About 0.25 s later the cards vanish, then fly in. It happens on phones too | The grid and `.card-tba` are both in the layout during `closing`, and the return animation starts 220 ms late |
| Y4 | Pressing Escape while a card is opening makes everything jump, and TBA flashes on screen even though it had not opened | `closeCard` cancels the animations, so cards snap back, and it always shows the TBA box |
| Y5 | The landing bursts can hardly be seen | They start at the card's centre on a canvas behind the cards, and slow down before reaching its edge |
| Y6 | Particles travel a different distance on 60 Hz and 120 Hz screens | The slowdown (`*= 0.96`, `*= 0.92`) runs once per frame and ignores `dt` |
| Y7 | The pop up looks rushed. There is no face-down deck, and the cards are almost in place by 0.7 s | The deck starts invisible, and one strong ease-out covers all the keyframes |
| Y8 | On the first login in a newly opened browser, the page can pause for about half a second and the pop up is missed | The animation and its timers start before the first frame is drawn |
| Y9 | If signing out fails (no internet or a server error), the page shows the login form, but a refresh logs the admin back in | `handleLogout` ignores the error from `signOut()`, and Supabase keeps the saved session |

## What to build

1. **One real card from start to finish (Y1, Y2).** Animate `transform` on the 3D element. Put any fade on a different element that has no 3D children, or do not fade at all. The chosen card must stay visible throughout: press in, move to the centre, grow, then flip so that its own back face shows the label, **TBA** and Back. A button cannot contain another button, so change the structure if needed, for example by making the card a wrapper with the card button on the front and Back on the back. Only the visible side may be focusable or read by screen readers. Keep all the test ids and `data-stage` values.
2. **Nothing moves in the layout (Y3).** Keep the four cards mounted and in their places at all times, and use only transforms. Nothing may appear, disappear or shift outside the animation.
3. **Going back is the reverse (Y3, Y4).** The card flips back, shrinks and returns to its place while the other three fly back in, with a few particles. If Escape is pressed halfway through opening, reverse from the current position. Reversing the running animations, for example with `Animation.reverse()`, is the simplest way.
4. **Pop up (Y7, Y8).** Wait for two drawn frames before starting. Show the face-down deck in the centre for about 0.2 s, then deal the cards one by one along a curve. Each one flips from back to front, then settles with a small bounce. Total time: 1.5 to 1.8 seconds, with movement spread across it.
5. **Particles that can be seen (Y5, Y6).** Start landing bursts from the card's edges so that they fly outwards. Make the slowdown depend on time, for example `v *= Math.exp(-k * dt)`. The other three cards should visibly break into particles that stream into the chosen card. The ring must start as the back appears and expand past the card's edges. Make hover particles a little easier to see. Keep the limits: 400 particles, fewer on phones, one canvas and one loop.
6. **Logout (Y9).** If `signOut()` returns an error, make sure this browser's saved Supabase session is really removed before showing the login form, so that a refresh does not log the admin back in. The button must not hang when the network is slow: show the login form within about 3 seconds, and never let a slow reply log the admin back in or out of a new session.

Keep reduced motion as it is now: short fades, no particles and no flight.

## Tests

Extend `verify-admin-cards.mjs`, still with fake Supabase replies only:

- In every frame from the click until `open`, the chosen card or its TBA side is visible at the centre or on its way there. There is no empty moment.
- From `open` to `ready`, no card appears in its resting place and then disappears, and the page height does not change.
- With a card turned 180 degrees, its back is visible and its front is not. Check this with a screenshot or `elementFromPoint`, not only by reading styles.
- Escape at 150, 400 and 800 ms after the click always returns to `ready`, and no element jumps more than 80px between two frames less than 20 ms apart.
- After a failed sign-out (network error and status 500), a refresh still shows the login form.

Then record the pop up, selection, Back and Escape halfway through, at 1440x900 and 390x844. Look at frames about 60 ms apart, not just the final picture, and fix anything that jumps, flashes, mirrors or leaves the screen empty.

## When finished

Run `npm run build` in both projects, `verify-admin-cards.mjs` and `verify-background.mjs`. Stop any servers you started. Report what changed for Y1 to Y9, the real test results, and anything you could not check.
