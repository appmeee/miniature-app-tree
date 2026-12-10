export type StageVariant = "wide" | "compact";

export const STAGE_SIZE: Readonly<Record<StageVariant, { width: number; height: number }>> = {
  wide: { width: 1200, height: 720 },
  compact: { width: 380, height: 720 },
};

export const WIDE_STAGE_QUERY = "(min-width: 640px)";

export const ROW_HEIGHT = 60;
export const MUTED_ROW_HEIGHT = 40;
export const COMPACT_ROW_HEIGHT = 56;
