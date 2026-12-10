# An Agent and the Very Important Passport

An interactive, story-driven explainer that uses an analogy to teach how
**SPIFFE/SPIRE**, an **IdP such as Keycloak**, and an **MCP server (or its gateway)**
work together to control access from an **AI agent** to **MCP servers** — where the
agent acts **on behalf of a human user**.

> The one distinction to remember:
> **SPIFFE/SPIRE** = *which software* is making this request · **Keycloak** = *which
> user* it acts for and *what authority* was granted · **MCP server/gateway** = *may
> this agent perform this action for that user?*

See [`PROJECT_CONTEXT.md`](./PROJECT_CONTEXT.md) for the full analogy, the
architecture mapping, and the design intent behind the piece.

## Structure

This is intentionally a **single self-contained file**: everything — markup, CSS, the
canvas animation, the guide content, and the narration audio (embedded as a base64
`data:` URI) — lives in [`index.html`](./index.html). The "Download this guide as one
HTML file" link in the page depends on that; keep it self-contained.

| What | Where |
|---|---|
| Markup + CSS | `<head>`/`<body>` and the `<style>` block in `index.html` |
| Guide content (chapters, beats, takeaways) | `<script id="guide-content" type="application/json">` block |
| Canvas animation + app logic | the two inline `<script>` blocks |
| Narration audio | base64 `data:audio/mpeg` URI (~2 MB — this is 97% of the file) |

## Preview locally

```sh
# simplest — open the file directly (it is fully self-contained)
open index.html

# or serve over HTTP (needed to test the download link / audio fetch behavior)
python3 -m http.server 8777
# then visit http://localhost:8777/index.html
```

## Editing safely

Because the inline code is minified, a small slip (a dropped quote, an unbalanced
bracket) can silently break the whole page — the animation canvas goes black and the
caption text stops rendering, with no visible error. **After any edit to
`index.html`, run the validator:**

```sh
node scripts/validate.mjs
```

It parses every inline `<script>` for syntax errors, validates the guide-content
JSON, and checks for banned leftover terms. It runs automatically in CI on every push
and pull request (see `.github/workflows/validate.yml`).
