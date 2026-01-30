import type { Config } from 'tailwindcss'
import {
  brandColors,
  platformColors,
  platformBgColors,
  semanticColors,
  fontFamily,
  transitionTimingFunction,
  glowShadows,
  brutalShadows,
} from '@/lib/design-tokens'

const config: Config = {
  darkMode: ['class'],
  // Safelist dynamic platform color classes
  safelist: [
    // Platform text colors
    'text-platform-discord', 'text-platform-slack', 'text-platform-gmail',
    'text-platform-imessage', 'text-platform-whatsapp', 'text-platform-signal', 'text-platform-matrix',
    // Platform border colors
    'border-platform-discord', 'border-platform-slack', 'border-platform-gmail',
    'border-platform-imessage', 'border-platform-whatsapp', 'border-platform-signal', 'border-platform-matrix',
    // Platform background colors
    'bg-platform-discord', 'bg-platform-slack', 'bg-platform-gmail',
    'bg-platform-imessage', 'bg-platform-whatsapp', 'bg-platform-signal', 'bg-platform-matrix',
  ],
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/**/*.{js,ts,jsx,tsx,mdx}',
    '../../packages/ui/src/**/*.{js,ts,jsx,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        // shadcn/ui semantic colors (CSS variables)
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },

        // Design system colors (from design-tokens.ts)
        brand: brandColors,
        platform: platformColors,
        'platform-bg': platformBgColors,
        semantic: semanticColors,
      },
      fontFamily,
      transitionTimingFunction,
      boxShadow: {
        glow: glowShadows.DEFAULT,
        'glow-sm': glowShadows.sm,
        'glow-lg': glowShadows.lg,
        brutal: brutalShadows.DEFAULT,
        'brutal-sm': brutalShadows.sm,
        'brutal-md': brutalShadows.md,
        'brutal-lg': brutalShadows.lg,
        'brutal-xl': brutalShadows.xl,
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
        'spin-slow': {
          from: { transform: 'rotate(0deg)' },
          to: { transform: 'rotate(360deg)' },
        },
        // New animations for Landing Page
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        'float-slow': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-20px)' },
        },
        'pulse-glow': {
          '0%, 100%': { opacity: '0.6', transform: 'scale(1)' },
          '50%': { opacity: '1', transform: 'scale(1.05)' },
        },
        shimmer: {
          from: { backgroundPosition: '0 0' },
          to: { backgroundPosition: '-200% 0' },
        },
        'aurora-1': {
          '0%, 100%': { transform: 'translate(0, 0) rotate(0deg)' },
          '50%': { transform: 'translate(20px, -20px) rotate(5deg)' },
        },
        'aurora-2': {
          '0%, 100%': { transform: 'translate(0, 0) rotate(0deg)' },
          '50%': { transform: 'translate(-20px, 10px) rotate(-5deg)' },
        }
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        'spin-slow': 'spin-slow 8s linear infinite',
        float: 'float 6s ease-in-out infinite',
        'float-slow': 'float-slow 8s ease-in-out infinite',
        'pulse-glow': 'pulse-glow 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        shimmer: 'shimmer 2s linear infinite',
        'aurora-1': 'aurora-1 20s ease-in-out infinite alternate',
        'aurora-2': 'aurora-2 25s ease-in-out infinite alternate',
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'conic': 'conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))',
        'glass': 'linear-gradient(rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.02))',
        'glass-dark': 'linear-gradient(rgba(0, 0, 0, 0.2), rgba(0, 0, 0, 0.1))',
      }
    },
  },
  plugins: [],
}

export default config