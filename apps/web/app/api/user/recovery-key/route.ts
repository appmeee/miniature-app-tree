import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

/**
 * Recovery Key API - Encrypted Blob Storage
 *
 * SECURITY: All encryption/decryption happens CLIENT-SIDE.
 * The server is just a dumb store for encrypted blobs.
 * The passphrase NEVER touches the server.
 *
 * Flow:
 * 1. Client encrypts recovery key with passphrase using Web Crypto API
 * 2. Client sends encrypted blob + salt + iterations to server
 * 3. Server stores it (cannot decrypt without passphrase)
 * 4. On restore: client fetches blob, decrypts locally
 */

// Schema for saving pre-encrypted recovery key
const saveKeySchema = z.object({
  encryptedData: z.string().min(1), // Base64 encoded encrypted blob (IV + tag + ciphertext)
  salt: z.string().min(1), // Base64 encoded salt for key derivation
  iterations: z.number().min(1), // Scrypt N parameter
  matrixUserId: z.string().min(1),
});

// GET - Check if recovery key exists and optionally return encrypted blob for client-side decryption
export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const includeEncrypted = searchParams.get("includeEncrypted") === "true";

    const recoveryKey = await prisma.userRecoveryKey.findUnique({
      where: { userId: session.user.id },
      select: {
        id: true,
        matrixUserId: true,
        createdAt: true,
        updatedAt: true,
        // Only include encrypted data if requested (for client-side decryption)
        ...(includeEncrypted && {
          encryptedRecoveryKey: true,
          keyDerivationSalt: true,
          keyDerivationIterations: true,
        }),
      },
    });

    if (!recoveryKey) {
      return NextResponse.json({
        exists: false,
        matrixUserId: null,
        createdAt: null,
      });
    }

    // Base response
    const response: Record<string, unknown> = {
      exists: true,
      matrixUserId: recoveryKey.matrixUserId,
      createdAt: recoveryKey.createdAt,
    };

    // Include encrypted data for client-side decryption if requested
    if (includeEncrypted && "encryptedRecoveryKey" in recoveryKey) {
      response.encryptedData = {
        encrypted: (recoveryKey as { encryptedRecoveryKey: string })
          .encryptedRecoveryKey,
        salt: (recoveryKey as { keyDerivationSalt: string }).keyDerivationSalt,
        iterations: (recoveryKey as { keyDerivationIterations: number })
          .keyDerivationIterations,
      };
    }

    return NextResponse.json(response);
  } catch (error) {
    console.error("[Recovery Key API] GET error:", error);
    return NextResponse.json(
      { error: "Failed to check recovery key" },
      { status: 500 },
    );
  }
}

// POST - Store pre-encrypted recovery key (client does all encryption)
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const result = saveKeySchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: z.formatError(result.error) },
        { status: 400 },
      );
    }

    const { encryptedData, salt, iterations, matrixUserId } = result.data;

    // Store the pre-encrypted blob (server cannot decrypt this)
    await prisma.userRecoveryKey.upsert({
      where: { userId: session.user.id },
      create: {
        userId: session.user.id,
        matrixUserId,
        encryptedRecoveryKey: encryptedData,
        keyDerivationSalt: salt,
        keyDerivationIterations: iterations,
      },
      update: {
        matrixUserId,
        encryptedRecoveryKey: encryptedData,
        keyDerivationSalt: salt,
        keyDerivationIterations: iterations,
      },
    });

    console.log(
      `[Recovery Key API] Stored encrypted recovery key for user ${session.user.id} (server cannot decrypt)`,
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Recovery Key API] POST error:", error);
    return NextResponse.json(
      { error: "Failed to save recovery key" },
      { status: 500 },
    );
  }
}

// DELETE - Remove recovery key
export async function DELETE() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await prisma.userRecoveryKey
      .delete({
        where: { userId: session.user.id },
      })
      .catch(() => {
        // Ignore if not found
      });

    console.log(
      `[Recovery Key API] Deleted recovery key for user ${session.user.id}`,
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Recovery Key API] DELETE error:", error);
    return NextResponse.json(
      { error: "Failed to delete recovery key" },
      { status: 500 },
    );
  }
}
