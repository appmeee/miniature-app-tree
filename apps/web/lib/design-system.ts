/**
 * AppMeee Design System
 *
 * Aesthetic: Neo-Brutalist meets Refined Tech
 * - Bold geometric shapes with sophisticated details
 * - Unexpected typography and spatial compositions
 * - Communication-inspired visual metaphors
 */

// ============================================
// DESIGN PHILOSOPHY
// ============================================
export const philosophy = {
  aesthetic: "Neo-Brutalist meets Refined Tech",
  principles: {
    boldness: "Make decisive visual statements",
    rhythm: "Create visual cadence through repetition and break",
    connection: "Visualize the act of communication",
    depth: "Layer elements to create spatial hierarchy",
    surprise: "Include unexpected details that delight"
  }
} as const;

// ============================================
// TYPOGRAPHY SYSTEM
// ============================================
export const typography = {
  // Distinctive font stack - avoiding generic choices
  fonts: {
    display: "'Clash Display', 'Bebas Neue', 'Oswald', sans-serif",
    heading: "'Space Grotesk', 'DM Sans', 'Outfit', sans-serif",
    body: "'Inter Tight', 'Work Sans', 'IBM Plex Sans', sans-serif",
    mono: "'JetBrains Mono', 'Fira Code', 'Source Code Pro', monospace",
    accent: "'Playfair Display', 'Crimson Pro', serif", // For special moments
  },

  // Dramatic scale with bold contrasts
  scale: {
    '3xs': { size: '0.625rem', leading: '0.75rem', tracking: '0.02em' },    // 10px
    '2xs': { size: '0.6875rem', leading: '0.875rem', tracking: '0.01em' },  // 11px
    'xs': { size: '0.75rem', leading: '1rem', tracking: '0em' },            // 12px
    'sm': { size: '0.8125rem', leading: '1.25rem', tracking: '-0.01em' },   // 13px
    'base': { size: '0.9375rem', leading: '1.5rem', tracking: '-0.015em' }, // 15px
    'lg': { size: '1.125rem', leading: '1.625rem', tracking: '-0.02em' },   // 18px
    'xl': { size: '1.375rem', leading: '1.875rem', tracking: '-0.025em' },  // 22px
    '2xl': { size: '1.75rem', leading: '2.25rem', tracking: '-0.03em' },    // 28px
    '3xl': { size: '2.25rem', leading: '2.75rem', tracking: '-0.035em' },   // 36px
    '4xl': { size: '3rem', leading: '3.5rem', tracking: '-0.04em' },        // 48px
    '5xl': { size: '4rem', leading: '4.5rem', tracking: '-0.045em' },       // 64px
    '6xl': { size: '5.5rem', leading: '6rem', tracking: '-0.05em' },        // 88px
    'giant': { size: '8rem', leading: '8rem', tracking: '-0.06em' },        // 128px
  },

  // Weight with character
  weights: {
    thin: 100,
    light: 300,
    regular: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
    black: 900,
  }
} as const;

