import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

// Inlined from lib/design-tokens.ts to avoid jiti module resolution issues
const brandColors = {
  50: "#F0F5F2",
  100: "#DAEAE1",
  200: "#B6D5C4",
  300: "#8BBDA2",
  400: "#65A282",
  500: "#4A8968",
  600: "#3B6F54",
  700: "#2F5843",
  800: "#244334",
  950: "#142821",
};

const neutralScale = {
  50: "hsl(40 6% 97%)",
  100: "hsl(40 5% 94%)",
  200: "hsl(40 5% 88%)",
  300: "hsl(40 4% 78%)",
  400: "hsl(40 4% 58%)",
  500: "hsl(45 4% 44%)",
  600: "hsl(45 4% 34%)",
  700: "hsl(45 4% 24%)",
  800: "hsl(45 4% 15%)",
  900: "hsl(48 5% 10%)",
  950: "hsl(50 6% 7%)",
};

const platformColors = {
  discord: "#5865f2",
  slack: "#4a154b",
  gmail: "#ea4335",
  imessage: "#34c759",
  whatsapp: "#25d366",
  signal: "#3a76f0",
  matrix: "#0dbd8b",
};

const platformBgColors = {
  discord: "rgba(88, 101, 242, 0.08)",
  slack: "rgba(74, 21, 75, 0.08)",
  gmail: "rgba(234, 67, 53, 0.08)",
  imessage: "rgba(52, 199, 89, 0.08)",
  whatsapp: "rgba(37, 211, 102, 0.08)",
  signal: "rgba(58, 118, 240, 0.08)",
  matrix: "rgba(13, 189, 139, 0.08)",
};

const semanticColors = {
  success: "#10b981",
  "success-light": "#34d399",
  "success-dark": "#059669",
  warning: "#f59e0b",
  "warning-light": "#fbbf24",
  "warning-dark": "#d97706",
  error: "#ef4444",
  "error-light": "#f87171",
  "error-dark": "#dc2626",
  info: "#3b82f6",
  "info-light": "#60a5fa",
  "info-dark": "#2563eb",
};

const fontFamily = {
  sans: [
    "var(--font-inter-tight)",
    "-apple-system",
    "BlinkMacSystemFont",
    "Segoe UI",
    "Roboto",
    "Oxygen",
    "Ubuntu",
    "Cantarell",
    "Fira Sans",
    "Droid Sans",
    "Helvetica Neue",
    "sans-serif",
  ],
  mono: [
    "var(--font-geist-mono)",
    "SF Mono",
    "Monaco",
    "Inconsolata",
    "Fira Code",
    "Fira Mono",
    "Roboto Mono",
    "Courier New",
    "monospace",
  ],
};

const transitionTimingFunction = {
  bounce: "cubic-bezier(0.68, -0.55, 0.265, 1.55)",
  smooth: "cubic-bezier(0.4, 0, 0.2, 1)",
  sharp: "cubic-bezier(0.4, 0, 0.6, 1)",
  elastic: "cubic-bezier(0.68, -0.55, 0.265, 1.55)",
  overshoot: "cubic-bezier(0.34, 1.56, 0.64, 1)",
};

const glowShadows = {
  sm: "0 0 10px rgba(74, 137, 104, 0.2)",
  DEFAULT: "0 0 20px rgba(74, 137, 104, 0.3)",
  lg: "0 0 40px rgba(74, 137, 104, 0.4)",
};

const config: Config = {
  darkMode: ["class"],
  // Safelist dynamic platform color classes
  safelist: [
    // Platform text colors
    "text-platform-discord",
    "text-platform-slack",
    "text-platform-gmail",
    "text-platform-imessage",
    "text-platform-whatsapp",
    "text-platform-signal",
    "text-platform-matrix",
    // Platform border colors
    "border-platform-discord",
    "border-platform-slack",
    "border-platform-gmail",
    "border-platform-imessage",
    "border-platform-whatsapp",
    "border-platform-signal",
    "border-platform-matrix",
    // Platform background colors
    "bg-platform-discord",
    "bg-platform-slack",
    "bg-platform-gmail",
    "bg-platform-imessage",
    "bg-platform-whatsapp",
    "bg-platform-signal",
    "bg-platform-matrix",
  ],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
    "../../packages/ui/src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // shadcn/ui semantic colors (CSS variables)
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },

        // Design system colors (from design-tokens.ts)
        brand: brandColors,
        gray: neutralScale,
        zinc: neutralScale,
        slate: neutralScale,
        neutral: neutralScale,
        stone: neutralScale,
        mint: "#8BBDA2",
        cream: "#fef9f4",
        platform: platformColors,
        "platform-bg": platformBgColors,
        semantic: semanticColors,
      },
      fontFamily,
      transitionTimingFunction,
      boxShadow: {
        glow: glowShadows.DEFAULT,
        "glow-sm": glowShadows.sm,
        "glow-lg": glowShadows.lg,
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-6px)" },
        },
        "float-slow": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-12px)" },
        },
        "pulse-glow": {
          "0%, 100%": { opacity: "0.4", transform: "scale(1)" },
          "50%": { opacity: "0.8", transform: "scale(1.05)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% center" },
          "100%": { backgroundPosition: "200% center" },
        },
        "orb-float": {
          "0%": { transform: "translate(0, 0) scale(1)" },
          "33%": { transform: "translate(30px, -30px) scale(1.1)" },
          "66%": { transform: "translate(-20px, 20px) scale(0.9)" },
          "100%": { transform: "translate(0, 0) scale(1)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        float: "float 6s ease-in-out infinite",
        "float-slow": "float-slow 8s ease-in-out infinite",
        "pulse-glow": "pulse-glow 4s ease-in-out infinite",
        shimmer: "shimmer 3s linear infinite",
        "orb-float": "orb-float 8s ease-in-out infinite",
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        conic:
          "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
      },
    },
  },
  plugins: [
    plugin(({ addVariant }) => {
      addVariant("touch", "@media (pointer: coarse)");
    }),
  ],
};

export default config;
