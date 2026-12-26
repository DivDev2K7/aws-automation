# Plan: secret admin page for the AWS SBG VIT website

**Status:** Phase 1 is complete and all 29 tests pass. Phase 1B (completing the background colour feature) is also complete and tested. That feature was a trial, so Phase 1C removes it from the admin page and adds four animated cards: Create a testing environment, Upload a blog, Gallery updation and Showcase an event. Each card shows TBA for now. Phase 1C also cleans the project for GitHub, using `phase_1c_cards_prompt.md`. The cards and cleanup are done. All 16 Phase 1C tests pass.

> **Changed on 26 December 2026:** the admin page uses Neon, a small server and Google login instead of Supabase. Where this plan says Supabase, `admin_change_process.md` is the current version.

**Who does what:** agy writes the code, Claude plans and tests, and you pass prompts to agy and manage Supabase. See `Tests_done.md` and `admin_change_process.md`.
**Date:** 25 December 2026

## 1. What we are building

A private admin page where an authorised club member can log in and choose one of four jobs:

1. **Quiz:** create a quiz, start it live on the main website, stop it and see the results.
2. **Blog:** write or upload a post and publish it.
3. **Gallery:** add, remove and reorder photos.
4. **Events:** add, edit, reorder and hide events in the Events spiral.

Each job is a short series of steps ending in a **Preview** and a **Publish** button. Visitors see the change the next time they load the page. No coding, pull request or redeploy is needed.

**The main idea:** today, all content is written inside the code. We move the changeable content into an online database. The admin page writes to it and the website reads from it.

```text
 You ──> Secret admin page ──> Login ──> Database + image storage
                                                  │
 Visitors ──> Main website  <──── reads published content
```

## 2. How the website works today

| Area | Today | What has to change |
| --- | --- | --- |
| Backend | None. The site is only static files. | Add a database, login and image storage. |
| Events | Six placeholder events in `src/EventGenome.jsx`. The detail view always says "To be added". | Load real events and show their real details. |
| Event count | Some code assumes exactly six events (`src/HeroExperience.jsx`, `src/events/HelixScene.jsx`). | Make it work for 1 to 10 events. |
| Gallery | 62 photos in the code. The 3D wall uses one large combined image (an "atlas"). | The admin page must rebuild the atlas whenever photos change. |
| Blog | Does not exist. | Add a blog page. |
| Quiz | Does not exist. | Add a quiz page and a "Quiz is live" banner. |
| Pages | `index.html`, `team.html`, `gallery.html`. | Add `blog.html`, `quiz.html` and the admin page. |

The intro, 3D emblem, Events spiral, About section and gallery wall keep their current look. Only the content inside them changes.

## 3. Choosing the approach

| Option | Good | Bad |
| --- | --- | --- |
| **A. Supabase** (hosted database, login and storage) **- recommended** | Everything we need in one service. No server to write or maintain. Works with any static host. Has a free plan. | Depends on an outside service. |
| **B. AWS** (Cognito, DynamoDB, S3, Lambda) | Fits the club's identity. Good learning project. | Many more parts to set up, secure and maintain. |
| **C. Save content into GitHub** | No database. Full history. | Every change needs a rebuild and clashes with our PR-only rule. Cannot run live quizzes. |

**Recommendation: A.** The rest of this plan assumes Supabase. If the club wants to showcase AWS, the screens stay the same but sections 5, 6 and 11 must be redone.

### Free plan limits

