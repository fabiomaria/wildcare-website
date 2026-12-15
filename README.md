# Wild Care Website

Production website and CMS for [wildcare.space](https://wildcare.space), built with Eleventy and edited through Sveltia CMS. The `production` branch is the live source of truth.

## Stack

- Node.js 24 and Eleventy 3 with Nunjucks templates in `site/`
- YAML and Markdown content in `content/`
- Self-hosted Sveltia CMS 0.171.1 configured in `admin/config.yml`
- Client-side German/English switching through `js/i18n.js`
- GitHub Pages deployment from the `production` branch
- Separate Cloudflare Workers for CMS authentication, contact messages, and email signup

## Current Status

- Schema v2 is active across fixed pages, workshops, events, venues, Journal records, legal records, and site settings.
- Workshops and dated events move into the archive automatically after their final session in `Europe/Vienna`.
- Calendar output includes per-event `.ics` files, the `/wildcare.ics` subscription feed, and Event JSON-LD.
- GitHub OAuth for the live CMS is provided by the deployed `worker-auth/` Worker.
- Production validates the schema and SEO, builds `_site/`, and deploys through GitHub Pages on every push and once daily.

## Local Development

The local checkout is `~/Projects/wild-care-website`. Keep it out of Google Drive: sync breaks `node_modules` and stalls git.

```bash
npm ci
npm run dev
```

Use Node.js 24, matching the deployment workflow.

The local site currently uses port `8081` by default. If that port is occupied, Eleventy selects another port and prints it in the terminal.

- Website: `http://localhost:8081/`
- CMS: `http://localhost:8081/admin/`

In Chrome or Edge, choose **Work with Local Repository** in the CMS and select this repository root. This mode edits the working tree directly.

## Content Architecture

`content/pages/*.yaml` stores fixed-layout page content. `content/journal/records/*.yaml` stores complete Journal articles, `content/workshops/*.yaml` stores workshops, `content/events/*.yaml` stores standalone events, and `content/venues/*.yaml` stores shared venue data. Legal metadata lives in `content/legal/records/`, with Markdown bodies in `content/legal/bodies/` when present. Journal articles, workshops, and fixed pages use Sveltia's single-file DE/EN locale structure, so shared metadata and localized content are edited together.

Workshop data has four central concepts:

- `title`: canonical title used by programme cards, breadcrumbs, hero fallback, and SEO fallback
- `registration_url` and `registration`: one registration destination and localized action copy
- `facts`: canonical date, time, location, price, duration, format, and detailed schedule
- `description`: the core article text, rendered beside the facts card

Hero headings and SEO titles are optional overrides. Decorative badges and eyebrow labels are optional. Facilitators can have adjacent optional quotes, and secondary sections such as research cards, image bands, and FAQ are optional.

The Programme page is also CMS-managed. Keep index-matched German and English lists in the same order and at the same length.

### CMS bilingual editing

The `Pages` collection uses Sveltia's native `single_file` i18n mode. Each page file explicitly enables both `de` and `en`, keeps German as the default locale, and sets `initial_locales: all`. Existing bilingual YAML therefore opens as two editor panes without requiring editors to enable English from the menu.

Workshops use two primary-language collections over the same source folder. `workshops_de` defaults to German and offers English as an optional translation; `workshops_en` does the reverse. Their `initial_locales: default` setting is intentional: editors enable the secondary locale from Sveltia's locale menu only when that workshop is bilingual.

Journal publishing uses the same model. `journal_de` and `journal_en` each create a single article record containing the title, one reusable summary, full Markdown body, images, CTA, and SEO fields. The URL is derived from one stable slug, publication dates break ties alphabetically, and new articles begin as drafts. Enabling a secondary locale keeps its complete translation in the same entry.

Workshops and events use the same simplified publishing controls: editors enter one URL slug, while the build derives `/<slug>` for workshops and `/events/<slug>` for events. Legal-page routes are derived in the same way. There is no manual sort-order field; records with the same date are ordered alphabetically by slug. Fixed-layout pages retain their established routes as hidden implementation data because editors cannot create or rename those pages.

For the pinned Sveltia CMS version, declaring `i18n: true` only on a parent object is not sufficient for nested fields: the secondary-language object can appear expanded but empty. Every localized nested object, list, and leaf field in `admin/config.yml` must therefore declare `i18n: true` explicitly. Locale-neutral controls, URLs, schedules, and shared media use `i18n: false` and are intentionally editable only in the primary/default pane. Lists whose item identity and order must stay synchronized use `i18n: duplicate`, with translated child fields still marked `i18n: true`.

`npm run schema:cms` enforces the page locale configuration and rejects localized descendants in pages or workshops that rely on implicit inheritance.

## Schema Migration

The site uses schema v2 content records. Shared metadata is normalized into a language-neutral `global` block and localized copy into `locales`, while page URLs remain stable. Sveltia's native single-file i18n records may store locale blocks such as `de:` and `en:` at the top level; the build normalizes that CMS representation into the same schema-v2 envelope before validation and rendering. Journal articles keep localized Markdown bodies inside each canonical record; legal pages use canonical records plus optional body files under `content/legal/`.

The migration is reversible by design: `npm run schema:check` validates the registry, CMS contract, content, parity, and downgrade fixtures, and `npm run build` verifies the rendered site before deployment.

### Calendar and event publishing

Calendar-aware workshops, events, and recurring classes use the structured `global.schedule` block. Calendar definitions live in `lib/calendar/` and are loaded by Eleventy from `content/workshops/`, `content/events/`, and scheduled fixed pages such as `content/pages/montagskurs.yaml`.

Dated workshops and events automatically leave current listings and enter `/archive` as soon as their final scheduled session has ended in `Europe/Vienna`. Draft and unlisted records remain hidden. The GitHub Pages workflow rebuilds the production branch daily so this transition happens even when nobody edits the CMS.

Each published dated record can produce:

- an Event JSON-LD block with structured date, venue, status, and registration data;
- a per-event iCalendar feed at `/calendar/<id>.ics`;
- the subscribable master feed at `/wildcare.ics`;
- a human-readable leaf page for events and featured Montagskurs dates;
- inclusion in the generated `/sitemap.xml` when it has an HTML page.

The Programme page slider shows one card per upcoming session (`lib/calendar/session-list.js`) from the same records as `/wildcare.ics`. Cancelled, draft and unlisted dates are left out; postponed ones are marked. Its buttons subscribe to `/wildcare.ics` through `webcal://` or Google Calendar. The homepage slider still shows one card per offer, up to six.

Calendar files carry the `Europe/Vienna` timezone. `LAST-MODIFIED` and `SEQUENCE` come from the newest git commit of the record or its venue files (`lib/calendar/last-changed.js`), so the deployment checks out the full history. Without git history, the record's `updated_at` is used.

Validation rejects a session that does not end after it starts or that lasts more than 16 hours. The deployment then stops and the live site stays unchanged until the date is corrected.

Featured occurrence pages use human-readable dates in their title, description, heading, and `<time>` elements. Their JSON-LD uses the leaf-page URL and event name, while the machine-readable `startDate` and `endDate` remain floating local times.

Leaf pages are written one directory deep (`events/<id>.html`, `montagskurs/<date>.html`, `journal/<slug>.html`), so any nested template **must set `{%- set pathPrefix = "../" -%}` before including `partials/nav.njk`**. The shared nav and footer emit root-page-relative links (`index`, `team`, …) via the `navigationUrl` filter; without the prefix they resolve against the subdirectory and produce broken URLs like `/events/index`. Root-level templates (`index.njk`, `team.njk`, …) leave `pathPrefix` unset. This is unrelated to the `www` → apex redirect — it affects every nested page regardless of the domain used to reach it.

Preview calendar changes locally with `npm run dev`, then check `/montagskurs/<date>`, `/events/<id>`, `/wildcare.ics`, and `/sitemap.xml`. The deployment workflow runs `npm run schema:check` and `npm run build` before publishing.

### CMS event archive views

Events and both Workshop collections open with an Upcoming filter. Select Past events in the filter menu to edit older records. The build generates these views from each record’s final session end in Europe/Vienna; the existing daily Pages job refreshes them. Records are preserved in place, including drafts and calendar history. Undated and ongoing recurring records remain in Upcoming.

Structured session lists, including Montagskurs, have Upcoming and Past events controls. Finished sessions are hidden by default without removing them from the saved list. Session visibility refreshes while the CMS is open. Scheduled times use half-hour steps (:00 or :30).

`admin/config.yml` remains the source configuration; `scripts/cms-event-views.js` generates the deployed `_site/admin/config.yml` after Eleventy finishes. It also applies an exact-match compatibility fix to the deployed Sveltia bundle so obsolete remembered filters reset to Upcoming after an archive refresh. The pinned source bundle is unchanged. `admin/event-lists.js` depends on the pinned CMS list markup; recheck its selectors when upgrading Sveltia.

#### Recent scheduling decisions

- Montagskurs keeps a weekly recurrence with a default teacher; individual
  Mondays use one unified override list for guest teachers, notes, and breaks.
- Sveltia uses native date, time, and datetime-local inputs for structured
  scheduling fields while preserving the existing storage formats.
- Calendar values saved by Sveltia may be plain YAML scalars such as
  `2026-09-07`. Content is read with the YAML 1.2 Core Schema so these remain
  strings; editors do not need to add quotes manually.

## Editing Guide

See [EDITING.md](EDITING.md) for the non-technical editor workflow. CMS field labels are English and include examples describing where each value appears.

## Verification

Before committing:

```bash
npm run schema:check
npm run test:calendar
npm run build
node --check worker/src/index.js
node --check worker-kontakt/src/index.js
node --check worker-auth/src/index.js
git diff --check
```

For rendering changes, review at least the homepage, Programme, a workshop detail page, About Us, and Contact at desktop and mobile widths.

CSS is sacrosanct: do not edit `css/styles.css` or add new CSS; reuse the existing component classes in templates.

## Forms and Workers

- `worker/`: homepage email signup to Notion. Stores the submitted first name in Notion's `Name` field and retains email fallback compatibility for older clients.
- `worker-kontakt/`: contact form to Notion.
- `worker-auth/`: deployed GitHub OAuth provider for Sveltia CMS.

Never commit Worker secrets. They are managed through Wrangler.

## Deployment

Pushing the `production` branch triggers `.github/workflows/deploy.yml`, which runs on Node.js 24, installs with `npm ci`, validates the schema, builds `_site/`, and deploys it to GitHub Pages. A scheduled run at 05:25 UTC rebuilds the site daily so date-driven lifecycle changes publish without a content commit.

Because the CMS also commits directly to `production`, fetch and rebase onto the latest remote branch before pushing local changes (for example, `git fetch origin production && git rebase origin/production`).

Generated pages append a content hash to `css/styles.css`. This prevents GitHub Pages and Cloudflare from combining newly deployed HTML with an older cached stylesheet; keep stylesheet references tied to the global `assetVersion` value in `eleventy.config.js`.

Workers are deployed separately from their respective directories:

```bash
cd worker
npm run deploy

cd ../worker-kontakt
npm run deploy

cd ../worker-auth
npm run deploy
```

## Documentation for current work

- [Agent rules](CLAUDE.md): branch, storage, implementation boundaries and verification.
- [Brand guide](brand.html): colours, typography, components and tone. Consult it before any new design.
- [Editing guide](EDITING.md): current CMS collections and editing workflow.
- [Translation conventions](TRANSLATION.md): browser language switching.
- [Generated schema reference](docs/generated/content-schema-v2.md): field reference, regenerated by tooling.
- [CMS authentication](worker-auth/README.md): OAuth Worker operations.

## Document storage — updated 2026-12-11

All website developer documentation, legal Markdown bodies (`content/legal/bodies/`), generated schema references (`docs/generated/`), and migration fixtures live directly in this repository as regular files (not in the Obsidian vault and not via symlinks). Reconcile remote Sveltia CMS commits (`git fetch origin production && git rebase origin/production`) before publishing local changes.
