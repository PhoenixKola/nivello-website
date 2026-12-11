# Homepage upgrade review: Reality Engine

**Status: READY FOR OWNER LOCAL REVIEW.** The owner has not reviewed or approved it, and nothing is approved for production.

Scope: only the homepage at `/` (Italian) and `/en/` (English). No commit, push or deploy was made. No paid services or new API keys were used. Every change is an uncommitted local change.

## 1. Concept

The page is a cinematic homepage in six chapters, built around one persistent protagonist. That protagonist is a monitor on a developer's desk in a modern studio (dusk in dark mode, daylight in light mode). The display shows **live DOM content** (real text and controls), not pictures of screens. Scrolling turns the same object from idea, to design, to engineering, to product, to real client work, and finally into the visitor's own project.

| # | Chapter | What happens on the display |
|---|---|---|
| 1 | Idea (hero) | Wireframe sketch of a product; H1, CTAs, and a one-line carousel of client logos ("Hanno scelto Nivello" / "Trusted by") |
| 2 | Design | Wireframe ↔ visual toggle; process stages |
| 3 | Engineering | Screen splits into 4 strata: Interface, Content, Flows, Delivery. They are labelled as *illustrative architecture*. |
| 4 | Product | Interactive concept demo "Fornace", a fictional ceramics studio. It is clearly labelled as not being a client. A phone mirror appears. |
| 5 | Proof / Infinite worlds | The 6 real projects. The room behind the object crossfades to a generated "world" for each project. ProGreen comes first and is shown only as a redacted screenshot. |
| 6 | Your turn | Project launcher (type × stage = 9 combinations). The screen pre-builds a layout that matches the choices, then hands off to `/contact/` with the brief prefilled. |

**Chosen direction: C2 "studio at dusk".** The first round chose A3 "gallery" (a travertine plinth with an architectural model; `boards/01-direction-candidates.jpg`). After owner review it was replaced, because it read as an architecture studio rather than a tech studio. Round two (`boards/01-direction-candidates-round2.jpg`) compared C1 "daylight oak studio" with C2 "walnut desk at dusk". C2 won: it matches the site's navy dark theme (the default), and the monitor, keyboard and wireframe sketch say "digital product" at a glance. The light theme is a daylight version of the same desk and room (`boards/02-layers-studio.jpg`).

### Decisions C0–C7

- **C0 Architecture.** One client orchestrator ([RealityStage.tsx](../components/home-reality/RealityStage.tsx)) and one scroll controller ([useStageController.ts](../components/home-reality/useStageController.ts)). The controller writes `--t` and `data-chapter` straight onto the DOM, so React re-renders only when the chapter changes. All choreography is CSS ([homepage-reality.css](../app/homepage-reality.css)). Framer Motion, WebGL and canvas are not used.
- **C1 Live screen.** The display content is laid out at a virtual 1100×581 (360×780 on the phone) and scaled with `--screen-scale` from a ResizeObserver. Text stays crisp, selectable and translatable.
- **C2 Art.** All scenery was generated with Codex ImageGen (`gpt-6.1-sol`, through the local sandboxed bridge in `tools/codex-imagegen/`). No private project imagery, client details or the brand logo were sent. Project worlds are conceptual scenery only.
- **C3 Theme.** Art is applied through CSS `background-image` under `.dark` selectors, so only the active theme's files download.
- **C4 Loading.** Worlds load lazily. They are "armed" only from chapter ≥ 4, and only for the current project, its neighbours and projects already visited.
- **C5 Intro.** The first visit gets a CSS-only intro. On a revisit, an inline script and sessionStorage (`nivello-reality-intro-v1`) skip it.
- **C6 Mobile (<1024px).** The display sits in a sticky band under the header, and the story flows beneath it. Desktop uses a full-viewport sticky stage with panels in a left column.
- **C7 Honesty.**
  - Removed: the old hero's fabricated metrics ("06 +2", "12 +4").
  - Kept unchanged: the 12 client quotes (copied verbatim from the previous ProofSection) and the project list.
  - Not added: CascoBene or any other client.
  - Labelled: the demo is marked "concept", and the architecture is marked "illustrative".
- **C8 Trust row.** Client logos moved from the bottom of chapter 5 into the hero, as one line drifting left to right ([HeroLogos.tsx](../components/home-reality/HeroLogos.tsx)). They use the original logo files and colours with the same per-theme handling as the previous strip (dark-background variant for Le Camelie, inversion for the one-colour G. J. Kola and Consteam marks), ProGreen first. Hovering or focusing a logo shows its project name in a pill, as before. The carousel pauses on hover and keyboard focus; with reduced motion it stays still and can be scrolled. Looping copies are `aria-hidden` and out of the tab order. Logo links do not prefetch, so the six case studies are not downloaded at page load.

## 2. Evidence

All evidence is in [docs/homepage-evidence/](homepage-evidence/).

