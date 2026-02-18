import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Bronze/Gold Family (#BA975F)
        bronze: {
          50: "#F7F4EF",
          100: "#EFE8DC",
          200: "#DED1B9",
          300: "#CEBA96",
          400: "#BEA373",
          500: "#BA975F",
          600: "#8B6F3F",
          700: "#6B5430",
          800: "#4C3C22",
          900: "#2E2415",
        },
        // Blue/Teal Family (#1A7DA1)
        blue: {
          50: "#E8F4F8",
          100: "#D1E9F1",
          200: "#A3D3E3",
          300: "#75BDD5",
          400: "#47A7C7",
          500: "#1A7DA1",
          600: "#0F5A7A",
          700: "#0B4459",
          800: "#072E3D",
          900: "#041821",
        },
        // Warm Accents
        coral: "#E67E7E",
        terracotta: "#C97D60",
        amber: "#F4A460",
        // Cool Accents
        mint: "#7FD8C4",
        turquoise: "#40E0D0",
        periwinkle: "#9BB5E8",
        // Neutral Slate Scale
        slate: {
          50: "#F8FAFC",
          100: "#F1F5F9",
          200: "#E2E8F0",
          300: "#CBD5E1",
          400: "#94A3B8",
          500: "#64748B",
          600: "#475569",
          700: "#334155",
          800: "#1E293B",
          900: "#0F172A",
        },
        // Rich Dark Backgrounds
        dark: {
          50: "#0A0E1A",
          100: "#141B2E",
          200: "#1E2A47",
          300: "#283960",
          400: "#324879",
        },
        // Semantic Colors
        success: {
          50: "#F0FDF4",
          500: "#4ADE80",
          600: "#22C55E",
          700: "#16A34A",
        },
        error: {
          50: "#FEF2F2",
          500: "#EF4444",
          600: "#DC2626",
        },
        warning: {
          50: "#FFFBEB",
          500: "#F59E0B",
          600: "#D97706",
        },
        info: {
          50: "#EFF6FF",
          500: "#3B82F6",
          600: "#2563EB",
        },
        // Legacy support
        gold: {
          DEFAULT: "#BA975F",
          light: "#CEBA96",
          dark: "#8B6F3F",
        },
        teal: {
          DEFAULT: "#1A7DA1",
          light: "#47A7C7",
          dark: "#0F5A7A",
        },
      },
      fontFamily: {
        display: ["var(--font-playfair)", "Playfair Display", "serif"],
        heading: ["var(--font-poppins)", "Poppins", "sans-serif"],
        body: ["var(--font-dm-sans)", "DM Sans", "sans-serif"],
        persian: ["Shabnam", "Vazirmatn", "sans-serif"],
        sans: ["Shabnam", "Vazirmatn", "var(--font-dm-sans)", "DM Sans", "sans-serif"],
        mono: ["JetBrains Mono", "var(--font-geist-mono)", "monospace"],
      },
      fontSize: {
        "display-1": ["5rem", { lineHeight: "1.1", letterSpacing: "-0.02em" }],
        "display-2": ["4rem", { lineHeight: "1.15", letterSpacing: "-0.01em" }],
        "display-persian": ["4.5rem", { lineHeight: "1.2" }],
        "h1": ["3rem", { lineHeight: "1.2", letterSpacing: "-0.01em" }],
        "h2": ["2.25rem", { lineHeight: "1.3", letterSpacing: "-0.005em" }],
        "h3": ["1.75rem", { lineHeight: "1.4" }],
        "h4": ["1.5rem", { lineHeight: "1.5" }],
        "lead": ["1.5rem", { lineHeight: "1.6" }],
        "body-large": ["1.125rem", { lineHeight: "1.7" }],
        "body": ["1rem", { lineHeight: "1.6" }],
        "body-small": ["0.875rem", { lineHeight: "1.6" }],
        "label": ["0.75rem", { lineHeight: "1.5", letterSpacing: "0.1em" }],
        "price": ["2rem", { lineHeight: "1.2", letterSpacing: "-0.02em" }],
      },
      spacing: {
        // 8px base unit scale
        "18": "4.5rem", // 72px
        "22": "5.5rem", // 88px
        "26": "6.5rem", // 104px
        "30": "7.5rem", // 120px
        "34": "8.5rem", // 136px
        "38": "9.5rem", // 152px
        "42": "10.5rem", // 168px
        "46": "11.5rem", // 184px
        "50": "12.5rem", // 200px
      },
      borderRadius: {
        "4xl": "2rem", // 32px
        "5xl": "2.5rem", // 40px
      },
      boxShadow: {
        "elevation-1": "0 1px 2px rgba(0, 0, 0, 0.05)",
        "elevation-2": "0 2px 4px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.05)",
        "elevation-3": "0 4px 8px rgba(0, 0, 0, 0.12), 0 2px 4px rgba(0, 0, 0, 0.08)",
        "elevation-4": "0 8px 16px rgba(0, 0, 0, 0.15), 0 4px 8px rgba(0, 0, 0, 0.1)",
        "elevation-5": "0 16px 32px rgba(0, 0, 0, 0.2), 0 8px 16px rgba(0, 0, 0, 0.15)",
        "elevation-6": "0 24px 48px rgba(0, 0, 0, 0.25), 0 12px 24px rgba(0, 0, 0, 0.2)",
        "bronze-glow": "0 8px 32px rgba(186, 151, 95, 0.3)",
        "blue-glow": "0 8px 32px rgba(26, 125, 161, 0.3)",
        "bronze-glow-lg": "0 16px 48px rgba(186, 151, 95, 0.4)",
        "blue-glow-lg": "0 16px 48px rgba(26, 125, 161, 0.4)",
      },
      backgroundImage: {
        "gradient-bronze": "linear-gradient(135deg, #BA975F 0%, #8B6F3F 100%)",
        "gradient-blue": "linear-gradient(135deg, #1A7DA1 0%, #0F5A7A 100%)",
        "gradient-sunset": "linear-gradient(135deg, #BA975F 0%, #E67E7E 50%, #1A7DA1 100%)",
        "gradient-ocean": "linear-gradient(135deg, #1A7DA1 0%, #7FD8C4 50%, #BA975F 100%)",
        "gradient-luxury": "radial-gradient(circle at top, #1A7DA1 0%, #0A0E1A 100%)",
        "gradient-text-bronze": "linear-gradient(135deg, #BA975F, #D4B88A)",
        "gradient-text-blue": "linear-gradient(135deg, #1A7DA1, #4A9FC4)",
      },
      transitionDuration: {
        "2000": "2000ms",
        "3000": "3000ms",
      },
      transitionTimingFunction: {
        "bounce-in": "cubic-bezier(0.68, -0.55, 0.265, 1.55)",
        "smooth": "cubic-bezier(0.4, 0, 0.2, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
