// hero.ts
import { heroui } from "@heroui/react";

export default heroui({
  defaultTheme: "light",
  themes: {
    light: {
      colors: {
        background: "#FFFFFF",
        foreground: "#0F172A",
        primary: {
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
          DEFAULT: "#1E293B",
          foreground: "#FFFFFF",
        },
        secondary: {
          DEFAULT: "#F1F5F9",
          foreground: "#1E293B",
        },
        focus: "#1E293B",
      },
    },
    dark: {
      colors: {
        background: "#0F172A",
        foreground: "#F8FAFC",
        primary: {
          50: "#0F172A",
          100: "#1E293B",
          200: "#334155",
          300: "#475569",
          400: "#64748B",
          500: "#94A3B8",
          600: "#CBD5E1",
          700: "#E2E8F0",
          800: "#F1F5F9",
          900: "#F8FAFC",
          DEFAULT: "#334155",
          foreground: "#F8FAFC",
        },
        secondary: {
          DEFAULT: "#1E293B",
          foreground: "#F1F5F9",
        },
        focus: "#64748B",
      },
    },
  },
});