- **Asset manifest:** [asset-manifest.md](homepage-evidence/asset-manifest.md). It lists the 27 WebP files in `public/home/` (about 900 KB in total), with the prompt, source and processing for each. Prompts are in `prompts/`, and the generation log is in `generation-log.md`.
- **Boards:**

  | Board | Contents |
  |---|---|
  | `00-before.jpg` | The previous homepage |
  | `01-direction-candidates.jpg` | Round-one directions (gallery chosen, later replaced) |
  | `01-direction-candidates-round2.jpg` | Round-two studio directions (C2 chosen) |
  | `02-layers-and-worlds.jpg` | Round-one layers and the project worlds |
  | `02-layers-studio.jpg` | Studio desk cut-outs and empty rooms, dark and light, landscape and portrait |
  | `03-desktop-en-dark.jpg` | Desktop, English, dark theme |
  | `03-desktop-en-light.jpg` | Desktop, English, light theme |
  | `04-desktop-it-light.jpg` | Desktop, Italian, light theme |
  | `05-mobile-en-dark.jpg` | Mobile, English, dark theme |
  | `06-mobile-it-light.jpg` | Mobile, Italian, light theme |
  | `07-motion-transitions.jpg` | Motion between chapters (captured with the round-one gallery art; the motion is unchanged) |
  | `08-motion-intro-and-revisit.jpg` | Intro on first visit and on revisit (round-one art) |

- Boards (`boards/`, 2.9 MB), raw generations (`raw/`, 50 MB) and full screenshots (`shots/`, 186 MB) are kept locally and git-ignored. Boards can be rebuilt with `capture.mjs` and `sheet.mjs`.
- **Scripts:** `capture.mjs`, `chapters.mjs`, `metrics.mjs`, `sizes.mjs`, `motion.mjs`, `process-assets.mjs` and `sheet.mjs`.

### Matrix covered

| Axis | Values |
|---|---|
| Locale | IT `/`, EN `/en/` |
| Theme | light, dark |
| Viewport | 1920×1080, 1280×720, 1024×768, 768×1024, 360×740 |
| Horizontal overflow | 0 at every viewport |
| Modes | first visit, revisit (intro skipped), reduced motion, no JS |

Motion check: scrolling fast down and then reversing settles on the correct chapter. Deep links (`#work`, `#start`, and so on) land on the right chapter.

## 3. Commands and results

| Command | Result |
|---|---|
| `npx tsc --noEmit` | clean |
| `npm run lint` | clean |
| `npm run build` | success, 72 static pages |
| `npx playwright test --project=public tests/homepage-reality.spec.ts` | 11/11 passed |
| `npx playwright test --project=public tests/homepage-reality.spec.ts tests/smoke.spec.ts tests/seo.spec.ts tests/conversions.spec.ts` | 47/47 passed, on the final build |

The new tests ([homepage-reality.spec.ts](../tests/homepage-reality.spec.ts)) cover:
- chapters and the chapter rail, and deep links;
- the hero logo carousel (six links once to assistive tech, ProGreen first, one line, hidden looping copies);
- all projects and their links;
- rapid switching and keyboard use;
- ProGreen privacy (no reachable app URL);
- the concept demo sending nothing;
- the design toggle;
- all 9 launcher combinations plus the skip link;
- the Italian locale;
- the mobile band, with no overflow.

Two assertions in `tests/smoke.spec.ts` were updated for the new layout. The ProGreen check is now page-level, and the "no dormant 3D experience" check now asserts the stage is present and that there is no `canvas` element.

## 4. Payload and performance

Measured locally with a production build served without compression, so these are relative numbers.

| | Before | After |
|---|---|---|
| Desktop `/en/`: transfer | 2543 KB | 2002 KB |
| Desktop: LCP | 1620 ms | 376 ms |
| Desktop: CLS | 0 | 0.007 |
| Mobile: transfer | 1962 KB | 1821 KB |
| Mobile: LCP | 1324 ms | 268 ms |
| JS / CSS | 756 / 264 KB | 741 / 222 KB |

First-screen art is about 80–110 KB: the room is 18–53 KB, the desk 23–55 KB. The original client logo files in the hero add about 180 KB (the Your Assist SVG alone is 100 KB); resized copies in the same colours would cut most of that. LCP varies by about ±150 ms between runs on this machine. Raw output is in `metrics-before.txt`, `metrics-after.txt` and `metrics-after-slow.txt`.

On a throttled profile (1.6 Mbps, 150 ms latency), LCP was about 6.3–6.8 s (measured with the round-one art; not re-run). That figure is dominated by uncompressed JS and CSS from the local server. There is no "before" baseline on this profile, so it cannot be compared yet. Production gzip or brotli should cut this a lot, but that is **not verified**.

## 5. Fallbacks

- **No JS:** every chapter's text and links are rendered on the server. The launcher falls back to a plain `/contact/` link, and project images have a `<noscript>` fallback.
- **Reduced motion:** transitions, the intro and the logo carousel are disabled. Chapters switch without animation; the logo row can be scrolled by hand.
- **Art not loaded:** solid theme colours (`--rs-bg`) sit behind the art. The live screen content does not depend on any image.
- **Keyboard and screen readers:**
  - The chapter rail uses `aria-current="step"`.
  - Project tabs use a roving tabindex with arrow, Home and End keys.
  - Toggles use `aria-pressed`.
  - Demo and launcher feedback is announced through live regions.
  - Decorative screen layers are `aria-hidden`.
