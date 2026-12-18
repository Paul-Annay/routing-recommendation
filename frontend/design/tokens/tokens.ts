// Field Atlas tokens for TypeScript (MapLibre paint values, canvas drawing, tests).
// Keep in sync with tokens.css. CSS is the source of truth for the DOM.

export const color = {
  paper: "#F3EFE6",
  panel: "#FBF9F4",
  panelSunk: "#EEE9DD",
  ink: "#1B2320",
  ink2: "#47504C",
  ink3: "#626A66",
  rule: "#D6CFC2",
  water: "#D3DDDF",
  road: "#E3DCCE",
  night: "#1B2340",
  accent: "#0F4C5C",
  accentHover: "#0A3844",
  onAccent: "#FFFFFF",
  error: "#A82B2B",
  noticeBg: "#F7EBCB",
} as const;

/** API risk level keys, in ascending severity. Matches checkpoint.risk.level. */
export const RISK_LEVELS = ["low", "moderate", "high", "severe", "no_travel"] as const;
export type RiskLevel = (typeof RISK_LEVELS)[number];

export const risk: Record<RiskLevel, { label: string; fill: string; on: string; blockTop?: string; blockEast?: string; rank: number }> = {
  low:       { label: "Low",       fill: "#A8D5BC", on: "#1B2320", rank: 0 },
  moderate:  { label: "Moderate",  fill: "#E8B23F", on: "#1B2320", rank: 1, blockTop: "#EFC574", blockEast: "#977B41" },
  high:      { label: "High",      fill: "#D9692B", on: "#1B2320", rank: 2, blockTop: "#E79162", blockEast: "#8F4E33" },
  severe:    { label: "Severe",    fill: "#A82B2B", on: "#FFFFFF", rank: 3, blockTop: "#C5685B", blockEast: "#72292C" },
  no_travel: { label: "No Travel", fill: "#3B1736", on: "#FFFFFF", rank: 4, blockTop: "#6E4F62", blockEast: "#2C1730" },
};

/** MapLibre `match` expression: ['get','risk'] → fill colour. */
export const riskColorExpression = [
  "match", ["get", "risk"],
  "low", risk.low.fill,
  "moderate", risk.moderate.fill,
  "high", risk.high.fill,
  "severe", risk.severe.fill,
  "no_travel", risk.no_travel.fill,
  color.rule,
] as const;

export const font = {
  sans: '"Overpass", system-ui, -apple-system, "Segoe UI", sans-serif',
  mono: '"IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, monospace',
  game: '"Silkscreen", "IBM Plex Mono", monospace',
} as const;

export const shadow = {
  sm: "0 1px 2px rgba(27,35,32,0.08), 0 1px 1px rgba(27,35,32,0.04)",
  md: "0 6px 16px -4px rgba(27,35,32,0.12), 0 2px 4px rgba(27,35,32,0.06)",
  lg: "0 18px 40px -10px rgba(27,35,32,0.22), 0 4px 10px rgba(27,35,32,0.08)",
} as const;

export const motion = {
  instant: 0,
  fast: 120,
  base: 200,
  slow: 300,
  camera: 700,
  spring: 360,
  stagger: 40,
  playbackMsPerHour: 500, // 1× speed
  ease: {
    out: "cubic-bezier(0.2, 0.8, 0.2, 1)",
    in: "cubic-bezier(0.4, 0, 1, 1)",
    inOut: "cubic-bezier(0.4, 0, 0.2, 1)",
    spring: "cubic-bezier(0.34, 1.56, 0.64, 1)",
  },
} as const;

/** Light for MapLibre fill-extrusion and hillshade: from the northwest, warm. */
export const light = {
  anchor: "map",
  position: [1.15, 315, 40] as [number, number, number], // radial, azimuth (deg), polar
  color: "#FFF4DD",
  intensity: 0.35,
  hillshadeIlluminationDirection: 315,
  hillshadeShadow: "#9AA3A8",
  hillshadeHighlight: "#FFF8EA",
} as const;

export const layout = { topbarH: 64, columnW: 380, dockH: 260, touchMin: 40 } as const;

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
