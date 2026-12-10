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
});
