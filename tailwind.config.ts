import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display:["var(--font-display)", "sans-serif"],
        sans:["var(--font-sans)", "system-ui", "sans-serif"],
        mono:["var(--font-mono)", "monospace"],
      },
      colors: {
        ink:"var(--ink)", secondary:"var(--muted)", line:"var(--line)",
        action:"var(--action)", accent:"var(--accent)", soft:"var(--soft)",
        muted:"#f6f6f3", track:"#d5d7df", success:"#126445", danger:"#ae202f",
      },
      animation: {
        "fade-in":"appear .2s ease-out both",
        "slide-up":"appear .25s ease-out both",
      },
      keyframes: { appear: { from:{opacity:"0"}, to:{opacity:"1"} } },
    },
  },
  plugins: [],
} satisfies Config;
