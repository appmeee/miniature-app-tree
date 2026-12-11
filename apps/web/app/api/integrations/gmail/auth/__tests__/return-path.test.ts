import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { mockAuth, mockChannelCount, mockUserFindUnique } = vi.hoisted(() => {
  vi.stubEnv("GOOGLE_CLIENT_ID", "gmail-client-id");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "gmail-client-secret");
  return {
    mockAuth: vi.fn(),
    mockChannelCount: vi.fn(),
    mockUserFindUnique: vi.fn(),
  };
});

vi.mock("@/auth", () => ({ auth: mockAuth }));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    channel: { count: mockChannelCount },
    user: { findUnique: mockUserFindUnique },
  },
}));

vi.mock("@/lib/integrations/gmail/client", () => ({
  GmailClient: class {
    async getAuthUrl(state: string) {
      return `https://accounts.google.com/o/oauth2/v2/auth?state=${state}`;
    }
    async handleCallback() {
      return undefined;
    }
  },
}));

vi.mock("@/lib/integrations/gmail/sync", () => ({
  GmailSyncService: class {
    syncMessages() {
      return Promise.resolve({});
    }
  },
}));

vi.mock("googleapis", () => ({
  google: {
    auth: {
      OAuth2: class {
        async getToken() {
          return { tokens: {} };
        }
        setCredentials() {
          return undefined;
        }
      },
    },
    gmail: () => ({
      users: {
        getProfile: async () => ({
          data: { emailAddress: "person@example.test" },
        }),
      },
    }),
  },
}));

import { GET } from "../route";

const routeUrl = "http://localhost:3000/api/integrations/gmail/auth";

const returnUrlInState = (location: string) => {
  const encoded = location.match(/state=([^&]+)/)?.[1];
  if (!encoded) {
    throw new Error(`no state in ${location}`);
  }
  return JSON.parse(Buffer.from(encoded, "base64").toString()).returnUrl;
};

const stateFor = (returnUrl: string) =>
  encodeURIComponent(
    Buffer.from(JSON.stringify({ userId: "user-1", returnUrl })).toString(
      "base64",
    ),
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  mockAuth.mockResolvedValue({ user: { id: "user-1" } });
  mockUserFindUnique.mockResolvedValue({ planId: "free" });
  mockChannelCount.mockResolvedValue(0);
});

afterAll(() => {
  vi.unstubAllEnvs();
});

describe("Gmail connect return path", () => {
  it.each(["/\\other.example", "//other.example", "https://other.example/"])(
    "keeps %s out of the OAuth state",
    async (returnUrl) => {
      const response = await GET(
        new NextRequest(`${routeUrl}?returnUrl=${encodeURIComponent(returnUrl)}`),
      );

      expect(returnUrlInState(response.headers.get("location") ?? "")).toBe(
        "/app?success=gmail",
      );
    },
  );

  it("keeps a path on this site in the OAuth state", async () => {
    const response = await GET(
      new NextRequest(`${routeUrl}?returnUrl=${encodeURIComponent("/en/app/settings")}`),
    );

    expect(returnUrlInState(response.headers.get("location") ?? "")).toBe(
      "/en/app/settings",
    );
  });

  it("returns to this site when the state names another site", async () => {
    const response = await GET(
      new NextRequest(`${routeUrl}?code=code&state=${stateFor("/\\other.example")}`),
    );

    const location = new URL(response.headers.get("location") ?? "");
    expect(location.origin).toBe("http://localhost:3000");
    expect(location.pathname).toBe("/app");
    expect(location.searchParams.get("success")).toBe("gmail");
  });
});
