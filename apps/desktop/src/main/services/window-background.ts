import { nativeTheme } from "electron";

const lightBackground = "#ffffff";
const darkBackground = "#131311";

export function windowBackgroundColor(): string {
  return nativeTheme.shouldUseDarkColors ? darkBackground : lightBackground;
}
