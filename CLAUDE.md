# Working in this repo

This repo is a **single self-contained HTML artifact**: an interactive explainer about
agent identity and access (SPIFFE/SPIRE + Keycloak + MCP). For *why* it exists and the
full analogy, read [`PROJECT_CONTEXT.md`](./PROJECT_CONTEXT.md). For structure and how
to preview, read [`README.md`](./README.md).

## Repo map

- `index.html` — **everything**: markup, CSS, canvas animation, guide content, and the
  narration audio embedded as a base64 `data:` URI (~2 MB, ~97% of the file). The code
  is minified.
  - Guide content lives in the `<script id="guide-content" type="application/json">` block.
  - Logic lives in the two non-JSON inline `<script>` blocks.
- `scripts/validate.mjs` — syntax/JSON validator (see below).
- `.github/workflows/validate.yml` — runs the validator in CI on push + PR.
- `PROJECT_CONTEXT.md`, `README.md` — docs.

## Constraints

- **Keep it a single self-contained file.** Do not split out JS/CSS/audio or add a
  build step — the "Download this guide as one HTML file" feature depends on it. (This
  was a deliberate, confirmed decision.)
- **Do not reintroduce the name "Hermes."** The agent is referred to generically as
  "the agent" / "an agent" (pronoun "it"); the title is "An Agent and the Very
  Important Passport." The validator fails on any `hermes` match.
- Use they/them (or "it" for the software agent) — don't infer gender. Philip is an
  existing example persona in the source; leave his wording as-is.

## Editing rule — ALWAYS validate after touching index.html

The inline code is minified, so a dropped quote or unbalanced bracket **silently
blanks the page** (black canvas, empty captions) with no browser error. After any edit
to `index.html`:

```sh
node scripts/validate.mjs
```

This parses every inline `<script>`, validates the guide-content JSON, and checks for
banned terms. When making bulk text changes, prefer a scripted, count-asserted
replacement over many hand edits, then run the validator — that is how the de-brand was
done safely.

A `/tmp/index.html.bak`-style backup before large edits is cheap insurance.
