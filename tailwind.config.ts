import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#0F4C81",
          hover: "#0B3A63",
          light: "#EBF3FA",
          muted: "#D2E4F4",
        },
        accent: {
          DEFAULT: "#B45309",
          hover: "#92400E",
          light: "#FEF3C7",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      spacing: {
        // Aligned with 8px grid
        18: "4.5rem",
      },
    },
  },
  plugins: [],
};

export default config;

