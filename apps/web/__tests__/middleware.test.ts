import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, type NextMiddleware } from "next/server";
import { NextFetchEvent } from "next/dist/server/web/spec-extension/fetch-event";
import {
  siteDatabaseHeader,
  siteWithoutDatabase,
} from "@/lib/site/site-database-header";
import { authConfig } from "../auth.config";

const { sessionChecks, setUpAuth } = vi.hoisted(() => {
  const checkedPaths: string[] = [];
  const setUp = vi.fn(() => ({
    auth:
      (handler: NextMiddleware): NextMiddleware =>
      (request, event) => {
        checkedPaths.push(request.nextUrl.pathname);
        return handler(request, event);
      },
  }));
  return { sessionChecks: checkedPaths, setUpAuth: setUp };
});

vi.mock("next-auth", () => ({
  default: setUpAuth,
}));

let middleware: NextMiddleware;

const noDatabaseBody = { error: "This site has no database configured." };

const respond = async (path: string, method = "GET"): Promise<Response> => {
  const request = new NextRequest(`http://localhost${path}`, { method });
  const event = new NextFetchEvent({ request, page: "/", context: undefined });
  const response = await middleware(request, event);
  if (!(response instanceof Response)) {
    throw new Error(`middleware returned no response for ${path}`);
  }
  return response;
};

const expectSecurityHeaders = (response: Response) => {
  expect(response.headers.get("X-Frame-Options")).toBe("DENY");
  expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
  expect(response.headers.get("Content-Security-Policy")).toContain(
    "default-src 'self'",
  );
};

const expectPassedThrough = (response: Response) => {
  expect(response.headers.get("x-middleware-next")).toBe("1");
  expect(response.headers.get("location")).toBeNull();
};