// ============================================
// COLOR SYSTEM - Teal meets Gray with Attitude
// ============================================
export const colors = {
  // Brand colors - Bold teal/cyan
  brand: {
    50: '#f0fdfa',
    100: '#ccfbf1',
    200: '#99f6e4',
    300: '#5eead4',
    400: '#2dd4bf',
    500: '#14b8a6',    // Primary
    600: '#0d9488',    // Secondary
    700: '#0f766e',    // Tertiary
    800: '#115e59',
    900: '#134e4a',
    950: '#042f2e',

    // Gradients
    gradient: {
      soft: 'linear-gradient(135deg, #5eead4 0%, #14b8a6 100%)',
      bold: 'linear-gradient(135deg, #2dd4bf 0%, #0d9488 100%)',
      dark: 'linear-gradient(135deg, #0f766e 0%, #042f2e 100%)',
      mesh: `radial-gradient(at 40% 20%, #14b8a6 0px, transparent 50%),
             radial-gradient(at 80% 0%, #0d9488 0px, transparent 50%),
             radial-gradient(at 0% 50%, #0f766e 0px, transparent 50%)`,
    }
  },

  // Sophisticated neutrals (dark mode base)
  gray: {
    50: '#fafafa',
    100: '#f4f4f5',
    200: '#e4e4e7',
    300: '#d4d4d8',
    400: '#a1a1aa',
    500: '#71717a',
    600: '#52525b',
    700: '#3f3f46',
    800: '#27272a',
    850: '#1f1f23',
    900: '#18181b',
    950: '#0a0a0b',
  },

  // Slate neutrals (light mode base)
  slate: {
    50: '#f8fafc',
    100: '#f1f5f9',
    200: '#e2e8f0',
    300: '#cbd5e1',
    400: '#94a3b8',
    500: '#64748b',
    600: '#475569',
    700: '#334155',
    800: '#1e293b',
    900: '#0f172a',
    950: '#020617',
  },

  // Theme-aware semantic colors
  theme: {
    // Light mode
    light: {
      bg: {
        primary: '#f8fafc',      // slate-50
        secondary: '#f1f5f9',    // slate-100
        tertiary: '#ffffff',     // white
        accent: 'rgba(239, 246, 255, 0.5)', // blue-50/50
      },
      surface: {
        primary: 'rgba(255, 255, 255, 0.8)',  // white/80
        secondary: '#f1f5f9',    // slate-100
        elevated: '#ffffff',     // white
      },
      border: {
        primary: '#e2e8f0',      // slate-200
        secondary: '#cbd5e1',    // slate-300
        muted: 'rgba(226, 232, 240, 0.5)', // slate-200/50
      },
      text: {
        primary: '#0f172a',      // slate-900
        secondary: '#334155',    // slate-700
        tertiary: '#475569',     // slate-600
        muted: '#64748b',        // slate-500
        subtle: '#94a3b8',       // slate-400
      },
      gradient: {
        page: 'linear-gradient(to bottom right, #f8fafc, rgba(239, 246, 255, 0.3), #f1f5f9)',
      }
    },
    // Dark mode
    dark: {
      bg: {
        primary: '#0a1a1a',
        secondary: '#0d1515',
        tertiary: '#0a1212',
        accent: 'rgba(20, 184, 166, 0.08)',
      },
      surface: {
        primary: 'rgba(255, 255, 255, 0.05)',
        secondary: '#18181b',    // gray-900
        elevated: '#27272a',     // gray-800
      },
      border: {
        primary: 'rgba(255, 255, 255, 0.1)',
        secondary: 'rgba(255, 255, 255, 0.05)',
        muted: 'rgba(255, 255, 255, 0.03)',
      },
      text: {
        primary: '#ffffff',
        secondary: '#d4d4d8',    // gray-300
        tertiary: '#a1a1aa',     // gray-400
        muted: '#71717a',        // gray-500
        subtle: '#52525b',       // gray-600
      },
      gradient: {
        page: 'linear-gradient(to bottom, #0a1a1a, #0d1515, #0a1212)',
      }
    }
  },

  // Semantic colors with personality
  semantic: {
    success: { base: '#10b981', light: '#34d399', dark: '#059669' },
    warning: { base: '#f59e0b', light: '#fbbf24', dark: '#d97706' },
    error: { base: '#ef4444', light: '#f87171', dark: '#dc2626' },
    info: { base: '#3b82f6', light: '#60a5fa', dark: '#2563eb' },
  },

  // Platform colors
  platforms: {
    discord: { base: '#5865f2', bg: 'rgba(88, 101, 242, 0.08)' },
    slack: { base: '#4a154b', bg: 'rgba(74, 21, 75, 0.08)' },
    gmail: { base: '#ea4335', bg: 'rgba(234, 67, 53, 0.08)' },
    imessage: { base: '#34c759', bg: 'rgba(52, 199, 89, 0.08)' },
    whatsapp: { base: '#25d366', bg: 'rgba(37, 211, 102, 0.08)' },
    signal: { base: '#3a76f0', bg: 'rgba(58, 118, 240, 0.08)' },
    matrix: { base: '#0dbd8b', bg: 'rgba(13, 189, 139, 0.08)' },
  },

  // Special effects
  effects: {
    glow: {
      teal: '0 0 40px rgba(20, 184, 166, 0.4)',
      white: '0 0 40px rgba(255, 255, 255, 0.1)',
      color: (color: string) => `0 0 40px ${color}40`,
    },
    gradient: {
      noise: `url("data:image/svg+xml,%3Csvg viewBox='0 0 1024 1024' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.02'/%3E%3C/svg%3E")`,
    }
  }
} as const;

