import { describe, it, expect } from "vitest";
import { readdirSync } from "fs";
import { join } from "path";
import { NextRequest } from "next/server";
import { authConfig } from "../auth.config";

const allowsSignedOutVisitor = async (pathname: string) => {
  const authorized = authConfig.callbacks?.authorized;
  if (!authorized) {
    throw new Error("auth.config has no authorized callback");
  }
  return authorized({ auth: null, request: new NextRequest(`http://localhost${pathname}`) });
};

describe("public paths in the middleware's authorized callback", () => {
  it.each(["/en/setup", "/es/setup", "/setup"])("lets a signed-out visitor open %s", async (pathname) => {
    expect(await allowsSignedOutVisitor(pathname)).toBe(true);
  });

  it("still lets a signed-out visitor open /pricing", async () => {
    expect(await allowsSignedOutVisitor("/en/pricing")).toBe(true);
  });

  it("still sends a signed-out visitor away from the inbox", async () => {
    expect(await allowsSignedOutVisitor("/en/app")).toBe(false);
  });

  it("has no signed-in route that the /setup prefix would open up", () => {
    const signedInRoutes = readdirSync(join(process.cwd(), "app", "[locale]", "(authenticated)"));
    expect(signedInRoutes.filter((name) => name.startsWith("setup"))).toEqual([]);
  });
});

describe("the redirect callback", () => {
  const baseUrl = "http://localhost:3000";

  const redirectTo = async (url: string) => {
    const redirect = authConfig.callbacks?.redirect;
    if (!redirect) {
      throw new Error("auth.config has no redirect callback");
    }
    return redirect({ url, baseUrl });
  };

  it.each([
    "https://other.example/",
    "http://localhost:3000@other.example/",
    "//other.example",
    "/\\other.example",
    "/.//other.example",
  ])("sends %s to the inbox instead", async (url) => {
    expect(await redirectTo(url)).toBe("http://localhost:3000/en/app");
  });

  it("keeps the locale of a refused target", async () => {
    expect(await redirectTo("https://other.example/es/app")).toBe(
      "http://localhost:3000/es/app",
    );
  });

  it("follows a path on the same site", async () => {
    expect(await redirectTo("/en/app")).toBe("http://localhost:3000/en/app");
  });

  it("follows an address on the same site", async () => {
    expect(await redirectTo("http://localhost:3000/en/app?tab=inbox")).toBe(
      "http://localhost:3000/en/app?tab=inbox",
    );
  });
});
