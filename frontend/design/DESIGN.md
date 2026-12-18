# Field Atlas — design system for the weather-aware truck routing app

This is the build spec for the UI. It records every design decision, the reason behind it, and how to implement it in React + MapLibre GL.

- **Live canvas (visual reference):** https://claude.ai/code/artifact/990f496f-c4ed-47a5-aa6c-6d3502391405
- **Interactive prototype:** `prototype/index.html`. Open it in a browser. It's vanilla JS, so read it for motion timings and the hover-sync logic.
- **Tokens:** `tokens/tokens.css` (source of truth), `tokens/tokens.ts`, `tokens/tailwind.preset.cjs`

> North star: a calm, precise paper-and-ink planning tool where **weather risk is the only loud thing on screen**, with one memorable idea: 3D weather blocks rising along the corridor as you scrub time.

---

## 1. Layout and structure: the timeline editor

```
┌──────────────────────────────────────────────────────────────────────┐
│ Field Atlas  Haul [42,000 lb] from [Denver] to [SLC], leaving [Sat 6 AM]   [10|25|50 mi] [Plan trip] │ 64px top bar
├───────────────┬──────────────────────────────────────────────────────┤
│ VERDICT       │  MAP STAGE (MapLibre, fills remaining space)          │
│ column 380px  │  layer switch (top centre) · controls (top right)     │
│ 3 states:     │  legend (bottom right) · tooltips                     │
│ plan/compare/ │                                                       │
│ route detail  │                                                       │
├───────────────┴──────────────────────────────────────────────────────┤
│ TIMELINE DOCK: transport · FORECAST ruler 0–48 h (overview) ·         │
│ THIS TRIP strips, one per route (detail) · shared playhead            │
└──────────────────────────────────────────────────────────────────────┘
```

- CSS grid: `grid-template-rows: 64px 1fr auto` and, in the middle row, `grid-template-columns: 380px 1fr`. The map must fill the full height of its cell (MapLibre needs an explicit height).
- **The dock uses overview + detail.** The ruler spans the full 48 h forecast. The strips below show only the trip window (≈ max route hours, rounded up), so they stay readable. The playhead is shared. Inside the trip window it also runs down through the strips. Outside it, only the heatmap/blocks change.
- **The verdict column has 3 states:**
  1. **Plan:** before the first search.
  2. **Compare:** the verdict, the ranking ladder and 3 route rows.
  3. **Route detail:** a checkpoint list for one route.

  Moving forward slides content in from the right; going back slides it in from the left.
- **Below 1024px wide:** the column becomes a bottom sheet over the map, and the dock sits above it. Strips keep at least 280px of width; the dock scrolls horizontally below that.
- When fitting the map to routes, pad for the column and dock so routes are never hidden: `fitBounds(bounds, { padding: { left: 24, right: 64, top: 72, bottom: 24 } })` (the column and dock are outside the map cell, so only the floating controls need padding).

## 2. Visual style: Field Atlas

- **Base:** a printed road atlas or USGS sheet. Warm paper surfaces, ink hairlines, 1px rules between regions instead of card shadows everywhere.
- **Accents from highway signage:** routes are named with **Interstate / US / State shields**, drawn in ink only (never in risk colours). Shapes are in the prototype's `shieldSVG()`.
- **Data drawn with instrument precision:** tabular numbers, mile tick marks, ink outlines on risk fills.
- **3D weather blocks:** the corridor forecast grid is drawn as MapLibre `fill-extrusion` cells. Height and colour show the risk level; Low cells are not drawn.
- **2–3 game touches, never more:**
  1. The "ROUTE CLEARED" stamp on the winner.
  2. The playhead tag switches to "NO TRAVEL AHEAD".
  3. Truck markers that drive along the routes, with headlights at night.
- **Avoid:** gradients (except the heatmap), glows, glassmorphism, emoji, radii above 4px, default MUI/shadcn styling.

## 3. Colour and lighting

Only risk may be warm and saturated. Teal means "you can act on this or it's selected". Everything else is paper and ink.

| Token | Hex | Use |
|---|---|---|
| paper | `#F3EFE6` | page ground, basemap land |
| panel | `#FBF9F4` | column, dock, popovers |
| panel-sunk | `#EEE9DD` | selected/decisive rows |
| ink / ink-2 / ink-3 | `#1B2320` / `#47504C` / `#626A66` | text: 14.0 / 7.3 / 4.9 :1 on paper (all pass AA) |
| rule | `#D6CFC2` | dividers |
| water / road | `#D3DDDF` / `#E3DCCE` | basemap |
| accent (Atlas teal) | `#0F4C5C` | buttons, selection, playhead, focus ring. White on it is 9.5:1 |