// ============================================
// SPACING SYSTEM - Based on 4px with drama
// ============================================
export const spacing = {
  0: '0',
  px: '1px',
  0.5: '0.125rem',   // 2px
  1: '0.25rem',      // 4px
  1.5: '0.375rem',   // 6px
  2: '0.5rem',       // 8px
  2.5: '0.625rem',   // 10px
  3: '0.75rem',      // 12px
  4: '1rem',         // 16px
  5: '1.25rem',      // 20px
  6: '1.5rem',       // 24px
  7: '1.75rem',      // 28px
  8: '2rem',         // 32px
  9: '2.25rem',      // 36px
  10: '2.5rem',      // 40px
  11: '2.75rem',     // 44px
  12: '3rem',        // 48px
  14: '3.5rem',      // 56px
  16: '4rem',        // 64px
  20: '5rem',        // 80px
  24: '6rem',        // 96px
  28: '7rem',        // 112px
  32: '8rem',        // 128px
  36: '9rem',        // 144px
  40: '10rem',       // 160px
  44: '11rem',       // 176px
  48: '12rem',       // 192px
  52: '13rem',       // 208px
  56: '14rem',       // 224px
  60: '15rem',       // 240px
  64: '16rem',       // 256px
  72: '18rem',       // 288px
  80: '20rem',       // 320px
  96: '24rem',       // 384px
} as const;

// ============================================
// LAYOUT SYSTEM
// ============================================
export const layout = {
  // Container widths
  container: {
    xs: '20rem',     // 320px
    sm: '24rem',     // 384px
    md: '28rem',     // 448px
    lg: '32rem',     // 512px
    xl: '36rem',     // 576px
    '2xl': '42rem',  // 672px
    '3xl': '48rem',  // 768px
    '4xl': '56rem',  // 896px
    '5xl': '64rem',  // 1024px
    '6xl': '72rem',  // 1152px
    '7xl': '80rem',  // 1280px
    full: '100%',
  },

  // Grid systems
  grid: {
    brutalist: 'repeat(12, 1fr)',
    asymmetric: '1fr 2fr 1fr',
    golden: '1.618fr 1fr',
    thirds: 'repeat(3, 1fr)',
    quarters: 'repeat(4, 1fr)',
  }
} as const;

// ============================================
// BORDER & RADIUS SYSTEM
// ============================================
export const borders = {
  width: {
    0: '0',
    1: '1px',
    2: '2px',
    3: '3px',
    4: '4px',
    6: '6px',
    8: '8px',
  },

  radius: {
    none: '0',
    xs: '0.125rem',    // 2px - Subtle
    sm: '0.25rem',     // 4px - Refined
    base: '0.5rem',    // 8px - Default
    md: '0.75rem',     // 12px
    lg: '1rem',        // 16px
    xl: '1.5rem',      // 24px
    '2xl': '2rem',     // 32px
    '3xl': '3rem',     // 48px
    full: '9999px',    // Pills

    // Special shapes
    brutalist: '0',    // Sharp corners
    blob: '30% 70% 70% 30% / 30% 30% 70% 70%',
    squircle: '20% / 20%',
  },

  style: {
    solid: 'solid',
    dashed: 'dashed',
    dotted: 'dotted',
    double: 'double',
    ridge: 'ridge',
  }
} as const;

