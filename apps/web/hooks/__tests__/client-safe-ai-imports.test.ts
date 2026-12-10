import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/ai/provider", () => {
  throw new Error("Browser code must not load the server AI layer");
});
vi.mock("@/lib/db/prisma", () => {
  throw new Error("Browser code must not load the database client");
});

describe("browser code that touches AI features", () => {
  it("loads without the server AI layer or the database client", async () => {
    const hook = await import("../use-meeting-detection");

    expect(hook.useMeetingDetection).toBeTypeOf("function");
  });

  it("still spots a likely meeting request without asking an AI", async () => {
    const { mightContainMeeting } =
      await import("@/lib/agent/capabilities/meeting-signals");

    expect(mightContainMeeting("Can we sync tomorrow at 3pm?")).toBe(true);
    expect(mightContainMeeting("Thanks for the update")).toBe(false);
  });

  it("lets the AI settings screen load without the server AI layer or the database client", async () => {
    const section = await import("@/components/settings/ai-connection-section");

    expect(section.AIConnectionSection).toBeTypeOf("function");
  });
});
