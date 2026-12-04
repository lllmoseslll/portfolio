# Moses Peter, portfolio and blog

The source of **[mosespeter.com](https://mosespeter.com)**: the portfolio and blog of Moses Peter, a full-stack developer in Kampala, Uganda. Content (projects, posts, experience, skills, contact details) is edited in Sanity Studio, served from the same app at `/studio`, and the site is statically generated and refreshed when content is published.

## Screenshots

<table>
  <tr>
    <td><img src="docs/screenshots/home-light.png" alt="Home page, light theme"></td>
    <td><img src="docs/screenshots/home-hero.png" alt="Home page, dark theme"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/projects-page.jpg" alt="Projects page"></td>
    <td><img src="docs/screenshots/project-page.png" alt="A project page"></td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/mobile-home.png" alt="Home page on a phone" width="260">
  <img src="docs/screenshots/mobile-projects.png" alt="Projects page on a phone" width="260">
</p>

## What is on the site

- **One-page portfolio** at `/`: hero, About, Skills, Projects, Experience, Blog and Contact sections, on a snap-scrolling layout.
- **Projects** at `/projects` and `/projects/<slug>`. Each project has a *kind* (Product, Client work, Company work or Practice build) and a *role*, shown on its card. Practice builds sit in their own group and stay off the home page carousel.
- **Blog** at `/blog`: paginated index, tag pages, post pages with a table of contents and code blocks, RSS feed (`/blog/rss.xml`), scheduled posts (a post only appears once its `publishedAt` has passed), and draft preview.
- **Contact form** that sends mail through Nodemailer (Gmail App Password), with validation by `react-hook-form`.
- **Sanity Studio** at `/studio` for editing everything above.
- **Light and dark theme** toggle, and a **pause-motion switch**. The site also follows `prefers-reduced-motion` and works with JavaScript off.
- **SEO**: sitemap, robots, canonical URLs, JSON-LD, and generated Open Graph and Twitter cards for the home page, posts and projects.
- **Quality gates**: WCAG AA contrast check on the colour tokens, axe accessibility checks, a dependency-advisory gate, and Playwright layout tests.

## Tech stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Sanity 6 (Studio and `next-sanity`), Framer Motion, `react-hook-form`, Nodemailer, Playwright with `@axe-core/playwright`, ESLint. Deployed on Vercel (with Vercel Analytics and Speed Insights).

## Run it locally

Requires Node 22.12 or newer.

```bash
git clone https://github.com/lllmoseslll/portfolio.git
cd portfolio
npm install
cp .env.example .env     # PowerShell: Copy-Item .env.example .env
```

Fill in `.env`. [`.env.example`](.env.example) documents every variable and how to get it. You need a Sanity project of your own (free at [sanity.io/manage](https://www.sanity.io/manage)).

| Variable | What it is |
|---|---|
| `NEXT_PUBLIC_BASE_URL` | Origin the site is served from (`http://localhost:3000` locally). Used for canonical URLs, sitemap, RSS and share cards. |
| `NEXT_PUBLIC_SANITY_PROJECT_ID`, `NEXT_PUBLIC_SANITY_DATASET` | Your Sanity project ID and dataset. |
| `SANITY_STUDIO_PROJECT_ID`, `SANITY_STUDIO_DATASET` | The same two values, read by the Sanity CLI. Keep them identical. |
| `NEXT_PUBLIC_SANITY_API_TOKEN` | Sanity read token (Viewer permission is enough). It is `NEXT_PUBLIC_`, so it is inlined into the browser bundle; use a read-only token. |
| `SANITY_REVALIDATE_SECRET` | Shared secret for the Sanity webhook that refreshes pages on publish. |
| `SANITY_DRAFT_SECRET` | Guards the draft-preview route. |
| `EMAIL_USER`, `EMAIL_PASS` | Gmail address and a Google App Password, for the contact form. |

```bash
npm run dev        # http://localhost:3000, Studio at http://localhost:3000/studio
npm run build      # production build
npm start          # serve the production build
```

Pages are regenerated hourly. For instant updates on publish, add a Sanity webhook that POSTs to `https://<your-domain>/api/revalidate` (dataset `production`, trigger on create, update and delete, filter `_type in ["post","tag","pageInfo","social","skill","project","experience"]`, projection `{_type, _id}`, using the same secret as `SANITY_REVALIDATE_SECRET`).

## Scripts

| Command | What it does |
|---|---|
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run check:contrast` | Fails if any colour token pair drops below WCAG AA |
| `npm run audit:gate` | Fails on a high or critical advisory in a runtime dependency |
| `npm run test:e2e` | Playwright layout tests (see below) |
| `npm run audit -- <label>` | Records Lighthouse and axe results to `e2e/baseline/<label>.json` |

## Tests and CI

**Playwright end-to-end tests** (`e2e/`) check layout: no sideways scroll on `/`, `/blog` and a project page, that sections sit at their snap positions and do not clip, the `<head>` icons, reduced-motion and no-JS behaviour, and the empty-content case. They run against two built copies of the site that read fixture content (`e2e/fixtures/full.json` and `empty.json`) instead of Sanity, so you do not need Sanity credentials:

```bash
npx playwright install     # once, to download the browsers
npm run test:e2e           # builds both fixtures, serves them, runs every spec
```

Each spec runs at four window sizes (laptop, desktop, wide, phone) in both light and dark themes.

**GitHub Actions** (`.github/workflows/`):

- `ci.yml` runs on every push to `master` and every pull request: lint, type-check, the contrast check, then a production build. The build reads three repository variables: `NEXT_PUBLIC_SANITY_PROJECT_ID`, `NEXT_PUBLIC_SANITY_DATASET` and `NEXT_PUBLIC_BASE_URL`.
- `audit.yml` runs `npm run audit:gate` on Mondays and on any pull request that changes `package.json` or the lockfile.
- `dependabot.yml` opens weekly grouped dependency updates.

The Playwright suite is not part of CI; run it locally before merging layout changes.

## Project structure

```
app/            routes: / , /blog (index, tags, posts, RSS), /projects, /studio, API routes
                for the revalidation webhook and draft mode, sitemap, robots, share cards
components/     page sections (Hero, About, Skills, Projects, Experience, ContactMe, Writing),
                blog, background (WebGL smoke), theme, motion, SEO, UI
pages/api/      contact.ts, the contact form endpoint
sanity/         Studio schemas (post, tag, pageInfo, experience, project, skill, social),
                queries and clients
e2e/            Playwright specs and fixture content
scripts/        contrast check, audit gate, Lighthouse and axe audit, e2e server
migrations/     one-off Sanity data migration (project slugs)
```

## Author

Built and maintained by [Moses Peter](https://mosespeter.com).
