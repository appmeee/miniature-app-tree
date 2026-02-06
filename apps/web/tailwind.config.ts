import type { Config } from "tailwindcss";

// Inlined from lib/design-tokens.ts to avoid jiti module resolution issues
const brandColors = {
  50: "#f0fdfa",
  100: "#ccfbf1",
  200: "#99f6e4",
  300: "#5eead4",
  400: "#2dd4bf",
  500: "#14b8a6",
  600: "#0d9488",
  700: "#0f766e",
  800: "#115e59",
  900: "#134e4a",
  950: "#042f2e",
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
    "var(--font-geist-sans)",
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
  display: ["'Clash Display'", "'Bebas Neue'", "'Oswald'", "sans-serif"],
};

const transitionTimingFunction = {
  bounce: "cubic-bezier(0.68, -0.55, 0.265, 1.55)",
  smooth: "cubic-bezier(0.4, 0, 0.2, 1)",
  sharp: "cubic-bezier(0.4, 0, 0.6, 1)",
  elastic: "cubic-bezier(0.68, -0.55, 0.265, 1.55)",
  overshoot: "cubic-bezier(0.34, 1.56, 0.64, 1)",
};

const glowShadows = {
  sm: "0 0 10px rgba(20, 184, 166, 0.3)",
  DEFAULT: "0 0 20px rgba(20, 184, 166, 0.4)",
  lg: "0 0 40px rgba(20, 184, 166, 0.5)",
};

const brutalShadows = {
  sm: "2px 2px 0 #000",
  DEFAULT: "4px 4px 0 #000",
  md: "6px 6px 0 #000",
  lg: "8px 8px 0 #000",
  xl: "12px 12px 0 #000",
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
        brutal: brutalShadows.DEFAULT,
        "brutal-sm": brutalShadows.sm,
        "brutal-md": brutalShadows.md,
        "brutal-lg": brutalShadows.lg,
        "brutal-xl": brutalShadows.xl,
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
        "spin-slow": {
          from: { transform: "rotate(0deg)" },
          to: { transform: "rotate(360deg)" },
        },
        // New animations for Landing Page
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-10px)" },
        },
        "float-slow": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-20px)" },
        },
        "pulse-glow": {
          "0%, 100%": { opacity: "0.6", transform: "scale(1)" },
          "50%": { opacity: "1", transform: "scale(1.05)" },
        },
        shimmer: {
          from: { backgroundPosition: "0 0" },
          to: { backgroundPosition: "-200% 0" },
        },
        "aurora-1": {
          "0%, 100%": { transform: "translate(0, 0) rotate(0deg)" },
          "50%": { transform: "translate(20px, -20px) rotate(5deg)" },
        },
        "aurora-2": {
          "0%, 100%": { transform: "translate(0, 0) rotate(0deg)" },
          "50%": { transform: "translate(-20px, 10px) rotate(-5deg)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "spin-slow": "spin-slow 8s linear infinite",
        float: "float 6s ease-in-out infinite",
        "float-slow": "float-slow 8s ease-in-out infinite",
        "pulse-glow": "pulse-glow 4s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        shimmer: "shimmer 2s linear infinite",
        "aurora-1": "aurora-1 20s ease-in-out infinite alternate",
        "aurora-2": "aurora-2 25s ease-in-out infinite alternate",
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        conic:
          "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
        glass:
          "linear-gradient(rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.02))",
        "glass-dark": "linear-gradient(rgba(0, 0, 0, 0.2), rgba(0, 0, 0, 0.1))",
      },
    },
  },
  plugins: [],
};

export default config;
