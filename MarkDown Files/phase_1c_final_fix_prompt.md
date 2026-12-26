# Prompt for agy: last fixes for the cards (Phase 1C)

Y1 to Y8 are fixed, apart from the first frames of the pop up (Z1). Y9 is fixed for failed sign-outs, but a late reply still causes a problem (Z2). **Do not redesign anything.** These are small changes.

Work only in `admin-page/src/` (`CardStage.jsx`, `studio.css`, `StudioApp.jsx`) and `main-website/tests/verify-admin-cards.mjs`. Add no packages. Do not touch the database, `.env` files, `plan.md` or `Tests_done.md`. Do not commit or push.

| ID | Problem | Cause | Fix |
| --- | --- | --- | --- |
| Z1 | Right after login, all four cards show face up in their final places for at least two frames, before the face-down deck appears. It lasts longer on a slow computer | `.card-3d` has `transition: transform 0.28s`. Setting the deck position in `useLayoutEffect` starts that transition from the face-up position | Turn the transition off while dealing: `.studio-stage[data-stage='dealing'] .card-3d { transition: none; }`. Tested in the browser: the deck is then correct from the first frame |
| Z2 | Log out on a slow connection, then log in again. When the old sign-out finally gets its reply (tested at 5 seconds), it logs the admin out of the new session and deletes it | After the 2.5 s limit, the old `signOut()` is still running in the same Supabase client. When it finishes, it removes whatever session is saved | If sign-out fails or reaches the time limit, clear the saved session and then call `window.location.reload()`. That stops the old request completely. Keep the normal logout without a reload |
| Z3 | If the mouse is already over a card when the pop up ends, that card jumps up 10px in one frame. This is common, because the Log in button is where the cards land | The hover position applies at once when the stage becomes `ready` | Ease the card into its hover position over about 0.28 s |
| Z4 | `verify-admin-cards.mjs` can fail on a busy computer at the `elementFromPoint` check. It passes when run alone | Probably the fixed 1150 ms timer: `open` can be set before the 1120 ms flip has finished | Set `open` when the chosen card's animation finishes. Keep the check that ignores it if the card was closed meanwhile |

## Tests to add to `verify-admin-cards.mjs`

Use fake Supabase replies only.

- From the first frame after login until the cards are dealt, no card is face up in its final place before the deck has been shown.
- The sign-out reply takes 5 seconds. Log in again as soon as the login form appears, and wait until after the late reply. The admin is still logged in, and is still logged in after a refresh.
- With the mouse resting over a card when the pop up ends, the card does not move more than about 3px in one frame.

Run both builds, `verify-admin-cards.mjs` three times in a row, and `verify-background.mjs` once. Report the real results, including anything that failed.
