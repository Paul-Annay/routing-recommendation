# Weather-aware truck routing

React + Django take-home assessment. The brief's priority is correctness and clarity over extra features.

- `backend/`: Django REST Framework API. Follow the `django-api` skill in `.claude/skills/`.
- `frontend/`: React, TypeScript, Vite, CSS Modules, Zustand, MapLibre 6. The UI spec is `frontend/design/DESIGN.md`; every colour, font, shadow and timing comes from `frontend/design/tokens/tokens.css`. Risk colours are for weather data only, teal only for actions and selection.

## Checks before every commit
- `backend/`: `uv run pytest`, `uv run ruff check .`, `uv run ruff format --check .`
- `frontend/`: `npm run lint`, `npm run build`, `npx vitest run`

## Rules
- One piece of logic per commit. Setup and scaffolding get their own commits.
- Record every assumption about the brief in `README.md`.
- No secrets in the repo. Keys come from `.env`, which is ignored.
- Keep frontend logic out of components: calculations go in plain, tested functions.
- Slider movement must not trigger network requests or full React re-renders.
