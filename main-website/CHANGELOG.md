# Changelog

All notable changes to the AWS SBG VIT Vellore website are documented here.

Changes are grouped by development milestone and contributor.
Git commit history remains the authoritative source.

## Unreleased

- Added SBG Journal, an experimental digital magazine at `/journal`, linked as Blogs in the site menus: three sample issues in a page-turning reader, twelve sample stories with their own pages, search and topics. See `docs/JOURNAL.md`.
- SBG Journal: new buttons, reader toolbar, page slider with previews and phone menu; pages turn with the mouse wheel; past issues stand on a bookshelf with one shelf per year; headings, pictures and quotes animate into view.
- SBG Journal: a monthly issue can be made from a folder of Word files, one short form per blog, by dragging it onto `Make magazine.cmd`. The empty form, a sample showing every feature and the guide are in `docs/`. Articles now support links and numbered lists.
- SBG Journal: opening an issue is one movement. The cover lifts off the front page or shelf, flies in and opens; any press, key or scroll skips it.
- SBG Journal: broken content now costs only the entry or page it is in; stuck requests time out; content cannot load anything from other websites; security headers added for Journal addresses. The message for a story that is missing or fails to load can now be read.
- React now has its own bundle, so pages without 3D no longer download three.js.

## December 7, 2026 — Website Overhaul & Polish

### Ashmit Pathak

- Extended club identity with technical domains and board group imagery.
- Developed the gallery reel archive with looping video previews.
- Published eight approved club reels to the production gallery.
- Redesigned the README with custom branding, website screenshots,
  architecture diagrams and contributor onboarding.
- Updated documentation for the Aurora hero and fixed README encoding issues.

### Yashraj Kanawade

- Rebuilt the landing page with the Aurora hero, 3D club emblem,
  animated particle terrain and floating feature cards.
- Refined the About manifesto and Events book presentation.
- Reorganized the homepage scroll experience.
- Integrated the interactive photo gallery into the homepage.
- Added the scroll-driven Events book.
- Introduced the interactive community footer and homepage reels.
- Expanded the particle introduction to three portraits.
- Removed redundant hero navigation hints.

## December 6, 2026 — Foundation & Core Development

### Ashmit Pathak

- Established the initial website repository and creative direction.
- Developed the original particle introduction, AWS logo reconstruction
  and cinematic club emblem transition.
- Built the initial interactive 3D hero, Events experience and About section.
- Introduced the Learn, Build and Connect interactive environments.
- Refined hero motion and the cinematic About-to-board journey.
- Published optimized club photographs and media for the About section.
- Organized browser verification scripts and developer documentation.
- Established the contribution guidelines, architecture handbook,
  design principles, attribution index and PR-based workflow.

### Yashraj Kanawade

- Fixed rendering, performance and metadata issues.
- Improved the hero-to-Events transition.
- Developed the interactive board member showcase.
- Introduced a standalone Team page.
- Experimented with rotunda and spiral layouts for the Events section.
- Established the standalone interactive Gallery page.
- Updated the Chairperson's portrait presentation.

## Current Website Features

- Interactive particle introduction.
- Aurora-inspired 3D landing page.
- Cinematic scroll-based navigation.
- Animated builder manifesto.
- Learn, Build and Connect experiences.
- Club identity and technical domains.
- Interactive Events book.
- Board member showcase and Team page.
- WebGL gallery with 62 photographs.
- Video archive with eight approved reels.
- Interactive community footer.
- Reduced-motion support and rendering fallbacks.

## Contributors

| Contributor | Major Contributions |
|---|---|
| Ashmit Pathak | Initial website, creative direction, core experiences, animation refinements, media integration, documentation and repository management |
| Yashraj Kanawade | Aurora hero, board showcase, gallery, Events book, homepage integration, footer and visual refinements |

## Planned Improvements

- Mobile and cross-browser optimization.
- Accessibility improvements.
- Rendering and loading performance.
- Content maintenance and SEO.
- Expanded automated testing.
- Contributor onboarding and documentation.

---

Maintained by AWS Student Builder Group, VIT Vellore.
