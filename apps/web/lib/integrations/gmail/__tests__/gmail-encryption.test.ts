import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  encryptField,
  decryptField,
  encryptJsonField,
  decryptJsonField,
  decryptGmailMessage,
  decryptGmailMessages,
} from "../gmail-encryption";

const TEST_KEY =
  "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2";
const originalEnv = process.env;

describe("gmail-encryption", () => {
  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv, ENCRYPTION_KEY: TEST_KEY };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  describe("encryptField / decryptField", () => {
    it("should round-trip a string field", async () => {
      const original = "John Doe <john@example.com>";
      const encrypted = encryptField(original);
      const decrypted = await decryptField(encrypted);

      expect(encrypted).toMatch(/^enc:v2:/);
      expect(decrypted).toBe(original);
    });

    it("should return empty string for falsy input", async () => {
      expect(encryptField("")).toBe("");
      expect(await decryptField("")).toBe("");
      expect(await decryptField(null)).toBe("");
      expect(await decryptField(undefined)).toBe("");
    });

    it("should pass through plaintext in decryptField", async () => {
      const plaintext = "Already plaintext <user@test.com>";
      const result = await decryptField(plaintext);

      expect(result).toBe(plaintext);
    });

    it("should handle email header with special chars", async () => {
      const original = '"O\'Brien, José" <jose.obrien@company.co.uk>';
      const encrypted = encryptField(original);
      const decrypted = await decryptField(encrypted);

      expect(decrypted).toBe(original);
    });
  });

  describe("encryptJsonField / decryptJsonField", () => {
    it("should round-trip a JSON object", async () => {
      const original = {
        to: "recipient@example.com",
        cc: "cc@example.com",
        subject: "Important: Q4 Report",
        labels: ["INBOX", "IMPORTANT"],
      };

      const encrypted = encryptJsonField(original);
      expect(typeof encrypted).toBe("string");
      expect(encrypted).toMatch(/^enc:v2:/);

      const decrypted = await decryptJsonField(encrypted);
      expect(decrypted).toEqual(original);
    });

    it("should return null for null/undefined input", async () => {
      expect(encryptJsonField(null)).toBeNull();
      expect(encryptJsonField(undefined)).toBeNull();
      expect(await decryptJsonField(null)).toBeNull();
      expect(await decryptJsonField(undefined)).toBeNull();
    });

    it("should handle arrays", async () => {
      const original = [
        { filename: "report.pdf", size: 1024 },
        { filename: "image.png", size: 2048 },
      ];

      const encrypted = encryptJsonField(original);
      const decrypted = await decryptJsonField(encrypted);

      expect(decrypted).toEqual(original);
    });

    it("should pass through raw JSON objects in decryptJsonField", async () => {
      const rawObj = { to: "user@test.com", subject: "Test" };
      const result = await decryptJsonField(rawObj);

      expect(result).toEqual(rawObj);
    });

    it("should handle metadata with nested structures", async () => {
      const metadata = {
        to: "a@b.com, c@d.com",
        cc: undefined,
        subject: "Re: Meeting tomorrow",
        labels: ["INBOX", "UNREAD", "CATEGORY_PERSONAL"],
      };

      const encrypted = encryptJsonField(metadata);
      const decrypted =
        await decryptJsonField<typeof metadata>(encrypted);

      expect(decrypted?.to).toBe(metadata.to);
      expect(decrypted?.subject).toBe(metadata.subject);
      expect(decrypted?.labels).toEqual(metadata.labels);
    });
  });

  describe("decryptGmailMessage", () => {
    it("should decrypt all encrypted fields on a message", async () => {
      const originalFrom = "Alice <alice@example.com>";
      const originalMetadata = {
        to: "bob@example.com",
        cc: "carol@example.com",
        subject: "Weekly sync",
      };
      const originalAttachments = [{ filename: "notes.txt", size: 512 }];

      const encryptedMsg = {
        id: "msg-123",
        from: encryptField(originalFrom),
        metadata: encryptJsonField(originalMetadata),
        attachments: encryptJsonField(originalAttachments),
        content: "",
        sentAt: new Date(),
      };

      const decrypted = await decryptGmailMessage(encryptedMsg);

      expect(decrypted.from).toBe(originalFrom);
      expect(decrypted.metadata).toEqual(originalMetadata);
      expect(decrypted.attachments).toEqual(originalAttachments);
      expect(decrypted.id).toBe("msg-123");
      expect(decrypted.content).toBe("");
    });

    it("should handle plaintext fields (backward compat)", async () => {
      const msg = {
        id: "legacy-1",
        from: "Plaintext Sender <plain@test.com>",
        metadata: { to: "someone@test.com", subject: "Old msg" },
        attachments: null,
        content: "some content",
      };

      const decrypted = await decryptGmailMessage(msg);

      expect(decrypted.from).toBe("Plaintext Sender <plain@test.com>");
      expect(decrypted.metadata).toEqual({
        to: "someone@test.com",
        subject: "Old msg",
      });
      expect(decrypted.attachments).toBeNull();
    });
  });

  describe("decryptGmailMessages (batch)", () => {
    it("should decrypt a batch of messages", async () => {
      const messages = [
        {
          id: "1",
          from: encryptField("Alice <a@b.com>"),
          metadata: encryptJsonField({ subject: "First" }),
          content: "",
        },
        {
          id: "2",
          from: encryptField("Bob <b@c.com>"),
          metadata: encryptJsonField({ subject: "Second" }),
          content: "",
        },
        {
          id: "3",
          from: "Charlie <c@d.com>",
          metadata: { subject: "Third (plaintext)" },
          content: "",
        },
      ];

      const decrypted = await decryptGmailMessages(messages);

      expect(decrypted).toHaveLength(3);
      expect(decrypted[0].from).toBe("Alice <a@b.com>");
      expect(decrypted[1].from).toBe("Bob <b@c.com>");
      expect(decrypted[2].from).toBe("Charlie <c@d.com>");
      expect(decrypted[0].metadata).toEqual({ subject: "First" });
      expect(decrypted[1].metadata).toEqual({ subject: "Second" });
      expect(decrypted[2].metadata).toEqual({ subject: "Third (plaintext)" });
    });

    it("should handle empty array", async () => {
      const result = await decryptGmailMessages([]);
      expect(result).toEqual([]);
    });
  });

  describe("end-to-end: write → store → read", () => {
    it("should encrypt on write and decrypt on read like the sync/API flow", async () => {
      // Simulate sync.ts saveMessage() encrypting fields
      const gmailMessage = {
        from: "Sender Name <sender@gmail.com>",
        to: "recipient@company.com",
        cc: "manager@company.com",
        subject: "Project update: Q1 deliverables",
        labels: ["INBOX", "UNREAD"],
        attachments: [
          { filename: "report.pdf", mimeType: "application/pdf", size: 45000 },
        ],
      };

      const storedMessage = {
        id: "db-msg-id",
        from: encryptField(gmailMessage.from),
        content: "",
        metadata: encryptJsonField({
          to: gmailMessage.to,
          cc: gmailMessage.cc,
          subject: gmailMessage.subject,
          labels: gmailMessage.labels,
        }),
        attachments: encryptJsonField(gmailMessage.attachments),
      };

      const storedConversation = {
        title: encryptField(gmailMessage.subject),
      };

      // Verify stored data is encrypted (not readable)
      expect(storedMessage.from).toMatch(/^enc:v2:/);
      expect(storedMessage.from).not.toContain("sender@gmail.com");
      expect(storedMessage.metadata).toMatch(/^enc:v2:/);
      expect(storedConversation.title).toMatch(/^enc:v2:/);
      expect(storedConversation.title).not.toContain("Q1 deliverables");

      // Simulate API route decrypting for response
      const decryptedFrom = await decryptField(storedMessage.from);
      const decryptedMetadata = await decryptJsonField<{
        to: string;
        cc: string;
        subject: string;
        labels: string[];
      }>(storedMessage.metadata);
      const decryptedAttachments =
        await decryptJsonField<typeof gmailMessage.attachments>(
          storedMessage.attachments,
        );
      const decryptedTitle = await decryptField(storedConversation.title);

      expect(decryptedFrom).toBe(gmailMessage.from);
      expect(decryptedMetadata?.to).toBe(gmailMessage.to);
      expect(decryptedMetadata?.cc).toBe(gmailMessage.cc);
      expect(decryptedMetadata?.subject).toBe(gmailMessage.subject);
      expect(decryptedMetadata?.labels).toEqual(gmailMessage.labels);
      expect(decryptedAttachments).toEqual(gmailMessage.attachments);
      expect(decryptedTitle).toBe(gmailMessage.subject);
    });

    it("should handle the sendReply decryption flow", async () => {
      // Original message stored encrypted
      const storedOriginal = {
        from: encryptField("Original Sender <original@test.com>"),
        metadata: encryptJsonField({
          to: "me@company.com",
          subject: "Need help",
        }),
      };

      // sendReply() decrypts to read the original
      const decryptedFrom = await decryptField(storedOriginal.from);
      const decryptedMeta = await decryptJsonField<{
        to?: string;
        subject?: string;
      }>(storedOriginal.metadata);

      expect(decryptedFrom).toBe("Original Sender <original@test.com>");
      expect(decryptedMeta?.subject).toBe("Need help");

      // Then encrypts the outbound reply
      const replyStored = {
        from: encryptField(decryptedMeta?.to || decryptedFrom),
        metadata: encryptJsonField({
          inReplyTo: "original-id",
          subject: `Re: ${decryptedMeta?.subject}`,
        }),
      };

      expect(replyStored.from).toMatch(/^enc:v2:/);
      const replyFrom = await decryptField(replyStored.from);
      const replyMeta = await decryptJsonField<{
        inReplyTo: string;
        subject: string;
      }>(replyStored.metadata);

      expect(replyFrom).toBe("me@company.com");
      expect(replyMeta?.subject).toBe("Re: Need help");
    });
  });
});
