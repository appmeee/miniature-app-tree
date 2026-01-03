import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db/prisma';
import { z } from 'zod';
import { randomBytes, scrypt, createCipheriv, createDecipheriv } from 'crypto';

// Encryption config for recovery key storage
const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH = 32;
const IV_LENGTH = 16;
const TAG_LENGTH = 16;
const DEFAULT_SCRYPT_N = 16384; // CPU/memory cost parameter

// Derive encryption key from passphrase using scrypt
async function deriveKeyFromPassphrase(
  passphrase: string,
  salt: Buffer
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(passphrase, salt, KEY_LENGTH, { N: DEFAULT_SCRYPT_N, r: 8, p: 1 }, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

// Encrypt recovery key with passphrase
async function encryptRecoveryKey(
  recoveryKey: string,
  passphrase: string
): Promise<{ encrypted: string; salt: string }> {
  const salt = randomBytes(32);
  const key = await deriveKeyFromPassphrase(passphrase, salt);
  const iv = randomBytes(IV_LENGTH);

  const cipher = createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(recoveryKey, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  // Combine IV + tag + encrypted data
  const combined = Buffer.concat([iv, tag, encrypted]);

  return {
    encrypted: combined.toString('base64'),
    salt: salt.toString('base64'),
  };
}

// Decrypt recovery key with passphrase
async function decryptRecoveryKey(
  encryptedData: string,
  passphrase: string,
  saltBase64: string
): Promise<string> {
  const salt = Buffer.from(saltBase64, 'base64');
  const key = await deriveKeyFromPassphrase(passphrase, salt);
  const combined = Buffer.from(encryptedData, 'base64');

  const iv = combined.subarray(0, IV_LENGTH);
  const tag = combined.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
  const encrypted = combined.subarray(IV_LENGTH + TAG_LENGTH);

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);

  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);

  return decrypted.toString('utf8');
}

// Schema for saving recovery key
const saveKeySchema = z.object({
  recoveryKey: z.string().min(1),
  passphrase: z.string().min(8),
  matrixUserId: z.string().min(1),
});

// Schema for retrieving recovery key
const getKeySchema = z.object({
  passphrase: z.string().min(1),
});

// GET - Check if recovery key exists for user
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const recoveryKey = await prisma.userRecoveryKey.findUnique({
      where: { userId: session.user.id },
      select: {
        id: true,
        matrixUserId: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      exists: !!recoveryKey,
      matrixUserId: recoveryKey?.matrixUserId || null,
      createdAt: recoveryKey?.createdAt || null,
    });
  } catch (error) {
    console.error('[Recovery Key API] GET error:', error);
    return NextResponse.json(
      { error: 'Failed to check recovery key' },
      { status: 500 }
    );
  }
}

// POST - Save encrypted recovery key (or retrieve with passphrase)
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();

    // Check if this is a save or retrieve operation
    if (body.recoveryKey) {
      // Save operation
      const result = saveKeySchema.safeParse(body);
      if (!result.success) {
        return NextResponse.json(
          { error: 'Invalid request', details: result.error.format() },
          { status: 400 }
        );
      }

      const { recoveryKey, passphrase, matrixUserId } = result.data;

      // Encrypt the recovery key with the passphrase
      const { encrypted, salt } = await encryptRecoveryKey(
        recoveryKey,
        passphrase
      );

      // Upsert the recovery key
      await prisma.userRecoveryKey.upsert({
        where: { userId: session.user.id },
        create: {
          userId: session.user.id,
          matrixUserId,
          encryptedRecoveryKey: encrypted,
          keyDerivationSalt: salt,
          keyDerivationIterations: DEFAULT_SCRYPT_N,
        },
        update: {
          matrixUserId,
          encryptedRecoveryKey: encrypted,
          keyDerivationSalt: salt,
          keyDerivationIterations: DEFAULT_SCRYPT_N,
        },
      });

      console.log(`[Recovery Key API] Saved encrypted recovery key for user ${session.user.id}`);

      return NextResponse.json({ success: true });
    } else {
      // Retrieve operation - decrypt with passphrase
      const result = getKeySchema.safeParse(body);
      if (!result.success) {
        return NextResponse.json(
          { error: 'Invalid request', details: result.error.format() },
          { status: 400 }
        );
      }

      const { passphrase } = result.data;

      const storedKey = await prisma.userRecoveryKey.findUnique({
        where: { userId: session.user.id },
      });

      if (!storedKey) {
        return NextResponse.json(
          { error: 'No recovery key found' },
          { status: 404 }
        );
      }

      try {
        const recoveryKey = await decryptRecoveryKey(
          storedKey.encryptedRecoveryKey,
          passphrase,
          storedKey.keyDerivationSalt
        );

        console.log(`[Recovery Key API] Successfully decrypted recovery key for user ${session.user.id}`);

        return NextResponse.json({
          recoveryKey,
          matrixUserId: storedKey.matrixUserId,
        });
      } catch (decryptError) {
        console.error('[Recovery Key API] Decryption failed:', decryptError);
        return NextResponse.json(
          { error: 'Invalid passphrase' },
          { status: 401 }
        );
      }
    }
  } catch (error) {
    console.error('[Recovery Key API] POST error:', error);
    return NextResponse.json(
      { error: 'Failed to process recovery key' },
      { status: 500 }
    );
  }
}

// DELETE - Remove recovery key
export async function DELETE() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await prisma.userRecoveryKey.delete({
      where: { userId: session.user.id },
    }).catch(() => {
      // Ignore if not found
    });

    console.log(`[Recovery Key API] Deleted recovery key for user ${session.user.id}`);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[Recovery Key API] DELETE error:', error);
    return NextResponse.json(
      { error: 'Failed to delete recovery key' },
      { status: 500 }
    );
  }
}