// ============================================
// SHADOW SYSTEM - Dramatic depth
// ============================================
export const shadows = {
  // Brutalist shadows - hard edges
  brutal: {
    sm: '2px 2px 0 #000',
    base: '4px 4px 0 #000',
    md: '6px 6px 0 #000',
    lg: '8px 8px 0 #000',
    xl: '12px 12px 0 #000',
    colored: (color: string) => `6px 6px 0 ${color}`,
  },

  // Soft shadows - subtle depth
  soft: {
    xs: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
    sm: '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)',
    base: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
    md: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
    lg: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
    xl: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
    '2xl': '0 35px 60px -15px rgba(0, 0, 0, 0.3)',
  },

  // Glow effects
  glow: {
    sm: '0 0 10px rgba(20, 184, 166, 0.3)',
    base: '0 0 20px rgba(20, 184, 166, 0.4)',
    lg: '0 0 40px rgba(20, 184, 166, 0.5)',
    colored: (color: string) => `0 0 30px ${color}`,
  },

  // Inner shadows
  inner: {
    sm: 'inset 0 1px 2px 0 rgba(0, 0, 0, 0.05)',
    base: 'inset 0 2px 4px 0 rgba(0, 0, 0, 0.06)',
    lg: 'inset 0 4px 6px -1px rgba(0, 0, 0, 0.1)',
  }
} as const;

// ============================================
// ANIMATION SYSTEM - Expressive motion
// ============================================
export const animation = {
  // Timing functions
  timing: {
    bounce: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
    smooth: 'cubic-bezier(0.4, 0, 0.2, 1)',
    sharp: 'cubic-bezier(0.4, 0, 0.6, 1)',
    elastic: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
    overshoot: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  },

  // Durations
  duration: {
    instant: '100ms',
    fast: '200ms',
    normal: '300ms',
    slow: '500ms',
    slower: '700ms',
    lazy: '1000ms',
  },

  // Predefined animations
  keyframes: {
    // Entrance animations
    slideUp: `@keyframes slideUp {
      from { transform: translateY(20px); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }`,

    slideDown: `@keyframes slideDown {
      from { transform: translateY(-20px); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }`,

    fadeIn: `@keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }`,

    scaleIn: `@keyframes scaleIn {
      from { transform: scale(0.9); opacity: 0; }
      to { transform: scale(1); opacity: 1; }
    }`,

    rotateIn: `@keyframes rotateIn {
      from { transform: rotate(-10deg) scale(0.9); opacity: 0; }
      to { transform: rotate(0) scale(1); opacity: 1; }
    }`,

    // Continuous animations
    float: `@keyframes float {
      0%, 100% { transform: translateY(0); }
      50% { transform: translateY(-10px); }
    }`,

    pulse: `@keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.5; }
    }`,

    spin: `@keyframes spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }`,

    wiggle: `@keyframes wiggle {
      0%, 100% { transform: rotate(0deg); }
      25% { transform: rotate(-3deg); }
      75% { transform: rotate(3deg); }
    }`,

    // Special effects
    glitch: `@keyframes glitch {
      0%, 100% { transform: translate(0); }
      20% { transform: translate(-2px, 2px); }
      40% { transform: translate(-2px, -2px); }
      60% { transform: translate(2px, 2px); }
      80% { transform: translate(2px, -2px); }
    }`,

    morphing: `@keyframes morphing {
      0% { border-radius: 30% 70% 70% 30% / 30% 30% 70% 70%; }
      25% { border-radius: 58% 42% 75% 25% / 76% 46% 54% 24%; }
      50% { border-radius: 50% 50% 33% 67% / 55% 27% 73% 45%; }
      75% { border-radius: 33% 67% 58% 42% / 63% 68% 32% 37%; }
      100% { border-radius: 30% 70% 70% 30% / 30% 30% 70% 70%; }
    }`,
  },

  // Stagger utilities
  stagger: {
    fast: (index: number) => `${index * 50}ms`,
    normal: (index: number) => `${index * 100}ms`,
    slow: (index: number) => `${index * 150}ms`,
  }
} as const;

