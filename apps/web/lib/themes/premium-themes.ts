/**
 * Premium Theme Definitions
 *
 * Each theme defines CSS variable overrides in HSL format (without 'hsl()' wrapper)
 * to maintain compatibility with Tailwind's color system.
 *
 * Themes provide both light and dark variants that layer on top of the base theme.
 */

export interface PremiumTheme {
  id: string;
  name: string;
  description: string;
  preview: {
    background: string;
    foreground: string;
    accent: string;
    card: string;
  };
  light: Record<string, string>;
  dark: Record<string, string>;
}

export const premiumThemes: PremiumTheme[] = [
  {
    id: "default",
    name: "Default",
    description: "Clean and minimal AppMeee theme",
    preview: {
      background: "#ffffff",
      foreground: "#0a0a0a",
      accent: "#4A8968",
      card: "#f8fafc",
    },
    light: {
      // Use base theme values
    },
    dark: {
      // Use base theme values
    },
  },
  {
    id: "nord",
    name: "Nord",
    description: "Arctic, north-bluish color palette",
    preview: {
      background: "#2e3440",
      foreground: "#eceff4",
      accent: "#88c0d0",
      card: "#3b4252",
    },
    light: {
      "--background": "220 16% 96%", // #eceff4
      "--foreground": "220 16% 22%", // #2e3440
      "--card": "220 16% 100%", // white with blue tint
      "--card-foreground": "220 16% 22%",
      "--popover": "220 16% 100%",
      "--popover-foreground": "220 16% 22%",
      "--primary": "193 43% 67%", // #88c0d0 frost
      "--primary-foreground": "220 16% 22%",
      "--secondary": "220 16% 90%", // #d8dee9
      "--secondary-foreground": "220 16% 22%",
      "--muted": "220 16% 90%",
      "--muted-foreground": "220 16% 46%", // #4c566a
      "--accent": "179 25% 65%", // #8fbcbb frost
      "--accent-foreground": "220 16% 22%",
      "--destructive": "354 42% 56%", // #bf616a aurora red
      "--destructive-foreground": "220 16% 96%",
      "--border": "220 16% 84%",
      "--input": "220 16% 84%",
      "--ring": "193 43% 67%",
    },
    dark: {
      "--background": "220 16% 18%", // #2e3440 polar night
      "--foreground": "220 16% 96%", // #eceff4 snow storm
      "--card": "220 16% 22%", // #3b4252
      "--card-foreground": "220 16% 96%",
      "--popover": "220 16% 22%",
      "--popover-foreground": "220 16% 96%",
      "--primary": "193 43% 67%", // #88c0d0 frost
      "--primary-foreground": "220 16% 18%",
      "--secondary": "220 16% 26%", // #434c5e
      "--secondary-foreground": "220 16% 96%",
      "--muted": "220 16% 26%",
      "--muted-foreground": "220 16% 68%", // #d8dee9
      "--accent": "179 25% 65%", // #8fbcbb frost
      "--accent-foreground": "220 16% 18%",
      "--destructive": "354 42% 56%", // #bf616a aurora red
      "--destructive-foreground": "220 16% 96%",
      "--border": "220 16% 26%",
      "--input": "220 16% 26%",
      "--ring": "193 43% 67%",
      "--particle-color": "193 43% 67%",
    },
  },
  {
    id: "dracula",
    name: "Dracula",
    description: "Dark theme with vibrant colors",
    preview: {
      background: "#282a36",
      foreground: "#f8f8f2",
      accent: "#bd93f9",
      card: "#44475a",
    },
    light: {
      "--background": "231 15% 95%", // light dracula
      "--foreground": "231 15% 18%", // #282a36
      "--card": "231 15% 100%",
      "--card-foreground": "231 15% 18%",
      "--popover": "231 15% 100%",
      "--popover-foreground": "231 15% 18%",
      "--primary": "265 89% 78%", // #bd93f9 purple
      "--primary-foreground": "231 15% 18%",
      "--secondary": "231 15% 90%",
      "--secondary-foreground": "231 15% 18%",
      "--muted": "231 15% 90%",
      "--muted-foreground": "231 15% 45%",
      "--accent": "135 94% 65%", // #50fa7b green
      "--accent-foreground": "231 15% 18%",
      "--destructive": "0 100% 67%", // #ff5555 red
      "--destructive-foreground": "231 15% 95%",
      "--border": "231 15% 84%",
      "--input": "231 15% 84%",
      "--ring": "265 89% 78%",
    },
    dark: {
      "--background": "231 15% 18%", // #282a36 background
      "--foreground": "60 30% 96%", // #f8f8f2 foreground
      "--card": "232 14% 31%", // #44475a current line
      "--card-foreground": "60 30% 96%",
      "--popover": "232 14% 31%",
      "--popover-foreground": "60 30% 96%",
      "--primary": "265 89% 78%", // #bd93f9 purple
      "--primary-foreground": "231 15% 18%",
      "--secondary": "232 14% 31%",
      "--secondary-foreground": "60 30% 96%",
      "--muted": "232 14% 31%",
      "--muted-foreground": "225 27% 51%", // #6272a4 comment
      "--accent": "135 94% 65%", // #50fa7b green
      "--accent-foreground": "231 15% 18%",
      "--destructive": "0 100% 67%", // #ff5555 red
      "--destructive-foreground": "60 30% 96%",
      "--border": "232 14% 31%",
      "--input": "232 14% 31%",
      "--ring": "265 89% 78%",
      "--particle-color": "265 89% 78%",
    },
  },
  {
    id: "monokai",
    name: "Monokai",
    description: "Classic warm coding theme",
    preview: {
      background: "#272822",
      foreground: "#f8f8f2",
      accent: "#a6e22e",
      card: "#3e3d32",
    },
    light: {
      "--background": "70 8% 95%",
      "--foreground": "70 8% 15%", // #272822
      "--card": "70 8% 100%",
      "--card-foreground": "70 8% 15%",
      "--popover": "70 8% 100%",
      "--popover-foreground": "70 8% 15%",
      "--primary": "80 76% 53%", // #a6e22e green
      "--primary-foreground": "70 8% 15%",
      "--secondary": "70 8% 90%",
      "--secondary-foreground": "70 8% 15%",
      "--muted": "70 8% 90%",
      "--muted-foreground": "70 8% 45%",
      "--accent": "54 70% 68%", // #e6db74 yellow
      "--accent-foreground": "70 8% 15%",
      "--destructive": "338 95% 56%", // #f92672 pink
      "--destructive-foreground": "70 8% 95%",
      "--border": "70 8% 84%",
      "--input": "70 8% 84%",
      "--ring": "80 76% 53%",
    },
    dark: {
      "--background": "70 8% 15%", // #272822
      "--foreground": "60 30% 96%", // #f8f8f2
      "--card": "55 8% 26%", // #3e3d32
      "--card-foreground": "60 30% 96%",
      "--popover": "55 8% 26%",
      "--popover-foreground": "60 30% 96%",
      "--primary": "80 76% 53%", // #a6e22e green
      "--primary-foreground": "70 8% 15%",
      "--secondary": "55 8% 26%",
      "--secondary-foreground": "60 30% 96%",
      "--muted": "55 8% 26%",
      "--muted-foreground": "50 11% 41%", // #75715e comment
      "--accent": "54 70% 68%", // #e6db74 yellow
      "--accent-foreground": "70 8% 15%",
      "--destructive": "338 95% 56%", // #f92672 pink
      "--destructive-foreground": "60 30% 96%",
      "--border": "55 8% 26%",
      "--input": "55 8% 26%",
      "--ring": "80 76% 53%",
      "--particle-color": "80 76% 53%",
    },
  },
  {
    id: "solarized",
    name: "Solarized",
    description: "Precision colors for machines and people",
    preview: {
      background: "#002b36",
      foreground: "#839496",
      accent: "#268bd2",
      card: "#073642",
    },
    light: {
      "--background": "44 87% 94%", // #fdf6e3 base3
      "--foreground": "192 81% 14%", // #002b36 base03
      "--card": "44 87% 94%",
      "--card-foreground": "192 81% 14%",
      "--popover": "44 87% 94%",
      "--popover-foreground": "192 81% 14%",
      "--primary": "205 82% 45%", // #268bd2 blue
      "--primary-foreground": "44 87% 94%",
      "--secondary": "46 42% 88%", // #eee8d5 base2
      "--secondary-foreground": "192 81% 14%",
      "--muted": "46 42% 88%",
      "--muted-foreground": "194 14% 40%", // #657b83 base00
      "--accent": "68 100% 30%", // #859900 green
      "--accent-foreground": "44 87% 94%",
      "--destructive": "1 71% 52%", // #dc322f red
      "--destructive-foreground": "44 87% 94%",
      "--border": "46 42% 84%",
      "--input": "46 42% 84%",
      "--ring": "205 82% 45%",
    },
    dark: {
      "--background": "192 81% 14%", // #002b36 base03
      "--foreground": "186 8% 55%", // #839496 base0
      "--card": "192 100% 17%", // #073642 base02
      "--card-foreground": "186 8% 55%",
      "--popover": "192 100% 17%",
      "--popover-foreground": "186 8% 55%",
      "--primary": "205 82% 45%", // #268bd2 blue
      "--primary-foreground": "192 81% 14%",
      "--secondary": "192 100% 17%",
      "--secondary-foreground": "186 8% 55%",
      "--muted": "192 100% 17%",
      "--muted-foreground": "180 7% 44%", // #657b83 base00
      "--accent": "68 100% 30%", // #859900 green
      "--accent-foreground": "192 81% 14%",
      "--destructive": "1 71% 52%", // #dc322f red
      "--destructive-foreground": "186 8% 55%",
      "--border": "192 100% 17%",
      "--input": "192 100% 17%",
      "--ring": "205 82% 45%",
      "--particle-color": "205 82% 45%",
    },
  },
  {
    id: "teal",
    name: "Teal",
    description: "Classic teal, the original AppMeee accent",
    preview: {
      background: "#f0fdfa",
      foreground: "#0a0a0a",
      accent: "#14b8a6",
      card: "#ccfbf1",
    },
    light: {
      "--primary": "173 80% 40%", // #14b8a6
      "--primary-foreground": "0 0% 100%",
      "--ring": "173 80% 40%",
      "--accent": "166 76% 47%", // #0d9488 darker teal
      "--accent-foreground": "0 0% 100%",
    },
    dark: {
      "--primary": "173 80% 40%", // #14b8a6
      "--primary-foreground": "0 0% 100%",
      "--ring": "173 80% 40%",
      "--accent": "174 60% 51%", // #2dd4bf lighter teal
      "--accent-foreground": "220 13% 12%",
      "--particle-color": "173 80% 40%",
    },
  },
];

export const defaultTheme = premiumThemes[0];

export function getThemeById(id: string): PremiumTheme | undefined {
  return premiumThemes.find((t) => t.id === id);
}

/**
 * Preset accent colors for the color picker
 */
export const accentColorPresets = [
  { name: "Jade", value: "150 30% 41%", hex: "#4A8968" },
  { name: "Blue", value: "217 91% 60%", hex: "#3b82f6" },
  { name: "Purple", value: "262 83% 58%", hex: "#8b5cf6" },
  { name: "Pink", value: "330 81% 60%", hex: "#ec4899" },
  { name: "Red", value: "0 84% 60%", hex: "#ef4444" },
  { name: "Orange", value: "25 95% 53%", hex: "#f97316" },
  { name: "Yellow", value: "48 96% 53%", hex: "#eab308" },
  { name: "Green", value: "142 71% 45%", hex: "#22c55e" },
  { name: "Teal", value: "173 80% 40%", hex: "#14b8a6" },
  { name: "Cyan", value: "186 94% 41%", hex: "#06b6d4" },
  { name: "Indigo", value: "239 84% 67%", hex: "#6366f1" },
];
