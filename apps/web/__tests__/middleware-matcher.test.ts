import { describe, expect, it, vi } from "vitest";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";

vi.mock("next-auth", () => ({ default: vi.fn() }));

import { config } from "../middleware";

const runsFor = (path: string) =>
  unstable_doesMiddlewareMatch({ config, url: `http://localhost${path}` });

describe("middleware matcher", () => {
  it.each(["/robots.txt", "/sitemap.xml", "/favicon.ico", "/icon.svg"])(
    "leaves %s to be served as itself",
    (path) => {
      expect(runsFor(path)).toBe(false);
    },
  );

  it.each(["/", "/en", "/en/pricing", "/en/auth/signin", "/api/messages", "/pricing"])(
    "still runs for %s",
    (path) => {
      expect(runsFor(path)).toBe(true);
    },
  );

  it.each([
    "/logo.png",
    "/images/a/b.webp",
    "/photo.jpg",
    "/photo.jpeg",
    "/animation.gif",
    "/en/apple-touch-icon.png",
  ])("leaves the static image %s to be served as itself", (path) => {
    expect(runsFor(path)).toBe(false);
  });

  it.each([
    "/api/shared/x.png",
    "/api/track/abc/pixel.gif",
    "/api/track/open/abc/pixel.gif",
    "/api/files/a/b.webp",
    "/api/avatar.svg",
    "/api/x.jpg",
    "/api/x.jpeg",
  ])("runs for the API path %s whatever its suffix", (path) => {
    expect(runsFor(path)).toBe(true);
  });
});