// ============================================
// VISUAL EFFECTS
// ============================================
export const effects = {
  // Backdrop filters
  backdrop: {
    blur: {
      sm: 'blur(4px)',
      base: 'blur(8px)',
      md: 'blur(12px)',
      lg: 'blur(16px)',
      xl: 'blur(24px)',
    },
    brightness: {
      dim: 'brightness(0.8)',
      dark: 'brightness(0.6)',
      light: 'brightness(1.2)',
    },
  },

  // Filters
  filter: {
    grayscale: 'grayscale(100%)',
    sepia: 'sepia(100%)',
    blur: 'blur(4px)',
    contrast: 'contrast(200%)',
    noise: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence baseFrequency='0.9' /%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.02' /%3E%3C/svg%3E")`,
  },

  // Masks
  mask: {
    fadeBottom: 'linear-gradient(to bottom, black 80%, transparent)',
    fadeTop: 'linear-gradient(to top, black 80%, transparent)',
    radial: 'radial-gradient(circle, black 70%, transparent)',
    corners: 'radial-gradient(circle at 0 0, transparent 20px, black 20px)',
  },

  // Cursors
  cursor: {
    default: 'default',
    pointer: 'pointer',
    grab: 'grab',
    grabbing: 'grabbing',
    text: 'text',
    wait: 'wait',
    help: 'help',
    crosshair: 'crosshair',
    notAllowed: 'not-allowed',
    none: 'none',
    // Custom cursors
    custom: {
      dot: `url("data:image/svg+xml,%3Csvg width='20' height='20' viewBox='0 0 20 20' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Ccircle cx='10' cy='10' r='6' fill='%2314b8a6'/%3E%3C/svg%3E") 10 10, auto`,
    }
  }
} as const;

// ============================================
// COMPONENT TOKENS
// ============================================
export const components = {
  // Button styles
  button: {
    base: {
      padding: `${spacing[2.5]} ${spacing[5]}`,
      fontSize: typography.scale.sm.size,
      fontWeight: typography.weights.medium,
      borderRadius: borders.radius.base,
      transition: `all ${animation.duration.fast} ${animation.timing.smooth}`,
    },
    variants: {
      primary: {
        background: colors.brand[500],
        color: colors.gray[950],
        boxShadow: shadows.brutal.sm,
        '&:hover': {
          background: colors.brand[600],
          boxShadow: shadows.brutal.base,
          transform: 'translateY(-2px)',
        }
      },
      secondary: {
        background: 'transparent',
        color: colors.brand[500],
        border: `${borders.width[2]} solid ${colors.brand[500]}`,
        '&:hover': {
          background: colors.brand[500],
          color: colors.gray[950],
        }
      },
      ghost: {
        background: 'transparent',
        color: colors.gray[300],
        '&:hover': {
          background: colors.gray[800],
          color: colors.gray[50],
        }
      }
    }
  },

  // Card styles
  card: {
    base: {
      background: colors.gray[900],
      border: `${borders.width[1]} solid ${colors.gray[800]}`,
      borderRadius: borders.radius.lg,
      padding: spacing[6],
      boxShadow: shadows.soft.base,
    },
    interactive: {
      cursor: 'pointer',
      transition: `all ${animation.duration.normal} ${animation.timing.smooth}`,
      '&:hover': {
        boxShadow: shadows.glow.base,
        borderColor: colors.brand[500],
        transform: 'translateY(-4px)',
      }
    }
  },

  // Input styles
  input: {
    base: {
      background: colors.gray[900],
      border: `${borders.width[2]} solid ${colors.gray[700]}`,
      borderRadius: borders.radius.base,
      padding: `${spacing[3]} ${spacing[4]}`,
      fontSize: typography.scale.base.size,
      color: colors.gray[50],
      transition: `all ${animation.duration.fast} ${animation.timing.smooth}`,
      '&:focus': {
        borderColor: colors.brand[500],
        boxShadow: shadows.glow.sm,
        outline: 'none',
      }
    }
  },

  // Badge styles
  badge: {
    base: {
      display: 'inline-flex',
      padding: `${spacing[1]} ${spacing[2.5]}`,
      fontSize: typography.scale['2xs'].size,
      fontWeight: typography.weights.semibold,
      borderRadius: borders.radius.full,
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
    },
    variants: {
      primary: {
        background: colors.brand[500],
        color: colors.gray[950],
      },
      secondary: {
        background: colors.gray[800],
        color: colors.gray[300],
      },
      success: {
        background: colors.semantic.success.base,
        color: colors.gray[950],
      },
      warning: {
        background: colors.semantic.warning.base,
        color: colors.gray[950],
      },
      error: {
        background: colors.semantic.error.base,
        color: colors.gray[50],
      }
    }
  }
} as const;

