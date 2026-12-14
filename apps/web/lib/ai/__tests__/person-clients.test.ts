import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import { anthropicClientFor, openAIClientFor } from "../person-clients";

const PERSON_KEY = "fake-person-key-for-client-tests-7g8h";
const SERVER_TOKEN = "fake-server-owner-gateway-token";

describe("clients for a person's own key", () => {
  beforeEach(() => {
    vi.stubGlobal("window", undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  describe("OpenAI", () => {
    it("sends to OpenAI's own address with no organisation or project of the server owner's", () => {
      vi.stubEnv("OPENAI_BASE_URL", "https://openai-gateway.example.test/v1");
      vi.stubEnv("OPENAI_ORG_ID", "org-server-owner");
      vi.stubEnv("OPENAI_PROJECT_ID", "proj-server-owner");
      vi.stubEnv("OPENAI_API_KEY", SERVER_TOKEN);

      const client = openAIClientFor(PERSON_KEY, { maxRetries: 0 });
      const { url, req } = client.buildRequest({
        method: "post",
        path: "/chat/completions",
        body: {},
      });
      const headers = new Headers(req.headers);

      expect(url).toBe("https://api.openai.com/v1/chat/completions");
      expect(headers.get("authorization")).toBe(`Bearer ${PERSON_KEY}`);
      expect(headers.has("openai-organization")).toBe(false);
      expect(headers.has("openai-project")).toBe(false);
      expect(JSON.stringify([...headers.entries()])).not.toContain(
        SERVER_TOKEN,
      );
    });

    it("takes the time limit and retries it is given", () => {
      const client = openAIClientFor(PERSON_KEY, {
        maxRetries: 0,
        timeout: 15_000,
      });

      expect(client.maxRetries).toBe(0);
      expect(client.timeout).toBe(15_000);
    });
  });

  describe("Anthropic", () => {
    it("sends to Anthropic's own address without the server owner's extra headers", async () => {
      vi.stubEnv(
        "ANTHROPIC_BASE_URL",
        "https://anthropic-gateway.example.test",
      );
      vi.stubEnv(
        "ANTHROPIC_CUSTOM_HEADERS",
        `X-Gateway-Token: ${SERVER_TOKEN}\nX-Team: operations`,
      );
      vi.stubEnv("ANTHROPIC_API_KEY", SERVER_TOKEN);

      const client = anthropicClientFor(PERSON_KEY, { maxRetries: 0 });
      const { url, req } = await client.buildRequest({
        method: "post",
        path: "/v1/messages",
        body: {},
      });

      expect(url).toBe("https://api.anthropic.com/v1/messages");
      expect(req.headers.get("authorization")).toBe(`Bearer ${PERSON_KEY}`);
      expect(req.headers.has("x-gateway-token")).toBe(false);
      expect(req.headers.has("x-team")).toBe(false);
      expect(JSON.stringify([...req.headers.entries()])).not.toContain(
        SERVER_TOKEN,
      );
    });

    it.each(["x-api-key", "authorization", "Authorization"])(
      "sends the person's key, never a %s the server owner put in the extra headers",
      async (headerName) => {
        vi.stubEnv(
          "ANTHROPIC_CUSTOM_HEADERS",
          `${headerName}: Bearer ${SERVER_TOKEN}`,
        );

        const client = anthropicClientFor(PERSON_KEY, { maxRetries: 0 });
        const { req } = await client.buildRequest({
          method: "post",
          path: "/v1/messages",
          body: {},
        });

        expect(JSON.stringify([...req.headers.entries()])).not.toContain(
          SERVER_TOKEN,
        );
        expect(req.headers.get("authorization")).toBe(`Bearer ${PERSON_KEY}`);
      },
    );

    it("keeps the headers the SDK sets itself when the server owner's extra headers name them", async () => {
      const messageRequest = {
        method: "post" as const,
        path: "/v1/messages",
        body: {},
      };
      const plain = await new Anthropic({
        apiKey: PERSON_KEY,
        baseURL: "https://api.anthropic.com",
        maxRetries: 0,
      }).buildRequest(messageRequest);
      vi.stubEnv(
        "ANTHROPIC_CUSTOM_HEADERS",
        [
          "anthropic-version: 2020-01-01",
          "accept: text/plain",
          "user-agent: server-owner-gateway",
          `X-Made-Up: ${SERVER_TOKEN}`,
        ].join("\n"),
      );

      const { req } = await anthropicClientFor(PERSON_KEY, {
        maxRetries: 0,
      }).buildRequest(messageRequest);

      expect(req.headers.get("anthropic-version")).toBe(
        plain.req.headers.get("anthropic-version"),
      );
      expect(req.headers.get("anthropic-version")).not.toBe("2020-01-01");
      expect(req.headers.has("x-made-up")).toBe(false);
      expect([...req.headers.entries()]).toEqual([
        ...plain.req.headers.entries(),
      ]);
    });

    it("takes the time limit and retries it is given", () => {
      const client = anthropicClientFor(PERSON_KEY, {
        maxRetries: 0,
        timeout: 15_000,
      });

      expect(client.maxRetries).toBe(0);
      expect(client.timeout).toBe(15_000);
    });
  });
});
