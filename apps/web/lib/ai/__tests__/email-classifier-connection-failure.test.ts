import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { completeMock } = vi.hoisted(() => ({ completeMock: vi.fn() }));

vi.mock("../provider", () => ({ complete: completeMock }));

import { classifyEmail, classifyEmailBatch } from "../email-classifier";
import { classifyWithCustomLabels } from "../custom-classifier";
import { AIConnectionError } from "../connection-errors";

const requester = { userId: "user-1" };
const email = {
  subject: "Quarterly numbers",
  body: "Could you send the quarterly numbers when you can?",
  sender: "dana@example.com",
};

describe("email classification and a person's own AI connection", () => {
  let error: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    completeMock.mockReset();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    error = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("classifyEmail lets the connection failure through instead of no category", async () => {
    const failure = new AIConnectionError("invalid_key");
    completeMock.mockRejectedValue(failure);

    await expect(classifyEmail(requester, email)).rejects.toBe(failure);
    expect(error).not.toHaveBeenCalled();
  });

  it("classifyEmail still gives no category after any other failure", async () => {
    completeMock.mockRejectedValue(new Error("provider timed out"));

    await expect(classifyEmail(requester, email)).resolves.toEqual({
      category: null,
      confidence: 0,
    });
  });

  it("classifyEmailBatch stops at the connection failure instead of trying each email", async () => {
    const failure = new AIConnectionError("invalid_key");
    completeMock.mockRejectedValue(failure);

    await expect(
      classifyEmailBatch(requester, [email, email, email]),
    ).rejects.toBe(failure);
    expect(completeMock).toHaveBeenCalledTimes(1);
  });

  it("classifyEmailBatch still tries each email after any other failure", async () => {
    completeMock.mockRejectedValue(new Error("provider timed out"));

    await expect(
      classifyEmailBatch(requester, [email, email]),
    ).resolves.toEqual({
      results: [
        { category: null, confidence: 0 },
        { category: null, confidence: 0 },
      ],
      processedCount: 2,
      failedCount: 0,
    });
    expect(completeMock).toHaveBeenCalledTimes(3);
  });

  it("classifyWithCustomLabels lets the connection failure through instead of no labels", async () => {
    const failure = new AIConnectionError("invalid_key");
    completeMock.mockRejectedValue(failure);

    await expect(
      classifyWithCustomLabels(requester, email, [
        { name: "Finance", prompt: "Money and reporting", color: "#000000" },
      ]),
    ).rejects.toBe(failure);
    expect(error).not.toHaveBeenCalled();
  });
});