- **SEO and conversion:** these are kept as before:
  - metadata, canonical and hreflang;
  - structured data;
  - H1 copy, in both locales;
  - the CTA tracking names `hero_view_work`, `hero_book_call`, `project_launcher_start` and `project_launcher_complete`;
  - the contact brief handoff.

## 6. Known limitations and notes for the owner

1. No portrait versions of the worlds were generated. On mobile, the desktop worlds are cropped.
2. The worlds have no separate dark-theme art; dark mode dims them with CSS instead.
2b. In chapter 5 the desk stays in front of each project world, so the world reads as the view behind the studio. This is intended, but it means the worlds are partly covered on narrow screens.
3. Only emulated devices were tested. No real phones or tablets were used.
4. There is no slow-network baseline (see §4).
5. The Your Assist in Italy world shows a recognisable Florence Duomo skyline. It is conceptual scenery that fits the client's location; replace it if you want something more generic.
6. A code comment in the old ProofSection says the Le Camelie and Consteam quotes are excluded, but both quotes were in fact displayed. That behaviour is kept as-is. Please confirm which is intended.
7. `next build` suggested a "security upgrade". It was **not** applied, because dependencies are out of scope.
8. The old homepage code (`components/home-classic/`, `components/home-cinematic/`, and the three `homepage-*.css` files) is left unused on disk so the change is easy to roll back. It can be deleted once the new page is approved.
9. A port-3100 process that was already running was left alone.

**Rollback:** in [HomePage.tsx](../components/HomePage.tsx), restore the classic components, and in `app/globals.css`, restore the three previous imports. You can also simply run `git checkout -- components/HomePage.tsx app/globals.css`, but only after reviewing that diff.

## 7. Files changed

**Modified (4 files, +19 / −25):**
- `components/HomePage.tsx`: renders `RealityStage` plus the inline intro-skip script.
- `app/globals.css`: the three old homepage imports are replaced by `homepage-reality.css`.
- `tests/smoke.spec.ts`: two assertions adapted (see §3).
- `.gitignore`: ignores `docs/homepage-evidence/raw/` and `shots/`.

**Also modified (search identity, requested by the owner after review):**
- `lib/seo.ts`: the IT/EN homepage descriptions now open with "Nivello è uno studio di sviluppo web" / "Nivello is a web development studio".
- `components/StructuredData.tsx`: Organization gains `alternateName`, `description`, `disambiguatingDescription` (not the floor-screed product) and `knowsAbout`; WebSite gains `alternateName` and `description`.
- `public/llms.txt` (new): a plain statement of who Nivello is, for AI search tools.

**New:**
- `components/home-reality/`: `RealityStage`, `useStageController`, `ProductScreen`, `WorkPanel`, `LaunchPanel`, `HeroLogos`, `copy`, `proof`, `constants`.
- `app/homepage-reality.css`
- `public/home/*.webp`: 27 generated images. The hero carousel reuses `public/client-logos/` unchanged. The shared `components/ClientLogoMarquee.tsx` was not changed; the homepage simply no longer uses it.
- `tests/homepage-reality.spec.ts`
- `tools/codex-imagegen/`: MIT, with attribution.
- `docs/homepage-evidence/`
- this report.

**git status**
- Initial: only `?? nivello-homepage-reality-engine.md`, at HEAD `6851437`. The tree was otherwise clean, so no earlier work was at risk.
- Final:

  ```
   M .gitignore
   M app/globals.css
   M components/HomePage.tsx
   M tests/smoke.spec.ts
  ?? app/homepage-reality.css
  ?? components/home-reality/
  ?? docs/homepage-evidence/
  ?? docs/homepage-upgrade-review.md
  ?? nivello-homepage-reality-engine.md
  ?? public/home/
  ?? tests/homepage-reality.spec.ts
  ?? tools/
  ```

Nothing was staged, committed, pushed or deployed. No branches were created and no git history was changed.

## 8. How to review locally

```
npm run build
node scripts/serve-out.mjs      # http://localhost:4173/  and  http://localhost:4173/en/
# or: npx next dev
```

What to try:
- Look at the hero: the client logos drift left to right in one line; hover to pause and see the project name, Tab to reach each logo.
- Scroll slowly through all six chapters, then jump using the rail on the right (desktop).
- Chapter 2: switch between Wireframe and Visual.
- Chapter 4: use the Fornace demo tabs and class cards. "Request a seat" is disabled on purpose.
- Chapter 5: switch projects with the tabs, the arrows, the arrow keys or a swipe on the object. Switch ProGreen between website and web app.
- Chapter 6: pick a type and a stage, check the screen layout, then use the CTA. It opens `/contact/` with the brief prefilled; **do not submit** unless you want a real enquiry.
- Toggle the theme, switch to Italian, try a narrow window, and enable "reduce motion" in the OS.
- Reload in the same tab: the intro is skipped. Open a new tab and the intro plays again.
