# Field Atlas design handoff

Put this folder in your repo, for example `frontend/design/` or `docs/design/`, and point your coding session at it.

| File | What it is |
|---|---|
| `DESIGN.md` | The full spec: layout, style, colour and lighting, type and content, components with priorities, motion, MapLibre notes, accessibility, build order |
| `tokens/tokens.css` | CSS variables. Import once at the app root. This is the source of truth |
| `tokens/tokens.ts` | The same values for TypeScript: MapLibre paint expressions, light, motion timings |
| `tokens/tailwind.preset.cjs` | Tailwind preset that maps the tokens to class names (`bg-paper`, `text-ink-2`, `bg-risk-severe`, `shadow-lg`, `duration-fast`, `ease-out`…) |
| `prototype/index.html` | Interactive prototype. Open it in a browser. Hover routes, drag the playhead, click a route, press Space, press R to replay the results animation |

Live design canvas: https://claude.ai/code/artifact/990f496f-c4ed-47a5-aa6c-6d3502391405

## Prompt for your coding session

> Read `design/DESIGN.md` and treat it as the UI spec. Open `design/prototype/index.html` to see the intended motion and the hover-sync behaviour. It's a reference, not code to copy. Use `design/tokens/tokens.css` (and the Tailwind preset if we use Tailwind) for every colour, font, shadow and timing. Don't introduce new colours: risk colours are only for weather data, and teal is only for actions and selection. Rebuild the frontend following Section 9 (build order), one step at a time. Keep the existing API calls and wire the UI to the fields in the "Data mapping" table. After each step, run the app and check it against the prototype.
