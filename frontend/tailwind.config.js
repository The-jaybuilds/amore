/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        burgundy: {
          DEFAULT: "#701F3D",
          50: "#F9EEF2",
          100: "#F0D9E1",
          200: "#DCAFC1",
          300: "#BE7A99",
          400: "#96476B",
          500: "#701F3D",
          600: "#5B1831",
          700: "#461226",
          800: "#330C1B",
          900: "#200611",
        },
        rose: {
          soft: "#E8A5B5",
          light: "#F6DCE3",
          pale: "#FBEEF2",
        },
        ivory: "#FFF9F5",
        charcoal: "#25212A",
        gold: {
          muted: "#C6A15B",
          light: "#E5D5B3",
          pale: "#F5EEDF",
        },
      },
      fontFamily: {
        display: ['"Playfair Display"', "serif"],
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 4px 24px rgba(112, 31, 61, 0.08)",
        lift: "0 12px 40px rgba(112, 31, 61, 0.16)",
        gold: "0 8px 30px rgba(198, 161, 91, 0.25)",
      },
      borderRadius: {
        "4xl": "2rem",
      },
      backgroundImage: {
        "hero-fallback": "linear-gradient(135deg, #701F3D 0%, #461226 100%)",
      },
    },
  },
  plugins: [],
};
