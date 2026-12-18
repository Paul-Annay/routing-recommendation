/** Field Atlas Tailwind preset. Usage in tailwind.config: presets: [require("./tailwind.preset.cjs")]
 *  Values point at the CSS variables in tokens.css, so import tokens.css once at the app root. */
module.exports = {
  theme: {
    extend: {
      colors: {
        paper: "var(--fa-paper)",
        panel: { DEFAULT: "var(--fa-panel)", sunk: "var(--fa-panel-sunk)" },
        ink: { DEFAULT: "var(--fa-ink)", 2: "var(--fa-ink-2)", 3: "var(--fa-ink-3)" },
        rule: "var(--fa-rule)",
        water: "var(--fa-water)",
        accent: { DEFAULT: "var(--fa-accent)", hover: "var(--fa-accent-hover)" },
        risk: {
          low: "var(--fa-risk-low)",
          moderate: "var(--fa-risk-moderate)",
          high: "var(--fa-risk-high)",
          severe: "var(--fa-risk-severe)",
          "no-travel": "var(--fa-risk-no-travel)",
        },
        notice: "var(--fa-notice-bg)",
      },
      fontFamily: {
        sans: ["Overpass", "system-ui", "sans-serif"],
        mono: ["IBM Plex Mono", "ui-monospace", "monospace"],
        game: ["Silkscreen", "IBM Plex Mono", "monospace"],
      },
      fontSize: {
        label: ["11px", { lineHeight: "16px", letterSpacing: "0.08em" }],
        small: ["12px", "17px"],
        body: ["14px", "21px"],
        form: ["17px", "24px"],
        title: ["18px", "24px"],
        stat: ["24px", "28px"],
        display: ["28px", "34px"],
      },
      borderRadius: { xs: "2px", sm: "3px", md: "4px" },
      boxShadow: {
        sm: "var(--fa-shadow-sm)",
        md: "var(--fa-shadow-md)",
        lg: "var(--fa-shadow-lg)",
        dock: "var(--fa-shadow-dock)",
        column: "var(--fa-shadow-column)",
      },
      transitionDuration: { fast: "120ms", base: "200ms", slow: "300ms", camera: "700ms", spring: "360ms" },
      transitionTimingFunction: {
        out: "cubic-bezier(0.2, 0.8, 0.2, 1)",
        in: "cubic-bezier(0.4, 0, 1, 1)",
        "in-out": "cubic-bezier(0.4, 0, 0.2, 1)",
        spring: "cubic-bezier(0.34, 1.56, 0.64, 1)",
      },
      keyframes: {
        "slide-in-fwd": { from: { opacity: "0", transform: "translateX(24px)" } },
        "slide-in-back": { from: { opacity: "0", transform: "translateX(-24px)" } },
        "fade-out": { to: { opacity: "0" } },
        stamp: { from: { opacity: "0", transform: "scale(1.35) rotate(-9deg)" }, to: { opacity: "1", transform: "scale(1) rotate(-3deg)" } },
        pulse1: { from: { transform: "scale(1)", opacity: "1" }, to: { transform: "scale(3.5)", opacity: "0" } },
      },
      animation: {
        "slide-in-fwd": "slide-in-fwd 300ms cubic-bezier(0.2,0.8,0.2,1) both",
        "slide-in-back": "slide-in-back 300ms cubic-bezier(0.2,0.8,0.2,1) both",
        "fade-out": "fade-out 200ms cubic-bezier(0.4,0,1,1) both",
        stamp: "stamp 360ms cubic-bezier(0.34,1.56,0.64,1) both",
        pulse1: "pulse1 400ms cubic-bezier(0.2,0.8,0.2,1) both",
      },
      spacing: { topbar: "64px", column: "380px" },
    },
  },
};
