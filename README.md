# my-portfolio

Moses Peter's portfolio and blog. Next.js 15 (App Router) with Sanity v3 as the
CMS and Sanity Studio mounted at `/studio`.

The front page is a snap-scrolling poster; `/blog` is a wide index of cards and
a post is a page on a sheet of paper, with their own surface and typeface.
Everything is statically generated and
refreshed by a webhook when you publish, so the site is fast on a slow
connection and still updates the moment you hit publish.

---

## Setup

Requires Node 22.12 or newer — `sanity` and `@sanity/cli` declare `>=22.12`
(Next 16 needs `>=20.9`, nodemailer 10 needs `>=20`). CI runs Node 22.

```bash
git clone <this repo>
cd my-portfolio
npm install
cp .env.example .env     # PowerShell: Copy-Item .env.example .env
```

Then fill in `.env`. **[`.env.example`](.env.example) is the reference** — every
variable is documented there, in place, with how to obtain it. Read that file
rather than looking for the same instructions here.

The short version of what you need before the app will boot:

| Variable | What it is |
|---|---|
| `NEXT_PUBLIC_BASE_URL` | The origin the site is served from. Canonical URLs, the sitemap, RSS and the OG image URLs are all built from it. |
| `NEXT_PUBLIC_SANITY_PROJECT_ID` / `NEXT_PUBLIC_SANITY_DATASET` | From [sanity.io/manage](https://www.sanity.io/manage). |
| `SANITY_STUDIO_PROJECT_ID` / `SANITY_STUDIO_DATASET` | The same two values, read by the Sanity CLI. Keep them identical. |
| `NEXT_PUBLIC_SANITY_API_TOKEN` | Read token. See the security note below. |
| `SANITY_REVALIDATE_SECRET` | Shared with the Sanity webhook. See [The revalidation webhook](#the-revalidation-webhook). |
| `SANITY_DRAFT_SECRET` | Guards the draft-preview route. |
| `EMAIL_USER` / `EMAIL_PASS` | Gmail address and a Google **App Password** for the contact form. |

> **Security note.** `NEXT_PUBLIC_SANITY_API_TOKEN` is `NEXT_PUBLIC_`-prefixed,
> which means Next inlines it into the browser bundle. Give it the narrowest
> permission that works — Viewer, unless the app actually writes — and prefer
> rotating it to a server-only `SANITY_API_TOKEN`. This is a known outstanding
> item, recorded as Risk 3 in [`plans/implementation.md`](plans/implementation.md).

```bash
npm run dev        # http://localhost:3000, Studio at /studio
npm run build      # production build
npm start          # serve the production build
```

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server. |
| `npm run build` | Production build. Statically generates `/`, `/blog` and every post. |
| `npm start` | Serves the build. |
| `npm run lint` | ESLint. Next 16 removed `next lint`, so this is the eslint CLI against `eslint.config.mjs`. |
| `npm run typecheck` | `tsc --noEmit`. Same types `next build` checks, without the build. |
| `npm run check:contrast` | **Fails the palette if any token pair drops below WCAG AA.** See [Design tokens](#design-tokens). |
| `npm run audit:gate` | **Fails on a high/critical advisory in a runtime dependency.** See [Continuous integration](#continuous-integration). |
| `npm run test:e2e` | Playwright layout tests. Builds both fixtures (`full` on 3101, `empty` on 3102) through `scripts/e2e-serve.mjs`, then runs every spec in `e2e/` except those tagged `@audit`, in eight projects (`laptop`, `desktop`, `wide`, `phone`, each `-light` and `-dark`). Writes `test-results/fit-report.json`. Needs `npx playwright install chromium` once. Not run in CI. See [Layout tests](#layout-tests-and-the-baseline). |
| `npm run audit -- <label>` | Records `e2e/baseline/<label>.json`: Lighthouse (mobile) on `/` and `/blog`, axe violation ids per route and theme, the idle long-task time, and the Lighthouse and Chromium versions. Lighthouse is pinned in `scripts/audit.mjs`. |

Regenerating Sanity types after a schema change:

```bash
npx sanity schema extract --force
npx sanity typegen generate
```

`schema.json` already exists, so `schema extract` refuses to run without
`--force`. It also loads `postcss.config.mjs` through Vite, which cannot read
the string plugin name Next uses (`Invalid PostCSS Plugin found at: plugins[0]`):
move that file aside for the one command and put it back. Nothing in the schema
needs Tailwind.

`sanity.types.ts` is generated. Editing it by hand is pointless — the next
`typegen` run overwrites it.

### Fixture content mode (layout tests)

The live dataset has two jobs and no posts, so layout checks against it test
almost nothing. `CONTENT_FIXTURE=full` or `empty` makes `sanity/lib/client.ts`
answer every published read from `e2e/fixtures/full.json` or `empty.json` (the
site's own GROQ, evaluated by `groq-js`; draft documents are dropped, as the
`published` perspective does). `full` is the design's content with dummy contact
details; `empty` has every optional field missing. Each fixture builds into its
own folder through `NEXT_DIST_DIR`, so it never overwrites `.next`:

```bash
CONTENT_FIXTURE=full NEXT_DIST_DIR=.next-e2e-full NEXT_PUBLIC_SANITY_PROJECT_ID=e2e00000 NEXT_PUBLIC_SANITY_DATASET=fixture NEXT_PUBLIC_BASE_URL=http://localhost:3101 npm run build
# the same variables, then: npm run start -- -p 3101
```

`CONTENT_FIXTURE` is for local builds only: the module throws if it is set
together with `VERCEL`, or set to anything but `full` or `empty`. Never add it to
the Vercel project's environment.

### Layout tests and the baseline

`npm run test:e2e` is the gate for layout: `e2e/sections.spec.ts` checks no
sideways scroll on `/`, `/blog` and a project page, that every section on `/`
rests at its snap position, and (at 720px tall and up) that no section clips its
content. Every spec imports `test` from `e2e/support.ts`, which sets
`localStorage.theme` for the project's theme, and calls `routeImages(page)`
first, which answers every image request with `e2e/fixtures/pixel.png`.
`test-results/fit-report.json` records how much taller than the window each
section is, per project; below the 720px gate a section may grow, so that is read, not asserted.
`e2e/head.spec.ts` checks the `<head>`: every icon link on `/` answers 200, and
none points at the old `/apple-touch-icon.png`.

`e2e/audit.spec.ts` holds the `@audit` probes (axe, idle cost). They are not
gates, so `npm run test:e2e` skips them; `npm run audit -- <label>` runs them,
adds Lighthouse and writes `e2e/baseline/<label>.json`. `1af17b5.json` is the
site before the redesign.

---

## Continuous integration

Three files in `.github/`:

| File | Trigger | What it does |
|---|---|---|
| `workflows/ci.yml` | every push to `master`, every PR | Lint, `tsc --noEmit`, the contrast check, then a full production build. |
| `workflows/audit.yml` | Mondays 06:00 UTC, and any PR touching `package.json` / `package-lock.json` | Runs `npm run audit:gate`, which writes a table into the run summary and exits non-zero on anything not allowlisted. |
| `dependabot.yml` | weekly (npm), monthly (actions) | One grouped PR for minor and patch bumps; majors arrive separately. |

Vercel builds on its own regardless — CI does not gate the deploy. What it buys
you is a red check on the PR instead of a failure discovered in a deploy log.

All three jobs pin npm to 11 (`npm i -g npm@11`) before doing anything. Node 22
ships npm 10, which resolves peer ranges differently from the npm that writes
`package-lock.json` locally — different enough that `npm ci` once failed on a
lockfile npm 11 considered perfectly in sync. If you regenerate the lockfile,
do it on npm 11.

The build job needs Sanity to prerender `/blog` and `/projects`, so it reads
three **repository variables** (Settings → Secrets and variables → Actions →
*Variables*, not Secrets — all three are public values already inlined into the
browser bundle):

- `NEXT_PUBLIC_SANITY_PROJECT_ID`
- `NEXT_PUBLIC_SANITY_DATASET`
- `NEXT_PUBLIC_BASE_URL`

If the dataset is private, add `NEXT_PUBLIC_SANITY_API_TOKEN` as a *Secret* as
well. The job checks for the three variables up front and fails with the name of
whichever one is missing, rather than dying inside `sanity/env.ts`.

The audit job deliberately ignores devDependencies. A ReDoS in a build-time CLI
is not the same risk as one in code served to visitors, and mixing the two
trains you to skim past the result.

`scripts/audit-gate.mjs` also carries an allowlist, empty today. Entries match by
package name, so a name may only go on it when *every* path to that package is
unreachable from served code, and each entry states its reason. The two YAML and
TOML parsers that `@vercel/frameworks` pins inside `sanity` → `@sanity/cli`
(`js-yaml`, `smol-toml`) are fixed by the `overrides` block in `package.json`
instead of being allowlisted. When `sanity` is next upgraded, check whether
`@vercel/frameworks` still pins them, and delete the override when it does not.

---

## Publishing a post

1. Open `/studio` and choose **Posts** → **Create**.
2. Fill in the **Content** tab: title, slug (generates from the title and must
   be unique), excerpt, cover image with its `alt`, and the body. The body
   supports headings h2–h4, code blocks with a language and an optional
   filename, images with required alt text, links, lists and quotes.
3. On the **Publishing** tab set `publishedAt`. **A post with no `publishedAt`,
   or one dated in the future, does not appear** — the listings, the sitemap and
   `generateStaticParams` all filter on `publishedAt <= now()`. That is how you
   schedule a post. Add tags here, and set `featured` to pin it to the top of
   `/blog`.
4. The **SEO** tab is optional: `metaTitle` and `metaDescription` override the
   title and excerpt for search and social, and `noIndex` keeps a post reachable
   by link without entering the index.
5. Hit **Publish**. With the webhook configured (below) the post appears within
   seconds. Without it, within the hour.

Some behaviour worth knowing:

- **The front page shows the three newest posts** in a "Blog" section
  (`components/Writing.tsx`): three cards in a row from 900px and one column
  below, each the `/blog` index's own small card (the cover when the post has
  one and no picture when it has not, the date and reading time, the title, the
  excerpt and "Read post"), then "View more" in the heading and a "See all
  posts" button under the cards, both to `/blog`. The section renders nothing at
  all until the first post exists, and then it closes up the section numbers
  (`01 / 05`, not `01 / 06`) and its `#writing` alias goes with it. The "Blog"
  item in the menu stays, because it points at `/blog` and not at the section.
  It is strictly newest-first and ignores `featured`, so pinning a post does not
  freeze the front page. `/blog` keeps the name "Writing" for its own title,
  metadata and feed; on the page itself the heading is the section word "Blog".
- **The blog pages.** `/blog`, `/blog/page/<n>` and `/blog/tag/<slug>` are one
  component (`components/blog/PostList.tsx`) in a 75rem column: a "Home" link,
  the word "Blog" as the page's one `<h1>` over "Notes on design and code." and
  the count (`3 posts`; on a tag page, that tag's posts), the tag row ("All"
  and each tag, the current one filled), the first post as a wide card with its
  cover on the left, the rest three to a row, and "Page N of M" with "Older
  posts" and "Newer posts" when there is more than one page. The first card says
  "Latest" only when it is the newest post: a featured post pinned first, page 2
  and a tag listing show the date alone. A post with no cover draws no picture, and
  a missing excerpt, date or tag is left out. A post is the exception to the wide
  column: its page is a 45rem sheet of `--paper` (`app/blog/[slug]/page.tsx`),
  which is where the long reading happens.
- **`/blog` is `noindex` while it is empty**, so it is never indexed as thin
  content. Publishing the first post turns that off.
- **Headings should not skip levels.** The schema allows h2, h3 and h4 and does
  not stop you jumping from h2 straight to h4, but an accessibility audit will
  flag it. Go down one level at a time.
- **The social card is generated from the title**, not from the cover image —
  a typographic card is guaranteed to stay under WhatsApp's ~300 KB limit, and a
  post with no cover still shares with a card.

**The Blog item in the header menu is always there, and it points at `/blog`
rather than at the section.** That is deliberate and it is the second version of
this decision. It used to point at `#blog` and appear only when posts existed,
so that no link could aim at a section that was not rendered — sound reasoning
which, with an empty dataset, removed the nav item, the section and the only
link to the blog at the same time, leaving a finished blog with no door. A route
always exists where an anchor exists only when its section renders.

The on-page Blog *section* is still conditional on there being posts, because an
empty panel on the front page is still worth not drawing. It answers to `#blog`
and also carries an empty `<span id='writing' />`, because the anchor was
`#writing` for one release and links are forever — do not remove it.

### Previewing a draft

Set `SANITY_DRAFT_SECRET`, then visit:

```
/api/draft?secret=<SANITY_DRAFT_SECRET>&redirect=/blog/your-post-slug
```

Leave preview with the on-screen **"Draft mode on — exit"** link, or by visiting
`/api/draft/disable`. Draft mode needs both the secret and a Sanity token: the
secret switches the mode on, and the token is what lets the preview client read
unpublished documents.

---

## Publishing a project

Projects live in Studio alongside posts. Every project is listed on `/projects`,
and each one with a slug has a page of its own at `/projects/<slug>`. The home
page's Projects section is a slider of the same list, and the menu's "Projects"
link goes to `/projects` from every page.

**The list.** `/projects` shows every project, the featured one first and large
(picture on the left, the text beside it) and the rest two to a row, then a band
inviting a message. Each card has the picture, its place in the list (`01 / 03`,
with "Featured" after it for a featured project), the title, the technologies,
the `summary`, a "Learn more" link to the project's page and a "Live site" link
to `linkToBuild`. Anything that is empty is left out: no `image` means no picture,
no `linkToBuild` means no "Live site" link, no slug means no "Learn more". The
count at the top is the number of projects (`01 projects` for one). The list is
regenerated hourly, and publishing in Studio refreshes it at once through the
revalidation webhook. It is in `sitemap.xml`, and `/projects` is its own
canonical address.

**A project needs a slug before it has a page.** `slug` is required and unique,
generated from the title with the button beside the field. Until it has one,
`getAllProjectSlugs()` does not return it and nothing prerenders. On its card the
"Learn more" control is not rendered and the title is plain text rather than a
link — deliberately, because a control that goes nowhere is worse than none. Changing a slug later
breaks every link anyone has to that project.

The other fields:

| Field | What it does |
|---|---|
| `summary` | Shown in full on the project page and on its card on `/projects`, clamped to four lines in the slider on `/`. Write it assuming all three. |
| `body` | Optional. A longer write-up under the summary, same portable text as a post — h2–h4, code blocks, images with required alt. A project without one still gets a complete page. |
| `image` | Optional. The cards and the page share it; a project without one shows no picture. |
| `technologies` | Icons on the card, icons **and names** on the page. |
| `linkToBuild` | The deployed site. It appears as "Live site" on the card on `/projects` and as "Visit the site" on the project page, opening in a new tab. |
| `featured` | Optional tick box. A featured project comes first: it leads the home page's project slider and is the large card on `/projects`, marked "Featured". The others follow, newest created first. With none ticked the order is simply newest first. |

**A project title links to this site's page about the project, not to the
deployed site.** That changed in round three: previously the title went straight
to `linkToBuild`, which meant the only thing a visitor could do with a project
was leave the portfolio, through an off-site jump with no marking. The live link
is still there, on the card and the project page, named and marked up as external.

### The other fields version D reads

Every one of these is optional and the page hides whatever is empty, so a
document that has none of them is still complete.

On the **`pageInfo`** document (one only):

| Field | Type | Where it shows |
|---|---|---|
| `intro` | text | One or two sentences under the hero headline. |
| `heroMeta` | list of short strings | Facts after the address on the hero's meta line, such as a time zone or languages. |
| `stats` | list of `value`, `unit`, `label`, `note` | The figures along the bottom of the hero. `unit` is optional (for example `%`). |
| `credentials` | list of `kind`, `title`, `issuer` | Degrees, certificates and courses in About. `kind` is `Degree`, `Certificate` or `Course`. |
| `experienceIntro` | text | A sentence or two above the job list in Experience. |
| `industries` | list of `label`, `line`, `icon` | The industries beside the job list. `icon` is `football`, `banking`, `hospitality` or `other`. |
| `tagline` | string | One line for the footer and the page description. |
| `email` | string | "Email me" in Contact, as a `mailto:` link. |
| `phoneNumber` | string | "Call me" in Contact, shown as typed with a `tel:` link of its digits. It is the phone, never the WhatsApp number. |
| `address` | string | "Location" in Contact. |
| `resume` | PDF file | The "Download résumé" buttons in the hero and in the Experience header, which appear only when a file is uploaded. The site reads it as `resumeUrl` (`resume.asset->url`). |

On each **`experience`**: `summary` (one sentence, falling back to the first of
`points`), `location` and `workMode` (`Remote`, `Hybrid`, `On-site` or
`Remote / Hybrid`), which make up the place line beside the company. The list is
ordered with the current job first, then by `dateStarted`, newest first.

On each **`skill`**: `category`, one of `UI/UX design`, `Frontend`, `Backend`,
`AI` or `DevOps`. A skill with no category is listed under "More tools".

These fields exist in the schema from this step; the sections that read them
arrive in the steps that follow. The hosted Studio shows them only after
`npx sanity deploy`.

If you add projects in bulk, or find one without a slug,
[`migrations/project-slugs`](migrations/project-slugs/index.ts) fills them in
from the titles:

```bash
npx sanity login                                    # must be an account that is a member of the project
npx sanity migration run project-slugs              # dry run: prints, changes nothing
npx sanity migration run project-slugs --no-dry-run
```

It uses `setIfMissing`, so it can never overwrite a slug you have corrected by
hand, and running it twice is a no-op. Note the read token in `.env` cannot do
this — it is `NEXT_PUBLIC_`-prefixed and ships to browsers, so it is read-only
by design. The fix is never to widen that token.

---

## The revalidation webhook

Pages are statically generated with `revalidate = 3600`. That hour is a
backstop, not the normal path — the webhook is what makes publishing feel
immediate. **Until you configure it, every edit is stale for up to an hour.**

In [sanity.io/manage](https://www.sanity.io/manage) → your project → **API** →
**Webhooks** → **Create webhook**:

| Field | Value |
|---|---|
| URL | `https://<your-domain>/api/revalidate` |
| Dataset | `production` |
| Trigger on | Create, Update, Delete |
| Filter | `_type in ["post","tag","pageInfo","social","skill","project","experience"]` |
| Projection | `{_type, _id}` |
| HTTP method | `POST` |
| Secret | the same value as `SANITY_REVALIDATE_SECRET` in your environment |

**The filter above and `REVALIDATABLE_TAGS` in `app/api/revalidate/route.ts` are
both closed allowlists and must agree.** A type missing from either one does not
fail loudly — publishing it simply revalidates nothing and the change waits out
the full hour. If you add a document type, add it in both places.

---

## Design tokens

The palette is the brand kit's ([`Moses-Peter-Brand-Kit/12-website/brand-tokens.css`](Moses-Peter-Brand-Kit/12-website/brand-tokens.css)):
signal lime, ink, paper, crane red, olive, sage, white, raised ink, light grey
and stone. It lives in [`app/globals.css`](app/globals.css) under `:root` and
`.dark`, under the site's own token names, and the kit's own names (`--mp-*`)
are not imported; only `--mp-ball` is adopted, because the logo reads it. Light
mode is the sign, ink on lime, and dark mode inverts it: lime on ink, with
paper as the one accent. The kit's rules for it: no gradients, no tints of red,
no other colours; crane red is never on ink; stone is for shapes, never text.

| Token | Light | Dark | Role |
|---|---|---|---|
| `--signal` | `#E4FF00` | `#E4FF00` | The brand lime. Same in both themes. |
| `--ink` | `#0B0B0A` | `#0B0B0A` | Warm near-black. Pure `#000` is never used. |
| `--ground` | `#E4FF00` | `#0B0B0A` | Page background, the inversion. |
| `--letter` | `#0B0B0A` | `#E4FF00` | Page foreground, the inversion. |
| `--letter-muted` | `#3C4202` | `#D0D8B4` | Secondary text: section labels, dates. The kit's olive (`#4A5200`) darkened and its sage (`#A9B58A`) lightened, so the smoke and the logo-piece pattern can sit under it at 4.5:1 (9.43:1 and 13.28:1 on the bare ground; D41). |
| `--plate` | `#F9FFC2` | `#171814` | The surface as painted: white at 76% over lime in light, raised ink `#1B1C17` at 76% over ink in dark, so the contrast gate measures what is on screen. |
| `--crane` | `#9E0C24` | `#F3F7D4` | The one accent: crane red in light, paper in dark. **Never at rest, see below.** |
| `--paper` | `#F3F7D4` | `#141410` | Long-form reading surface on `/blog`. |
| `--paper-ink` | `#0B0B0A` | `#E8E4CE` | Body text on `--paper`. |
| `--surface` | `#FFFFFF` | `#1B1C17` | The kit's white (cards, documents) and raised ink. Not in the contrast gate yet; nothing uses it. |
| `--grey` | `#E4E5DF` | `#E4E5DF` | The kit's light grey, for quiet shapes and patterns. |
| `--stone` | `#8D8F86` | `#8D8F86` | The kit's stone, for solid secondary shapes. 2.83:1 on lime: never text. |
| `--mp-ball` | `var(--crane)` | `var(--crane)` | The logo's ball: crane red in light, paper in dark. |

Tokens reach Tailwind through `@theme inline`, so `bg-ground`, `text-letter` and
friends compile to `var(--ground)` and the whole palette inverts by toggling one
class on `<html>`. **`inline` is load-bearing** — without it Tailwind bakes each
value into the utility at build time and the `.dark` overrides are never read.

Three typefaces, each with one job ([`app/fonts.ts`](app/fonts.ts)):
**Archivo** for display, **Newsreader** for body prose, **JetBrains Mono** for
machine data — dates, reading time, code. All self-hosted through
`next/font/google`, so there are no requests to Google at runtime.

**Archivo and Newsreader use `display: 'swap'`; JetBrains Mono uses
`display: 'optional'`, and that difference is a fixed bug rather than an
inconsistency.** `/blog` held a CLS of 0.12–0.15 on mobile — over the 0.1
threshold — for two rounds with no established cause. The cause is this font
swapping: the tag filter row is a wrapping row of mono chips, JetBrains Mono
sets narrower than its metric-adjusted fallback, and when it arrives the row
collapses from two lines to one and everything below jumps up 35px in a single
shift. Proved by blocking the font files under 4× CPU and a slow network:
**0.1512 from one shift with them, 0.0000 from zero shifts without.**

`next/font`'s generated fallback metrics stop a *glyph* from resizing; they
cannot stop a wrap from changing how many lines a flex row needs. `optional`
gives the font about 100ms and then keeps the fallback for the rest of that page
load rather than swapping mid-paint. It is the right trade for a face carrying
dates, counts and labels, and it would be the wrong one for Newsreader, which
sets the long-form body where losing the intended face for a whole page load is
a real loss.

### What `--crane` is for

The table above says "link underlines, live markers and the focus ring only",
and **"only" is the aspiration rather than a description of the code.** Crane
also carries form error text, the focus border on an input, and the hover state of most chips, borders and pagination
controls on the blog.

Those are not violations; the rule was written too narrowly. What every one of
them has in common is the actual rule:

> **Crane marks something that is happening — a link, a hover, a focus, an
> error, the one card that is open. It is never a resting state and never
> decoration.**

That is the test Step 9 of round five applied when it took crane off the four
contact icons: a static mark beside a phone number is not something happening,
and spending the token there is what stops it meaning anything when it appears.
There is one static use left in the codebase — the blockquote rule in
[`components/blog/PortableBody.tsx`](components/blog/PortableBody.tsx) — and it
is worth either justifying or removing next time this is opened.

### The `--crane` AA constraint

**`--crane` is the token that is easiest to break, and `npm run check:contrast`
is what stops you.**

Crane sits on signal lime, which is a bright background, so a red that looks
right often is not readable. Light `--crane` is the kit's `#9E0C24`, **7.35:1**
on the lime ground and 7.94:1 on the plate. The value is unchanged from the
earlier yellow palette, where the flag's `#C8102E` had failed AA. Dark
`--crane` is paper, `#F3F7D4`: 17.88:1 on ink. The kit never puts crane red on
ink (it measures 2.37:1), and the earlier dark value `#FF6A5C` was a tint of red
outside the palette, so dark has no red at all; a form's error message says
what is wrong in words, and the colour no longer has to say it.

`scripts/check-contrast.mjs` parses the `:root` and `.dark` blocks straight out
of `app/globals.css` — it cannot pass against a stale copy of the values — and
checks nine foreground/background pairs in both themes, exiting non-zero below
4.5:1 (3.0:1 for the one pair that is only ever set at display sizes).

```bash
npm run check:contrast
```

**Run it after touching any colour, and treat a failure as a blocker rather than
a suggestion.** The palette is high-contrast almost everywhere, which is exactly
why a token nudged half a step for looks can drop a pair below AA without
anything looking obviously wrong. Wire it into CI if you add one.

One trap worth knowing if you ever measure contrast by hand: **Tailwind v4 emits
`color-mix(in oklab, …)` for alpha colours** like `bg-ink/80`. Reading
`getComputedStyle` and parsing the components as RGB gives confident, wrong
numbers — and so does axe-core, which reported a 2.59:1 failure where the real
value is 8.26:1. Composite the colour through a 1×1 canvas and read the pixel
instead.

---

## Sections on `/`

**Every section with a heading goes through
[`components/ui/Section.tsx`](components/ui/Section.tsx) — six of them: About,
Skills, Projects, Experience, Blog and Contact. Adding one without it
reintroduces a class of bug that took a whole phase to remove.** The hero is the
exception, and only because it has no section word to place.

**The hero** is [`components/Hero.tsx`](components/Hero.tsx), a server component,
and the [tool band](components/ToolBand.tsx) under it, both inside the `#hero`
section in [`app/page.tsx`](app/page.tsx). The section is `100svh` less the
header (`--spacing-header`) tall, so header, hero and band are the first screen
at 720px of window height and up; the hero grows into what the band leaves, and
where its content is taller (a laptop window, a phone) the section grows and the
reader scrolls through it. The first rest is scrollY 0. Two columns from 900px
(`minmax(0,1fr)` and `20.75rem`), one below, with the portrait first.

- *Left:* the role in a `.surface` pill with a pulsing dot; the headline in two
  lines, `Hi, I'm <name>.` as plain text and `A Full-Stack <Developer/>` typed
  over a transparent copy of itself (`heroHeadline()` supplies both strings);
  `pageInfo.intro`; the "View projects" button (`.btn`) and, only when a résumé
  file is uploaded, "Download résumé" (`.btn-crane`, the only crane-red button on
  the page), which links to `resumeUrl` plus Sanity's `?dl=` so the CDN answers
  with a download; then the meta line, a pin, `address` and each `heroMeta` entry
  with `·` between them.
- *Right:* the portrait in the design's 3D card (two offset plates and a ball,
  a CSS animation), the page's LCP element (`priority`, a fixed box, `sizes`
  measured and recorded in the code).
- *Under both:* the stats strip, one `role="img"` cell per `pageInfo.stats` entry
  with the whole stat as its `aria-label`; each digit is a column of 0 to 9 that
  rolls up once on load, and again under the pointer.
- *The band:* an ink band tilted -1.6 degrees, the skills' pictures (grey until
  hovered) and names rolling left, `role="img"` with one label. It is drawn twice
  so the loop has no seam, a short list is repeated inside each copy until it is
  wider than the window, and it is not drawn when there are no skills. Its
  wrapper is a plain block that clips sideways (`overflow-x: clip`), so the tilt
  and the 1.03 scale never widen the page.

Every part that comes from Sanity is optional and **draws nothing when empty**:
no intro paragraph, no résumé button, no pin without an address, no meta line, no
stats strip, no band. There is no "undefined" and no empty box; `e2e/home.spec.ts`
reads the `empty` fixture to prove it.

**The typed line stops under "Pause motion" and reduced motion.** The typewriter
is script, so the CSS that pauses every loop cannot reach it; `TypedLine` watches
the `motion-paused` class on `<html>` (a `MutationObserver`) and the reduced-motion
media query, and while either holds it renders no typewriter and the role line is
plain visible text. Two rules in `globals.css` do the same before the script has
run, so a visitor who paused motion never sees the line empty while the page
hydrates. The stat digits are the other roll-once animation, so under the switch
they are drawn at their final figures, not paused at 0.

**About** is [`components/About.tsx`](components/About.tsx): two columns from 900px
(`22.5rem` and the rest, an 80px gap) and one below, the portrait first. On the
left `pageInfo.profilePic` is in the same 3D card as the hero's (`.hero-card`,
here 310 by 400 through `--hero-card-ratio`, with no ball) and `.plate-img` is on
the image itself, never on a wrapper, so the picture prints grey and the text is
not touched. On the right: the headline from `copy.ts` ("Here is a little
background", "little" underlined), `backgroundInformation`, and one
`.surface.surface-hover` card per `pageInfo.credentials` entry (`kind` in mono,
`title`, `issuer`) in a three-column grid (one column under 560px). The
statistics are in the hero, not here. A paragraph, a credential without a title
and the whole grid draw nothing when Sanity has nothing for them, and `empty`
proves it. Under 900px the section lifts the fixed one-screen height
(`max-[899px]:!h-auto`, as Contact does under 1180px), because a stacked portrait,
paragraph and three cards are taller than a phone; above 720px of window height
a desktop's paragraph that outgrows the box is still clipped by the shell, which
is its rule (below).

**Skills** is [`components/Skills.tsx`](components/Skills.tsx): the headline "Full-stack,
from the pixels down." and a list on the left, an isometric stack on the right
(`minmax(0,1fr)` and `23rem` from 900px; one column below, the list first). The
list is a real `ul` with a `li` per group: its number, its name and its skills
joined by commas, one group per `skill.category` in the schema's order (UI/UX
design, Frontend, Backend, AI, DevOps; [`groupSkills`](components/skills/groupSkills.ts)),
then a last "More tools" row for every skill with no category, so today's data,
which has none, still shows every skill. Empty groups have no row. The stack
([`SkillStack`](components/skills/SkillStack.tsx)) has one layer for each
categorised row, the first row on top, drawn with CSS transforms and hidden from
assistive technology (`aria-hidden`); with no category anywhere it is not drawn.
A row lights its layer on hover (crane with white
lettering in light, lime with ink in dark; `globals.css`, "The skills stack"); the
rows are not tab stops, because the stack is decorative; the
layers' `skill-lift` animation pauses under "Pause motion" and stops under reduced
motion. Under 900px the section lifts its fixed height (`max-[900px]:!h-auto`)
because the stack is 400px tall. The section draws no skill picture: the tool
band does (D15), and shows the skill's name in the tile when it has none, so
`skill.image` is optional everywhere on `/`. The fixtures say so: `empty` has no
skill picture and `full` has ten.

The shell owns seven things: minimum height, fluid vertical padding, the measured
column, fluid gutters, the section word, the line of small print under it, and
the number. A section supplies a heading id, a word, a standfirst, its place in
the page and its content:

```tsx
<Section headingId='about-heading' word='About' standfirst='A little background' number='01 / 06'>
  …
</Section>
```

The header is a row, as the design draws it: the word with the standfirst under
it on the left, an optional `action` (a link or button) and the number in mono
on the right, then a 2px rule in `--letter` that runs the whole width of the
window, not just the column. The rule is a child of the header
(`left: 50%; width: 100vw; margin-left: -50vw`), so the body is still the element
after the header. The words are in [`components/site/copy.ts`](components/site/copy.ts),
taken from the design; the Experience line counts the jobs ("Two roles, most
recent first"). The numbers are assigned by [`app/page.tsx`](app/page.tsx) in
render order over the sections that render, so they close up when Blog is
absent (`01 / 05` to `05 / 05`, not `01 / 06` with a gap). The sections have no
painted band behind them any more: the angled edge and the `--panel` token were
deleted.

`bleed` opts the content out of the measured column, for the project rail —
the one thing on the page meant to run to the edge of the screen. The heading
stays inside the column either way. It was two rails until the Experience
section became a list of rows.

**Every section is exactly one screen above 720px of viewport height, and grows
below it.** The shell carries `min-h-[100svh]` always, and a fixed `h-[100svh]`
plus `min-h-0 overflow-hidden` on the content box only inside
`[@media(min-height:720px) and (min-width:360px)]`. The question that gate
answers is whether a section can hold its content in one screen — below it, the
section grows and the page scrolls, which is the correct outcome rather than a
compromise.

**The page snaps at every height, and that is deliberately not the same
number.** The snap rule in `globals.css` used to be hatched to the same gate, on
the reasoning that mandatory snapping is only safe where a section fits the
screen. Both halves of that were wrong. A 1920×1080 monitor at Windows' default
125% scaling is a 1536×864 screen and a 694px viewport, so the hatch fired on an
ordinary desktop — where every section measures exactly one screen and nothing
is spilling anywhere — and left the page resting halfway between two sections,
the one thing this design exists not to do. And an oversized section was never a
trap: the spec requires a snap area larger than the snapport to stay freely
scrollable, and Chrome does. Measured at 1536×694 with Contact forced to 1214px,
three rest positions inside it, zero drift.

> The hatch fired at 700px, then 640, then 720. Each move was an attempt to find
> the height at which snapping is safe, and there isn't one — the height was
> answering a question about clipping, which belongs to the shell.

**When a section does not fit, the content gives, never the box.** Contact is
the single exception and it is stated in the file: below 1180px it carries
`max-[1179px]:!h-auto` and grows, because three columns need that width and the
form is the one thing that gets taller when it is used (an error line under each
field, the status line).

Verified across 6 routes × 20 viewports, with the decorative panel (since
removed) hidden so its skew cannot inflate the measurement: **0 sections out of
140 spill**.

What it replaced: the section word used to be positioned absolutely in every
section, at a different hand-tuned offset each time — `top-16 sm:top-24
md:top-24` in About, `top-20 sm:top-24 xl:top-14` in Projects, and three more
spellings besides. An absolutely positioned heading cannot take part in its own
layout: it does not move when it wraps, and content cannot push it away when
there is too much of it. Every one of those offsets was a collision waiting for
a screen nobody had open.

Three fluid tokens carry the measurements, defined in the `@theme` block of
[`app/globals.css`](app/globals.css):

| Token | Value | Used as |
|---|---|---|
| `--spacing-section` | `clamp(2.5rem, 6vh, 6rem)` | `py-section` — vertical padding |
| `--spacing-gutter` | `clamp(1.25rem, 4vw, 3.75rem)` | `px-gutter` — horizontal gutters |
| `--spacing-stack` | `clamp(1.5rem, 4vh, 2.5rem)` | `gap-stack` — heading-to-content gap |

They are named under Tailwind's `--spacing-*` namespace so they generate real
utilities; `--space-section` would have to be written `py-(--space-section)` at
every call site. `--spacing` itself is deliberately left at the default — see
the note beside it.

**A horizontal rail needs gutters and scroll padding, not one or the other.**
A rail with `px-gutter` and no `scroll-p-gutter` is worse than one with neither:
`snap-x mandatory` aligns a card to the container's scrollport edge, so the
snapped card lands *under* the gutter. Both rails on the blog carry the pair.

### The project slider

**It is a 3D carousel, and the carousel is only a look.** The rail below still
decides which project is current; [`components/Projects.tsx`](components/Projects.tsx)
gives each slide a `data-offset`, its distance from the current one (clamped to
-2 to 2), and `app/globals.css` ("The project carousel") styles by it: the
current slide flat and full size, the neighbours turned 34 degrees, pulled in
beside it, stepped back, scaled to .78 and dimmed, the ones two away out of
sight. Each card is a `.surface .surface-hover` with the picture, `0n / NN`, the
title, the summary and up to four technologies as chips, and the whole card opens
`/projects/<slug>` (the design's card opens the list; this one names a project).
"All projects" in the heading and "See all projects" under the rail go to
`/projects`.

It never moves by itself: the design orbits every 12 seconds and this does not,
so a press, a key or a swipe is the only way the slide changes. Under
`prefers-reduced-motion: reduce` no slide has a transform and the rail is the
plain snap scroller it was; with "Pause motion" on the look stays and the
transition is dropped. With one project there is no carousel look, the two side
buttons are drawn inert, and there are no dots. The carousel is a `role="group"`
with `aria-roledescription="carousel"`, each slide a group named "2 of 3".

The rail files ([`useRailKeys.ts`](components/ui/useRailKeys.ts),
[`RailButton.tsx`](components/ui/RailButton.tsx),
[`RailDots.tsx`](components/ui/RailDots.tsx)) did not change for this, and the
rest of this section is about them.

The rail on Projects has arrow keys, a swipe, two chevron buttons over its
edges, and a row of dots beneath it. They all move by the same measured pitch,
because the pitch is one function —
[`components/ui/useRailKeys.ts`](components/ui/useRailKeys.ts) reads the
distance between two cards from the DOM, and `stepRail()` and `scrollRailTo()`
both scroll by it. Two implementations of "one card forward" is two chances to
disagree about what a card is. They also share one answer to "smooth or instant":
instant under reduced motion or the pause switch (see "Reduced motion, the pause
switch and no JavaScript").

**The dots replaced the rail's scrollbar, and they are buttons.** A styled
scrollbar is a control borrowed from a document: it says "there is more, drag
me", about a surface whose content is three discrete cards. It also cannot say
the one thing worth saying about a sequence — a thumb two thirds the width of
its track is not "project two of three", it is "you have seen two thirds of
something". [`RailDots`](components/ui/RailDots.tsx) says which of how many, and
because a row of position markers you cannot press is three affordances that do
nothing, pressing dot three goes to project three. The current one is both
filled and wider, so the state does not rest on colour alone; the mark is 8px
and its hit area is 24px, which is the difference between a dot and a target.

Not a `tablist`: tabs promise a panel per control and arrow keys between them,
and the arrow keys here belong to the rail, which already has them and already
announces them. `aria-current` states the same fact the fill does.

**The buttons use `aria-disabled`, not `disabled`, and the reason is not the one
you would guess.** A `disabled` button is genuinely inert, which is usually the
safer choice — but Chrome blurs it the instant it is disabled, so pressing Enter
on Next until the rail runs out drops focus to `<body>`; and a disabled button
has no tab stop at all, so a keyboard reader arriving at the start of the rail
never meets the Previous button, because Previous is inert exactly then. With
`aria-disabled` the tab stop survives and the click handler is guarded, which is
what actually makes it do nothing.

> This is not a reversal of the rule that `aria-disabled` prevents nothing. That
> rule was learned on an *anchor*, where there is no handler to guard and the
> fix was to stop rendering an anchor. A button has one.

### The experience rows

[`components/Experience.tsx`](components/Experience.tsx) is a client component
with one piece of state (which row is lit) and two columns from 900px:
`25rem` and `minmax(0,1fr)`. Under 900px it is one column, the left part first,
and the section grows (the same lifted height as About and Skills).

- *Left:* the headline "Where I've worked" (`EXPERIENCE_COPY` in
  [`copy.ts`](components/site/copy.ts)); `pageInfo.experienceIntro`; one
  `.surface .surface-hover` card for each `pageInfo.industries` entry (an icon
  chosen by `icon`, the `label` in mono, the `line`); then the climb.
- *Right:* a `.surface` list with one row for each job, current job first
  (`getExperience` orders it): its number, the title with a "Now" tag when
  `isCurrentlyWorkingHere`, the **place line**, and the summary. The place line
  is `company · location · workMode` with an empty part and its separator left
  out ([`placeLine.ts`](components/experience/placeLine.ts)), so a job with only
  a company reads as the company alone. The summary is `summary`, or the first of
  `points` when there is none. **There are no dates, anywhere**: not as years, not
  as "Present", not in a `<time>`.
- *In the header:* "Download résumé", the section's `action`, a `.btn-crane` that
  is drawn only when a résumé file is uploaded and only from 640px up (below that
  the header has no room, and the hero has the same button). The hero's and this
  one are the only crane-coloured objects on the page.

**There is nothing to open.** The grid of disclosure cards it replaced (a
`<button aria-expanded>` for each job, with the duties, the dates, the company
logo and the technology chips behind it) is gone with `ExperienceCard.tsx`, and
no element in `#experience` has `aria-expanded`. That is also why a job with no
`companyImage`, or a technology with no picture, can no longer throw at
prerender: nothing here draws either.

**The climb** ([`Climb.tsx`](components/experience/Climb.tsx)) is a bar for each
job, the oldest the shortest, the current job's labelled "Now", and a ball that
hops from the first bar to the last, bounces and rests there, over ten seconds,
looping. It is one `role="img"` with a name that counts the bars. The design
hard-codes five bars; here the keyframes are written for the number of jobs by
[`climbCss.ts`](components/experience/climbCss.ts) and inlined in a `<style>`
next to the stage, inside `prefers-reduced-motion: no-preference`. Under reduced
motion and under the Pause motion switch nothing runs and the base style in
`globals.css` shows the rest state: every bar filled and the ball on the last bar
(`.motion-paused .climb *` drops the animation rather than pausing it, so the
climb is not frozen at its first frame, which would be one bar and an empty
stage). Hovering row *n* lights bar *n* (`data-lit`: lime with ink
lettering and a hard shadow, in both themes). Rows are not tab stops: the climb
is decorative, like the Skills stack.

**Every part that comes from Sanity draws nothing when empty**: no paragraph
without `experienceIntro`, no card without an `industries` entry, no button
without a file, no "Now" without a current job, no empty place line. With no
jobs at all the section says "No experience found." `e2e/home.spec.ts` reads the
`empty` fixture (two jobs with a title, a company and a point) to prove it.

### The contact section

[`components/ContactMe.tsx`](components/ContactMe.tsx) is three columns from
1180px (`17rem`, `minmax(0,1fr)`, `20rem`, the design's `.cg`), the photograph
and the form beside each other from 900px with the details under them, and one
column below. Left, `/background.jpg` in the hero's 3D card at 250 by 330.
Middle, the form in a `.surface` card with a ball that squashes, springs and
falls over its top edge (`.contact-ball` in `globals.css`, a CSS animation inside
`prefers-reduced-motion: no-preference`, so reduced motion draws it at rest and
the Pause motion switch holds it; it turns crane in light and lime in dark while
the form is hovered or focused). The fields, their validation and the submit are
unchanged: `react-hook-form`, `noValidate`, a POST of `name`, `email`, `subject`
and `message` to `pages/api/contact.ts`, which was not touched. Under the Send
button, "Or skip the form" and "Chat with me on WhatsApp" (a `.btn-outline`: it
floods to ink on lime like every other button, not to WhatsApp's own green).
Right, "Or reach me directly".

**Where the contact details come from.** No email address, phone number or
street address is written in `app/`, `components/` or `e2e/`; the owner's
details live in Sanity and are edited in Studio:

| Item | Source | Drawn when |
|---|---|---|
| Email me | `pageInfo.email`, a `mailto:` link | the field is not empty |
| WhatsApp, tap to chat, and the "Chat with me on WhatsApp" button | the `social` whose URL is on `wa.me`, through [`whatsappFrom`](components/site/contact.ts) | such a social exists |
| Call me | `pageInfo.phoneNumber`, shown as typed, with a `tel:` link of its digits and a leading `+` ([`telHref`](components/site/contact.ts)) | the field is not empty |
| Location | `pageInfo.address` | the field is not empty |
| Profile tiles | every other `social` | there is one |

WhatsApp and the phone are two fields and never stand in for each other. With
none of them the whole column goes, and the grid closes up to the photograph and
the form; the `empty` fixture proves it, and `e2e/home.spec.ts` greps nothing on
the page for `wa.me`, `mailto:` or `tel:` there. The test values in
`e2e/fixtures/full.json` are dummies.

### The header and the footer, and a year that is not JavaScript

There is one header and one footer, on `/`, `/blog/*` and `/projects/*`. Each
page passes `page='home' | 'blog' | 'projects'`: `app/page.tsx` and the two
layouts render [`SiteHeader`](components/site/SiteHeader.tsx) above the content
and [`SiteFooter`](components/ui/SiteFooter.tsx) after it. They are not in
`app/layout.tsx`, which also wraps `/studio`.

**Every internal link comes from [`components/site/links.ts`](components/site/links.ts).**
A section link is `#about` on `/` and `/#about` anywhere else, so the menu works
from a blog post as well as from the front page; Blog is always `/blog`. The
current page's item carries `aria-current="page"`. Projects goes to `/projects`
from every page, and `LINKS.projects` is the one place that is set.

**The header** (`SiteHeader` reads the socials on the server; `HeaderBar` is the
client half that holds the phone menu's state) is `id="top"`, 80px
(`--spacing-header`, `h-header`), in the flow of the page. It is no longer
sticky: it scrolls away with the first screen, and the sections no longer pad for
it. It has no snap alignment on any page. On `/` the hero section has
`scroll-margin-top: var(--spacing-header)`, so its snap position is scrollY 0 and
the first rest shows the header and the hero together. It renders with or
without socials: GitHub and LinkedIn tiles appear only when those socials exist.
The logo is the brand kit's lockup, played once on load and again on hover.

**The phone menu.** Below 900px the menu links and the two social tiles are
hidden and a "Menu" button (`aria-expanded`, `aria-controls="site-menu"`) opens
the same `nav` as a panel under the header. It is one `nav`, restyled, not two,
so there is one `nav[aria-label="Main menu"]` with five links at every width.
Focus stays on the button when the panel opens; the button comes before the
links in the DOM, so Tab goes into them. Escape, and choosing a link, close the
panel and return focus to the button.

**The "Pause motion" switch** ([`MotionSwitch`](components/site/MotionSwitch.tsx))
is a tile beside the theme switch: a button named "Pause motion" with
`aria-pressed`. It puts `motion-paused` on `<html>` and remembers the choice in
`localStorage.motion` (`'paused'`, or `''` when switched off). One rule in
`globals.css`, `.motion-paused *, ::before, ::after { animation-play-state: paused !important }`,
holds every CSS animation where it is, and the smoke stops its loop
(WCAG 2.2.2: anything that moves by itself for more than five seconds needs a way
to stop it, and `prefers-reduced-motion` is a system setting, not a control on
the page). The class is put back before first paint by
[`ThemeScript`](components/theme/ThemeScript.tsx), the same blocking script that
applies the theme, so a visitor who paused motion never sees it start. The name
stays "Pause motion" in both states; `aria-pressed` says which. The logo's
4.5s intro is a CSS animation that starts from nothing, so under `.motion-paused` it
is dropped and the lockup shows as drawn (paused at its first frame there would be
no logo). The hero typewriter is JavaScript, not CSS, so it has its own rule: it
shows its whole line under `.motion-paused` (see the hero, above). On phones the switch,
the theme switch and the Menu button shrink in steps (32px from 380px down to
420px, 30px below 380px, with the logo at 24px) so the row of five controls still
fits at 320px; `e2e/surface.spec.ts` checks eleven widths.

**The hover surface and buttons** are plain classes in `globals.css`, used by the
section steps. `.surface` is the translucent card (the surface colour at 76%, a 2px
`--letter` rule, blur 7px). `.surface-hover` floods it on `:hover`,
`:focus-visible` and `:focus-within`: ink with lime lettering in light, lime with ink
in dark, with a radial light at `--cx`/`--cy` (the pointer, Step 22). It redefines
`--letter` and `--letter-muted` on the element, so children that use
`text-letter` follow. **Hover moves nothing**: only colour, a background image and
a shadow change, never size, padding or border width. `.btn` (`--letter` ground,
`--ground` text), `.btn-outline` (surface ground, floods like a surface) and
`.btn-crane` (`--crane` ground, white text in light and ink in dark) share one size.
The small square `tile` in `components/ui/tile.ts` is the same family: a link or
button tile floods to `--letter` on hover and focus; a plain `span` tile does not.

**The footer** is on ink in both themes and holds the lockup, the tagline
(`pageInfo.tagline`, omitted when empty), a "Site" column, an "Elsewhere" column
of every social (the WhatsApp one included, so no WhatsApp link when there is no
WhatsApp social) and "Back to top", which goes to `#top`. There is no floating
back-to-top control. WhatsApp is read from Sanity by
[`whatsappFrom`](components/site/contact.ts): no phone number is written in
code. The footer is `snap-end` on `/` only.

**The year is rendered on the server, and the footer has no `'use client'` for
exactly that reason.** `new Date().getFullYear()` runs when the page renders and
ships inside the HTML, so it costs no JavaScript and is in the document a
crawler sees. Baking it at build would matter if these pages were static
forever; they are not. `/` carries `revalidate = 3600`, so every page re-renders
within an hour of midnight on the 31st and corrects itself. The alternative —
a `useEffect` reading the client's clock — ships JavaScript to every visitor on
every visit, renders the wrong year for one paint, and buys accuracy for under
an hour once a year.

> The check that proves it is the served HTML, not the hydrated DOM. `curl` the
> route and the markup reads `<footer …>© 2026 Moses Peter. All rights reserved.`
> in one text node (`e2e/chrome.spec.ts`, "the year is server HTML"). A DOM
> inspection would show the same number whether it came from the server or from
> an effect, which is why it is not the check.

**The footer is a `contentinfo` landmark on every route**: a `<footer>` maps to
it only when it is *not* inside `article`, `aside`, `main`, `nav` or `section`,
and all three routes render it as a sibling of `<main>` (or of the wrapper that
holds it). `role='contentinfo'` is not written; forcing it inside `main` would
produce the nested landmark axe's `landmark-contentinfo-is-top-level` rule exists
to catch.

### Reduced motion, the pause switch and no JavaScript

Three ways a visitor gets less than the full page, each handled where it can be and
each tested in [`e2e/reach.spec.ts`](e2e/reach.spec.ts) on `/`, `/projects`, `/blog`
and a project page.

**`prefers-reduced-motion: reduce`.** The blanket rule at the top of `globals.css`
shortens every animation to one 0.01ms pass and every transition to 0.01ms, which
is invisible but is not "off", so the things that loop or pulse are also switched
off by name in the same block: the portrait's tilt and ball, the hero and "Now"
dots, the skills stack, the tool band and the form's ball. The stats' digits are
drawn at their final figure (not on their first frame for the length of the 0.4s
delay), the logo's intro is dropped by its own rule, the carousel and the climb are
only built inside `no-preference` so they have no transform at all, the typed line
is whole, the smoke reads `off` with reason `reduced-motion`, and the pointer
effects are not made. `MotionConfig reducedMotion='user'` takes the transform out
of the scroll reveals and leaves their fade. One thing CSS cannot reach: `scrollTo`
with `behavior: 'smooth'` ignores `scroll-behavior: auto`, so the rail's step
(`railBehavior()` in `useRailKeys.ts`) passes `'auto'` when the preference matches
or `.motion-paused` is set, and every way of moving the rail (Next and Previous, a
dot, Home, End, the arrow keys) goes through it.

**The pause switch (D35)** stops everything that loops, as above, and also turns
`html { scroll-behavior: smooth }` off, so a menu link jumps to its section. The
scroll reveals are one-shot fades and slides on entering the viewport, not loops,
and the switch does not stop them (the system setting does).

**No JavaScript.** Server-rendered, framer-motion's elements are at `opacity: 0`,
and the hero's role line is transparent under its typed overlay. A `<noscript>`
style in `app/layout.tsx` (parsed only when scripting is off) puts them right, and
now also: stops the tool band's loop and hides its second copy; draws every project
slide flat, whole and visible (slides two places from the current one are
`visibility: hidden` until script moves `data-offset`) and removes the buttons and
dots only script can drive; and below 900px shows the menu as a second row of the
bar and removes the Menu button, so all five links are reachable. The smoke and the
pointer effects are client-only, so no `canvas` exists.

### SVG through the image optimizer

`next/image` **bypasses** the optimizer for any `src` ending `.svg` when
`dangerouslyAllowSVG` is unset, so SVG assets render as vectors, unoptimized,
straight from the CDN. The optimizer itself returns **HTTP 400** for them —
confirmed by hand against a live Sanity asset — which makes it easy to conclude
the images are broken when they are in fact fine.

`dangerouslyAllowSVG` is deliberately **not** enabled. The company logos it
would cover are 449–7,304 bytes and already render as vectors, so rasterising
them saves a few kilobytes and costs sharpness. **If it is ever turned on it
must be turned on with its two companions**, because it lets an SVG from an
allowed remote host be served from this origin, and an SVG is a document that
can carry script:

```ts
images: {
  dangerouslyAllowSVG: true,
  contentDispositionType: 'attachment',
  contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
}
```

`attachment` stops the file being rendered inline as a top-level document, and
the sandbox CSP stops any script in it running. One without the others is not a
partial mitigation; it is none.

---

## Social icons

The marks live in [`components/ui/icons/marks.tsx`](components/ui/icons/marks.tsx)
as inline SVG on `currentColor`, so they inherit `--letter` and invert with the
theme. `iconFor(social)` in
[`iconFor.ts`](components/ui/icons/iconFor.ts) resolves a Sanity `social`
document to a mark **and a name**.

To add a network: add its path to `marks.tsx` and one row to `NETWORKS`, giving
the `Title` spellings and hostnames that mean it. Paths come from
[Simple Icons](https://simpleicons.org) (CC0), taken unmodified — an
approximated brand mark looks wrong and behaves worse. LinkedIn's is pinned from
version 13.21.0, the last release before it was removed at the brand's request.

**The name matters as much as the mark.** These are icon-only links, so without
an `sr-only` name they are announced as "link" and nothing else. `iconFor`
returns an explicit fallback chain — the author's `Title`, then the network's
own name, then the hostname, then "Social profile" — and it never returns
empty. Five networks ship: GitHub, LinkedIn, X (which also answers to
`twitter`), Instagram and WhatsApp; anything else gets a generic link mark and
still gets a name.

The "Contact me" button in the header is **not** a social mark. It scrolls to the
form on `/` rather than going to a profile, so it is a button with a label.

**One icon set, one tile, across the header and the contact form.** The profile
tiles under "Or reach me directly" are the header's own tile,
[`components/ui/tile.ts`](components/ui/tile.ts), rather than a class list copied
into both files, and the details above them (email, WhatsApp, phone, place) are
cards with a 40px tile of the same family. Mail, map-pin and phone stay
heroicons — the goal is one treatment, not one library, and there is no brand
mark for a phone number.

Two things those rows are deliberately without. **`--crane`**, because the
token's role is link underlines, live markers and the focus ring, and spending
it on four static decorations is what stops it meaning that; the marks inherit
`--letter` like everything else. And **`animate-pulse`**, which was motion
nobody asked for that `prefers-reduced-motion` already flattened to nothing.

Before this there were two WhatsApp glyphs on the same page — the header's
`WhatsAppMark` and a raw `<Image src='/whatsapp.svg'>` under the form. The file
is deleted.

`react-social-icons` was removed in favour of this. It shipped its whole network
table to the browser and drew every glyph in its own house style; First Load JS
on `/` went from 253 kB to 232 kB.

---

## The background's motion budget

The background has two layers, both fixed to the viewport behind the page and
above `<html>`'s ground colour, both `aria-hidden` and taking no clicks. A third,
the pointer's light, is added to them only while a mouse is moving (below).

**The pattern** is at `z-index: -2`: scattered pieces of the logo (split
pinstripes, stripe trios, crosses, the ball, the underscore) on a 1440 by 1800
tile that wraps in both directions, so it fills any width with no seam. It is a
`div.pattern` in the server HTML (rendered by `SmokeMount.tsx`, and not on
`/studio`) whose CSS background is `public/brand/pattern-ink.svg` in light and
`pattern-lime.svg` in dark, copies of the design's files. It is not script and
not WebGL, so it is there from first paint and **shows whether or not the smoke
runs**: a page on reduced motion, Save-Data, the pause switch or no WebGL2 is
the pattern on the ground, not bare ground. Nothing is painted on `<body>`,
because a background there would cover both layers. Its opacity is **0.2 in
light and 0.05 in dark**, not the design's 0.65 and 0.17: see the contrast
paragraph below. The layer is 40px larger than the window on every side
(`inset: -40px`, the design's), so the pointer's parallax can move it by up to
13px without an edge showing.

**The smoke** ([`components/background/Smoke.tsx`](components/background/Smoke.tsx))
is one `<canvas>` at `z-index: -1`, over the pattern. It draws a fluid, not
a pattern: a grid solver for the incompressible Navier-Stokes equations on the
GPU in WebGL2 (Stam's "Stable Fluids"; GPU Gems chapter 38; Fedkiw, Stam and
Jensen's "Visual Simulation of Smoke"), ported from the design's
`site-design-version-D/source/fx_smoke.js` with its passes and shaders, and
`SLOW`, `ABSORB` and `TINT`, unchanged. `MAXA` (how dense it may get) and the
dye size are changed, below. **The smoke goes round (D40):** two slow vortices,
left of the middle counter-clockwise and right of it clockwise (on a screen
taller than it is wide, one above the middle and one below), each about one
turn every 15 to 30 s; the smoke sources near them blow along them, and the
wind is 10 (the design's 34 broke the turn up). `SWIRL_*` in `Smoke.tsx`; the
test "the smoke goes round" reads the flow back from the GPU. The ink plate it replaced
(1,392 DOM cells and their keyframes) is gone, and so is its CSS. No dependency
was added.

**What was changed in the port, and nothing else.** The helper the design calls
`use` is `bindProgram`, because ESLint reads a function called `use` as a hook.
The simulation is sized to the viewport instead of to a root element, and the
scroll offset the `shift` pass uses comes from `window.scrollY`, so the smoke
stays with the page. The pointer is a `pointermove` listener on `window`. The
colours follow the `dark` class on `<html>` through a `MutationObserver`.

**It costs nothing it does not have to.** `SmokeMount.tsx` loads it with
`ssr: false`, so it is never in the server HTML and cannot become the LCP
element. No WebGL context is created while any of these holds, and the loop is
not running:

| `data-smoke-reason` | When |
|---|---|
| `reduced-motion` | `prefers-reduced-motion: reduce` |
| `save-data` | `navigator.connection.saveData` |
| `paused` | the Pause motion switch is on (`motion-paused` on `<html>`) |
| `hidden` | the tab is in the background; the loop stops and starts again when it is back |
| `starting` | the short wait for the page to load and the browser to be idle; no context yet |
| `no-webgl2`, `no-float` | asked for a context and could not have one, or the float render targets are missing: the page is the pattern on the ground, nothing else |

On `/studio` nothing is rendered at all. The canvas says what it is doing:
`data-smoke="running"` or `"off"` with the reason above, and `data-smoke-frames`,
written on the first frame and then every 30th. `e2e/smoke.spec.ts` reads those
and counts `getContext('webgl2')` and `drawArrays` calls itself, because the
context is made without `preserveDrawingBuffer` and `toDataURL()` after a frame
returns a blank image. The canvas is created by the effect rather than by React,
since a canvas whose context was lost cannot be given another, and development's
double mount would otherwise hand the second run a dead one.

**The simulation is slow on purpose and faint on purpose, and "faint" is a number.**
It runs at half speed (`SLOW = 0.5`), at 30 frames a second, and its density is
capped by `MAXA`: 0.16 of the way from `--ground` to the smoke colour in light
(0.18 where the pointer has marked it) and 0.20 in dark. That cap is what keeps
`--letter-muted` at 4.5:1 or better over the thickest smoke there is: **5.1:1 in
light and 5.3:1 in dark**, measured from screenshots of the canvas over the
ground at 2 s and 10 s (the design's 0.42 and 0.26 are 2.6:1 and 2.4:1 by the
same arithmetic).

**The two layers together are held to the same number, and that is why the
pattern is fainter than the design's.** The pattern alone gives 5.0:1 (light)
and 6.0:1 (dark); the smoke alone 5.1:1 and 5.3:1; the design's pattern
opacities under the smoke give **3.6:1 and 3.3:1** where the thickest smoke
lies over the densest pattern. After the smoke was strengthened twice the
pattern was turned down to 0.02 and 0, where nobody could see it; it is now
0.4 (light) and 0.1 (dark), and `--letter-muted` was moved to `#3C4202` and
`#D0D8B4` to pay for it, so the worst pixel is 4.69:1 and 4.63:1 (D41).
`e2e/smoke.spec.ts` "the densest decoration keeps the muted text at 4.5:1"
measures the worst pixel of both layers in both themes. If either layer is
raised, that test says by how much text is lost; the budget is shared, so more
pattern means less smoke.

**The pointer** ([`components/site/Pointer.tsx`](components/site/Pointer.tsx), rendered
once by `HeaderBar`, so on every site page and never on `/studio`) adds three
effects from one `pointermove` listener on `document`. The listener only
remembers the position and asks for one animation frame; that frame reads
(the window, and one `getBoundingClientRect` of the hovered element), then
writes, once, however many events arrived. A 44px **ring** (`.pointer-ring`)
trails the pointer, grows over a link and shrinks while pressed. A 720px soft
**light** (`.pointer-glow`, `z-index: -1`, after the smoke so over it and the
pattern, under the page) trails it more slowly. And the **parallax**: `--px`
and `--py` on `<html>` (the pointer's place in the window, -0.5 to 0.5) move
`.pattern` by that times -26px, at most 13px, and `--cx`, `--cy` (percent) and
`--tx`, `--ty` (-1 to 1) are written on the card, button or tile under the
pointer (`.surface-hover`, `.btn`, `.btn-outline`, `.btn-crane`, `.tile`) for its hover
light and for the nudge a `.btn` or `.tile` makes toward the pointer (a
`translate` of at most 6px by 4px and 3px by 3px, which moves the painted box and
no layout). Nothing is made on a coarse pointer, under reduced motion or
while `motion-paused` is on, and everything it wrote is removed if one of those
starts to hold. The ring and the light are `position: fixed`, take no clicks and
move by `transform` only; they are added to `<body>` by script, not rendered by
React. **The light is held to the same 4.5:1.** In light it only lightens the
ground (white at 0.16). In dark the design's lime at 0.08 over the thickest
smoke measured 4.04:1, so it is drawn with `mix-blend-mode: lighten` in the
colour the design's light makes of the bare ground (rgb(27, 31, 6)): it lifts
a dim ground as the design's does and cannot brighten a pixel that is already
brighter, so the densest smoke is the same pixel as without it (4.64:1 and 4.64:1,
"the pointer light keeps the muted text at 4.5:1"). Separately, the smoke itself
reacts to the pointer (`MAXA` is 0.18 where it has been marked, above), and a
stirred smoke in light reads 4.4 to 4.5:1; that is the smoke's, with or without
the light (see the Session log).

**What it costs, and what was done about it.** Headless Chromium here runs WebGL
on SwiftShader (a CPU renderer), so it can show that the smoke works and stops
and cannot show what a phone's GPU does; the figures below overstate the GPU
part. The first build cost about 3.2 to 6.5 s of long tasks in ten idle seconds
at 4x CPU throttle against 0.37 s without it. Now the solver is not made until
`load` and an idle callback (so its set-up never competes with the first paint),
the warm-up is 12 steps taken three to a frame, the dye is 352 wide instead of
704 (the flow is solved on the 176-wide velocity grid, so the motion is the
same), the pressure solve is 10 steps instead of 16, and the loop draws at most
every 31 ms. Ten idle seconds after `load` now measure 0.6 to 0.8 s in five
long tasks, all in the first two seconds, and none after that; with the smoke
off 0.36 to 0.40 s. The pause switch, reduced motion and Save-Data all take it to
the lower figure. Anything that animates a layer per frame is paid for the same
way, so the old rules still hold for everything else on the page: animate
`transform` and `opacity` only, count masked layers rather than animations, and
measure idle cost (`npm run audit`) before assuming a change is free.

---

## Layout of the code

Three folders at the repo root, `site-design-version-D/`, `Moses-Peter-Brand-Kit/` and `brand-kit-skill/`, are local design inputs for the MP-6 redesign. They are untracked (listed in `.git/info/exclude`, not `.gitignore`) and kept out of lint, typecheck and Tailwind's class scan so that none of them can fail a gate or grow the CSS.

```
app/
  page.tsx              the one-page portfolio
  layout.tsx            metadata, theme script, pattern and smoke, no-JS fallback
  opengraph-image.tsx   the generated social card (also twitter-image.tsx)
  favicon.ico, icon.svg, apple-icon.png
                        the site icons, from the brand kit; Next links them
  blog/                 index, pagination, tag pages (wide, in layout.tsx's plain
                        <main>), post pages (the paper sheet is in [slug]/page.tsx), RSS
  projects/             the list (page.tsx) and the per-project pages ([slug]/)
  api/revalidate/       Sanity webhook receiver
  api/draft/            draft-mode on and off
  studio/               Sanity Studio, noindexed
components/
  brand/                the logo component (MosesPeterLogo.tsx, from the brand kit) and
                        markPath.ts, the mark's outline, which the share card also draws
  og/                   the social card (lime, ink, crane, with the brand mark) and its
                        two font binaries
  blog/                 PostList.tsx (the index body), PostCard.tsx (one card), portable
                        text, table of contents
  ProjectCard.tsx       one card on /projects
  background/           the smoke: a WebGL2 fluid on one fixed canvas (Smoke.tsx), and its
                        mount (SmokeMount.tsx), which also draws the pattern layer
  motion/               the shared scroll-reveal contract, reduced-motion config
  theme/                theme script (theme and paused motion) and toggle
  Hero.tsx, ToolBand.tsx
                        the first screen: the hero (server) and the tool band under it
  About.tsx             the About section: the portrait card, the headline, the credentials
  Skills.tsx, skills/   the Skills section: the grouped list (groupSkills.ts) and the isometric
                        stack (SkillStack.tsx)
  Projects.tsx          the Projects section: the 3D carousel over the snap rail (D17)
  Experience.tsx, experience/
                        the Experience section: job rows, industry cards and the climb
                        (Climb.tsx, climbCss.ts, placeLine.ts, IndustryIcon.tsx)
  ContactMe.tsx         the Contact section: the photograph, the form, the details from Sanity
  hero/                 TypedLine.tsx (the typed role line, the one client part of the
                        hero) and HeroStats.tsx (the rolling-digit strip)
  site/                 SiteHeader.tsx and HeaderBar.tsx (the one header), MotionSwitch.tsx, Pointer.tsx
                        (the ring, the light and the parallax), links.ts (every
                        internal href), contact.ts (WhatsApp from Sanity), copy.ts (the
                        design's section standfirsts, the section numbers and the
                        /projects and /blog pages' words and counts)
  ui/                   the section shell, SiteFooter.tsx (the one footer), the icon set
sanity/
  schemaTypes/          post, tag, pageInfo, experience, project, skill, social
  lib/FetchData/        every published-content query, tagged for revalidation
scripts/
  check-contrast.mjs    the WCAG gate
  audit.mjs             records e2e/baseline/<label>.json: axe, Lighthouse, idle cost
  audit-gate.mjs        the dependency gate (npm run audit:gate)
  e2e-serve.mjs         builds and serves the two fixture sites for the e2e suite
migrations/
  project-slugs/        backfills slug on projects that predate the field
plans/
  implementation.md     round one: SEO, tokens, ink plate, reskin, the blog
  implementation-2.md   round two: motion, the blog on /, responsive, background
  implementation-3.md   round three: angled panels, project pages, card shapes
  implementation-4.md   round four: a way into the blog, straight sections, a field that breathes
  implementation-5.md   round five: one beat, saltire crosses, sections that hold, the experience grid
  mp-fix-deps-advisories.md
                        the runtime dependency advisories, fixed so audit:gate exits 0
  mp-6-redesign-version-d.md
                        the version D rebuild (lime signal, smoke, short wide sections)
  mp-6-redesign-version-d.v1.md
                        its first version, kept as reviewed
```

The plans are the real design record. If you are wondering why something is
the way it is, the answer is almost certainly in a **Deviations** section (rounds
one to five have one each) or, for the version D plan, in its Session log; between
them they record every place the built thing differs from the plan and why. The **Hand-off** sections list what still needs doing
outside the repository, including Search Console verification, the webhook
above, and a check of the background on a real phone.
