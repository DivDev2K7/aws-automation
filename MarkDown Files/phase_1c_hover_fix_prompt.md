# Prompt for agy: smooth hover (Phase 1C, last item)

Z1, Z2 and Z4 are fixed. Z3 is not: `verify-admin-cards.mjs` only checks the first card, and the others still jump. The same measurement showed that **every** hover jumps, not only the one after the pop up.

Work only in `admin-page/src/` (`studio.css`, `CardStage.jsx`) and `main-website/tests/verify-admin-cards.mjs`. Change nothing else and add no packages. Do not commit or push.

| Moment | Now, largest movement in one frame | With the fix below |
| --- | --- | --- |
| Pop up ends with the mouse on a card | 7px (10px at phone size) | 1.3px |
| Mouse moves onto a card | 6 to 14px | 1.3px |
| Mouse leaves a card | 7 to 10px | 1.3px |
| Mouse clicks a card | 10px | up to 1.8px |
| Card closes under the mouse | 7 to 10px | 1.3px |

**Cause:** the idle bob (`card-idle-a`, `card-idle-b`) animates `transform` on `.card-3d`, the same element whose hover lift uses a transition. The lift is applied at once instead of easing.

## Fix

1. Move the bob to the outer `.card-slot` and pause it on hover instead of removing it. Remove the `card-idle-*` rules from `.card-3d`. This version was tested in the browser:

```css
.studio-stage:not([data-stage='dealing']) .card-slot { animation: card-bob 5.6s ease-in-out infinite paused; }
.studio-stage:not([data-stage='dealing']) .card-slot:nth-child(even) { animation-duration: 6.2s; }
.studio-stage[data-stage='ready'] .card-slot:not(:hover):not(:has(:focus-visible)) { animation-play-state: running; }
@keyframes card-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
```

   Keep it off for reduced motion.

2. Clicking a hovered card also makes it drop 10px in one frame, because the opening animation starts from `translate3d(0, 0, 0)`. Two changes are needed together; the first alone only moves the jump to the end of closing.
   - In `openCard`, read `getComputedStyle(card).transform` for the chosen card **at the very start**, before `resetCardTilt` and before the stage changes. Use it as the `transform` of the first keyframe. (Removing the first keyframe does not work; it was tested.)
   - In `closeCard`, before reversing the chosen card's animation, if its progress is 0.14 or more, set its first keyframe back to `translate3d(0, 0, 0) scale(1) rotateY(0deg)` with `effect.setKeyframes(...)`.

   Tested result: click 10px to at most 1.8px, end of closing 1.3px. Known limit: pressing Escape within about 0.15 s of the click still ends with a 10px jump. Fix that too if it is simple; otherwise report it.

3. In `verify-admin-cards.mjs`, check **all four cards** for the mouse entering, leaving, clicking and closing, and check a card other than the first for the end of the pop up. No card may move more than 3px per 8.3 ms. The Z1 and Z3 block appears twice in the file and runs once for every scenario: keep one copy and run it once.

Run the admin build and `verify-admin-cards.mjs` three times. Report the real results.
