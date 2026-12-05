import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        pink: { DEFAULT: "#FF2D6F", soft: "#FFE4EE" },
        cyan: { DEFAULT: "#25D7E0", soft: "#DDF9FA" },
        ink: { DEFAULT: "#111827", soft: "#4B5563" },
        canvas: "#F6F7FB",
      },
      fontFamily: {
        display: ["Rubik", "Heebo", "system-ui", "sans-serif"],
        body: ["Heebo", "Rubik", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 10px 30px -12px rgba(17,24,39,0.18)",
        glow: "0 8px 30px -6px rgba(255,45,111,0.45)",
      },
    },
  },
  plugins: [],
};
export default config;
