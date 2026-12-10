import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppLogo } from "../app-logo";

const readLogo = (relativePath: string) =>
  readFileSync(fileURLToPath(new URL(relativePath, import.meta.url)));

const webPublicLogo = "../../../public/icon.svg";

const logoCopies = [
  "../../../app/icon.svg",
  "../../../../desktop/assets/icon.svg",
  "../../../../browser-extension/icons/icon.svg",
];

const sizes = [
  ["sm", 24],
  ["md", 32],
  ["lg", 48],
  ["xl", 64],
] as const;

describe("AppLogo", () => {
  it.each(sizes)("renders /icon.svg at the %s size of %ipx", (size, pixels) => {
    render(<AppLogo size={size} />);

    const image = screen.getByRole("img", { name: "AppMeee" });
    expect(image).toHaveAttribute("src", "/icon.svg");
    expect(image).toHaveAttribute("width", String(pixels));
    expect(image).toHaveAttribute("height", String(pixels));
  });
});

describe("logo SVG files", () => {
  it.each(logoCopies)("%s is byte-identical to the web public logo", (copy) => {
    expect(readLogo(copy).equals(readLogo(webPublicLogo))).toBe(true);
  });

  it("is a flat mark on a 1024 viewBox", () => {
    const svg = readLogo(webPublicLogo).toString("utf8");

    expect(svg).toContain('viewBox="0 0 1024 1024"');
    expect(svg).not.toMatch(/linearGradient|radialGradient|filter|<image|<!--/);
  });
});
