# Emara AI website and investor deck

Static marketing site for Emara AI (industrial AI for coatings and paint manufacturing) plus the investor deck it links to. There is no build step, no framework, and no dependencies. The site is deployed as a Cloudflare Worker with static assets, configured in `wrangler.jsonc`.

## Files

Published (everything in `public/` is uploaded and served):

| File | Purpose |
| --- | --- |
| `public/index.html` | Landing page: hero, platform preview, architecture, product screenshots, demo request form, deck share link |
| `public/pitch-deck.html` | Investor deck, 12 sections, prints to PDF from the browser |
| `public/app.js` | Page behaviour: reveal animation, deck link, contact form mailto draft |
| `public/_headers` | Response headers (CSP and the other security headers) and the `text/plain` rule for `.md` files |
| `public/architecture.svg` | System architecture diagram |
| `public/product-chat.svg` | Product visual: AI chat |
| `public/product-formulation.svg` | Product visual: formulation studio |
| `public/product-qc.svg` | Product visual: QC analytics |

Kept in the repository but never published:

- `wrangler.jsonc` - Worker and asset configuration
- `README.md` - this file
- `deck-narration-60s.md` - voiceover script timed to the 12 deck sections
- `internal/demo-script.md` - original demo narrative, preserved for reference; not published and not linked from the site
- `.github/workflows/pr-review.yml` - pull request review bot
- `.gitignore`, `.dev.vars*`, `.env*` - local configuration and secrets

Because the asset directory is `./public`, nothing outside it is uploaded. Repository files such as `.github/workflows/pr-review.yml`, `README.md`, `wrangler.jsonc` and any local `.dev.vars` are not served, whatever their name.

## Deploy

```bash
npx wrangler deploy
```

That reads `wrangler.jsonc`, uploads `public/` and publishes it on the `emarallc` Worker. Log in first with `npx wrangler login`, or set `CLOUDFLARE_API_TOKEN` for CI. Cloudflare Pages is no longer used: the repository deploys as a Worker.

Local preview:

```bash
npx wrangler dev
# or, without wrangler
python3 -m http.server 8080 --directory public
```

`python3 -m http.server` does not apply `_headers`, so the CSP and the `.md` content type only appear under `wrangler dev` or on the live site.

After a deploy, confirm the repository root is no longer published:

```bash
for p in /.github/workflows/pr-review.yml /README.md /wrangler.jsonc /demo-script.md; do
  echo "$p -> $(curl -s -o /dev/null -w '%{http_code}' "https://emarallc.us$p")"
done
```

All four must return `404`. `/demo-script.md` used to return `200` when it was served from `public/` as `text/plain`; it now lives under `internal/` and is no longer published.

## Content rules

- Numbers on the site and in the deck are **pilot targets**, labelled as such ("Pilot target", "07 Target Outcomes"). They are not measured customer results. If real pilot data arrives, replace the targets and change the labels.
- No claims that cannot be verified from the repository, the deck, or a customer reference.

## Export the deck to PDF

1. Open `pitch-deck.html` in Chrome or Edge.
2. Press `Ctrl+P` (or `Cmd+P`).
3. Destination: **Save as PDF**.
4. Enable **Background graphics** (the print stylesheet asks for exact colours, but the checkbox still matters in some builds).
5. Paper size: A4 or Letter. Margins: Default.
6. Save as `emara-investor-deck.pdf`.

Each slide is one page. The print block sets `break-after: page`, `min-height: auto` and `box-shadow: none`, so long slides no longer spill onto a blank second page.

## Contact form

`public/index.html` has no backend. The form builds a `mailto:` draft to `info@emarallc.us` through `encodeURIComponent`, caps the free-text answer at 800 characters, and shortens the message if the URL would exceed what mail clients accept. When the draft does not open, the page shows the address and a "Copy request text" button.

## PR review bot

`.github/workflows/pr-review.yml` runs on pull requests to `main` or `master`:

- **Node checks** (only when `package.json` exists): install, build, lint, test. Lint and test are skipped when the repo has no ESLint config or no tests, and fail the job when they run and fail.
- **Python checks** (only when `requirements.txt`, `pyproject.toml` or `setup.py` exists): install and pytest.
- **Constitution checks**: no `console.log`/`console.debug`/`console.info` calls in added JS/TS, no `print()` in added Python outside test paths, no `dangerouslySetInnerHTML`, no hardcoded secrets.
- **AI review**: an optional second opinion, posted as an advisory comment. It is not a merge gate.

The bot needs `AI_API_KEY` as a repository secret to run the AI job, and `AI_BASE_URL` / `AI_MODEL` as repository variables to point it at a different provider.

## Deck narration

`deck-narration-60s.md` is timed against the current 12-section deck (cover plus 01-11). Re-time it whenever a slide is added, removed or reordered.