// ============================================
// UTILITY FUNCTIONS
// ============================================

/**
 * Creates a CSS variable from a design token path
 */
export function cssVar(path: string): string {
  return `var(--${path.replace(/\./g, '-')})`;
}

/**
 * Generates CSS custom properties from design tokens
 */
export function generateCSSVars(): string {
  const vars: string[] = [':root {'];

  // Add color variables
  Object.entries(colors.brand).forEach(([key, value]) => {
    if (typeof value === 'string') {
      vars.push(`  --color-brand-${key}: ${value};`);
    }
  });

  Object.entries(colors.gray).forEach(([key, value]) => {
    vars.push(`  --color-gray-${key}: ${value};`);
  });

  // Add spacing variables
  Object.entries(spacing).forEach(([key, value]) => {
    vars.push(`  --spacing-${key}: ${value};`);
  });

  // Add typography variables
  Object.entries(typography.scale).forEach(([key, value]) => {
    vars.push(`  --font-size-${key}: ${value.size};`);
    vars.push(`  --line-height-${key}: ${value.leading};`);
  });

  vars.push('}');
  return vars.join('\n');
}

/**
 * Clamps a value between min and max with CSS clamp()
 */
export function fluidScale(min: string, ideal: string, max: string): string {
  return `clamp(${min}, ${ideal}, ${max})`;
}

/**
 * Creates a staggered delay for animations
 */
export function staggerDelay(index: number, baseDelay = 0, increment = 100): string {
  return `${baseDelay + (index * increment)}ms`;
}

/**
 * Generates a unique gradient mesh background
 */
export function meshGradient(colors: string[]): string {
  const positions = [
    'at 0% 0%',
    'at 100% 0%',
    'at 100% 100%',
    'at 0% 100%',
    'at 50% 50%',
  ];

  return colors
    .map((color, i) => `radial-gradient(${positions[i % positions.length]}, ${color} 0px, transparent 50%)`)
    .join(', ');
}

/**
 * Type utilities
 */
export type DesignToken = {
  colors: typeof colors;
  typography: typeof typography;
  spacing: typeof spacing;
  layout: typeof layout;
  borders: typeof borders;
  shadows: typeof shadows;
  animation: typeof animation;
  effects: typeof effects;
  components: typeof components;
};

export type ColorScale = keyof typeof colors.brand | keyof typeof colors.gray;
export type SpacingScale = keyof typeof spacing;
export type TypographyScale = keyof typeof typography.scale;
export type ShadowScale = keyof typeof shadows.soft;

// Export complete design system
export const designSystem = {
  philosophy,
  colors,
  typography,
  spacing,
  layout,
  borders,
  shadows,
  animation,
  effects,
  components,
  // Utilities
  cssVar,
  generateCSSVars,
  fluidScale,
  staggerDelay,
  meshGradient,
} as const;

export default designSystem;