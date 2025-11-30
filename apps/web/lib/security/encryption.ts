import { createCipheriv, createDecipheriv, randomBytes, scrypt, createHash } from 'crypto'
import { promisify } from 'util'

const scryptAsync = promisify(scrypt)

// Encryption configuration
const ALGORITHM = 'aes-256-gcm'
const SALT_LENGTH = 32
const TAG_LENGTH = 16
const IV_LENGTH = 16
const KEY_LENGTH = 32

// Derive encryption key from password
async function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return (await scryptAsync(password, salt, KEY_LENGTH)) as Buffer
}

// Encrypt sensitive data
export async function encrypt(text: string, password: string): Promise<string> {
  try {
    const salt = randomBytes(SALT_LENGTH)
    const iv = randomBytes(IV_LENGTH)
    const key = await deriveKey(password, salt)

    const cipher = createCipheriv(ALGORITHM, key, iv)

    const encrypted = Buffer.concat([
      cipher.update(text, 'utf8'),
      cipher.final()
    ])

    const tag = cipher.getAuthTag()

    // Combine salt, iv, tag, and encrypted data
    const combined = Buffer.concat([salt, iv, tag, encrypted])

    return combined.toString('base64')
  } catch (error) {
    console.error('Encryption error:', error)
    throw new Error('Failed to encrypt data')
  }
}

// Decrypt sensitive data
export async function decrypt(encryptedData: string, password: string): Promise<string> {
  try {
    const combined = Buffer.from(encryptedData, 'base64')

    // Extract components
    const salt = combined.slice(0, SALT_LENGTH)
    const iv = combined.slice(SALT_LENGTH, SALT_LENGTH + IV_LENGTH)
    const tag = combined.slice(SALT_LENGTH + IV_LENGTH, SALT_LENGTH + IV_LENGTH + TAG_LENGTH)
    const encrypted = combined.slice(SALT_LENGTH + IV_LENGTH + TAG_LENGTH)

    const key = await deriveKey(password, salt)

    const decipher = createDecipheriv(ALGORITHM, key, iv)
    decipher.setAuthTag(tag)

    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final()
    ])

    return decrypted.toString('utf8')
  } catch (error) {
    console.error('Decryption error:', error)
    throw new Error('Failed to decrypt data')
  }
}

// Encrypt OAuth tokens and credentials
export async function encryptCredentials(credentials: Record<string, any>): Promise<string> {
  const encryptionKey = process.env.ENCRYPTION_KEY
  if (!encryptionKey) {
    throw new Error('ENCRYPTION_KEY not configured')
  }

  const credentialsString = JSON.stringify(credentials)
  return encrypt(credentialsString, encryptionKey)
}

// Decrypt OAuth tokens and credentials
export async function decryptCredentials(encryptedCredentials: string): Promise<Record<string, any>> {
  const encryptionKey = process.env.ENCRYPTION_KEY
  if (!encryptionKey) {
    throw new Error('ENCRYPTION_KEY not configured')
  }

  const decryptedString = await decrypt(encryptedCredentials, encryptionKey)
  return JSON.parse(decryptedString)
}

// Generate secure random tokens
export function generateSecureToken(length: number = 32): string {
  return randomBytes(length).toString('hex')
}

// Hash sensitive data for comparison (e.g., API keys)
export function hashData(data: string): string {
  const hash = createHash('sha256')
  hash.update(data)
  return hash.digest('hex')
}