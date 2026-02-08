import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  encrypt,
  decrypt,
  encryptCredentials,
  decryptCredentials,
  generateSecureToken,
  hashData,
  encryptMessageContent,
  decryptMessageContent,
  isMessageEncrypted,
  encryptMessage,
  decryptMessage,
  encryptFast,
  decryptFast,
  decryptAny,
} from "../encryption";

// Store original env
const originalEnv = process.env;

describe("encryption", () => {
  beforeEach(() => {
    // Reset env before each test
    vi.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  describe("encrypt/decrypt", () => {
    const testPassword = "test-password-123";

    it("should encrypt and decrypt text correctly", async () => {
      const plaintext = "Hello, World!";
      const encrypted = await encrypt(plaintext, testPassword);
      const decrypted = await decrypt(encrypted, testPassword);

      expect(decrypted).toBe(plaintext);
    });

    it("should produce different ciphertext for same input (random salt/iv)", async () => {
      const plaintext = "Same text";
      const encrypted1 = await encrypt(plaintext, testPassword);
      const encrypted2 = await encrypt(plaintext, testPassword);

      expect(encrypted1).not.toBe(encrypted2);
    });

    it("should handle empty string", async () => {
      const plaintext = "";
      const encrypted = await encrypt(plaintext, testPassword);
      const decrypted = await decrypt(encrypted, testPassword);

      expect(decrypted).toBe(plaintext);
    });

    it("should handle unicode characters", async () => {
      const plaintext =
        "Hello, World! \u4F60\u597D \uD83D\uDE00 \u00E9\u00E8\u00EA";
      const encrypted = await encrypt(plaintext, testPassword);
      const decrypted = await decrypt(encrypted, testPassword);

      expect(decrypted).toBe(plaintext);
    });

    it("should handle long text", async () => {
      const plaintext = "A".repeat(10000);
      const encrypted = await encrypt(plaintext, testPassword);
      const decrypted = await decrypt(encrypted, testPassword);

      expect(decrypted).toBe(plaintext);
    });

    it("should handle special characters", async () => {
      const plaintext = "!@#$%^&*()_+-=[]{}|;':\",./<>?\n\t\r";
      const encrypted = await encrypt(plaintext, testPassword);
      const decrypted = await decrypt(encrypted, testPassword);

      expect(decrypted).toBe(plaintext);
    });

    it("should handle JSON strings", async () => {
      const plaintext = JSON.stringify({
        key: "value",
        nested: { arr: [1, 2, 3] },
      });
      const encrypted = await encrypt(plaintext, testPassword);
      const decrypted = await decrypt(encrypted, testPassword);

      expect(decrypted).toBe(plaintext);
      expect(JSON.parse(decrypted)).toEqual({
        key: "value",
        nested: { arr: [1, 2, 3] },
      });
    });

    it("should fail decryption with wrong password", async () => {
      const plaintext = "Secret message";
      const encrypted = await encrypt(plaintext, testPassword);

      await expect(decrypt(encrypted, "wrong-password")).rejects.toThrow(
        "Failed to decrypt data",
      );
    });

    it("should fail decryption with corrupted data", async () => {
      const plaintext = "Secret message";
      const encrypted = await encrypt(plaintext, testPassword);

      // Corrupt the data by changing some characters
      const corrupted = encrypted.slice(0, 10) + "XXXXX" + encrypted.slice(15);

      await expect(decrypt(corrupted, testPassword)).rejects.toThrow(
        "Failed to decrypt data",
      );
    });

    it("should fail decryption with invalid base64", async () => {
      await expect(
        decrypt("not-valid-base64!!!", testPassword),
      ).rejects.toThrow("Failed to decrypt data");
    });

    it("should fail decryption with truncated data", async () => {
      const plaintext = "Secret message";
      const encrypted = await encrypt(plaintext, testPassword);

      // Truncate the data
      const truncated = encrypted.slice(0, 20);

      await expect(decrypt(truncated, testPassword)).rejects.toThrow(
        "Failed to decrypt data",
      );
    });

    it("should handle passwords with special characters", async () => {
      const specialPassword = "!@#$%^&*()_+\u4F60\u597D";
      const plaintext = "Test message";
      const encrypted = await encrypt(plaintext, specialPassword);
      const decrypted = await decrypt(encrypted, specialPassword);

      expect(decrypted).toBe(plaintext);
    });

    it("should produce base64 encoded output", async () => {
      const plaintext = "Test";
      const encrypted = await encrypt(plaintext, testPassword);

      // Check if output is valid base64
      expect(() => Buffer.from(encrypted, "base64")).not.toThrow();
      expect(encrypted).toMatch(/^[A-Za-z0-9+/]+=*$/);
    });
  });

  describe("encryptCredentials/decryptCredentials", () => {
    const testEncryptionKey = "a".repeat(64); // 64 hex chars = 32 bytes

    beforeEach(() => {
      process.env.ENCRYPTION_KEY = testEncryptionKey;
    });

    it("should encrypt and decrypt credentials object", async () => {
      const credentials = {
        access_token: "token123",
        refresh_token: "refresh456",
        expires_at: 1234567890,
      };

      const encrypted = await encryptCredentials(credentials);
      const decrypted = await decryptCredentials(encrypted);

      expect(decrypted).toEqual(credentials);
    });

    it("should handle nested objects", async () => {
      const credentials = {
        tokens: {
          access: "access123",
          refresh: "refresh456",
        },
        metadata: {
          scopes: ["read", "write"],
          user: { id: "123", email: "test@example.com" },
        },
      };

      const encrypted = await encryptCredentials(credentials);
      const decrypted = await decryptCredentials(encrypted);

      expect(decrypted).toEqual(credentials);
    });

    it("should handle arrays in credentials", async () => {
      const credentials = {
        tokens: ["token1", "token2"],
        permissions: [{ name: "read" }, { name: "write" }],
      };

      const encrypted = await encryptCredentials(credentials);
      const decrypted = await decryptCredentials(encrypted);

      expect(decrypted).toEqual(credentials);
    });

    it("should handle empty object", async () => {
      const credentials = {};

      const encrypted = await encryptCredentials(credentials);
      const decrypted = await decryptCredentials(encrypted);

      expect(decrypted).toEqual(credentials);
    });

    it("should throw when ENCRYPTION_KEY is not set (encrypt)", async () => {
      delete process.env.ENCRYPTION_KEY;

      await expect(encryptCredentials({ token: "test" })).rejects.toThrow(
        "ENCRYPTION_KEY not configured",
      );
    });

    it("should throw when ENCRYPTION_KEY is not set (decrypt)", async () => {
      const credentials = { token: "test" };
      const encrypted = await encryptCredentials(credentials);

      delete process.env.ENCRYPTION_KEY;

      await expect(decryptCredentials(encrypted)).rejects.toThrow(
        "ENCRYPTION_KEY not configured",
      );
    });

    it("should handle credentials with special characters", async () => {
      const credentials = {
        token: "Bearer abc123!@#$%^&*()",
        secret: "\u4F60\u597D\uD83D\uDE00",
      };

      const encrypted = await encryptCredentials(credentials);
      const decrypted = await decryptCredentials(encrypted);

      expect(decrypted).toEqual(credentials);
    });

    it("should fail decryption with different ENCRYPTION_KEY", async () => {
      const credentials = { token: "test" };
      const encrypted = await encryptCredentials(credentials);

      // Change the key
      process.env.ENCRYPTION_KEY = "b".repeat(64);

      await expect(decryptCredentials(encrypted)).rejects.toThrow(
        "Failed to decrypt data",
      );
    });
  });

  describe("generateSecureToken", () => {
    it("should generate token of default length (32 bytes = 64 hex chars)", () => {
      const token = generateSecureToken();

      expect(token).toHaveLength(64);
      expect(token).toMatch(/^[0-9a-f]+$/);
    });

    it("should generate token of specified length", () => {
      const token = generateSecureToken(16);

      expect(token).toHaveLength(32); // 16 bytes = 32 hex chars
      expect(token).toMatch(/^[0-9a-f]+$/);
    });

    it("should generate unique tokens", () => {
      const tokens = new Set<string>();

      for (let i = 0; i < 100; i++) {
        tokens.add(generateSecureToken());
      }

      expect(tokens.size).toBe(100);
    });

    it("should handle length of 1", () => {
      const token = generateSecureToken(1);

      expect(token).toHaveLength(2); // 1 byte = 2 hex chars
    });

    it("should handle large lengths", () => {
      const token = generateSecureToken(256);

      expect(token).toHaveLength(512);
      expect(token).toMatch(/^[0-9a-f]+$/);
    });
  });

  describe("hashData", () => {
    it("should produce consistent hash for same input", () => {
      const data = "test-data";
      const hash1 = hashData(data);
      const hash2 = hashData(data);

      expect(hash1).toBe(hash2);
    });

    it("should produce 64 character hex string (SHA-256)", () => {
      const hash = hashData("test");

      expect(hash).toHaveLength(64);
      expect(hash).toMatch(/^[0-9a-f]+$/);
    });

    it("should produce different hashes for different inputs", () => {
      const hash1 = hashData("data1");
      const hash2 = hashData("data2");

      expect(hash1).not.toBe(hash2);
    });

    it("should handle empty string", () => {
      const hash = hashData("");

      expect(hash).toHaveLength(64);
      // SHA-256 of empty string
      expect(hash).toBe(
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      );
    });

    it("should handle unicode characters", () => {
      const hash = hashData("\u4F60\u597D\uD83D\uDE00");

      expect(hash).toHaveLength(64);
      expect(hash).toMatch(/^[0-9a-f]+$/);
    });

    it("should handle long strings", () => {
      const hash = hashData("A".repeat(10000));

      expect(hash).toHaveLength(64);
      expect(hash).toMatch(/^[0-9a-f]+$/);
    });

    it("should be case sensitive", () => {
      const hash1 = hashData("Test");
      const hash2 = hashData("test");

      expect(hash1).not.toBe(hash2);
    });
  });

  describe("encryptMessageContent", () => {
    const testEncryptionKey = "c".repeat(64);

    beforeEach(() => {
      process.env.ENCRYPTION_KEY = testEncryptionKey;
    });

    it("should encrypt message content with prefix", async () => {
      const content = "Hello, this is a secret message";
      const encrypted = await encryptMessageContent(content);

      expect(encrypted).toMatch(/^enc:v1:/);
    });

    it("should return empty string as-is", async () => {
      const result = await encryptMessageContent("");

      expect(result).toBe("");
    });

    it("should return content unencrypted when ENCRYPTION_KEY is not set", async () => {
      delete process.env.ENCRYPTION_KEY;

      const content = "Unencrypted message";
      const consoleSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      const result = await encryptMessageContent(content);

      expect(result).toBe(content);
      expect(consoleSpy).toHaveBeenCalledWith(
        "ENCRYPTION_KEY not set - storing message content unencrypted",
      );
    });

    it("should handle HTML content", async () => {
      const content = "<p>Hello <strong>World</strong></p>";
      const encrypted = await encryptMessageContent(content);

      expect(encrypted).toMatch(/^enc:v1:/);
    });
  });

  describe("decryptMessageContent", () => {
    const testEncryptionKey = "d".repeat(64);

    beforeEach(() => {
      process.env.ENCRYPTION_KEY = testEncryptionKey;
    });

    it("should decrypt encrypted message content", async () => {
      const originalContent = "Secret message";
      const encrypted = await encryptMessageContent(originalContent);
      const decrypted = await decryptMessageContent(encrypted);

      expect(decrypted).toBe(originalContent);
    });

    it("should return empty string as-is", async () => {
      const result = await decryptMessageContent("");

      expect(result).toBe("");
    });

    it("should return legacy unencrypted content as-is", async () => {
      const legacyContent = "This is old unencrypted content";
      const result = await decryptMessageContent(legacyContent);

      expect(result).toBe(legacyContent);
    });

    it("should throw when decrypting without ENCRYPTION_KEY", async () => {
      const encrypted = await encryptMessageContent("test");

      delete process.env.ENCRYPTION_KEY;

      await expect(decryptMessageContent(encrypted)).rejects.toThrow(
        "ENCRYPTION_KEY required to decrypt message content",
      );
    });

    it("should handle content that looks like prefix but is not", async () => {
      const content = "enc:v1 is not a valid prefix";
      const result = await decryptMessageContent(content);

      // Should be treated as legacy content since prefix is 'enc:v1:' (with trailing colon)
      expect(result).toBe(content);
    });
  });

  describe("isMessageEncrypted", () => {
    it("should return true for encrypted content", async () => {
      process.env.ENCRYPTION_KEY = "e".repeat(64);
      const encrypted = await encryptMessageContent("test");

      expect(isMessageEncrypted(encrypted)).toBe(true);
    });

    it("should return false for unencrypted content", () => {
      expect(isMessageEncrypted("plain text message")).toBe(false);
    });

    it("should return false for empty string", () => {
      expect(isMessageEncrypted("")).toBe(false);
    });

    it("should return false for null/undefined", () => {
      expect(isMessageEncrypted(null as unknown as string)).toBe(false);
      expect(isMessageEncrypted(undefined as unknown as string)).toBe(false);
    });

    it("should return false for partial prefix", () => {
      expect(isMessageEncrypted("enc:")).toBe(false);
      expect(isMessageEncrypted("enc:v1")).toBe(false);
    });

    it("should return true for content starting with exact prefix", () => {
      expect(isMessageEncrypted("enc:v1:somedata")).toBe(true);
    });
  });

  describe("encryptMessage", () => {
    const testEncryptionKey = "f".repeat(64);

    beforeEach(() => {
      process.env.ENCRYPTION_KEY = testEncryptionKey;
    });

    it("should encrypt both content and htmlContent", async () => {
      const message = {
        content: "Plain text content",
        htmlContent: "<p>HTML content</p>",
      };

      const encrypted = await encryptMessage(message);

      expect(encrypted.content).toMatch(/^enc:v1:/);
      expect(encrypted.htmlContent).toMatch(/^enc:v1:/);
    });

    it("should handle null htmlContent", async () => {
      const message = {
        content: "Plain text only",
        htmlContent: null,
      };

      const encrypted = await encryptMessage(message);

      expect(encrypted.content).toMatch(/^enc:v1:/);
      expect(encrypted.htmlContent).toBeNull();
    });

    it("should handle undefined htmlContent", async () => {
      const message = {
        content: "Plain text only",
      };

      const encrypted = await encryptMessage(message);

      expect(encrypted.content).toMatch(/^enc:v1:/);
      expect(encrypted.htmlContent).toBeNull();
    });

    it("should handle empty content", async () => {
      const message = {
        content: "",
        htmlContent: "<p>HTML</p>",
      };

      const encrypted = await encryptMessage(message);

      expect(encrypted.content).toBe("");
      expect(encrypted.htmlContent).toMatch(/^enc:v1:/);
    });
  });

  describe("decryptMessage", () => {
    const testEncryptionKey = "0".repeat(64);

    beforeEach(() => {
      process.env.ENCRYPTION_KEY = testEncryptionKey;
    });

    it("should decrypt both content and htmlContent", async () => {
      const original = {
        content: "Plain text content",
        htmlContent: "<p>HTML content</p>",
      };

      const encrypted = await encryptMessage(original);
      const decrypted = await decryptMessage(encrypted);

      expect(decrypted.content).toBe(original.content);
      expect(decrypted.htmlContent).toBe(original.htmlContent);
    });

    it("should handle null htmlContent", async () => {
      const original = {
        content: "Plain text only",
        htmlContent: null,
      };

      const encrypted = await encryptMessage(original);
      const decrypted = await decryptMessage(encrypted);

      expect(decrypted.content).toBe(original.content);
      expect(decrypted.htmlContent).toBeNull();
    });

    it("should handle legacy unencrypted messages", async () => {
      const legacy = {
        content: "Old unencrypted message",
        htmlContent: "<p>Old HTML</p>",
      };

      const decrypted = await decryptMessage(legacy);

      expect(decrypted.content).toBe(legacy.content);
      expect(decrypted.htmlContent).toBe(legacy.htmlContent);
    });

    it("should handle mixed encrypted/unencrypted content", async () => {
      const content = await encryptMessageContent("Encrypted content");
      const mixed = {
        content: content,
        htmlContent: "Legacy unencrypted HTML",
      };

      const decrypted = await decryptMessage(mixed);

      expect(decrypted.content).toBe("Encrypted content");
      expect(decrypted.htmlContent).toBe("Legacy unencrypted HTML");
    });
  });

  describe("encryption security properties", () => {
    const testPassword = "secure-password";

    it("should produce ciphertext longer than plaintext (includes salt, iv, tag)", async () => {
      const plaintext = "Short";
      const encrypted = await encrypt(plaintext, testPassword);
      const encryptedBuffer = Buffer.from(encrypted, "base64");

      // Should include: salt (32) + iv (16) + tag (16) + encrypted data
      expect(encryptedBuffer.length).toBeGreaterThan(32 + 16 + 16);
    });

    it("should have different encrypted output even with same plaintext and password", async () => {
      const plaintext = "Same text";
      const results = new Set<string>();

      for (let i = 0; i < 10; i++) {
        results.add(await encrypt(plaintext, testPassword));
      }

      expect(results.size).toBe(10);
    });

    it("should detect tampering with authentication tag", async () => {
      const plaintext = "Important data";
      const encrypted = await encrypt(plaintext, testPassword);
      const buffer = Buffer.from(encrypted, "base64");

      // Tamper with the auth tag (bytes 48-64)
      buffer[50] = (buffer[50] + 1) % 256;

      const tampered = buffer.toString("base64");

      await expect(decrypt(tampered, testPassword)).rejects.toThrow(
        "Failed to decrypt data",
      );
    });

    it("should detect tampering with encrypted data", async () => {
      const plaintext = "Important data";
      const encrypted = await encrypt(plaintext, testPassword);
      const buffer = Buffer.from(encrypted, "base64");

      // Tamper with the encrypted data (after salt, iv, tag)
      if (buffer.length > 65) {
        buffer[65] = (buffer[65] + 1) % 256;
      }

      const tampered = buffer.toString("base64");

      await expect(decrypt(tampered, testPassword)).rejects.toThrow(
        "Failed to decrypt data",
      );
    });
  });

  describe("error handling", () => {
    it("should not leak sensitive info in decrypt error", async () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      try {
        await decrypt("invalid-data", "password");
      } catch (error) {
        if (error instanceof Error) {
          expect(error.message).toBe("Failed to decrypt data");
          expect(error.message).not.toContain("password");
        }
      }

      consoleSpy.mockRestore();
    });

    it("should wrap internal crypto errors with generic message", async () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      // Test with malformed data that will cause crypto errors
      const malformedData = Buffer.alloc(100).toString("base64");

      await expect(decrypt(malformedData, "password")).rejects.toThrow(
        "Failed to decrypt data",
      );

      // Ensure console.error was called (showing original error was logged)
      expect(consoleSpy).toHaveBeenCalled();

      consoleSpy.mockRestore();
    });

    it("should throw generic error for corrupted encrypted credentials", async () => {
      process.env.ENCRYPTION_KEY = "2".repeat(64);

      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      // Random base64 data that isn't valid encrypted credentials
      const corruptedData = Buffer.from("not valid encrypted data").toString(
        "base64",
      );

      await expect(decryptCredentials(corruptedData)).rejects.toThrow(
        "Failed to decrypt data",
      );

      consoleSpy.mockRestore();
    });
  });

  describe("encryptFast/decryptFast (enc:v2:)", () => {
    const testKey = "obLD1OX2obLD1OX2obLD1OX2obLD1OX2obLD1OX2obI=";

    beforeEach(() => {
      process.env.ENCRYPTION_KEY = testKey;
    });

    it("should encrypt and decrypt text correctly", () => {
      const plaintext = "Hello, fast encryption!";
      const encrypted = encryptFast(plaintext);
      const decrypted = decryptFast(encrypted);

      expect(decrypted).toBe(plaintext);
    });

    it("should produce enc:v2: prefix", () => {
      const encrypted = encryptFast("test");

      expect(encrypted).toMatch(/^enc:v2:/);
    });

    it("should return empty/falsy values as-is", () => {
      expect(encryptFast("")).toBe("");
    });

    it("should produce different ciphertext for same input (random IV)", () => {
      const encrypted1 = encryptFast("Same text");
      const encrypted2 = encryptFast("Same text");

      expect(encrypted1).not.toBe(encrypted2);
    });

    it("should handle unicode characters", () => {
      const plaintext = "Hello \u4F60\u597D \uD83D\uDE00";
      const encrypted = encryptFast(plaintext);
      const decrypted = decryptFast(encrypted);

      expect(decrypted).toBe(plaintext);
    });

    it("should handle JSON strings", () => {
      const obj = { to: "user@example.com", cc: "other@example.com", subject: "Test" };
      const plaintext = JSON.stringify(obj);
      const encrypted = encryptFast(plaintext);
      const decrypted = decryptFast(encrypted);

      expect(JSON.parse(decrypted)).toEqual(obj);
    });

    it("should throw on non-v2 data in decryptFast", () => {
      expect(() => decryptFast("plaintext data")).toThrow("not enc:v2:");
    });

    it("should throw on corrupted v2 data", () => {
      const encrypted = encryptFast("test");
      const corrupted = encrypted.slice(0, 20) + "XXXXX" + encrypted.slice(25);

      expect(() => decryptFast(corrupted)).toThrow();
    });

    it("should throw when ENCRYPTION_KEY is missing", () => {
      delete process.env.ENCRYPTION_KEY;

      expect(() => encryptFast("test")).toThrow("ENCRYPTION_KEY not configured");
    });

    it("should throw when ENCRYPTION_KEY is wrong length", () => {
      process.env.ENCRYPTION_KEY = "dG9vc2hvcnQ="; // "tooshort" in base64 = 8 bytes, not 32

      expect(() => encryptFast("test")).toThrow("must decode to");
    });

    it("should fail with different key", () => {
      const encrypted = encryptFast("secret");

      process.env.ENCRYPTION_KEY = "u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7s=";

      expect(() => decryptFast(encrypted)).toThrow();
    });
  });

  describe("decryptAny", () => {
    const testKey = "obLD1OX2obLD1OX2obLD1OX2obLD1OX2obLD1OX2obI=";

    beforeEach(() => {
      process.env.ENCRYPTION_KEY = testKey;
    });

    it("should decrypt enc:v2: data", async () => {
      const encrypted = encryptFast("v2 message");
      const decrypted = await decryptAny(encrypted);

      expect(decrypted).toBe("v2 message");
    });

    it("should decrypt enc:v1: data", async () => {
      const encrypted = await encryptMessageContent("v1 message");
      const decrypted = await decryptAny(encrypted);

      expect(decrypted).toBe("v1 message");
    });

    it("should return plaintext as-is", async () => {
      const plaintext = "not encrypted";
      const result = await decryptAny(plaintext);

      expect(result).toBe(plaintext);
    });

    it("should return empty string as-is", async () => {
      expect(await decryptAny("")).toBe("");
    });
  });

  describe("edge cases", () => {
    it("should handle very short passwords", async () => {
      const plaintext = "Test message";
      const encrypted = await encrypt(plaintext, "a");
      const decrypted = await decrypt(encrypted, "a");

      expect(decrypted).toBe(plaintext);
    });

    it("should handle very long passwords", async () => {
      const plaintext = "Test message";
      const longPassword = "a".repeat(10000);
      const encrypted = await encrypt(plaintext, longPassword);
      const decrypted = await decrypt(encrypted, longPassword);

      expect(decrypted).toBe(plaintext);
    });

    it("should handle binary-like content", async () => {
      // Create a string with various byte values
      const binaryContent = String.fromCharCode(
        ...Array.from({ length: 256 }, (_, i) => i),
      );
      const encrypted = await encrypt(binaryContent, "password");
      const decrypted = await decrypt(encrypted, "password");

      expect(decrypted).toBe(binaryContent);
    });

    it("should handle newlines and whitespace", async () => {
      const content = "\n\n  \t  \r\n  content  \n\n";
      const encrypted = await encrypt(content, "password");
      const decrypted = await decrypt(encrypted, "password");

      expect(decrypted).toBe(content);
    });

    it("should handle credentials with Date objects (serialized)", async () => {
      process.env.ENCRYPTION_KEY = "1".repeat(64);

      const credentials = {
        token: "abc",
        expires: new Date("2024-01-01").toISOString(),
      };

      const encrypted = await encryptCredentials(credentials);
      const decrypted = await decryptCredentials(encrypted);

      expect(decrypted).toEqual(credentials);
    });
  });
});
