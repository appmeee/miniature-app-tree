'use client';

import { useState, useEffect } from 'react';
import { ImageIcon, Loader2, AlertCircle } from 'lucide-react';

interface EncryptionInfo {
  key: {
    kty: string;
    key_ops: string[];
    alg: string;
    k: string;
    ext: boolean;
  };
  iv: string;
  hashes: {
    sha256: string;
  };
}

interface EncryptedMediaProps {
  mxcUrl: string;
  encryptionInfo: EncryptionInfo;
  mimeType?: string;
  alt?: string;
  matrixClient: unknown;
  className?: string;
}

/**
 * Decode base64url (unpadded) to Uint8Array
 */
function base64UrlDecode(base64url: string): Uint8Array {
  // Convert base64url to base64
  let base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  // Add padding if needed
  const pad = base64.length % 4;
  if (pad) {
    base64 += '='.repeat(4 - pad);
  }
  return Uint8Array.from(atob(base64), c => c.charCodeAt(0));
}

/**
 * Verify SHA-256 hash of decrypted data
 */
async function verifyHash(data: ArrayBuffer, expectedHash: string): Promise<boolean> {
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = new Uint8Array(hashBuffer);
  // Convert to unpadded base64url
  const hashBase64 = btoa(String.fromCharCode(...hashArray))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return hashBase64 === expectedHash;
}

/**
 * Decrypt Matrix encrypted media (images, files, etc.)
 * Uses AES-256-CTR as specified by Matrix spec
 * https://spec.matrix.org/v1.8/client-server-api/#extensions-to-mroommessage-msgtypes
 */
async function decryptMedia(
  encryptedData: ArrayBuffer,
  encryptionInfo: EncryptionInfo
): Promise<ArrayBuffer> {
  // Import the AES key from JWK format
  const key = await crypto.subtle.importKey(
    'jwk',
    encryptionInfo.key,
    { name: 'AES-CTR', length: 256 },
    false,
    ['decrypt']
  );

  // Decode the IV from base64url
  const iv = base64UrlDecode(encryptionInfo.iv);

  // Decrypt using AES-CTR with 64-bit counter
  // Note: counter must be an ArrayBuffer for the Web Crypto API
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-CTR', counter: iv.buffer as ArrayBuffer, length: 64 },
    key,
    encryptedData
  );

  // Verify SHA-256 hash if provided
  if (encryptionInfo.hashes?.sha256) {
    const valid = await verifyHash(decrypted, encryptionInfo.hashes.sha256);
    if (!valid) {
      throw new Error('Hash verification failed - file may be corrupted');
    }
  }

  return decrypted;
}

/**
 * Convert mxc:// URL to https:// URL
 */
function mxcToHttp(mxcUrl: string, matrixClient: unknown): string | null {
  // Try using Matrix client's built-in method
  const client = matrixClient as { mxcUrlToHttp?: (url: string) => string; baseUrl?: string };
  if (client?.mxcUrlToHttp) {
    return client.mxcUrlToHttp(mxcUrl);
  }

  // Manual conversion
  const match = mxcUrl.match(/^mxc:\/\/([^/]+)\/(.+)$/);
  if (!match) return null;

  const [, serverName, mediaId] = match;
  const baseUrl = client?.baseUrl || 'https://matrix.appmeee.com';
  return `${baseUrl}/_matrix/media/v3/download/${serverName}/${mediaId}`;
}

/**
 * Get access token from Matrix client
 */
function getAccessToken(matrixClient: unknown): string | null {
  const client = matrixClient as {
    getAccessToken?: () => string | null;
    accessToken?: string;
  };

  if (client?.getAccessToken) {
    return client.getAccessToken();
  }
  return client?.accessToken || null;
}

export function EncryptedMedia({
  mxcUrl,
  encryptionInfo,
  mimeType = 'image/jpeg',
  alt = 'Encrypted image',
  matrixClient,
  className = '',
}: EncryptedMediaProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    async function decryptAndDisplay() {
      try {
        setLoading(true);
        setError(null);

        // Convert mxc:// to https://
        const httpUrl = mxcToHttp(mxcUrl, matrixClient);
        if (!httpUrl) {
          throw new Error('Invalid media URL');
        }

        // Get access token for authenticated media download
        const accessToken = getAccessToken(matrixClient);

        // Fetch the encrypted media with authentication if available
        const fetchOptions: RequestInit = {};
        if (accessToken) {
          fetchOptions.headers = {
            'Authorization': `Bearer ${accessToken}`,
          };
        }

        const response = await fetch(httpUrl, fetchOptions);
        if (!response.ok) {
          throw new Error(`Failed to fetch media: ${response.status}`);
        }

        const encryptedData = await response.arrayBuffer();

        // Decrypt the media
        const decryptedData = await decryptMedia(encryptedData, encryptionInfo);

        if (cancelled) return;

        // Create blob URL for display
        const blob = new Blob([decryptedData], { type: mimeType });
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      } catch (err) {
        if (!cancelled) {
          console.error('[EncryptedMedia] Decryption failed:', err);
          setError(err instanceof Error ? err.message : 'Decryption failed');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    decryptAndDisplay();

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [mxcUrl, encryptionInfo, mimeType, matrixClient]);

  // Cleanup blob URL on unmount
  useEffect(() => {
    return () => {
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl);
      }
    };
  }, [blobUrl]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 bg-muted/50 rounded-lg text-muted-foreground text-xs">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Decrypting...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 bg-destructive/10 rounded-lg text-destructive text-xs">
        <AlertCircle className="h-4 w-4" />
        <span>Failed to decrypt image</span>
      </div>
    );
  }

  if (!blobUrl) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 bg-muted/50 rounded-lg text-muted-foreground text-xs">
        <ImageIcon className="h-4 w-4" />
        <span>Encrypted image</span>
      </div>
    );
  }

  return (
    <img
      src={blobUrl}
      alt={alt}
      className={`max-w-[280px] max-h-[280px] rounded-lg object-contain cursor-pointer ${className}`}
      onClick={() => window.open(blobUrl, '_blank')}
      loading="lazy"
    />
  );
}