describe("middleware", () => {
  beforeEach(async () => {
    sessionChecks.length = 0;
    setUpAuth.mockClear();
    vi.resetModules();
    middleware = (await import("../middleware")).default;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("with no database configured", () => {
    beforeEach(() => {
      vi.stubEnv("DATABASE_URL", undefined);
    });

    it.each([
      ["/en/auth/signin", "/en/setup"],
      ["/en/auth/signup", "/en/setup"],
      ["/en/app", "/en/setup"],
      ["/es/app/settings", "/es/setup"],
      ["/en/auth/reset-password", "/en/setup"],
      ["/en/auth/error", "/en/setup"],
      ["/en/demo", "/en/setup"],
      ["/en/monitoring", "/en/setup"],
      ["/en/status", "/en/setup"],
      ["/de/status", "/de/setup"],
    ])("sends %s to %s", async (path, setupPath) => {
      const response = await respond(path);
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(
        `http://localhost${setupPath}`,
      );
      expectSecurityHeaders(response);
    });

    it("drops the query string when it sends a visitor to setup", async () => {
      const response = await respond("/en/auth/signin?callbackUrl=/en/app");
      expect(response.headers.get("location")).toBe(
        "http://localhost/en/setup",
      );
    });

    it.each([
      "/en",
      "/en/pricing",
      "/en/setup",
      "/en/privacy",
      "/en/terms",
      "/en/contact",
      "/en/download",
    ])("serves the public page %s", async (path) => {
      const response = await respond(path);
      expectPassedThrough(response);
      expectSecurityHeaders(response);
      expect(response.headers.get("X-Locale")).toBe("en");
    });

    it("still redirects / to a locale, with the security headers", async () => {
      const response = await respond("/");
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe("http://localhost/en");
      expectSecurityHeaders(response);
    });

    it.each([
      "/api/agent/contact-rules",
      "/api/admin/broadcast/tos-update",
      "/api/auth/csrf",
      "/api/messages",
      "/api/unfurl",
      "/api/settings/ai",
      "/api/settings/ai/test",
    ])("answers %s with 503 and a JSON reason", async (path) => {
      const response = await respond(path);
      expect(response.status).toBe(503);
      expect(response.headers.get("content-type")).toContain(
        "application/json",
      );
      expect(await response.json()).toEqual(noDatabaseBody);
      expectSecurityHeaders(response);
    });

    it.each([
      ["/api/settings/ai", "PUT"],
      ["/api/settings/ai", "DELETE"],
      ["/api/settings/ai/test", "POST"],
    ])("answers %s %s with 503 before any route runs", async (path, method) => {
      const response = await respond(path, method);
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual(noDatabaseBody);
      expect(response.headers.get("x-middleware-next")).toBeNull();
    });

    it.each(["/api/shared/x.png", "/api/track/abc/pixel.gif"])(
      "answers %s with 503 like every other API path",
      async (path) => {
        const response = await respond(path);
        expect(response.status).toBe(503);
        expect(await response.json()).toEqual(noDatabaseBody);
        expectSecurityHeaders(response);
      },
    );

    it("answers a session request as signed out", async () => {
      const response = await respond("/api/auth/session");
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toContain(
        "application/json",
      );
      expect(await response.text()).toBe("null");
      expectSecurityHeaders(response);
    });

    it("marks the signed-out answer as coming from a site with no database", async () => {
      const response = await respond("/api/auth/session");
      expect(response.headers.get(siteDatabaseHeader)).toBe(siteWithoutDatabase);
    });

    it("marks no other answer", async () => {
      for (const path of ["/", "/en", "/en/pricing", "/en/app", "/api/messages", "/api/contact-sales"]) {
        const response = await respond(path);
        expect(response.headers.get(siteDatabaseHeader)).toBeNull();
      }
    });

    it("answers a session update with 503", async () => {
      const response = await respond("/api/auth/session", "POST");
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual(noDatabaseBody);
    });

    it("lets the contact form route through", async () => {
      const response = await respond("/api/contact-sales");
      expectPassedThrough(response);
      expectSecurityHeaders(response);
    });

    it("never checks a session", async () => {
      for (const path of [
        "/",
        "/en",
        "/en/auth/signin",
        "/en/app",
        "/api/messages",
        "/api/contact-sales",
      ]) {
        await respond(path);
      }
      expect(sessionChecks).toEqual([]);
    });

    it("never sets up the auth library", async () => {
      for (const path of ["/", "/en", "/en/auth/signin", "/api/messages"]) {
        await respond(path);
      }
      expect(setUpAuth).not.toHaveBeenCalled();
    });
  });

  describe("with a database configured", () => {
    beforeEach(() => {
      vi.stubEnv("DATABASE_URL", "postgresql://app@db.example.test:5432/app");
    });

    it("serves the sign-in page through the session check", async () => {
      const response = await respond("/en/auth/signin");
      expect(sessionChecks).toEqual(["/en/auth/signin"]);
      expectPassedThrough(response);
      expect(response.headers.get("X-Locale")).toBe("en");
    });

    it("lets API routes through the session check", async () => {
      const response = await respond("/api/messages");
      expect(sessionChecks).toEqual(["/api/messages"]);
      expect(response.status).not.toBe(503);
      expectPassedThrough(response);
      expectSecurityHeaders(response);
    });

    it("lets a signed-out mail program fetch the open pixel", async () => {
      const path = "/api/track/abc/pixel.gif";
      const response = await respond(path);
      expect(sessionChecks).toEqual([path]);
      expect(response.status).toBe(200);
      expectPassedThrough(response);
      expect(response.headers.get(siteDatabaseHeader)).toBeNull();
      const signedOutAllowed = await authConfig.callbacks?.authorized?.({
        auth: null,
        request: new NextRequest(`http://localhost${path}`),
      });
      expect(signedOutAllowed).toBe(true);
    });

    it("passes session lookups through the session check unmarked", async () => {
      const response = await respond("/api/auth/session");
      expect(sessionChecks).toEqual(["/api/auth/session"]);
      expectPassedThrough(response);
      expect(response.headers.get(siteDatabaseHeader)).toBeNull();
    });

    it("serves public pages through the session check", async () => {
      const response = await respond("/en/pricing");
      expect(sessionChecks).toEqual(["/en/pricing"]);
      expectPassedThrough(response);
      expectSecurityHeaders(response);
    });

    it("serves the status page through the session check", async () => {
      const response = await respond("/en/status");
      expect(sessionChecks).toEqual(["/en/status"]);
      expectPassedThrough(response);
    });

    it("still redirects / to a locale through the session check", async () => {
      const response = await respond("/");
      expect(sessionChecks).toEqual(["/"]);
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe("http://localhost/en");
    });

    it("sets up the auth library once for many requests", async () => {
      for (const path of ["/en", "/en/auth/signin", "/api/messages"]) {
        await respond(path);
      }
      expect(setUpAuth).toHaveBeenCalledTimes(1);
    });
  });
});
