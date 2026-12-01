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
      keyframes: {
        kenburns: {
          "0%": { transform: "scale(1.05) translate(0,0)" },
          "100%": { transform: "scale(1.22) translate(-2%, -3%)" },
        },
        handheld: {
          "0%,100%": { transform: "translate(0,0) rotate(0deg)" },
          "25%": { transform: "translate(-3px,2px) rotate(-0.25deg)" },
          "50%": { transform: "translate(2px,-2px) rotate(0.2deg)" },
          "75%": { transform: "translate(3px,3px) rotate(-0.15deg)" },
        },
      },
      animation: {
        kenburns: "kenburns 9s ease-out forwards",
        handheld: "handheld 6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
export default config;
