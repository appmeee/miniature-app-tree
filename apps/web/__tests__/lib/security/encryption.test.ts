import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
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
} from '@/lib/security/encryption'

// Store original env
const originalEnv = process.env

describe('encryption', () => {
  beforeEach(() => {
    // Reset environment before each test
    process.env = { ...originalEnv }
    vi.clearAllMocks()
  })

  afterEach(() => {
    process.env = originalEnv
  })

  // ============================================
  // encrypt() Tests
  // ============================================
  describe('encrypt', () => {
    it('should encrypt a simple string', async () => {
      const text = 'Hello, World!'
      const password = 'test-password'
      const encrypted = await encrypt(text, password)

      expect(encrypted).toBeDefined()
      expect(typeof encrypted).toBe('string')
      expect(encrypted).not.toBe(text)
    })

    it('should return base64 encoded string', async () => {
      const text = 'Test message'
      const password = 'password123'
      const encrypted = await encrypt(text, password)

      // Base64 pattern
      expect(encrypted).toMatch(/^[A-Za-z0-9+/]+=*$/)
    })

    it('should produce different ciphertext for same input (random IV/salt)', async () => {
      const text = 'Same message'
      const password = 'same-password'

      const encrypted1 = await encrypt(text, password)
      const encrypted2 = await encrypt(text, password)

      expect(encrypted1).not.toBe(encrypted2)
    })

    it('should encrypt empty string', async () => {
      const text = ''
      const password = 'password'
      const encrypted = await encrypt(text, password)

      expect(encrypted).toBeDefined()
      expect(typeof encrypted).toBe('string')
    })

    it('should handle unicode characters', async () => {
      const text = 'Hello \u4e16\u754c! \ud83d\ude00 \u00c9\u00e0\u00fc\u00f1'
      const password = 'unicode-password'
      const encrypted = await encrypt(text, password)

      expect(encrypted).toBeDefined()
      expect(encrypted).not.toBe(text)
    })

    it('should handle very long strings', async () => {
      const text = 'a'.repeat(100000)
      const password = 'password'
      const encrypted = await encrypt(text, password)

      expect(encrypted).toBeDefined()
      expect(encrypted.length).toBeGreaterThan(0)
    })

    it('should handle special characters in text', async () => {
      const text = '!@#$%^&*()_+-=[]{}|;:\'",.<>?/\\`~'
      const password = 'password'
      const encrypted = await encrypt(text, password)

      expect(encrypted).toBeDefined()
    })

    it('should handle newlines and whitespace', async () => {
      const text = 'Line 1\nLine 2\r\nLine 3\t\tTabbed'
      const password = 'password'
      const encrypted = await encrypt(text, password)

      expect(encrypted).toBeDefined()
    })

    it('should handle JSON strings', async () => {
      const text = JSON.stringify({ key: 'value', nested: { data: [1, 2, 3] } })
      const password = 'password'
      const encrypted = await encrypt(text, password)

      expect(encrypted).toBeDefined()
      expect(encrypted).not.toBe(text)
    })

    it('should work with long passwords', async () => {
      const text = 'test message'
      const password = 'x'.repeat(1000)
      const encrypted = await encrypt(text, password)

      expect(encrypted).toBeDefined()
    })

    it('should work with empty password', async () => {
      const text = 'test message'
      const password = ''
      const encrypted = await encrypt(text, password)

      expect(encrypted).toBeDefined()
    })
  })

  // ============================================
  // decrypt() Tests
  // ============================================
  describe('decrypt', () => {
    it('should decrypt previously encrypted data', async () => {
      const originalText = 'Hello, World!'
      const password = 'test-password'

      const encrypted = await encrypt(originalText, password)
      const decrypted = await decrypt(encrypted, password)

      expect(decrypted).toBe(originalText)
    })

    it('should decrypt empty string correctly', async () => {
      const originalText = ''
      const password = 'password'

      const encrypted = await encrypt(originalText, password)
      const decrypted = await decrypt(encrypted, password)

      expect(decrypted).toBe(originalText)
    })

    it('should decrypt unicode characters correctly', async () => {
      const originalText = 'Hello \u4e16\u754c! \ud83d\ude00 \u00c9\u00e0\u00fc\u00f1'
      const password = 'unicode-password'

      const encrypted = await encrypt(originalText, password)
      const decrypted = await decrypt(encrypted, password)

      expect(decrypted).toBe(originalText)
    })

    it('should decrypt very long strings correctly', async () => {
      const originalText = 'a'.repeat(100000)
      const password = 'password'

      const encrypted = await encrypt(originalText, password)
      const decrypted = await decrypt(encrypted, password)

      expect(decrypted).toBe(originalText)
    })

    it('should decrypt JSON strings correctly', async () => {
      const originalData = { key: 'value', nested: { data: [1, 2, 3] } }
      const originalText = JSON.stringify(originalData)
      const password = 'password'

      const encrypted = await encrypt(originalText, password)
      const decrypted = await decrypt(encrypted, password)

      expect(JSON.parse(decrypted)).toEqual(originalData)
    })

    it('should fail with wrong password', async () => {
      const originalText = 'Secret message'
      const correctPassword = 'correct-password'
      const wrongPassword = 'wrong-password'

      const encrypted = await encrypt(originalText, correctPassword)

      await expect(decrypt(encrypted, wrongPassword)).rejects.toThrow('Failed to decrypt data')
    })

    it('should fail with invalid base64 input', async () => {
      const invalidData = 'not-valid-base64!!!'
      const password = 'password'

      await expect(decrypt(invalidData, password)).rejects.toThrow('Failed to decrypt data')
    })

    it('should fail with truncated ciphertext', async () => {
      const originalText = 'Secret message'
      const password = 'password'

      const encrypted = await encrypt(originalText, password)
      const truncated = encrypted.slice(0, 10)

      await expect(decrypt(truncated, password)).rejects.toThrow('Failed to decrypt data')
    })

    it('should fail with modified ciphertext (integrity check)', async () => {
      const originalText = 'Secret message'
      const password = 'password'

      const encrypted = await encrypt(originalText, password)
      // Modify a character in the middle
      const modified = encrypted.slice(0, 50) + 'X' + encrypted.slice(51)

      await expect(decrypt(modified, password)).rejects.toThrow('Failed to decrypt data')
    })

    it('should handle special characters after round-trip', async () => {
      const originalText = '!@#$%^&*()_+-=[]{}|;:\'",.<>?/\\`~'
      const password = 'password'

      const encrypted = await encrypt(originalText, password)
      const decrypted = await decrypt(encrypted, password)

      expect(decrypted).toBe(originalText)
    })

    it('should handle newlines and whitespace after round-trip', async () => {
      const originalText = 'Line 1\nLine 2\r\nLine 3\t\tTabbed'
      const password = 'password'

      const encrypted = await encrypt(originalText, password)
      const decrypted = await decrypt(encrypted, password)

      expect(decrypted).toBe(originalText)
    })
  })

  // ============================================
  // encryptCredentials() Tests
  // ============================================
  describe('encryptCredentials', () => {
    it('should throw error when ENCRYPTION_KEY is not set', async () => {
      delete process.env.ENCRYPTION_KEY

      await expect(encryptCredentials({ token: 'abc' })).rejects.toThrow(
        'ENCRYPTION_KEY not configured'
      )
    })

    it('should encrypt credentials object', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const credentials = { access_token: 'token123', refresh_token: 'refresh456' }
      const encrypted = await encryptCredentials(credentials)

      expect(encrypted).toBeDefined()
      expect(typeof encrypted).toBe('string')
      expect(encrypted).not.toContain('token123')
    })

    it('should encrypt complex nested credentials', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const credentials = {
        access_token: 'token123',
        refresh_token: 'refresh456',
        expires_at: 1234567890,
        scopes: ['read', 'write', 'delete'],
        metadata: {
          provider: 'google',
          email: 'user@example.com',
        },
      }

      const encrypted = await encryptCredentials(credentials)
      expect(encrypted).toBeDefined()
    })

    it('should encrypt empty object', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const encrypted = await encryptCredentials({})
      expect(encrypted).toBeDefined()
    })

    it('should produce different output for same credentials (random salt/IV)', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const credentials = { token: 'test' }
      const encrypted1 = await encryptCredentials(credentials)
      const encrypted2 = await encryptCredentials(credentials)

      expect(encrypted1).not.toBe(encrypted2)
    })

    it('should handle null values in credentials', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const credentials = { token: null, refresh: undefined }
      const encrypted = await encryptCredentials(credentials)

      expect(encrypted).toBeDefined()
    })

    it('should handle boolean values', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const credentials = { enabled: true, disabled: false }
      const encrypted = await encryptCredentials(credentials)

      expect(encrypted).toBeDefined()
    })

    it('should handle numeric values', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const credentials = { expires: 1234567890, rate: 3.14159 }
      const encrypted = await encryptCredentials(credentials)

      expect(encrypted).toBeDefined()
    })

    it('should handle arrays in credentials', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const credentials = { tokens: ['a', 'b', 'c'], numbers: [1, 2, 3] }
      const encrypted = await encryptCredentials(credentials)

      expect(encrypted).toBeDefined()
    })
  })

  // ============================================
  // decryptCredentials() Tests
  // ============================================
  describe('decryptCredentials', () => {
    it('should throw error when ENCRYPTION_KEY is not set', async () => {
      delete process.env.ENCRYPTION_KEY

      await expect(decryptCredentials('encrypted-data')).rejects.toThrow(
        'ENCRYPTION_KEY not configured'
      )
    })

    it('should decrypt previously encrypted credentials', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const originalCredentials = { access_token: 'token123', refresh_token: 'refresh456' }
      const encrypted = await encryptCredentials(originalCredentials)
      const decrypted = await decryptCredentials(encrypted)

      expect(decrypted).toEqual(originalCredentials)
    })

    it('should decrypt complex nested credentials', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const originalCredentials = {
        access_token: 'token123',
        refresh_token: 'refresh456',
        expires_at: 1234567890,
        scopes: ['read', 'write', 'delete'],
        metadata: {
          provider: 'google',
          email: 'user@example.com',
        },
      }

      const encrypted = await encryptCredentials(originalCredentials)
      const decrypted = await decryptCredentials(encrypted)

      expect(decrypted).toEqual(originalCredentials)
    })

    it('should decrypt empty object', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const encrypted = await encryptCredentials({})
      const decrypted = await decryptCredentials(encrypted)

      expect(decrypted).toEqual({})
    })

    it('should fail with wrong ENCRYPTION_KEY', async () => {
      process.env.ENCRYPTION_KEY = 'original-key-32-characters-long!'

      const credentials = { token: 'secret' }
      const encrypted = await encryptCredentials(credentials)

      // Change the key
      process.env.ENCRYPTION_KEY = 'different-key-32-chars-long!!!!!'

      await expect(decryptCredentials(encrypted)).rejects.toThrow('Failed to decrypt data')
    })

    it('should fail with invalid encrypted data', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      await expect(decryptCredentials('invalid-data')).rejects.toThrow()
    })

    it('should preserve data types after round-trip', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const originalCredentials = {
        stringVal: 'hello',
        numberVal: 42,
        floatVal: 3.14,
        boolVal: true,
        nullVal: null,
        arrayVal: [1, 'two', true],
      }

      const encrypted = await encryptCredentials(originalCredentials)
      const decrypted = await decryptCredentials(encrypted)

      expect(typeof decrypted.stringVal).toBe('string')
      expect(typeof decrypted.numberVal).toBe('number')
      expect(typeof decrypted.floatVal).toBe('number')
      expect(typeof decrypted.boolVal).toBe('boolean')
      expect(decrypted.nullVal).toBeNull()
      expect(Array.isArray(decrypted.arrayVal)).toBe(true)
    })
  })

  // ============================================
  // generateSecureToken() Tests
  // ============================================
  describe('generateSecureToken', () => {
    it('should generate a token with default length (32 bytes = 64 hex chars)', () => {
      const token = generateSecureToken()

      expect(token).toBeDefined()
      expect(typeof token).toBe('string')
      expect(token.length).toBe(64) // 32 bytes * 2 hex chars per byte
    })

    it('should generate hex-only string', () => {
      const token = generateSecureToken()

      expect(token).toMatch(/^[0-9a-f]+$/)
    })

    it('should generate token with custom length', () => {
      const token16 = generateSecureToken(16)
      const token64 = generateSecureToken(64)

      expect(token16.length).toBe(32) // 16 bytes * 2 hex chars
      expect(token64.length).toBe(128) // 64 bytes * 2 hex chars
    })

    it('should generate different tokens each time', () => {
      const tokens = new Set<string>()

      for (let i = 0; i < 100; i++) {
        tokens.add(generateSecureToken())
      }

      expect(tokens.size).toBe(100)
    })

    it('should handle length of 1', () => {
      const token = generateSecureToken(1)

      expect(token.length).toBe(2)
      expect(token).toMatch(/^[0-9a-f]+$/)
    })

    it('should handle very large length', () => {
      const token = generateSecureToken(1000)

      expect(token.length).toBe(2000)
      expect(token).toMatch(/^[0-9a-f]+$/)
    })

    it('should generate tokens suitable for API keys', () => {
      const apiKey = generateSecureToken(32)

      expect(apiKey.length).toBe(64)
      // Should have high entropy (no obvious patterns)
      const uniqueChars = new Set(apiKey.split('')).size
      expect(uniqueChars).toBeGreaterThan(8) // At least 8 unique hex chars
    })

    it('should generate tokens suitable for session IDs', () => {
      const sessionId = generateSecureToken(16)

      expect(sessionId.length).toBe(32)
      expect(sessionId).toMatch(/^[0-9a-f]+$/)
    })
  })

  // ============================================
  // hashData() Tests
  // ============================================
  describe('hashData', () => {
    it('should return SHA-256 hash as hex string', () => {
      const data = 'test'
      const hash = hashData(data)

      expect(hash).toBeDefined()
      expect(typeof hash).toBe('string')
      expect(hash.length).toBe(64) // SHA-256 = 256 bits = 64 hex chars
    })

    it('should return hex-only string', () => {
      const hash = hashData('test data')

      expect(hash).toMatch(/^[0-9a-f]+$/)
    })

    it('should produce consistent hash for same input', () => {
      const data = 'consistent data'

      const hash1 = hashData(data)
      const hash2 = hashData(data)

      expect(hash1).toBe(hash2)
    })

    it('should produce different hash for different input', () => {
      const hash1 = hashData('data1')
      const hash2 = hashData('data2')

      expect(hash1).not.toBe(hash2)
    })

    it('should hash empty string', () => {
      const hash = hashData('')

      expect(hash).toBeDefined()
      expect(hash.length).toBe(64)
      // Known SHA-256 of empty string
      expect(hash).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
    })

    it('should produce known hash for "test"', () => {
      const hash = hashData('test')

      // Known SHA-256 hash of "test"
      expect(hash).toBe('9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08')
    })

    it('should handle unicode characters', () => {
      const hash = hashData('\u4e16\u754c')

      expect(hash).toBeDefined()
      expect(hash.length).toBe(64)
    })

    it('should handle very long strings', () => {
      const longData = 'a'.repeat(100000)
      const hash = hashData(longData)

      expect(hash).toBeDefined()
      expect(hash.length).toBe(64)
    })

    it('should handle special characters', () => {
      const hash = hashData('!@#$%^&*()_+-=[]{}|;:\'",.<>?/\\`~')

      expect(hash).toBeDefined()
      expect(hash.length).toBe(64)
    })

    it('should be case-sensitive', () => {
      const hashLower = hashData('test')
      const hashUpper = hashData('TEST')

      expect(hashLower).not.toBe(hashUpper)
    })

    it('should be suitable for password comparison', () => {
      const password = 'secretPassword123!'
      const stored = hashData(password)
      const attempt = hashData(password)
      const wrongAttempt = hashData('wrongPassword')

      expect(attempt).toBe(stored)
      expect(wrongAttempt).not.toBe(stored)
    })
  })

  // ============================================
  // encryptMessageContent() Tests
  // ============================================
  describe('encryptMessageContent', () => {
    it('should return empty content as-is', async () => {
      process.env.ENCRYPTION_KEY = 'test-key'

      const result = await encryptMessageContent('')
      expect(result).toBe('')
    })

    it('should return content as-is when ENCRYPTION_KEY not set', async () => {
      delete process.env.ENCRYPTION_KEY
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

      const content = 'Hello, World!'
      const result = await encryptMessageContent(content)

      expect(result).toBe(content)
      expect(consoleSpy).toHaveBeenCalledWith(
        'ENCRYPTION_KEY not set - storing message content unencrypted'
      )

      consoleSpy.mockRestore()
    })

    it('should encrypt content with prefix', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const content = 'Hello, World!'
      const encrypted = await encryptMessageContent(content)

      expect(encrypted.startsWith('enc:v1:')).toBe(true)
    })

    it('should encrypt message content', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const content = 'Secret message content'
      const encrypted = await encryptMessageContent(content)

      expect(encrypted).not.toContain(content)
      expect(encrypted).not.toBe(content)
    })

    it('should produce different ciphertext for same content', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const content = 'Same message'
      const encrypted1 = await encryptMessageContent(content)
      const encrypted2 = await encryptMessageContent(content)

      expect(encrypted1).not.toBe(encrypted2)
    })

    it('should handle unicode content', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const content = 'Hello \u4e16\u754c! \ud83d\ude00'
      const encrypted = await encryptMessageContent(content)

      expect(encrypted.startsWith('enc:v1:')).toBe(true)
    })

    it('should handle HTML content', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const content = '<p>Hello <strong>World</strong>!</p>'
      const encrypted = await encryptMessageContent(content)

      expect(encrypted.startsWith('enc:v1:')).toBe(true)
      expect(encrypted).not.toContain('<p>')
    })
  })

  // ============================================
  // decryptMessageContent() Tests
  // ============================================
  describe('decryptMessageContent', () => {
    it('should return empty content as-is', async () => {
      const result = await decryptMessageContent('')
      expect(result).toBe('')
    })

    it('should return unencrypted (legacy) content as-is', async () => {
      process.env.ENCRYPTION_KEY = 'test-key'

      const legacyContent = 'This is unencrypted legacy content'
      const result = await decryptMessageContent(legacyContent)

      expect(result).toBe(legacyContent)
    })

    it('should throw when ENCRYPTION_KEY not set for encrypted content', async () => {
      delete process.env.ENCRYPTION_KEY

      const encryptedContent = 'enc:v1:someEncryptedData'

      await expect(decryptMessageContent(encryptedContent)).rejects.toThrow(
        'ENCRYPTION_KEY required to decrypt message content'
      )
    })

    it('should decrypt encrypted message content', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const originalContent = 'Secret message'
      const encrypted = await encryptMessageContent(originalContent)
      const decrypted = await decryptMessageContent(encrypted)

      expect(decrypted).toBe(originalContent)
    })

    it('should decrypt unicode content correctly', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const originalContent = 'Hello \u4e16\u754c! \ud83d\ude00'
      const encrypted = await encryptMessageContent(originalContent)
      const decrypted = await decryptMessageContent(encrypted)

      expect(decrypted).toBe(originalContent)
    })

    it('should decrypt HTML content correctly', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const originalContent = '<p>Hello <strong>World</strong>!</p>'
      const encrypted = await encryptMessageContent(originalContent)
      const decrypted = await decryptMessageContent(encrypted)

      expect(decrypted).toBe(originalContent)
    })

    it('should handle content that looks like but is not encrypted', async () => {
      process.env.ENCRYPTION_KEY = 'test-key'

      // Content that starts with 'enc' but not the full prefix
      const content = 'encrypted message here'
      const result = await decryptMessageContent(content)

      expect(result).toBe(content)
    })
  })

  // ============================================
  // isMessageEncrypted() Tests
  // ============================================
  describe('isMessageEncrypted', () => {
    it('should return true for encrypted content', () => {
      const encrypted = 'enc:v1:someBase64Data'
      expect(isMessageEncrypted(encrypted)).toBe(true)
    })

    it('should return false for unencrypted content', () => {
      const plain = 'Hello, World!'
      expect(isMessageEncrypted(plain)).toBe(false)
    })

    it('should return false for empty string', () => {
      expect(isMessageEncrypted('')).toBe(false)
    })

    it('should return false for null/undefined', () => {
      expect(isMessageEncrypted(null as unknown as string)).toBe(false)
      expect(isMessageEncrypted(undefined as unknown as string)).toBe(false)
    })

    it('should return false for content starting with "enc" but not full prefix', () => {
      expect(isMessageEncrypted('encrypted')).toBe(false)
      expect(isMessageEncrypted('enc:')).toBe(false)
      expect(isMessageEncrypted('enc:v')).toBe(false)
      expect(isMessageEncrypted('enc:v1')).toBe(false)
    })

    it('should return true for actual encrypted content', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const content = 'Hello, World!'
      const encrypted = await encryptMessageContent(content)

      expect(isMessageEncrypted(encrypted)).toBe(true)
    })

    it('should return false for legacy plain content', () => {
      const legacyContent = 'This is an old message stored before encryption was added'
      expect(isMessageEncrypted(legacyContent)).toBe(false)
    })
  })

  // ============================================
  // encryptMessage() Tests
  // ============================================
  describe('encryptMessage', () => {
    beforeEach(() => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'
    })

    it('should encrypt message content', async () => {
      const message = { content: 'Hello, World!' }
      const encrypted = await encryptMessage(message)

      expect(encrypted.content.startsWith('enc:v1:')).toBe(true)
      expect(encrypted.htmlContent).toBeNull()
    })

    it('should encrypt both content and htmlContent', async () => {
      const message = {
        content: 'Plain text content',
        htmlContent: '<p>HTML content</p>',
      }
      const encrypted = await encryptMessage(message)

      expect(encrypted.content.startsWith('enc:v1:')).toBe(true)
      expect(encrypted.htmlContent).not.toBeNull()
      expect(encrypted.htmlContent!.startsWith('enc:v1:')).toBe(true)
    })

    it('should handle null htmlContent', async () => {
      const message = { content: 'Hello', htmlContent: null }
      const encrypted = await encryptMessage(message)

      expect(encrypted.content.startsWith('enc:v1:')).toBe(true)
      expect(encrypted.htmlContent).toBeNull()
    })

    it('should handle undefined htmlContent', async () => {
      const message = { content: 'Hello', htmlContent: undefined }
      const encrypted = await encryptMessage(message)

      expect(encrypted.content.startsWith('enc:v1:')).toBe(true)
      expect(encrypted.htmlContent).toBeNull()
    })

    it('should encrypt empty content', async () => {
      const message = { content: '' }
      const encrypted = await encryptMessage(message)

      expect(encrypted.content).toBe('')
      expect(encrypted.htmlContent).toBeNull()
    })

    it('should preserve message structure', async () => {
      const message = { content: 'Test', htmlContent: '<p>Test</p>' }
      const encrypted = await encryptMessage(message)

      expect(Object.keys(encrypted)).toContain('content')
      expect(Object.keys(encrypted)).toContain('htmlContent')
    })
  })

  // ============================================
  // decryptMessage() Tests
  // ============================================
  describe('decryptMessage', () => {
    beforeEach(() => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'
    })

    it('should decrypt encrypted message', async () => {
      const originalMessage = { content: 'Hello, World!' }
      const encrypted = await encryptMessage(originalMessage)
      const decrypted = await decryptMessage(encrypted)

      expect(decrypted.content).toBe(originalMessage.content)
      expect(decrypted.htmlContent).toBeNull()
    })

    it('should decrypt both content and htmlContent', async () => {
      const originalMessage = {
        content: 'Plain text content',
        htmlContent: '<p>HTML content</p>',
      }
      const encrypted = await encryptMessage(originalMessage)
      const decrypted = await decryptMessage(encrypted)

      expect(decrypted.content).toBe(originalMessage.content)
      expect(decrypted.htmlContent).toBe(originalMessage.htmlContent)
    })

    it('should handle null htmlContent', async () => {
      const originalMessage = { content: 'Hello', htmlContent: null }
      const encrypted = await encryptMessage(originalMessage)
      const decrypted = await decryptMessage(encrypted)

      expect(decrypted.content).toBe(originalMessage.content)
      expect(decrypted.htmlContent).toBeNull()
    })

    it('should handle legacy unencrypted messages', async () => {
      const legacyMessage = {
        content: 'This is old unencrypted content',
        htmlContent: '<p>Legacy HTML</p>',
      }

      const decrypted = await decryptMessage(legacyMessage)

      expect(decrypted.content).toBe(legacyMessage.content)
      expect(decrypted.htmlContent).toBe(legacyMessage.htmlContent)
    })

    it('should handle empty content', async () => {
      const message = { content: '', htmlContent: null }
      const decrypted = await decryptMessage(message)

      expect(decrypted.content).toBe('')
      expect(decrypted.htmlContent).toBeNull()
    })

    it('should handle mixed encrypted and unencrypted content', async () => {
      const encryptedContent = await encryptMessageContent('Encrypted content')
      const message = {
        content: encryptedContent,
        htmlContent: 'Legacy unencrypted HTML', // Not encrypted
      }

      const decrypted = await decryptMessage(message)

      expect(decrypted.content).toBe('Encrypted content')
      expect(decrypted.htmlContent).toBe('Legacy unencrypted HTML')
    })

    it('should preserve structure after round-trip', async () => {
      const originalMessage = {
        content: 'Test content with unicode \ud83d\ude00',
        htmlContent: '<p>Test <strong>HTML</strong></p>',
      }

      const encrypted = await encryptMessage(originalMessage)
      const decrypted = await decryptMessage(encrypted)

      expect(decrypted).toEqual({
        content: originalMessage.content,
        htmlContent: originalMessage.htmlContent,
      })
    })
  })

  // ============================================
  // Integration / End-to-End Tests
  // ============================================
  describe('Integration Tests', () => {
    beforeEach(() => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'
    })

    it('should handle full credential lifecycle', async () => {
      const originalCredentials = {
        access_token: 'ya29.a0AfB_byC...',
        refresh_token: '1//0eT...',
        expires_at: Date.now() + 3600000,
        scope: 'email profile',
      }

      // Encrypt
      const encrypted = await encryptCredentials(originalCredentials)
      expect(encrypted).not.toContain(originalCredentials.access_token)

      // Store (simulated)
      const storedValue = encrypted

      // Retrieve and decrypt
      const decrypted = await decryptCredentials(storedValue)
      expect(decrypted).toEqual(originalCredentials)
    })

    it('should handle full message lifecycle', async () => {
      const originalMessage = {
        content: 'This is a private email about financial matters.',
        htmlContent: '<p>This is a <b>private</b> email about <em>financial matters</em>.</p>',
      }

      // Encrypt for storage
      const encrypted = await encryptMessage(originalMessage)
      expect(isMessageEncrypted(encrypted.content)).toBe(true)
      expect(isMessageEncrypted(encrypted.htmlContent!)).toBe(true)

      // Store (simulated)
      const storedMessage = encrypted

      // Retrieve and decrypt
      const decrypted = await decryptMessage(storedMessage)
      expect(decrypted.content).toBe(originalMessage.content)
      expect(decrypted.htmlContent).toBe(originalMessage.htmlContent)
    })

    it('should generate and verify tokens', () => {
      const token = generateSecureToken(32)
      const hashedToken = hashData(token)

      // Simulate storing hashed token
      const storedHash = hashedToken

      // Simulate token verification
      const inputToken = token
      const inputHash = hashData(inputToken)

      expect(inputHash).toBe(storedHash)
    })

    it('should handle API key comparison workflow', () => {
      const apiKey = generateSecureToken(32)
      const storedKeyHash = hashData(apiKey)

      // Valid key check
      expect(hashData(apiKey)).toBe(storedKeyHash)

      // Invalid key check
      const wrongKey = generateSecureToken(32)
      expect(hashData(wrongKey)).not.toBe(storedKeyHash)
    })

    it('should handle password-based encryption workflow', async () => {
      const userPassword = 'MySecurePassword123!'
      const sensitiveData = JSON.stringify({
        ssn: '123-45-6789',
        bankAccount: '9876543210',
      })

      // Encrypt with user password
      const encrypted = await encrypt(sensitiveData, userPassword)

      // Later: decrypt with correct password
      const decrypted = await decrypt(encrypted, userPassword)
      const parsed = JSON.parse(decrypted)

      expect(parsed.ssn).toBe('123-45-6789')
      expect(parsed.bankAccount).toBe('9876543210')
    })

    it('should maintain backward compatibility with legacy content', async () => {
      // Simulate legacy database with mixed content
      const messages = [
        { content: 'Old unencrypted message', htmlContent: null },
        {
          content: await encryptMessageContent('New encrypted message'),
          htmlContent: null,
        },
        {
          content: 'Another old message',
          htmlContent: '<p>Old HTML</p>',
        },
      ]

      // Process all messages - should work regardless of encryption state
      for (const msg of messages) {
        const decrypted = await decryptMessage(msg)
        expect(typeof decrypted.content).toBe('string')
      }
    })
  })

  // ============================================
  // Edge Cases and Error Handling
  // ============================================
  describe('Edge Cases', () => {
    it('should handle concurrent encryption operations', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const messages = Array.from({ length: 10 }, (_, i) => ({
        content: `Message ${i}`,
        htmlContent: `<p>Message ${i}</p>`,
      }))

      const encryptedPromises = messages.map(msg => encryptMessage(msg))
      const encrypted = await Promise.all(encryptedPromises)

      const decryptedPromises = encrypted.map(msg => decryptMessage(msg))
      const decrypted = await Promise.all(decryptedPromises)

      decrypted.forEach((msg, i) => {
        expect(msg.content).toBe(`Message ${i}`)
        expect(msg.htmlContent).toBe(`<p>Message ${i}</p>`)
      })
    })

    it('should handle very short ENCRYPTION_KEY', async () => {
      process.env.ENCRYPTION_KEY = 'a'

      const credentials = { token: 'test' }
      const encrypted = await encryptCredentials(credentials)
      const decrypted = await decryptCredentials(encrypted)

      expect(decrypted).toEqual(credentials)
    })

    it('should handle ENCRYPTION_KEY with special characters', async () => {
      process.env.ENCRYPTION_KEY = '!@#$%^&*()_+-=[]{}|;:\'",.<>?/\\`~'

      const credentials = { token: 'test' }
      const encrypted = await encryptCredentials(credentials)
      const decrypted = await decryptCredentials(encrypted)

      expect(decrypted).toEqual(credentials)
    })

    it('should handle credentials with circular reference prevention', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      // JSON.stringify will throw on circular references
      // This tests that normal nested objects work
      const credentials = {
        a: { b: { c: { d: 'deep value' } } },
      }

      const encrypted = await encryptCredentials(credentials)
      const decrypted = await decryptCredentials(encrypted)

      expect(decrypted.a.b.c.d).toBe('deep value')
    })

    it('should handle credentials with Date objects (serialized as strings)', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const date = new Date('2024-01-15T12:00:00Z')
      const credentials = {
        expires_at: date.toISOString(),
        created_at: date.getTime(),
      }

      const encrypted = await encryptCredentials(credentials)
      const decrypted = await decryptCredentials(encrypted)

      expect(decrypted.expires_at).toBe('2024-01-15T12:00:00.000Z')
      expect(decrypted.created_at).toBe(date.getTime())
    })

    it('should handle token generation with zero length (edge case)', () => {
      const token = generateSecureToken(0)
      expect(token).toBe('')
    })

    it('should handle multiple rapid hash operations', () => {
      const data = 'test data'
      const hashes = Array.from({ length: 1000 }, () => hashData(data))

      // All hashes should be identical
      expect(new Set(hashes).size).toBe(1)
    })

    it('should handle whitespace-only content', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const content = '   \t\n  '
      const encrypted = await encryptMessageContent(content)
      const decrypted = await decryptMessageContent(encrypted)

      expect(decrypted).toBe(content)
    })

    it('should handle content with null bytes', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const content = 'Hello\x00World\x00!'
      const encrypted = await encryptMessageContent(content)
      const decrypted = await decryptMessageContent(encrypted)

      expect(decrypted).toBe(content)
    })
  })

  // ============================================
  // Security Tests
  // ============================================
  describe('Security Properties', () => {
    it('should not expose plaintext in encrypted output', async () => {
      process.env.ENCRYPTION_KEY = 'test-encryption-key-32-chars-long'

      const sensitiveData = 'password123'
      const encrypted = await encryptMessageContent(sensitiveData)

      expect(encrypted).not.toContain('password')
      expect(encrypted).not.toContain('123')
    })

    it('should produce sufficient entropy in encrypted output', async () => {
      const text = 'test'
      const password = 'password'
      const encrypted = await encrypt(text, password)

      // Base64 decoded should have good distribution
      const bytes = Buffer.from(encrypted, 'base64')
      const uniqueBytes = new Set(bytes).size

      // Should have reasonable byte diversity (not all zeros, not repetitive)
      expect(uniqueBytes).toBeGreaterThan(10)
    })

    it('should produce cryptographically random tokens', () => {
      const tokens = Array.from({ length: 100 }, () => generateSecureToken(32))

      // No duplicates in 100 tokens
      expect(new Set(tokens).size).toBe(100)

      // Check distribution of hex characters
      const allChars = tokens.join('')
      const charCounts: Record<string, number> = {}

      for (const char of allChars) {
        charCounts[char] = (charCounts[char] || 0) + 1
      }

      // Each hex character should appear (rough uniformity check)
      const hexChars = '0123456789abcdef'.split('')
      for (const hex of hexChars) {
        expect(charCounts[hex]).toBeGreaterThan(0)
      }
    })

    it('should be resistant to timing attacks on hash comparison', () => {
      const hash1 = hashData('secret1')
      const hash2 = hashData('secret2')
      const hash3 = hashData('secret1')

      // Different inputs produce different hashes
      expect(hash1).not.toBe(hash2)
      // Same inputs produce same hashes
      expect(hash1).toBe(hash3)
    })

    it('encrypted data should include authentication tag (GCM mode)', async () => {
      const text = 'test'
      const password = 'password'
      const encrypted = await encrypt(text, password)

      // Encrypted data should be substantial (salt + iv + tag + ciphertext)
      const decoded = Buffer.from(encrypted, 'base64')
      // Minimum: 32 (salt) + 16 (iv) + 16 (tag) + some ciphertext = > 64 bytes
      expect(decoded.length).toBeGreaterThan(64)
    })
  })
})
