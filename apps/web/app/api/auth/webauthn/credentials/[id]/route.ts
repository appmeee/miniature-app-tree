import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db/prisma';
import { getDeviceTypeLabel, parseTransports } from '@/lib/auth/webauthn';

/**
 * DELETE /api/auth/webauthn/credentials/[id]
 *
 * Deletes a passkey by ID.
 * Requires authentication and ownership verification.
 * Prevents deletion of last passkey if user has no password set.
 */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // 1. Require authentication
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.user.id;
    const { id } = await params;

    // 2. Find the authenticator and verify ownership
    const authenticator = await prisma.authenticator.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });

    if (!authenticator) {
      return NextResponse.json({ error: 'Passkey not found' }, { status: 404 });
    }

    if (authenticator.userId !== userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    // 3. Check if this is the last passkey and user has no password
    const [passkeyCount, user] = await Promise.all([
      prisma.authenticator.count({ where: { userId } }),
      prisma.user.findUnique({
        where: { id: userId },
        select: { password: true },
      }),
    ]);

    if (passkeyCount === 1 && !user?.password) {
      return NextResponse.json(
        {
          error:
            'Cannot delete your last passkey. Please set a password first or add another passkey.',
        },
        { status: 400 }
      );
    }

    // 4. Delete the authenticator
    await prisma.authenticator.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting passkey:', error);
    return NextResponse.json(
      { error: 'Failed to delete passkey' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/auth/webauthn/credentials/[id]
 *
 * Updates a passkey's name.
 * Requires authentication and ownership verification.
 * Body: { name: string }
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // 1. Require authentication
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.user.id;
    const { id } = await params;

    // 2. Parse and validate request body
    let body: { name?: string };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: 'Invalid request body' },
        { status: 400 }
      );
    }

    const { name } = body;

    if (!name || typeof name !== 'string') {
      return NextResponse.json(
        { error: 'Name is required' },
        { status: 400 }
      );
    }

    const trimmedName = name.trim();

    if (trimmedName.length === 0) {
      return NextResponse.json(
        { error: 'Name cannot be empty' },
        { status: 400 }
      );
    }

    if (trimmedName.length > 50) {
      return NextResponse.json(
        { error: 'Name must be 50 characters or less' },
        { status: 400 }
      );
    }

    // 3. Find the authenticator and verify ownership
    const authenticator = await prisma.authenticator.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });

    if (!authenticator) {
      return NextResponse.json({ error: 'Passkey not found' }, { status: 404 });
    }

    if (authenticator.userId !== userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    // 4. Update the authenticator name
    const updated = await prisma.authenticator.update({
      where: { id },
      select: {
        id: true,
        name: true,
        createdAt: true,
        credentialDeviceType: true,
        credentialBackedUp: true,
        transports: true,
      },
      data: { name: trimmedName },
    });

    // 5. Return updated passkey info
    return NextResponse.json({
      credential: {
        id: updated.id,
        name: updated.name,
        createdAt: updated.createdAt.toISOString(),
        deviceType: getDeviceTypeLabel(
          updated.credentialDeviceType,
          parseTransports(updated.transports)
        ),
        isBackedUp: updated.credentialBackedUp,
      },
    });
  } catch (error) {
    console.error('Error updating passkey:', error);
    return NextResponse.json(
      { error: 'Failed to update passkey' },
      { status: 500 }
    );
  }
}
