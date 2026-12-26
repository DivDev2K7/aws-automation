<div align="center">

<img src="docs/readme/banner.svg" width="100%" alt="AWS Student Builder Group, VIT Vellore - Dream it. Build it. Deploy it.">

<br>

**A cinematic web experience for a student-led, cloud-powered community.**

[![Visit the website](https://img.shields.io/badge/EXPLORE_THE_SITE-%E2%86%97-FF9900?style=for-the-badge&labelColor=17131C)](https://aws-vit-vellore.vercel.app/)
[![Meet the builders](https://img.shields.io/badge/MEET_THE_BUILDERS-%E2%86%97-B99AFF?style=for-the-badge&labelColor=17131C)](https://aws-vit-vellore.vercel.app/team.html)
[![Explore the gallery](https://img.shields.io/badge/THE_ARCHIVE-%E2%86%97-F3EEE5?style=for-the-badge&labelColor=17131C)](https://aws-vit-vellore.vercel.app/gallery.html)

[![React](https://img.shields.io/badge/React-18.3-17131C?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-r169-17131C?style=flat-square&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![GSAP](https://img.shields.io/badge/GSAP-3.13-17131C?style=flat-square&logo=gsap&logoColor=88CE02)](https://gsap.com/)
[![Vite](https://img.shields.io/badge/Vite-6.4-17131C?style=flat-square&logo=vite&logoColor=B99AFF)](https://vite.dev/)
[![Playwright](https://img.shields.io/badge/Playwright-1.56-17131C?style=flat-square&logo=playwright&logoColor=white)](https://playwright.dev/)

[Experience](#the-experience) &middot; [Technology](#under-the-hood) &middot; [Quick start](#quick-start) &middot; [Contributing](#contributing) &middot; [Credits](#credits--media-rights)

</div>

<a href="https://aws-vit-vellore.vercel.app/"><img src="docs/readme/hero.webp" width="100%" alt="The Aurora hero: orange 3D emblem, glowing orbital rings, animated particle terrain, headline, feature cards and community links."></a>

<div align="center">
<sub>Actual Aurora hero render from the official main branch, revision <code>233e411</code>. Hero, About and Events captures refreshed at this revision.</sub>
</div>

## The experience

The Aurora hero pairs a 3D club emblem with an animated orange-and-lavender particle landscape, a three-line promise, community and events calls to action, four glass feature cards, and a strip highlighting workshops, buildathons, tech events and the builder network.

**We don't just learn. We build.** This repository brings the AWS Student Builder Group at VIT Vellore to the web through interactive storytelling, cloud-inspired visuals and a record of the people and events behind the community.

<table>
<tr>
<td width="33%" align="center"><b>06</b><br><sub>EVENTS IN THE BOOK</sub></td>
<td width="33%" align="center"><b>10</b><br><sub>BOARD PROFILES</sub></td>
<td width="33%" align="center"><b>62 + 08</b><br><sub>GALLERY PHOTOS + REELS</sub></td>
</tr>
</table>

<table>
<tr>
<td width="50%">
<img src="docs/readme/intro.webp" alt="Three particle portraits in the interactive opening sequence." width="100%"><br>
<b>01 / The opening</b><br>
<sub>Three particle portraits disperse and reconstruct the AWS mark before morphing into the club emblem.</sub>
</td>
<td width="50%">
<img src="docs/readme/about.webp" alt="The animated manifesto reads We don't just learn. We build." width="100%"><br>
<b>02 / Learn. Build. Connect.</b><br>
<sub>Kinetic manifesto, a BUILD image-mask expansion, three interactive philosophy worlds, club identity and technical domains.</sub>
</td>
</tr>
<tr>
<td width="50%">
<img src="docs/readme/events.webp" alt="Purple Events book cover in the scroll-driven archive." width="100%"><br>
<b>03 / The event archive</b><br>
<sub>A scroll-driven book with a cover and six event spreads, including session details and event formats.</sub>
</td>
<td width="50%">
<img src="docs/readme/team.webp" alt="A board showcase frame with large layered typography and a member profile." width="100%"><br>
<b>04 / The builders</b><br>
<sub>Layered type, multi-pose portraits, roles and profiles of the club's board. Also available on the standalone Team page.</sub>
</td>
</tr>
<tr>
<td width="50%">
<img src="docs/readme/gallery.webp" alt="A curved wall of event photographs surrounding the Gallery heading." width="100%"><br>
<b>05 / The photo archive</b><br>
<sub>An interactive WebGL photo rotunda with a selectable full-size viewer and keyboard controls.</sub>
</td>
<td width="50%">
<img src="docs/readme/reels.webp" alt="Beyond the frame reel archive showing video preview cards." width="100%"><br>
<b>06 / Beyond the frame</b><br>
<sub>Eight approved reels, visible-only muted previews, and a full player with original audio.</sub>
</td>
</tr>
</table>

<details>
<summary><b>07 / One last interaction - the community footer</b></summary>
<br>
<img src="docs/readme/footer.webp" width="100%" alt="Interactive illustrated stickers over the AWS SBG wordmark in the footer.">
<br>
The footer connects visitors to the club's social channels and navigation, with interactive stickers that respond to pointer movement.
</details>

### Explore the pages

| Page | What you'll find |
| :--- | :--- |
| [Home](https://aws-vit-vellore.vercel.app/) | Particle opening, hero, manifesto, domains, events, board, gallery, reels and community |
| [Team](https://aws-vit-vellore.vercel.app/team.html) | Standalone board showcase |
| [Gallery](https://aws-vit-vellore.vercel.app/gallery.html) | Standalone photo and video archive |

## Under the hood

| Layer | Technologies |
| :--- | :--- |
| Interface | React 18, JavaScript, CSS, Outfit variable font |
| 3D & graphics | Three.js, React Three Fiber, Drei, OGL, GLSL |
| Motion | GSAP, ScrollTrigger, CSS and frame-based animation |
| Build | Vite, multi-page entry points and vendor chunk splitting |
| Verification | Playwright browser scripts |

The home experience shares a scroll clock for the cinematic sections. Standalone Team and Gallery pages reuse the corresponding components.

```mermaid
flowchart LR
    I["Particle intro"] --> H["Aurora hero"]
    H --> A["About / philosophy"]
    A --> D["Identity / domains"]
    D --> E["Events book"]
    E --> T["Board showcase"]
    T --> G["Photo gallery"]
    G --> R["Reels"]
    R --> F["Community footer"]
```

<details>
<summary><b>Rendering & accessibility details</b></summary>

- The particle intro supports a static fallback and reduced motion.
- Scrollbars are intentionally hidden on the cinematic home experience while scrolling remains enabled.
- The gallery uses a texture atlas and loads larger photos when selected; a flat image gallery is available without WebGL.
- Reel previews load near visibility, pause offscreen, and default to paused with reduced motion.
- Keyboard controls, focus restoration and reduced-motion behavior are implemented in relevant components. These are not a claim of complete accessibility compliance.

See the [architecture handbook](docs/ARCHITECTURE.md) for the underlying implementation.

</details>

## Quick start

**Prerequisites:** Node.js **22.12+**, npm, Git and a modern browser with WebGL for the full experience. Use an authorized GitHub account.

```bash
git clone https://github.com/AWS-Student-Builder-Group-VIT/aws-sbg-vit-web.git
cd aws-sbg-vit-web
npm ci
npm run dev -- --port 4208
```

Open [localhost:4208](http://127.0.0.1:4208/).

| Command | Purpose |
| :--- | :--- |
| `npm run dev -- --port 4208` | Start the development server |
| `npm run build` | Build all three pages into `dist/` |
| `npm run preview -- --port 4208` | Preview the production build locally |

On Windows, the existing `Start Lab.cmd` shortcut serves a generated build on port 4197.

<details>
<summary><b>Repository map</b></summary>

```text
aws-sbg-vit-web/
|-- src/
|   |-- ParticleLoader.jsx     # Intro and logo morph
|   |-- rd/                   # Particle renderer and geometry
|   |-- HeroExperience.jsx    # Shared scroll choreography
|   |-- hero/                 # Aurora field, emblem, feature cards and content
|   |-- AboutManifesto.jsx     # About timeline
|   |-- BuilderPhilosophy.jsx # Learn / Build / Connect
|   |-- ClubDomains.jsx       # Club domains
|   |-- events/               # Event book and event data
|   |-- BoardShowcase.jsx      # Board presentation
|   |-- board-data.js         # Board profiles
|   |-- GallerySection.jsx    # Photo gallery
|   |-- GalleryReels.jsx      # Video archive
|   |-- SiteFooter.jsx        # Community and footer
|   |-- assets/               # Website imagery
|   `-- vendor/               # Attributed integrations
|-- public/                   # Public media and notices
|-- tests/                    # Browser verification scripts
|-- docs/                     # Developer handbook
|-- index.html                # Home
|-- team.html                 # Team
`-- gallery.html              # Gallery
```

</details>

### Verify a change

Start a production preview on port 4208, then run relevant verification scripts. Install Microsoft Edge for the existing browser scripts.

```bash
npm run build
npm run preview -- --port 4208
# In a second terminal:
node tests/verify-gallery-reels.mjs
```

Some older verification scripts describe historical versions or require local review assets. Inspect the script before using it, and report the tests actually executed. Physical-device testing, Safari and broader accessibility checks remain valuable follow-up work.

## Contributing

**Built by students, for the builders of tomorrow.**

New to the project? Start with a small, reviewable contribution:

| Starter area | Where to begin |
| :--- | :--- |
| Event content | [Event data](src/events/events-data.js) |
| Board profiles | [Board data](src/board-data.js) |
| Gallery reel information | [Reel manifest](public/gallery-reels/manifest.json) |
| Documentation | [Developer handbook](docs/ARCHITECTURE.md) |
| Testing | [Verification scripts](tests/) |

Follow the existing contribution policy: synchronize `main`, create a separate branch, make focused changes, build and test, then open a pull request for maintainer review.

```bash
git switch main
git pull --ff-only origin main
git switch -c fix/your-task
# Make and verify the change.
git add <changed-files>
git commit -m "Describe the change"
git push -u origin fix/your-task
```

> [!IMPORTANT]
> Never push directly to `main`. Keep pull requests focused, provide test results and before/after captures for visual changes, and obtain maintainer approval before merging.

### Developer handbook

| Guide | Purpose |
| :--- | :--- |
| [Contributing](CONTRIBUTING.md) | Branches, testing, PR review and merge policy |
| [Architecture](docs/ARCHITECTURE.md) | Rendering and shared scroll system |
| [Design](docs/DESIGN.md) | Creative and interaction principles |
| [Roadmap](docs/ROADMAP.md) | Proposed work and release-readiness notes |
| [Changelog](CHANGELOG.md) | Development history |
| [Agent guidance](AGENTS.md) | Instructions for coding agents |
| [Attributions](docs/ATTRIBUTIONS.md) | Third-party sources and rights |

## Credits & media rights

This experience incorporates club-provided content, original implementation and attributed third-party techniques. Refer to [the attribution index](docs/ATTRIBUTIONS.md), [source and license notices](public/notices/), [portrait credits](public/notices/portraits.txt), [About media sources](public/about-media/sources.json) and [reel sources](public/gallery-reels/manifest.json).

README visuals are captures of the repository's website and use the same included assets; their existing rights and notices continue to apply. No blanket open-source license is asserted for club-specific code, imagery or branding. AWS, VIT and club marks remain subject to their respective owners' rights. Do not publish or redistribute unapproved media.

---

<div align="center">
<img src="src/vendor/club-mark.svg" width="52" alt="AWS SBG club emblem">

<b>Dream it. Build it. Deploy it.</b>

[Website](https://aws-vit-vellore.vercel.app/) &middot; [LinkedIn](https://www.linkedin.com/company/awsbuilder-vit/) &middot; [Instagram](https://www.instagram.com/awsbuilder_vit) &middot; [GitHub](https://github.com/AWS-Student-Builder-Group-VIT)

<sub>AWS Student Builder Group &middot; VIT Vellore</sub>
</div>
