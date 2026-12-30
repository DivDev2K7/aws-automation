# SBG Journal

An experimental digital magazine at `/journal`, opened from **Blogs** in the site menus. This covers the public reading experience only: there is no CMS, sign-in or backend.

## Page-turn research

Checked on 24 December 2026.

| Option | Licence | Last activity | How it turns a page | Verdict |
| --- | --- | --- | --- | --- |
| [StPageFlip](https://github.com/Nodlik/StPageFlip) and [react-pageflip](https://github.com/Nodlik/react-pageflip) | MIT | npm releases from May 2022; code last pushed January 2024 and August 2023 | Soft pages are flat sheets cut with `clip-path` and rotated; hard pages swing in 3D | Best ready-made choice, but the paper never curves. It moves React's own page elements around, and open issues cover mobile behaviour, content interaction and centring the closed book |
| [x-book](https://github.com/Hank-D-Tank/x-book) | None stated | August 2026 | One HTML demo: GSAP flaps with a front and back image | Good motion, but image-only, and no licence means the code cannot be reused |
| [turn.js](https://github.com/blasten/turn.js) | Custom, check before use | February 2024 | jQuery plugin | Would add jQuery |
| [flipbook-vue](https://github.com/ts1/flipbook-vue) | MIT on npm | 2023 | 3D strips, images only | Vue, not React |
| [quick_flipbook](https://www.npmjs.com/package/quick_flipbook) | BSD-2-Clause | February 2024 | three.js | Pages become textures, so links and selectable text are lost, and three.js must load |

**Decision: a small engine of our own**, `src/journal/Flipbook.jsx`, with GSAP (already a dependency) for timing. At rest, pages are ordinary HTML. During a turn, the sheet is rebuilt from 8 to 12 strips that each have their own angle, so the paper bends. No third-party flipbook code was copied. The engine only receives a page count and a render function, so StPageFlip or another library can replace it without touching the content or layouts.

Assessment was by reading source, licences and issue lists. The libraries were not benchmarked side by side.

## Design references

- Vogue: a Didone masthead with the cover subject in front of it, and quieter type inside ([Pixartprinting on Vogue](https://pixartprinting.co.uk/blog/vogue-magazine-story), [Tuts+ on its typeface](https://design.tutsplus.com/articles/what-font-does-vogue-magazine-use--cms-108433)).
- [Smashing Magazine on editorial web design](https://smashingmagazine.com/2021/09/web-design-done-well-excellent-editorial/) and [Mequoda on digital magazines](https://mequoda.com/articles/digital-magazine-publishing/best-digital-magazine-examples-love): real HTML pages rather than PDF replicas, with contents always in reach.
- This site: near-black shell, AWS orange, lavender, Outfit for interface text, one physical interaction per section.

These were read as search summaries for direction. No layout was copied.

## Interface and motion

- `ui.jsx` holds every control: one main button, a quiet one, icon buttons with tooltips, topic tabs, search. Radix Dialog (MIT) runs the contents panel and phone menu. shadcn/ui was used as a reference only: installing it needs Tailwind, whose CSS reset could disturb the other pages.
- `lift.js` opens an issue: the pressed cover lifts, the page dims, and the reader's own magazine takes over from the same spot, flies to the middle and turns its cover. It takes about two seconds and overlaps the wait for the issue's data. A press, key or scroll finishes it and does nothing else. Direct links, Back and reduced motion skip it, and if the reader is slow the lifted cover clears itself away.
- `motion.js` holds all page motion, on GSAP and its SplitText plugin. Nothing is hidden by CSS, each reveal plays once and then removes itself, and reduced motion skips it all. [Tweenwind](https://github.com/Hank-D-Tank/tweenwind) (MIT, version 0.2) was read for ideas; Motion would have duplicated GSAP.
- `wheel.js` turns one page per scroll gesture. Text that runs past the fold scrolls first; panels marked `data-wheel-free` and Ctrl + scroll are left alone.

## Growing for years

`Shelf.jsx` gives each year its own shelf of spines, newest first, sized so twelve monthly issues fit one shelf at 1024 px and wider. Three years show at first and a button reveals the rest. Only the chosen cover is downloaded. A spine's thickness follows `pageCount` and its colour is the issue's `spine`. The story list opens twelve at a time.

`tests/journal-years.mjs` makes stand-in content, and the tests run it with 1, 3, 12, 25 and 60 issues (540 stories). `index.json` lists every issue and story, so it grows with the archive; when a CMS arrives, serve older stories and media in pages.

## Content model

`public/journal-data/` holds everything the reader sees. `src/journal/api.js` is the only file that fetches it, so a CMS needs to return the same shapes there and nothing else changes.

Blogs published in AWS SBG Studio (`admin-page/`) arrive this way. `api.js` also reads `/journal-live/index.json`, waits at most 2.5 seconds, and adds those blogs to the built-in ones by date; a blog with the name of a built-in story replaces it. If the Studio cannot be reached, the built-in stories show alone. On a laptop `vite.config.js` passes `/journal-live/` to port 4209 (change it with `STUDIO_URL`). **When hosted, add a rewrite from `/journal-live/:path*` to the Studio's address in `vercel.json`**; it is not there yet because the Studio has no address.

- `index.json`: `current` issue, `featured` story, `topics`, the `media` library, and summaries of all issues and stories.
- `issues/<slug>.json`: issue details and `pages[]`. A page is `{id, layout, tone, story?, blocks[]}`.
- `stories/<slug>.json`: one article with `body[]` blocks (`text`, `heading`, `quote`, `list`, `code`, `image`, `qa`, `note`).

An article is written once. A magazine page names its `story`; the title, author, link and `story-text` / `story-qa` excerpts are then taken from that article.

Layouts: `cover`, `contents`, `letter`, `type`, `columns`, `quote`, `feature`, `plate`, `tutorial`, `interview`, `data`, `gallery`, `colophon`, `back`. Tones: `paper`, `ink`, `orange`, `violet`, `lavender`, `image`.

The usual way to make an issue is from a folder of Word files: see `JOURNAL-WRITERS.md`. By hand: add its file, add its summary (including `pageCount`) and media to `index.json`, give each of its stories a `print: {issue, page}` (page counts from 0), and set `current`. Use an even number of pages so the back cover closes the book.

Text is never treated as HTML. Only `` `code` ``, `*emphasis*`, `**strong**` and `[words](https://address)` are recognised. A `list` with `ordered: true` is numbered. An issue's optional `on` colour is used for text on its `colour`; without it, `ink` is.

## Safety

- `check.js` checks every content file before it is shown. A broken issue or story is left out of the lists, a broken page is replaced by a short notice so page numbers stay true, and the browser console says what was skipped. Colours must be hex values and pictures must be in `/journal-data/media/` or `/journal-live/media/`.
- A screen that crashes shows a message under the normal header, and going to any other page starts afresh. A request that takes longer than 15 seconds counts as failed and offers "Try again".
- `vercel.json` sends security headers for Journal addresses only. Scripts, fonts, pictures and data may come only from this site, and no other site can show the Journal in a frame. Adding an outside service (analytics, embeds, a CMS) means adding its address there first. `npm run preview` sends the same headers; `npm run dev` does not.
- Everything in `public/` is readable by anyone as soon as it is published. Keep drafts and internal notes out of it.

## Addresses

`/journal`, `/journal/issues/<slug>/<page>`, `/journal/stories/<slug>`. `vercel.json` rewrites them to `journal.html`; `vite.config.js` and `serve.mjs` do the same locally. Another host needs an equivalent rule.

## Before this goes public

- All stories, bylines and the interview are sample writing. The page footer and the closing page of issue 3 say so. Replace them.
- The club should approve using its photographs here: `hackquest-hall`, `hackquest-team`, `speaker` and `bootcamp` are copies of the pictures in `public/about-media`. The other pictures are original renders made with `prepare-journal-art.py`, with no third-party models or textures.
- Search engines and link previews see the same title and description for every story, because the site is rendered in the browser.

## Testing

`npm run build`, `npm run preview -- --port 4208`, then `node tests/verify-journal.mjs`. The document tool: `node tests/verify-journal-document.mjs`, which needs no server.
