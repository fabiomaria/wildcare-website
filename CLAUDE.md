# Wild Care website — current agent rules

Read [README.md](README.md) first. This guide was reconciled with the local production checkout on 2026-11-04. Historical plans and execution reports were removed at Fabio’s request.

## Locations and branch

- The local checkout is `~/Projects/wild-care-website`, outside Google Drive (moved on 2026-12-15 because Drive sync broke `node_modules` and stalled git). Project-level instructions, design files and automation docs stay in the Wild Care folder in Google Drive, `Privat/01_projects/wild-care/` (start with its `AGENTS.md`).
- Website Markdown (`README.md`, `CLAUDE.md`, `EDITING.md`, `TRANSLATION.md`, `worker-auth/README.md`, `content/legal/bodies/`, `docs/generated/`, `migration/`) lives directly in this repository as regular files alongside code, YAML, and assets.
- Before editing, verify `git branch --show-current` is `production` and inspect `git status --short`. Preserve unrelated edits and staged changes.
- `main` is a separate rewrite. Do not base production work on it. `legacy-html-backup` is historical.
- Never publish or push without explicit authorization. Reconcile remote Sveltia CMS commits on `production` before pushing.
- Read applicable root workspace instructions. Vault permission does not authorize unrelated edits.

## Design: consult the brand guide first

Before designing or restyling anything visible, read the brand guide and reuse what it already defines. Do not invent new components, colours, spacing or tone.

1. [`brand.html`](brand.html) (live at `/brand`): colours and their roles, typography, principles, tone of voice, buttons (`btn-primary`, `btn-secondary`, `btn-ghost`), the three card types (Standard, Sand, Akzent) and the 8px spacing grid.
2. `css/styles.css`: find the existing class before writing markup, and check how other pages use it.
3. `04-kommunikation/CLAUDE.md` in the Wild Care Drive folder: rules for SVG and social media assets.

Example: the calendar box on the Programme page is the guide's "Karte Akzent" with a primary and a secondary button (`site/_includes/partials/upcoming-slider.njk`).

## Implementation rules

- Eleventy templates live in `site/`, content in `content/`, CMS configuration in `admin/config.yml`, calendar code in `lib/calendar/`.
- Put CMS-managed copy in content records, not templates. Use the schema registry and generated schema reference for field contracts; do not reconstruct schemas from archived plans.
- Workshops and Journal each have German-primary and English-primary CMS collections over a shared records folder. They use single-file i18n; secondary locales are optional. Preserve explicitly declared nested i18n settings and shared fields.
- Parse YAML with the existing Core Schema behavior so dates remain strings. Keep paired translated lists aligned in identity and order.
- Browser translations use `data-de` / `data-en`; see TRANSLATION.md. Do not introduce arbitrary HTML through translated attributes. Legal pages remain German.
- Nested pages must set `pathPrefix = "../"` before shared navigation. Reuse `assetVersion` for stylesheet cache busting.
- Do not edit `css/styles.css`, add CSS files or inline styles without a task explicitly overriding the existing design constraint. Reuse existing classes; `.btn-ghost` also needs `.btn`.
- Keep `worker/` (signup), `worker-kontakt/` (contact) and `worker-auth/` (CMS OAuth) separate. Change only the backend assigned by the task. Preserve current Notion mappings in code; credentials remain outside source files.
- `/calendar/montagskurs.ics` is read hourly by the invitation drafts automation. Do not rename or remove it without updating that automation.
- The homepage and Programme upcoming slider is already wired into templates and Eleventy data. Do not restart implementation work that is already present.

## Verification and handoff

For relevant implementation changes, run `npm run schema:check`, `npm run test:calendar`, and `npm run build`. Check changed Worker JavaScript with `node --check`. Review rendered desktop/mobile pages for visual changes. Use `git diff --check`; commit only explicit paths if committing is authorized.

For documentation-only changes, verify links and any affected generated-document checks. Do not claim browser, remote deployment or phone-sync checks that were not performed.

The production deployment workflow runs on Node.js 24 and builds on pushes plus a daily 05:25 UTC schedule. Remote CMS saves can create production commits. Reconcile remote changes before an authorized publish; local vault edits alone do not publish.
