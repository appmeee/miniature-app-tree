import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { sendEmail } = vi.hoisted(() => ({ sendEmail: vi.fn() }));

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: sendEmail };
  },
}));

const pageBody = {
  name: "Test Visitor",
  email: "visitor@example.test",
  company: "",
  teamSize: "",
  interest: "enterprise",
  message: "",
};

const notSentBody = { error: "Your message could not be sent." };

const sent = { data: { id: "email_1" }, error: null, headers: null };
const rejected = {
  data: null,
  error: { name: "application_error", message: "Mail service failed", statusCode: 500 },
  headers: null,
};

let requestNumber = 0;

const postRaw = async (body: string, address?: string) => {
  requestNumber += 1;
  const { POST } = await import("../route");
  return POST(
    new NextRequest("http://localhost/api/contact-sales", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": address ?? `203.0.113.${requestNumber}`,
      },
      body,
    }),
  );
};

const submit = (body: unknown, address?: string) =>
  postRaw(JSON.stringify(body), address);

const unvalidatedBodies = [
  ["malformed JSON", "{"],
  ["an empty body", ""],
  ["a body that fails validation", JSON.stringify({ name: "Visitor" })],
];

describe("POST /api/contact-sales", () => {
  beforeEach(() => {
    vi.resetModules();
    sendEmail.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubEnv("RESEND_API_KEY", undefined);
    vi.stubEnv("SALES_EMAIL", undefined);
    vi.stubEnv("ADMIN_EMAIL", undefined);
    vi.stubEnv("SUPPORT_EMAIL", undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  describe("when mail cannot be sent", () => {
    it("answers 503 when no mail key is configured", async () => {
      vi.stubEnv("SALES_EMAIL", "sales@example.test");
      const response = await submit(pageBody);
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual(notSentBody);
      expect(sendEmail).not.toHaveBeenCalled();
    });

    it("gives the support address when SUPPORT_EMAIL is set", async () => {
      vi.stubEnv("SUPPORT_EMAIL", "help@example.test");
      const response = await submit(pageBody);
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({
        ...notSentBody,
        supportEmail: "help@example.test",
      });
    });

    it("answers 503 when no team address is configured", async () => {
      vi.stubEnv("RESEND_API_KEY", "mail-key-for-tests");
      const response = await submit(pageBody);
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual(notSentBody);
      expect(sendEmail).not.toHaveBeenCalled();
    });

    it("answers 503 when the mail service rejects the team notification", async () => {
      vi.stubEnv("RESEND_API_KEY", "mail-key-for-tests");
      vi.stubEnv("SALES_EMAIL", "sales@example.test");
      sendEmail.mockResolvedValue(rejected);
      const response = await submit(pageBody);
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual(notSentBody);
      expect(sendEmail).toHaveBeenCalledTimes(1);
    });

    it("answers 503 when sending the team notification throws", async () => {
      vi.stubEnv("RESEND_API_KEY", "mail-key-for-tests");
      vi.stubEnv("SALES_EMAIL", "sales@example.test");
      sendEmail.mockRejectedValue(new Error("network down"));
      const response = await submit(pageBody);
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual(notSentBody);
    });
  });

  describe("when mail can be sent", () => {
    beforeEach(() => {
      vi.stubEnv("RESEND_API_KEY", "mail-key-for-tests");
      vi.stubEnv("SALES_EMAIL", "sales@example.test");
    });

    it("sends the team notification first, then the confirmation", async () => {
      sendEmail.mockResolvedValue(sent);
      const response = await submit(pageBody);
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ success: true });
      expect(sendEmail.mock.calls.map(([email]) => email.to)).toEqual([
        "sales@example.test",
        "visitor@example.test",
      ]);
    });

    it("still answers 200 when only the confirmation fails", async () => {
      sendEmail.mockResolvedValueOnce(sent).mockResolvedValueOnce(rejected);
      const response = await submit(pageBody);
      expect(response.status).toBe(200);
    });

    it("accepts the form with no team size picked", async () => {
      sendEmail.mockResolvedValue(sent);
      const response = await submit(pageBody);
      expect(response.status).toBe(200);
      expect(sendEmail.mock.calls[0][0].subject).toContain(
        "Team size not specified",
      );
    });

    it("sends to ADMIN_EMAIL when SALES_EMAIL is not set", async () => {
      vi.stubEnv("SALES_EMAIL", undefined);
      vi.stubEnv("ADMIN_EMAIL", "admin@example.test");
      sendEmail.mockResolvedValue(sent);
      const response = await submit(pageBody);
      expect(response.status).toBe(200);
      expect(sendEmail.mock.calls[0][0].to).toBe("admin@example.test");
    });

    it.each(["enterprise", "business", "demo", "partnership"])(
      "still accepts the earlier interest %s",
      async (interest) => {
        sendEmail.mockResolvedValue(sent);
        const response = await submit({ ...pageBody, interest });
        expect(response.status).toBe(200);
      },
    );

    it.each([
      ["setup", "Set it up for me"],
      ["setup-team", "Set it up for my team"],
      ["partnership", "Partnership"],
      ["other", "Something else"],
    ])("accepts %s and names it %s in the team notification", async (interest, label) => {
      sendEmail.mockResolvedValue(sent);
      const response = await submit({ ...pageBody, interest });
      expect(response.status).toBe(200);
      expect(sendEmail.mock.calls[0][0].html).toContain(label);
    });

    it.each([
      ["enterprise", "Enterprise Plan"],
      ["business", "Business Plan"],
      ["demo", "Request a Demo"],
    ])("names the earlier interest %s as %s", async (interest, label) => {
      sendEmail.mockResolvedValue(sent);
      await submit({ ...pageBody, interest });
      expect(sendEmail.mock.calls[0][0].html).toContain(label);
    });

    it("words the subject and heading as a contact request", async () => {
      sendEmail.mockResolvedValue(sent);
      await submit({ ...pageBody, company: "Acme", teamSize: "1-10" });
      const [team] = sendEmail.mock.calls[0];
      expect(team.subject).toBe("Contact request: Acme (1-10)");
      expect(team.html).toContain("New contact request");
      expect(team.html).not.toContain("Enterprise Inquiry");
      expect(team.from).toBe("AppMeee <sales@mail.appmeee.com>");
    });

    it("still rejects an unknown interest", async () => {
      const response = await submit({ ...pageBody, interest: "unknown" });
      expect(response.status).toBe(400);
      expect(sendEmail).not.toHaveBeenCalled();
    });

    it("rejects an email longer than 254 characters", async () => {
      const response = await submit({
        ...pageBody,
        email: `${"a".repeat(64)}@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(57)}.test`,
      });
      expect(response.status).toBe(400);
      expect(sendEmail).not.toHaveBeenCalled();
    });

    it("still rejects an invalid email address", async () => {
      const response = await submit({ ...pageBody, email: "not-an-address" });
      expect(response.status).toBe(400);
      expect(sendEmail).not.toHaveBeenCalled();
    });
  });

  describe("when the caller's address is not available", () => {
    beforeEach(() => {
      vi.stubEnv("RESEND_API_KEY", "mail-key-for-tests");
      vi.stubEnv("SALES_EMAIL", "sales@example.test");
      vi.stubEnv("TRUST_PROXY", "false");
      sendEmail.mockResolvedValue(sent);
    });

    it("counts every such caller together, twenty an hour", async () => {
      for (let count = 0; count < 20; count += 1) {
        const response = await submit({
          ...pageBody,
          email: `visitor-${count}@example.test`,
        });
        expect(response.status).toBe(200);
      }

      const twentyFirst = await submit({
        ...pageBody,
        email: "visitor-20@example.test",
      });

      expect(twentyFirst.status).toBe(429);
      expect(await twentyFirst.json()).toMatchObject({
        error: "Too many requests. Please try again later.",
      });
    });

    it.each(unvalidatedBodies)(
      "uses none of the shared count for requests with %s",
      async (_label, body) => {
        for (let count = 0; count < 40; count += 1) {
          expect((await postRaw(body)).status).not.toBe(429);
        }

        for (let count = 0; count < 20; count += 1) {
          const response = await submit({
            ...pageBody,
            email: `visitor-${count}@example.test`,
          });
          expect(response.status).toBe(200);
        }
        const twentyFirst = await submit({
          ...pageBody,
          email: "visitor-20@example.test",
        });
        expect(twentyFirst.status).toBe(429);
      },
    );
  });

  describe("when the caller has an address", () => {
    beforeEach(() => {
      vi.stubEnv("RESEND_API_KEY", "mail-key-for-tests");
      vi.stubEnv("SALES_EMAIL", "sales@example.test");
      sendEmail.mockResolvedValue(sent);
    });

    it("keeps three requests an hour from one address", async () => {
      for (let count = 0; count < 3; count += 1) {
        const response = await submit(
          { ...pageBody, email: `visitor-${count}@example.test` },
          "198.51.100.7",
        );
        expect(response.status).toBe(200);
      }

      const fourth = await submit(
        { ...pageBody, email: "visitor-3@example.test" },
        "198.51.100.7",
      );

      expect(fourth.status).toBe(429);
    });
  });

  describe("confirmations to the address typed in the form", () => {
    beforeEach(() => {
      vi.stubEnv("RESEND_API_KEY", "mail-key-for-tests");
      vi.stubEnv("SALES_EMAIL", "sales@example.test");
      sendEmail.mockResolvedValue(sent);
    });

    const confirmationsSent = () =>
      sendEmail.mock.calls.filter(([email]) => email.to !== "sales@example.test")
        .length;

    it("goes out at most twice a day to one recipient", async () => {
      const spellings = [
        "visitor@example.test",
        "Visitor@Example.test",
        "VISITOR@EXAMPLE.TEST",
      ];
      for (const email of spellings) {
        const response = await submit({ ...pageBody, email });
        expect(response.status).toBe(200);
        expect(await response.json()).toMatchObject({ success: true });
      }

      expect(confirmationsSent()).toBe(2);
      expect(
        sendEmail.mock.calls.filter(([email]) => email.to === "sales@example.test"),
      ).toHaveLength(3);
    });

    it("still goes out to another recipient", async () => {
      for (let count = 0; count < 3; count += 1) {
        await submit(pageBody);
      }

      await submit({ ...pageBody, email: "someone-else@example.test" });

      expect(sendEmail.mock.calls.at(-1)?.[0].to).toBe(
        "someone-else@example.test",
      );
    });
  });
});
