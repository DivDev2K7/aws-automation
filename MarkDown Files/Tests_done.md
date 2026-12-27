# Tests done and remaining

**Current phase:** new version with Google login, Neon and the quiz builder (branch `feature/neon-google-login`). It works in practice mode. Real Google login and the real databases are not tested yet.
**Last updated:** 27 December 2026

**Meaning:** ✅ passed · ❌ failed · ⬜ not run yet

## Summary

| Group | Passed | Failed | Remaining |
| --- | --- | --- | --- |
| Baseline (before agy's changes) | 5 | 2 | 0 |
| Folder split | 6 | 0 | 0 |
| Phase 1 | 29 | 0 | 0 |
| Extra problems found and fixed | 3 | 0 | 0 |
| Phase 1B | 16 | 0 | 0 |
| Phase 1C | 16 | 0 | 0 |
| New version, practice mode | 15 | 3 | 2 |
| Admin design, first round (theme) | 6 | 0 | 0 |
| Admin design, second round (premium) | 11 | 4 | 3 |

## Baseline: the site before Phase 1

Run in Microsoft Edge without a visible window, at 1440×900 (desktop) and 390×844 (phone size). No real phone was used.

| ID | Test | Result | Notes |
| --- | --- | --- | --- |
| B1 | `npm run build` finishes | ✅ | About 6 seconds |
| B2 | Built website opens | ❌ | **Home, Team and Gallery are all blank.** Error: `Cannot read properties of undefined (reading 'useLayoutEffect')`. Two library files load each other. The fix is in agy's prompt. |
| B3 | Pages open with `npm run dev` | ✅ | All three render with no page errors, so the problem affects only the built site |
| B4 | Proposed fix for B2 | ✅ | Tried on a temporary copy: all three pages render at both sizes with no errors. The project itself is **not** fixed yet |
| B5 | Existing `verify-about-v5.mjs` | ❌ | Fails on desktop and phone size even with B4's fix. The test is out of date: it ignores the scroll space added for the Team board. Its reduced-motion part passes |
| B6 | Events and About, using a corrected copy of B5 | ✅ | Event open and close, Learn/Build/Connect, fast clicks and reverse scroll work on desktop and phone size |
| B7 | "Before" screenshots | ✅ | 10 images in `main-website/screenshots/baseline/` (not uploaded to Git), taken from the temporary fixed copy |

Baseline background colours: main sections `#0b0c0e`, Community `#0e0e0e`.

Scroll speed in B6: typical frame 8.3 ms on both sizes; slowest 5% took 24.9 ms or more on desktop and 16.7 ms or more on phone size. Both sizes ran at the same time, so treat these as rough figures.

## Folder split: `main-website/` and `admin-page/`

Run on 25 December 2026, after agy's Phase 1 code was added.

| ID | Test | Result | Notes |
| --- | --- | --- | --- |
| F1 | No file lost or changed by the move | ✅ | Checksums of all 225 project files compared before and after |
| F2 | Both projects build separately | ✅ | The main site's build no longer contains the admin page or its library |
| F3 | Home, Team and Gallery open | ✅ | Desktop and phone size, no errors, same default background colours as before |
| F4 | Events and About still work | ✅ | Open, close, fast clicks and reverse scroll, using the tester's corrected script |
| F5 | Admin page opens on its own port (4209) | ✅ | Shows "Supabase is not set up yet" without settings, and the login form with test settings. **No real login was tried** |
| F6 | Both projects read the one shared settings file | ✅ | Checked with temporary fake settings |

## Phase 1 tests

### Build and main website
| ID | Test | Result |
| --- | --- | --- |
| P1 | Build finishes and all pages open with no errors | ✅ |
| P2 | With the default colour, the site matches the "before" screenshots | ✅ |
| P3 | Events, About, fast clicks and reverse scroll still work | ✅ |
| P4 | Reduced-motion mode and no-WebGL fallback work | ✅ |
| P5 | Site works without Supabase settings | ✅ |
| P6 | Site works when Supabase is blocked, slow or returns a bad colour | ✅ |
| P7 | Custom colour appears in the intro, hero, About and Community | ✅ |
| P8 | Events, Team and Gallery colours do not change | ✅ |
| P9 | No flash of the old colour on a repeat visit | ✅ |

### Login
| ID | Test | Result |
| --- | --- | --- |
| P10 | Correct admin login opens the dashboard | ✅ |
| P11 | Wrong password and unknown email show the same message | ✅ |
| P12 | A login that is not in `admins` is refused | ✅ |
| P13 | Refresh keeps the login; Log out ends it | ✅ |
| P14 | Expired session returns to login | ✅ |
| P15 | Connection problem shows its own message | ✅ |

### Changing the colour
| ID | Test | Result |
| --- | --- | --- |
| P16 | Publish a colour, refresh the main website and see it | ✅ |
| P17 | Reset does nothing until Publish, then restores the default | ✅ |
| P18 | Invalid and too-light colours are refused | ✅ |
| P19 | Double-clicking Publish is safe | ✅ |
| P20 | A failed save does not show success | ✅ |
| P21 | Admin page works by keyboard and at phone size | ✅ |

### Security, tested directly against the database
| ID | Test | Result |
| --- | --- | --- |
| P22 | Visitor cannot change the colour | ✅ |
| P23 | Logged-in non-admin cannot change the colour | ✅ |
| P24 | Nobody can add themselves to `admins` from the website | ✅ |
| P25 | Visitors cannot see the admin list; users see only their own row | ✅ |
| P26 | Public sign-up is refused | ✅ |
| P27 | Built site contains no secret key, and public pages do not reveal the admin address | ✅ |
| P28 | Removing an admin blocks changes even while they are logged in | ✅ |

### Setup
| ID | Test | Result |
| --- | --- | --- |
| P29 | `schema.sql` runs twice without errors or losing the saved colour | ✅ |

## Extra problems found in Phase 1

| ID | Problem | Result |
| --- | --- | --- |
| X1 | If Supabase cannot be reached, a returning visitor sees the saved custom colour, then the site switches to the default. It should keep the saved colour | ✅ Fixed |
| X2 | If Supabase returns an error while publishing, the admin page shows its raw technical message instead of a clear one | ✅ Fixed |
| X3 | If Supabase returns an error during login, the admin page can say the account has no admin access. Found by reading the code, not by a test | ✅ Fixed |

agy fixed them, and all three were retested. After the fixes, the login, invalid colour, failed save, Supabase failure and no-WebGL tests were run again and passed. The Events and About script was not repeated.

## How the Phase 1 tests were run

- On 26 December 2026, against the real Supabase project, using the built sites in Microsoft Edge without a visible window.
- P2: compared by eye with the "before" screenshots. Only animation timing differed.
- P3: the updated `verify-about-v5.mjs` and the tester's own copy both pass. Typical and slowest-5% frames took about 8.4 ms on both sizes.
- P14: expiry was simulated by damaging the saved login, not by waiting for a real one to expire.
- P6, P15 and P20: Supabase failures were simulated in the browser.
- P16: `#10233a` was published as the test colour. The default `#0b0c0e` was restored and confirmed afterwards.
- P28: used the SQL from `admin_change_process.md` to list, remove and add back the test admin. Changes were refused straight away, even with the admin page open.
- P29: ran the file twice with a custom colour saved. The colour, admin and security rules did not change. The default colour was restored.
- The password-change SQL in the guide has not been tested.
- Screenshots are in `main-website/screenshots/phase1/` (not uploaded to Git).

## Phase 1B tests: complete background colour feature

Run on 26 December 2026.

| ID | Test | Result |
| --- | --- | --- |
| C1 | Default colour: every page looks as it did before | ✅ |
| C2 | Custom colour reaches the intro, hero, Events, About, Team board and Community, plus the Team and Gallery pages | ✅ |
| C3 | Colour that arrives late still reaches the page, including the 3D Events scene | ✅ |
| C4 | Preview works on all three pages, is not saved, and sends nothing to Supabase | ✅ |
| C5 | Invalid or harmful preview values are ignored | ✅ |
| C6 | Preview label does not block clicks | ✅ |
| C7 | All 8 ready-made colours fill in, show as selected and are readable | ✅ |
| C8 | Live checking, too-light colours and half-typed codes | ✅ |
| C9 | "Not published yet", and Publish switched off when nothing changed | ✅ |
| C10 | Warning before leaving with an unpublished colour, and none after logout | ✅ |
| C11 | Failed publish keeps the chosen colour and the live colour | ✅ |
| C12 | Real publish, undo, reset and restore, using the real database | ✅ |
| C13 | Admin page by keyboard only, and at phone size | ✅ |
| C14 | Phase 1 login, failure, no-WebGL and security tests run again | ✅ |
| C15 | Events and About on desktop, phone size and reduced motion | ✅ |
| C16 | agy's own test, `verify-background.mjs` | ✅ |

- C1: five views at both sizes were compared with the Phase 1 screenshots by pixel. Four were almost identical (at most 0.23% different). The hero differed by 6–7% because its logo was moving; its background was the same. Events, About and the Team board were checked by eye on desktop only.
- C2: on the Gallery page, photos cover almost everything, so the colour is mainly visible in the footer.
- C12: `#10233a` was published, then the default `#0b0c0e` was restored and confirmed.
- C13: the publish in this test used a fake reply, so the real colour did not change.
- P8 in Phase 1 said that Events, Team and Gallery do not change colour. Phase 1B changed that on purpose; C2 replaces it.
- P28 and P29 were not repeated because the database was not changed.
- Screenshots are in `main-website/screenshots/phase1b/` (not uploaded to Git).

## Phase 1C tests: four cards and cleanup

Run on 26 December 2026.

| ID | Test | Result |
| --- | --- | --- |
| D1 | Colour changer is gone, and the admin page no longer asks for the colour | ✅ |
| D2 | Exactly four cards with the right labels, and each opens TBA | ✅ |
| D3 | Clicks are ignored during the pop up. Fast clicks, two cards, repeated Escape and resizing never get stuck | ✅ |
| D4 | Keyboard only, visible focus, and TBA is announced to screen readers | ✅ |
| D5 | Eight screen sizes from 320×568 to 1440×900: nothing cut off, no sideways scrolling | ✅ |
| D6 | Touch, and reduced motion without particles | ✅ |
| D7 | Real login: wrong password, non-admin refused, refresh keeps login, normal logout | ✅ |
| D8 | Hover animation | ✅ after fixes. Largest movement is 1.3px per 8.3 ms on all four cards (was 6 to 14px) |
| D9 | Pop up animation | ✅ Z1 is fixed: the deck shows from the first frame |
| D10 | Selection animation | ✅ after fixes. Clicking moves the card at most 0.9px per 8.3 ms (was 10px) |
| D11 | Going back, and Escape halfway through | ✅ after fixes. Known small issue: Escape within about 0.15 s of a click ends with a 10px jump |
| D12 | Logout when signing out fails or is slow | ✅ Z2 is fixed: a new login survives normal, failed, silent and late sign-outs, and a refresh |
| D13 | Main website: Events and About in three modes, Supabase failures, no WebGL, all three pages | ✅ |
| D14 | Database security tests run again | ✅ |
| D15 | Cleanup: right files removed, both projects build, no secrets in files Git would include | ✅ |
| D16 | agy's own tests, `verify-admin-cards.mjs` and `verify-background.mjs` | ✅ The card test failed once while other tests were running, then passed alone (Z4) |

- The Y numbers are the faults sent back to agy. Y6 (particle distance depends on the screen's refresh rate) was found by reading the code.
- D3 to D6 and D8 to D12 used fake Supabase replies. D7 and D14 used the real project.
- Animations were checked in recorded frames about 60 ms apart. After the first load, frames took about 8.4 ms. On the first login in a new browser there were pauses of up to 0.5 seconds.
- The live background colour was `#454d0a`. At your request it was set back to the original `#0b0c0e` on 26 December 2026, and a visitor now gets that colour.
- After agy's Z1 to Z4 fixes, both builds, D9, D12, the stress, security, real login, Supabase failure and no-WebGL checks, both of agy's tests and the secret scan were run again. Phone filming and the full Events and About check were not repeated.
- The remaining hover and click jumps were then fixed. After that, both builds, movement of all four cards, desktop filming, the stress, sign-out, security, real login, Supabase failure and no-WebGL checks, both of agy's tests and the secret scan were run again and passed. At phone size, a few frames took 25 to 42 ms as the cards landed.
- After the earlier Y1 to Y9 fixes, D1 to D12, D14, D16, the builds and the secret scan were run again. For D13, only the Supabase failure and no-WebGL checks were repeated, because the main website's code had not changed.

## New version: Google login, roles and quiz builder

Run on 26 December 2026 on commit `23e6764`, in practice mode (`npm run demo`). Practice mode uses a pretend login and a database on this computer.

The groups above describe the older Supabase version. Its login and database tests do not apply to this version.

| ID | Test | Result | Notes |
| --- | --- | --- | --- |
| E1 | Install and build both projects | ✅ | |
| E2 | Downloaded packages match the official ones | ✅ | All 353 fingerprints match. 37 admin packages download from a mirror, `registry.npmmirror.com`, instead of the official site |
| E3 | Known security problems in packages | ❌ | Admin page: none. Main website: 3 high warnings with one cause, `decode-uri-component`, used by the scroll library. The offered fix is a breaking update, so it was not applied |
| E4 | Admin page's own tests | ✅ | 30 unit tests, 9 quiz checks and 10 card checks |
| E5 | Login and roles | ✅ | Admin sees everything, editorial sees only the blog, a member cannot log in |
| E6 | Requests without a login, with the wrong role or from another website are refused | ✅ | Sent straight to the server |
| E7 | Members page | ✅ | Role changes work at once. Nobody can be made an admin from the page |
| E8 | Make, save and publish a quiz | ✅ | Still there after a refresh. A published quiz cannot be changed |
| E9 | Refresh keeps the login; Log out ends it in the browser | ✅ | |
| E10 | A copied login stops working after Log out | ❌ | It works until it expires (12 hours). Low risk. Removing the person's access blocks it at once |
| E11 | Admin home page and cards at phone size | ✅ | |
| E12 | Main website scrolled from top to bottom | ✅ | Desktop and phone size, no browser errors |
| E13 | Hero button and the new Events book | ✅ | Opening, arrow keys, going back, quick presses. Reduced motion shows a flat list. Typical and slowest-5% frames about 8.5 ms or less |
| E14 | About, Learn/Build/Connect, domains and Team board handoff | ✅ | Used corrected copies of four old tests, see below |
| E15 | Gallery reels | ✅ | |
| E16 | Journal years and reading a document | ✅ | |
| E17 | Journal page, `verify-journal.mjs` | ❌ | One check fails: typing in search froze the page for 105 ms with 540 stories (limit 100 ms). The rest pass |
| E18 | "More club moments" goes to the gallery section | ✅ | |
| E19 | Real Google login | ⬜ | Needs the Google settings |
| E20 | Real Neon databases | ⬜ | Needs the database settings |

- **Six main website tests in `main-website/tests/` are out of date and fail as written:** `verify-about-v5`, `verify-calm-hero`, `verify-board-prelude`, `verify-club-domains`, `verify-identity-cinema` and `verify-philosophy-cinema`. Events is now a book that comes after About, and the hero is new.
- The last four pass in the tester's corrected copies, which use the new scroll positions, page order and gallery link. The copies are not in the project.
- The first two look for parts that no longer exist. E12 and E13 cover the main flow in their place, not every check in them.
- Students cannot take a quiz yet. Blog, gallery and event cards have no working screens yet.

## Not covered yet

- Real phones and Safari
- The hosted website, because no host has been chosen
- Real Google login and the Neon databases
- Taking a quiz as a student, and blog, gallery and event editing, which are not built yet

## Admin design, first round (theme and login)

Run on 27 December 2026 in Microsoft Edge without a visible window, practice mode.

| ID | Test | Result | Notes |
| --- | --- | --- | --- |
| T1 | Unit tests | ✅ | 47 of 47 |
| T2 | Admin build | ✅ | |
| T3 | Cards and quiz browser tests | ✅ | Quiz 9 of 9 |
| T4 | Blog editor browser test | ✅ | 6 of 6 |
| T5 | Events and gallery browser tests | ✅ | 6 of 6 and 11 of 11 |
| T6 | Pictures of every screen, desktop and phone size | ✅ | No errors, no sideways scrolling. It worked but did not look premium, so a second round was requested |

## Admin design, second round (premium)

Run on 27 December 2026 in Microsoft Edge without a visible window, practice mode. No real phone was used.

| ID | Test | Result | Notes |
| --- | --- | --- | --- |
| U1 | Unit tests | ✅ | 47 of 47 |
| U2 | Admin build | ✅ | |
| U3 | Cards browser test | ✅ | Includes smooth hover and closing, and what Editorial people can see |
| U4 | Quiz browser test | ✅ | 9 of 9 |
| U5 | Blog browser test | ✅ | 6 of 6 |
| U6 | Events browser test | ✅ | 6 of 6 |
| U7 | Gallery browser test | ✅ | 11 of 11 |
| U8 | Limits kept: no commits, server changes or new packages | ✅ | Test changes were read line by line; none removes a check |
| U9 | Text contrast, page errors and sideways scrolling at 1440, 1024, 390 and 320 wide | ✅ | Main screens and tabs, automatic check |
| U10 | Drag and drop photos | ✅ | A good photo is added and kept after leaving; a text file is refused with a clear message |
| U11 | "Any login" is hidden when the server sends no practice list | ✅ | Simulated, not the real server |
| U12 | Unsaved tile edits when leaving by the side menu | ❌ | **Lost without a warning** |
| U13 | Half-written question when leaving by the side menu | ❌ | **Lost without a warning** |
| U14 | Finished look of every screen | ❌ | Much better, with small faults: "0 saved quizs", icon alignment, button widths, spacing. |
| U15 | Touch size and page structure | ❌ | Event colour choices are 28px on phones; logged-in screens have no main area for screen readers |
| U16 | Frame rate while typing, scrolling and opening the menu | ⬜ | agy measured 116 to 120 frames a second; not measured again by the tester |
| U17 | Real Google login and real databases | ⬜ | Needs the owner's settings |
| U18 | Real phone | ⬜ | |

## Dashboard, traffic numbers, dark and light mode (third round)

Run on 27 December 2026 in Microsoft Edge without a visible window, practice mode. The look of this round was then replaced by a redesign, so all of these must be run again after it.

| ID | Test | Result | Notes |
| --- | --- | --- | --- |
| V1 | Unit tests | ✅ | 50 of 50 |
| V2 | Admin and main website builds | ✅ | |
| V3 | Dashboard browser test | ✅ | 4 of 4: numbers, periods, side panel, themes, phone sizes, visit counting |
| V4 | Cards browser test | ✅ | 10 of 10. One card jumped in an earlier run while the computer was out of memory; it did not happen again |
| V5 | Quiz browser test | ✅ | 10 of 10, including the warning before losing a half-written question (U13 fixed) |
| V6 | Blog browser test | ✅ | 6 of 6 |
| V7 | Gallery browser test | ✅ | 12 of 12, including the warning before losing tile edits (U12 fixed) |
| V8 | Events browser test | ⬜ | Not finished. Each of the 6 checks except "change, reorder, remove" and "untouched or unreachable" has passed at least once. Those two failed on a warning that only the development website prints; the run on the built website was cut off when the admin server stopped. Run again with the built website |
| V9 | Main website About test (`verify-about-v5.mjs`) | ❌ | Stops waiting to click `.genome-image-hint`. Cause not found yet: the test may be out of date, or something may be wrong. This round did not change that part of the website |
| V10 | Look of the pages | ❌ | Looks like a template; the launch button covers numbers; "0 quizes"; blog addresses instead of titles; invented-looking practice numbers |
| V11 | Real Google login, real databases, real phone | ⬜ | |

## Redesign in the style of the Journal (fourth round)

Run on 27 December 2026 in Microsoft Edge without a visible window, practice mode, with the built website.

| ID | Test | Result | Notes |
| --- | --- | --- | --- |
| W1 | Unit tests | ✅ | 51 of 51 |
| W2 | Admin and main website builds | ✅ | |
| W3 | Dashboard and cards browser tests | ✅ | 4 of 4 and 10 of 10 |
| W4 | Quiz, blog, events and gallery browser tests | ✅ | 10 of 10, 6 of 6, 6 of 6 and 12 of 12. This also finishes V8 |
| W5 | Look of the pages | ⬜ | Only the dark dashboard and light Members pictures were looked at; both are good. Other screens still to be reviewed |
| W6 | Main website About test (V9) | ❌ | Not run again; cause still not found |
| W7 | Real Google login, real databases, real phone | ⬜ | |
