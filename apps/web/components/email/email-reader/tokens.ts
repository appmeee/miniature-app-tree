/**
 * Email Reader Design Tokens
 *
 * Editorial/Magazine meets Superhuman speed aesthetic.
 * Timing optimized for perceived instantaneous interactions.
 */

export const tokens = {
  // Timing - everything feels instant
  timing: {
    instant: 0.1,
    fast: 0.15,
    normal: 0.2,
    smooth: 0.3,
  },
  // Easing - snappy but not jarring
  ease: {
    out: "easeOut" as const,
    inOut: "easeInOut" as const,
  },
};