At the time of writing, [Supabase's free plan](https://supabase.com/pricing) lists 500 MB of database, 1 GB of files and 5 GB of downloads a month, plus 5 GB of cached downloads. Check these again before starting.

- **Storage:** the current gallery is about 6 MB, so 1 GB is plenty.
- **Downloads:** the gallery atlas is about 1 MB per first visit, so several thousand gallery visits a month could reach the limit.
- **Inactivity:** free projects pause after one week without activity. The website must therefore keep working when the database is unavailable (section 8).

## 4. Keeping the admin page secret and safe

**A hidden link is not security.** Links leak through browser history, screenshots and chats. The hidden link keeps casual visitors away; the login and database rules are the real protection.

| Layer | What we do |
| --- | --- |
| 1. Hidden link | Use an unguessable file name such as `studio-x7k2p9.html`. Never link to it from the site. Add a `noindex` tag. Do not put it in `robots.txt`, because that file is public. |
| 2. Login | Email and password. Public sign-up is switched off. Accounts are created by hand in the Supabase dashboard. |
| 3. Admin list | An `admins` table lists who is allowed. Being logged in is not enough. |
| 4. Database rules | The database checks every write (Row Level Security). Even someone who finds the page and edits its code cannot change anything without an admin account. |

Other rules:

- Each admin gets their own account, so one person can be removed without changing everyone's password.
- The website contains only Supabase's **publishable** key, which is designed to be public. The **secret** key must never be in the website, the repository or a `VITE_` variable.
- Login errors say only "Email or password is incorrect".
- An expired session returns to the login screen without losing the current form.

## 5. What we store

Seven tables and one image folder (`site-media`). Events, posts and quizzes also store `updated_at`, so we can warn when two admins edit the same item.

### `admins`
`user_id`. Decides who may make changes.

### `site_settings`
One row holding site-wide settings. In Phase 1 it stores only `background_color`.

### `events`
| Field | Example |
| --- | --- |
| `title`, `type` | "Cloud Bootcamp", "Workshop" |
| `description` | Short paragraph |
| `event_date`, `venue`, `speakers` | Optional; hidden on the site when empty |
| `registration_url` | Optional; must start with `https://` |
| `poster_path` | Uploaded poster |
| `position` | Order in the spiral |
| `published` | Yes or no |

### `gallery_versions`
`atlas_path`, `photos` (ordered list of file and description), `created_at`.

Each publish adds a new row and the newest row is live. This guarantees that the atlas and photo list always match, and makes undo simple.

### `posts`
`slug` (the link name), `title`, `summary`, `cover_path`, `author`, `body` (Markdown), `published`, `published_at`.

### `quizzes`
`title`, `description`, `duration_minutes`, `join_code`, `status` (`draft`, `live`, `ended`), `questions` (question, options, correct option). Only one quiz can be live at a time; the database enforces this.

### `quiz_attempts`
`quiz_id`, `name`, `reg_no`, `started_at`, `submitted_at`, `answers`, `score`. One attempt per registration number per quiz.

### Who can see what

| Data | Visitors | Admins |
| --- | --- | --- |
| Published events and posts | Read | Read and change |
| Drafts | No access | Read and change |
| Gallery versions | Read | Read and change |
| Quizzes, including answers | **No direct access** | Read and change |
| Student attempts | **No direct access** | Read and delete |
| Images (`site-media`) | View | Upload and delete |

Images are public once uploaded, even if the event or post is still a draft. Do not upload confidential images.

## 6. Admin page: every screen

### Login and home

```text
┌──────────────────────────────────────────────┐
│ AWS SBG Studio                       Log out │
│                                              │
│ What do you want to update?                  │
│ ┌──────────────┐  ┌──────────────┐           │
│ │ QUIZ         │  │ BLOG         │           │
│ │ None live    │  │ 4 published  │           │
│ └──────────────┘  └──────────────┘           │
│ ┌──────────────┐  ┌──────────────┐           │
│ │ GALLERY      │  │ EVENTS       │           │
│ │ 62 photos    │  │ 6 showing    │           │
│ └──────────────┘  └──────────────┘           │
└──────────────────────────────────────────────┘
```

Every job has Back, Next and Cancel buttons, a clear error beside any wrong field, a warning before leaving unsaved work, and a "View on website" link after publishing.

### Job 1: Quiz

1. **Choose:** create a quiz or open an existing one.
2. **Details:** title, description, time limit and join code.
3. **Questions:** add multiple-choice questions with 2 to 6 options and mark one correct answer. Reorder or delete as needed.
4. **Preview:** see the quiz as a student. Fix any warnings, such as a missing answer.
5. **Start:** confirm "Start this quiz on the main website?".
6. **Live screen:** see the number started and submitted, with an **End quiz** button.
7. **Results:** see names, registration numbers, scores and times. Download as CSV or delete the results.

Questions are locked after the first student starts, so everyone gets the same quiz. To change them, duplicate the quiz.

**What students see**

1. A "Quiz is live" banner appears on the main website. An open page checks once a minute.
2. The banner opens `quiz.html`. The student enters a name, registration number and the join code announced in the room.
3. Questions appear with a countdown. Refreshing the page keeps the answers and timer.
4. Answers are sent on Submit or when time runs out. The student then sees their score.

**Keeping it fair**

- Correct answers are never sent to the student's browser. The database calculates the score.
- The database checks the join code, time limit and one-attempt rule. It allows about 10 extra seconds for slow connections.
- After **End quiz**, nobody new can start, but students already inside may finish their remaining time.
- **Known limit:** a registration number does not prove identity, and students can still search the web or share answers. This suits fun club quizzes, not graded exams.

### Job 2: Blog

1. **Choose:** create a post or edit an existing one.
2. **Details:** title, author, short summary and cover image. The link name is created from the title and can be edited until first publish.
3. **Write:** type in a simple Markdown editor or upload a `.md` file. Add images with a button.
4. **Preview:** see the finished post.
5. **Publish** or **Save draft**. A live post can be unpublished later.

Visitors get a `blog.html` list, individual posts at `blog.html?post=link-name` and a Blog link in the navigation. Raw HTML inside posts is not run, which prevents harmful scripts.

**Known limit:** links shared on WhatsApp or LinkedIn show a general blog preview, not the post's own title and image, because the site is static.

### Job 3: Gallery

1. **View:** see all current photos in order.
2. **Add:** choose or drag in several photos. They are cropped to the wall's 16:10 shape and compressed. Adjust the crop if needed.
3. **Arrange:** reorder or remove photos and add a short description for screen readers.
4. **Preview:** see the final set and count.
5. **Confirm:** tick "The club has permission to publish these photos".
6. **Publish:** the browser builds and uploads the atlas, then makes the new version live. A progress bar is shown.

**Undo:** "Restore previous version" brings back the last gallery. We keep the latest three versions and delete images only when none of those versions uses them.

**Limit:** 1 to 132 photos. The wall cannot reliably open more than 132, and a larger atlas can exceed what some phones support.

**Privacy:** compressing the photo also removes hidden camera data such as GPS location.

### Job 4: Events

1. **Choose:** add an event, edit one or change the order.
2. **Details:** title, type, description, date, venue, speakers and registration link.
3. **Poster:** upload and crop to 16:10.
4. **Preview:** see the poster card and detail view.
5. **Order:** choose its place in the spiral.
6. **Publish** or **Save draft**. Events can be hidden or deleted later.

**Limit:** 10 published events at once. The scroll section has a fixed length, so more events would pass too quickly.

## 7. How a change reaches the website

Example: publishing an event.

1. You press Publish.
2. The browser compresses and uploads the poster.
3. If the upload succeeds, the event is saved. If it fails, nothing changes and you see "Try again".
4. The database confirms that you are an admin.
5. A new visitor opens the site. Events and posters load during the intro animation.
6. The event appears in the spiral.

Visitors already on the site see new events, photos and posts after refreshing. Changing the 3D scene while someone is using it could cause jumps. Only the quiz banner updates by itself.

## 8. If something goes wrong

| Problem | What happens |
| --- | --- |
| Database is down, paused or slow | After about 2.5 seconds, Events uses the content built into the code. Gallery does the same. |
| No events or gallery published yet | The current placeholders and 62 photos remain. |
| One event poster fails to load | That event is skipped for the visit; the others work. |
| Blog cannot load | "Posts could not be loaded" with a Try again button. |
| Student loses internet while submitting | Answers stay in the browser and can be resent until the deadline and grace period end. |
| Two admins edit the same item | The second person is warned that it changed and asked to reload, rather than silently overwriting it. |
| Wrong item published | Unpublish it, or restore the previous gallery. |

## 9. Code changes

The repository has two separate projects: `main-website/` and `admin-page/`. Public site paths below are inside `main-website/`. Both projects read the settings from `.env.local` in the top folder.

### New files

| File | Purpose |
| --- | --- |
| `admin-page/studio-<random>.html`, `admin-page/src/` | Admin page: login, home and the four jobs |
| `src/content.js` | Small helper that reads published content, with timeout and fallback |
| `blog.html`, `src/blog-main.jsx` | Blog list and posts |
| `quiz.html`, `src/quiz-main.jsx` | Student quiz |
| `src/QuizBanner.jsx` | "Quiz is live" banner |
| `admin-page/supabase/schema.sql` | Tables, security rules and quiz functions |
| `.env.example` (top folder) | Names of the public settings, without real values |
| `tests/verify-admin.mjs`, `tests/verify-content.mjs` | Browser and permission checks |

### Existing files

| File | Change |
| --- | --- |
| `src/ParticleLoader.jsx` | Load events during the intro so the spiral starts with its final list |
| `src/EventGenome.jsx` | Use loaded events, with the current six as fallback |
| `src/events/EventWorld.jsx` | Replace "To be added" with real details and a registration link; handle a single event |
| `src/events/HelixScene.jsx` | Remove the six-event assumptions in the background and card colours |
| `src/HeroExperience.jsx` | Calculate scroll from the real event count without dividing by zero; add the Blog link and quiz banner |
| `src/gallery-main.jsx` | Use the published atlas and photos, with the current 62 as fallback |
| `src/team-main.jsx` | Add the Blog link |
| `vite.config.js` | Build the new pages |
| `AGENTS.md`, `README.md`, `docs/ARCHITECTURE.md`, `CHANGELOG.md` | Document the new content system |

### New packages

- `@supabase/supabase-js`, installed only in `admin-page/`. Public pages use the browser's built-in `fetch`, so the main site stays light.
- `react-markdown`, used only for blog posts and their preview.

### Quiz functions in the database

| Function | What it does |
| --- | --- |
| `live_quiz` | Returns the live quiz's title, description and time limit |
| `start_quiz` | Checks the join code and registration number, starts the timer and returns questions **without answers** |
| `submit_quiz` | Checks the attempt and time, calculates the score and saves it once |

## 10. Project rules that need agreement

This feature changes some rules in `AGENTS.md`. Maintainers should agree before work starts.

| Current rule | Proposed rule |
| --- | --- |
| Media stays local | Admin-published media may come from our Supabase storage; a local fallback remains |
| No unnecessary runtime network use | Published content is allowed, with timeout and fallback |
| Event concept posters stay unchanged | They become the fallback |
| Photos need publication approval | Kept; the admin confirms permission before publishing |
| Every change needs a reviewed PR | Still true for code. Admin content goes live without a PR |

## 11. Build order

Each phase is a separate branch and pull request. The site works after every phase.

### Phase 0: Decisions and accounts
- [ ] Agree on sections 10 and 13.
- [ ] Create a Supabase project owned by a **club** email, not one student's account.
- [ ] Turn off public sign-up and create the first admin.
- [ ] Add the project address and publishable key to the local `.env` and the host's settings.

**Done when:** the project exists and at least two trusted people can access it.

### Phase 1: Dynamic main page, login and background colour
- [ ] Fix the production build, which currently opens as a blank page.
- [ ] Add the `admins` and `site_settings` tables with security rules.
- [ ] Make the main page read its background colour from the database, with a fallback.
- [ ] Build the secret page: login, logout and a background colour setting.
- [ ] Add admins directly in Supabase, following `admin_change_process.md`.
- [ ] Test access as a visitor, a logged-in non-admin and an admin.

The colour setting is a small example that proves the whole path from admin page to website. Image storage and the four-job home screen come in later phases.

**Done when:** an admin can publish a colour and see it on the main website after a refresh, and nobody else can change it, even by calling the database directly.

### Phase 2: Events
- [ ] Capture the current look for comparison.
- [ ] Make the spiral work with 1 to 10 events.
- [ ] Load events with a fallback, then build the admin steps.

**Done when:** a published event appears after refresh, and the site still works with the database blocked.

### Phase 3: Gallery
- [ ] Build upload, crop, arrange, atlas creation, publish and restore.
- [ ] Load the published gallery with a fallback.
- [ ] Bring in the current 62 photos by selecting `src/assets/gallery/full/` in the uploader.

**Done when:** adding, removing, reordering and restoring all show correctly on the wall.

### Phase 4: Blog
- [ ] Build the public pages, then the editor, preview and publish steps.

**Done when:** a post can be drafted, published, edited and unpublished, and scripts inside a post do not run.

### Phase 5: Quiz
- [ ] Build and test the three database functions first.
- [ ] Build the student page and banner.
- [ ] Build the admin steps, live screen, results and CSV download.
- [ ] Hold a practice quiz with club members.

**Done when:** a complete practice quiz works on phones and answers cannot be found in the browser.

### Phase 6: Final check and launch
- [ ] Run all tests in section 12 and update the documents.
- [ ] Write a one-page guide for future admins.
- [ ] Deploy after maintainer approval.

Events comes first because it proves the whole path from admin to website. Quiz comes last because it has the most rules and handles student data.

## 12. Testing

**Security**
- Visitors and non-admins cannot read drafts, answers or attempts, or change anything.
- Visitors cannot upload or delete images.
- The built website does not contain the secret key.

**Main website**
- Events with 1, 2, 6 and 10 items: scroll, reverse, fast clicks, open and close.
- Long titles, missing optional details and a blocked database.
- Desktop, phone size, keyboard, reduced motion and no-WebGL fallback.
- Before-and-after screenshots show no visual regression.

**Gallery:** 1, 62 and 132 photos; the opened photo always matches the selected tile.

**Quiz:** wrong code, repeat registration number, late submission, double submission, refresh, lost internet, and ending while students are inside.

**CSV:** names beginning with `=`, `+`, `-` or `@` must not run as spreadsheet formulas.

Run `npm run build` and the relevant scripts in `tests/` for every phase.

## 13. Decisions needed from you

The plan uses the default unless you choose otherwise.

| # | Question | Default |
| --- | --- | --- |
| 1 | Supabase or AWS? | Supabase |
| 2 | Is the quiz a timed form, or a Kahoot-style game where everyone sees each question together? | **Timed form.** Kahoot-style needs a different live system and is a bigger job |
| 3 | What student details are needed? | Name and registration number only |
| 4 | Should students see their score immediately? | Yes, score only, not the correct answers |
| 5 | How long do we keep quiz results? | Delete within 30 days, by hand |
| 6 | Can every admin do all four jobs? | Yes, one admin level |
| 7 | Where will the website be hosted? | Undecided; any static host works |

**Hosting note:** the repository is private and has several contributors. [Vercel's free plan does not support collaboration on private repositories](https://vercel.com/docs/deployments/troubleshoot-project-collaboration), so compare hosts before choosing.

## 14. Not included

- Scheduled publishing, comments, likes and email notifications
- Different admin permission levels
- Editing the Team or About sections
- Student accounts, leaderboards and certificates
- Automatic posting to social media

These can be added later without changing the main design.