**Risk scale.** Lightness falls with every step. The scale was checked in grayscale and under protan, deutan and tritan colour-blindness simulations.

| Level | Fill | Text on it | API key |
|---|---|---|---|
| Low | `#A8D5BC` | ink | `low` |
| Moderate | `#E8B23F` | ink | `moderate` |
| High | `#D9692B` | ink | `high` |
| Severe | `#A82B2B` | white | `severe` |
| No Travel | `#3B1736` | white | `no_travel` |

Rules:
- Risk fills always have a 1px ink outline (Low and Moderate are pale on paper).
- The selected route on the map is drawn as risk-coloured segments 6px wide over a 9px ink casing. The other routes are 2px dashed ink at 45% opacity.
- The 3D block faces are lit from the northwest. The top is mixed toward warm white `#FFF4DD`, the west face is the true risk colour, and the east face is darker and cooler. Face colours are in `tokens.ts`.
- **Night:** while the playhead is between sunset and sunrise (compute from the origin's coordinates; e.g. with `suncalc`):
  - show a night band on the ruler and strips (`#1B2340` at 8–14%);
  - add a map overlay (`#1B2340` at 10%) that fades in over 400ms;
  - turn the trucks' headlights on.
- **Elevation:** shadows are tinted with ink, at four levels: flat (strips, rows), sm (buttons, chips, shields, playhead handle), md (column, dock, cards), lg (anything floating over the map).
- There is no dark mode in v1.

## 4. Typography and content

| Role | Font | Size and line height |
|---|---|---|
| Verdict headline | Overpass 700 | 28/34 (26/32 in the column) |
| Section title | Overpass 600 | 18/24 |
| Sentence form | Overpass 400, values 600 with a 2px teal underline | 17/24 |
| Body | Overpass 400 | 14/21 |
| Label / eyebrow | IBM Plex Mono 400, UPPERCASE, +0.08em letter spacing | 11/16 |
| Data | IBM Plex Mono 500 | 13–14 |
| Big stat | IBM Plex Mono 600 | 24/28 |
| Game stamp | Silkscreen | 11–14, **game moments only** |

- Load the fonts from Google Fonts: `Overpass:wght@400;500;600;700;800`, `IBM+Plex+Mono:wght@400;500;600`, `Silkscreen`.
- Set `font-variant-numeric: tabular-nums` globally. All numbers are in mono, with **units in ink-3** (`491 mi`).
- Use non-breaking hyphens in route codes inside headlines (`I‑70`, U+2011) so they never wrap mid-code.
- Text is never smaller than 11px.

**Voice:** a calm, experienced dispatcher. Numbers come first, and there are no exclamation marks.

- **Verdict headline:** "Take I‑70, CO‑9 and US‑40". The reason line underneath comes from the **first rule that separated the routes** (`recommendation.lost_on`):
  - `no_travel_miles`: "I‑25 / I‑80 is 4 min faster but crosses 25 mi of No Travel wind near Rawlins."
  - `severe_miles`: "Same No Travel miles, but 40 fewer Severe miles."
  - `average_risk`: "Same Severe and High miles; lower average risk (0.00 vs 0.07)."
  - `drive_time`: "Weather is equal on all three. This one is 13 minutes faster."
- **Checkpoint cause line:** built from `risk.causes` + `risk.raised_by_load`, e.g. "Wind 48 mph with 42,000 lb → No Travel · raised by load". A Low checkpoint says "Below every threshold."
- **Units:** mi, mph, in/hr, lb. Durations as `8 h 33 min`. Times as `Sat 2:32 PM MST`, always with the time zone.
- **Empty:** "Where's the load headed?"
- **Loading:** "Checking weather at 69 checkpoints… 41 done"
- **Weather error:** "Couldn't reach the weather service. Your routes are shown without risk."
- **No safe route:** "Every route crosses No Travel weather. Least exposure: {route}, {n} mi No Travel…"

## 5. Components

P = priority: **M** must (from the spec), **S** should, **N** nice-to-have (build last).

**A. Shell:** `TopBar` (M), `VerdictColumn` (M), `MapStage` (M), `TimelineDock` (M)

**B. Inputs (sentence form):**
- `SentenceForm` (M)
- `PlaceField`: inline value that opens a search-as-you-type list; keyboard ↑↓ Enter Esc (M)
- `DeparturePicker`: date + time + time-zone label; days past +48 h are disabled (M)
- `LoadField`: mono number plus a scale marked at **30k and 40k lb** (where the load rules change) (M)
- `SpacingControl`: 10/25/50 mi segmented control (M)
- `PlanButton` with a loading state (M)
- inline validation (S)

**C. Verdict and comparison:**
- `Verdict`: eyebrow, headline, reason line (M)
- `ClearedStamp`: only when the winner has 0 Severe and 0 No Travel miles (S)
- `RankingLadder`: rows No Travel mi → Severe mi → High mi → average risk → drive time × 3 routes. The rows that decided each loser are highlighted (panel-sunk + 3px teal inset) with a "Decided {route}" note (M)
- `RouteRow`: shields, BEST or a delta (`+13 min`), mi · time · arrival, a `MilesByLevelBar` with true-to-scale widths (M)

**D. Route detail:**
- `CheckpointList`: mile, ETA, wind/gust or rain/snow, risk chip, cause line (M)
- "Risky only" toggle (S)
- hover sync with the map marker and strip tick (M)

**E. Map:**
- paper/ink basemap style (M)
- route lines as above (M)
- checkpoint markers: 5px ring; hovered: 7px filled with the risk colour plus a one-shot pulse (M)
- origin (filled ink dot) and destination (ink ring) (M)
- highway shields along routes (S)
- 3D weather blocks (M)
- truck markers, one per route at the playhead (S)
- checkpoint tooltip (M)
- controls: zoom, fit, 2D/3D tilt (M)
- layer switch: Risk / Wind / Rain / Snow (M)
- legend that changes with the layer (M)

**F. Timeline dock:**
- transport: play/pause, ½× 1× 2×, clock readout, keyboard hints (S)
- `ForecastRuler`: 0–48 h ticks, night bands, a **corridor-risk bar chart** (worst forecast level across all grid points per hour, computed from `forecast[].risk`), and a THIS TRIP bracket (M)
- `Playhead`: teal line plus handle and a time tag (M)
- `RouteStrip` × 3: risk segments from checkpoint arrivals, checkpoint ticks, BEST row tinted (M)
- strip hover readout (S)

**G. States:**
- empty map (M)
- loading with a real progress count and route skeletons (M)
- weather error that keeps the routes visible (M)
- **every route has No Travel** (M)
- notices banner for the API's `notices` (S)

**H. Primitives:** `RiskChip`, `MilesByLevelBar`, `Shield` (I / US / State), `Button` (primary / secondary / ghost / icon), `Segmented` (sliding thumb), `Tooltip`, `Kbd`, `DataPair`, `Stat`, `Toggle`.

**N (nice-to-have):**
- keyboard shortcut sheet (`?`)
- **what-if departure** (drag the THIS TRIP bracket to re-plan)
- copy link (trip state in the URL query)
- printable trip brief

### Data mapping (current `/api/trip-plan` response)

| UI | Field |
|---|---|
| Route rows / ladder | `routes[].distance_miles`, `drive_minutes`, `arrival`, `miles_by_level`, `average_risk` |
| Winner and reasons | `recommendation.route_id`, `recommendation.lost_on[routeId]` |
| Checkpoints, strips | `routes[].checkpoints[]`: `mile`, `arrival`, `position`, `wind_mph`, `gust_mph`, `rain_in_per_hr`, `snow_in_per_hr`, `risk.level`, `risk.causes`, `risk.raised_by_load` |
| Heatmap / blocks, ruler bar chart | `forecast[]`: `position` + hourly arrays (`wind_mph`, `rain_in_per_hr`, `snow_in_per_hr`, `risk`) × 49 hours |
| Notices | `notices[]` |

Check the exact string values of `risk.level` against the keys in `tokens.ts` (`low | moderate | high | severe | no_travel`).

**Ranking:** the spec lists 4 rules. The API also ranks by No Travel miles first, and the ladder shows that as rule 1. Mention it in the walkthrough.

## 6. Motion and interaction

| Token | Duration and curve | Used for |
|---|---|---|
| instant | 0 | playhead drag, focus ring, typing |
| fast | 120ms ease-out | hover, button press, tooltip in |
| base | 200ms | chips, toggles, dimming, tooltip out (ease-in) |
| slow | 300ms ease-out | column state slides, popovers, dock content |
| camera | 700ms ease-in-out | `fitBounds` / `flyTo` |
| spring | 360ms `cubic-bezier(.34,1.56,.64,1)` | stamp only |

Curves: out `(.2,.8,.2,1)` for things appearing, in `(.4,0,1,1)` for things leaving (and leaving is faster), in-out `(.4,0,.2,1)` for moves.

**Interactions:**
- **Press:** buttons move down 1px and drop their shadow (fast). Segmented controls slide their thumb (base). Sentence-form values thicken their underline from 2px to 3px on hover.
- **Hover sync, the key interaction:** hovering a route anywhere (map line, strip or row) does three things:
  1. That route's line gets thicker (casing 9→11px; dashed lines 2→3.5px).
  2. The other routes fade (lines 30%, strips 45%, rows 55%).
  3. The matching strip and row highlight.

  Keep one `hoveredRouteId` in a store (Zustand or context), not per-component state.
- **Checkpoint row hover:** its map marker grows, fills with the risk colour and sends **one** 400ms pulse ring.
- **Tooltips:** appear after a 100ms delay, rising 4px with a fade-in (fast). They leave with a base, ease-in fade.
- **Slides:** verdict column states move 24px plus a fade (slow in, base out). Route rows stagger by 40ms when results arrive.
- **When results arrive:**
  1. The selected route draws itself from origin to destination (600ms, dash offset).
  2. The camera fits the routes.
  3. Risk colours fill in as weather arrives.
  4. The blocks rise in a wave (~500ms).
  5. The stamp lands at about 900ms.

  **No count-up numbers.**
- **Playhead:**
  - Dragging is **instant**: pointer capture, update every frame, no React re-render per frame. Keep the hour in a ref, update the MapLibre source and paint properties directly, and throttle React state to about 10 Hz for text readouts.
  - Clicking on the ruler jumps (200ms).
  - ← / → step one hour. Space plays and pauses. Playback is 500ms per forecast hour at 1×.
  - Blend block heights between hourly frames (interpolate between hour ⌊h⌋ and ⌈h⌉), so scrubbing is continuous.
  - The tag switches to "NO TRAVEL AHEAD" in No Travel plum, with a single shake when it first enters a No Travel stretch.
- **Trucks:** placed by interpolating along each route's path at `min(1, hour / routeHours)`. The non-hovered ones are at 55% opacity.

**Performance:**
- In the DOM, animate only `transform` and `opacity`.
- Prefetch all 49 forecast hours with the plan response.
- Precompute one GeoJSON per hour, or keep a single source with per-hour properties (`h0…h48`) and switch the property in the paint expression, e.g. `["get", "h12"]`.
- Use `fill-extrusion-height` with a paint `transition` of `{ duration: 0 }` while dragging and `{ duration: 200 }` while playing.

**Reduced motion** (`prefers-reduced-motion: reduce`): no slides, draw-in, stamp, shake, pulse or camera animation (`fitBounds` with `duration: 0`). Keep the colour and opacity changes.

## 7. MapLibre implementation notes

- **Basemap:** start from an OpenFreeMap/OpenMapTiles style and override:
  - background `paper`, water `water`, land use near paper
  - roads `road` (motorways 1.5–3px, everything else hairline or hidden below z8)
  - labels in Overpass, coloured ink-2, with a 2px `paper` halo
  - hide POIs
- **Terrain (optional, for the 3D look):** a raster-dem source plus `hillshade` (illumination 315°, shadow `#9AA3A8`, highlight `#FFF8EA`, exaggeration 0.3). Default pitch 45° in 3D mode and 0° in 2D.
- **Weather blocks:**
  - Make a square polygon of about 8–12 km around each forecast grid point.
  - Layer type `fill-extrusion`:
    - `fill-extrusion-color` = `riskColorExpression` on the current hour's level
    - `fill-extrusion-height` = `level * 6000 + 2000` m, interpolated between hours
    - `fill-extrusion-opacity` 0.9
  - Filter out `low`.
  - Set `map.setLight(light)` from `tokens.ts`.
- **Routes:**
  - Alternates: a `line` layer with `line-dasharray [3, 2.5]`.
  - Selected route: casing layer plus a risk layer driven by per-segment `risk` properties (split the path at checkpoints, using `line-color` = `riskColorExpression`).
  - Use `line-cap round` and `line-join round`.
- **Markers:** checkpoints are a circle layer. Trucks and shields are HTML markers or symbol layers with SVG images registered via `map.addImage`.

## 8. Accessibility

- Every interactive element is a real `<button>`, `<input>` or `<a>`.
- The ruler is `role="slider"` with `aria-valuenow` and `aria-valuetext` (e.g. "Sat 9:00 AM").
- The focus ring is a 2px teal outline with a 2px offset, shown on `:focus-visible`.
- Touch targets are at least 40px (map controls, play button).
- Risk is never shown by colour alone: chips carry text, strips have hover readouts, and the legend names every level.
- The verdict column has `aria-live="polite"`.

## 9. Build order for one day

1. Tokens and fonts, then the shell grid, then `TopBar`/`SentenceForm` wired to the existing API.
2. Map basemap style, then route lines, checkpoints and fitBounds.
3. Verdict column: Compare state (ladder + rows), then Route detail, then Plan state.
4. Timeline dock: ruler, playhead and strips; scrubbing drives blocks and trucks.
5. Hover sync across all three views.
6. States: loading, error, no safe route, notices.
7. Motion polish (Section 6) and reduced motion.
8. S items, then N items as time allows. Record the Loom last, showing the ladder's deciding rule, a scrub through the storm, and the No Travel tag.
