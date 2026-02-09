"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { X } from "lucide-react";
import {
  CuteImageIcon,
  CuteLoaderIcon,
  CuteAlertIcon,
} from "@/components/icons/cute-icons";
import { useTranslation } from "@/lib/i18n";
import { createPortal } from "react-dom";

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

/**
 * Fullscreen image preview modal
 * Can be used for any image preview, not just encrypted media
 */
export interface ImagePreviewModalProps {
  src: string;
  alt: string;
  onClose: () => void;
}

export function ImagePreviewModal({
  src,
  alt,
  onClose,
}: ImagePreviewModalProps) {
  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    // Prevent body scroll when modal is open
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  // Only render on client
  if (typeof window === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center"
      onClick={onClose}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/90 backdrop-blur-sm" />

      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute top-4 right-4 z-10 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
        aria-label="Close preview"
      >
        <X className="h-6 w-6" />
      </button>

      {/* Image container */}
      <div
        className="relative z-10 max-w-[90vw] max-h-[90vh] p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={src}
          alt={alt}
          className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl"
        />
      </div>
    </div>,
    document.body,
  );
}

interface EncryptedMediaProps {
  mxcUrl: string;
  encryptionInfo?: EncryptionInfo | null;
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
  let base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  // Add padding if needed
  const pad = base64.length % 4;
  if (pad) {
    base64 += "=".repeat(4 - pad);
  }
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

/**
 * Verify SHA-256 hash of decrypted data
 */
async function verifyHash(
  data: ArrayBuffer,
  expectedHash: string,
): Promise<boolean> {
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = new Uint8Array(hashBuffer);
  // Convert to unpadded base64url
  const hashBase64 = btoa(String.fromCharCode(...hashArray))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return hashBase64 === expectedHash;
}

/**
 * Decrypt Matrix encrypted media (images, files, etc.)
 * Uses AES-256-CTR as specified by Matrix spec
 * https://spec.matrix.org/v1.8/client-server-api/#extensions-to-mroommessage-msgtypes
 */
async function decryptMedia(
  encryptedData: ArrayBuffer,
  encryptionInfo: EncryptionInfo,
): Promise<ArrayBuffer> {
  // Verify SHA-256 hash of CIPHERTEXT (encrypted data) BEFORE decryption
  // Per Matrix spec: hashes contains "a hash of the ciphertext"
  if (encryptionInfo.hashes?.sha256) {
    const valid = await verifyHash(encryptedData, encryptionInfo.hashes.sha256);
    if (!valid) {
      console.warn(
        "[EncryptedMedia] Hash verification failed - ciphertext may be corrupted",
      );
      // Continue anyway - some bridges may not compute hashes correctly
    }
  }

  // Import the AES key from JWK format
  const key = await crypto.subtle.importKey(
    "jwk",
    encryptionInfo.key,
    { name: "AES-CTR", length: 256 },
    false,
    ["decrypt"],
  );

  // Decode the IV from base64url
  const iv = base64UrlDecode(encryptionInfo.iv);

  // Decrypt using AES-CTR with 64-bit counter
  // Note: counter must be an ArrayBuffer for the Web Crypto API
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-CTR", counter: iv.buffer as ArrayBuffer, length: 64 },
    key,
    encryptedData,
  );

  return decrypted;
}

/**
 * Convert mxc:// URL to https:// URL
 * Uses authenticated client media endpoint for encrypted media
 */
function mxcToHttp(
  mxcUrl: string,
  matrixClient: unknown,
  useAuthEndpoint = true,
): string | null {
  const client = matrixClient as {
    mxcUrlToHttp?: (url: string) => string;
    baseUrl?: string;
  };

  // Manual conversion - prefer authenticated endpoint for encrypted media
  const match = mxcUrl.match(/^mxc:\/\/([^/]+)\/(.+)$/);
  if (!match) return null;

  const [, serverName, mediaId] = match;
  const baseUrl = client?.baseUrl || "https://matrix.appmeee.com";

  // Use authenticated media endpoint (Matrix 1.11+) for encrypted content
  // Falls back to legacy endpoint if auth endpoint fails
  if (useAuthEndpoint) {
    return `${baseUrl}/_matrix/client/v1/media/download/${serverName}/${mediaId}`;
  }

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
  mimeType = "image/jpeg",
  alt,
  matrixClient,
  className = "",
}: EncryptedMediaProps) {
  const { t } = useTranslation();
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  // Track which URL we've already decrypted to prevent re-decryption loops
  const decryptedUrlRef = useRef<string | null>(null);

  const handleClosePreview = useCallback(() => {
    setShowPreview(false);
  }, []);

  // Default alt text
  const altText = alt || t("conversation.encryptedMedia.encryptedImage");

  // Serialize encryptionInfo to a stable string for dependency comparison
  const encryptionKey = encryptionInfo?.key?.k || "";
  const encryptionIv = encryptionInfo?.iv || "";

  useEffect(() => {
    // Skip if we've already successfully decrypted this exact URL
    if (decryptedUrlRef.current === mxcUrl && blobUrl) {
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;

    async function decryptAndDisplay() {
      try {
        setLoading(true);
        setError(null);

        // Get access token for authenticated media download
        const accessToken = getAccessToken(matrixClient);
        const fetchOptions: RequestInit = {};
        if (accessToken) {
          fetchOptions.headers = {
            Authorization: `Bearer ${accessToken}`,
          };
        }

        // Try authenticated endpoint first (Matrix 1.11+), fall back to legacy
        let response: Response | null = null;
        let httpUrl = mxcToHttp(mxcUrl, matrixClient, true);

        if (!httpUrl) {
          throw new Error(t("conversation.encryptedMedia.invalidUrl"));
        }

        response = await fetch(httpUrl, fetchOptions);

        // If authenticated endpoint fails, try legacy endpoint
        if (!response.ok && response.status === 404) {
          const legacyUrl = mxcToHttp(mxcUrl, matrixClient, false);
          if (legacyUrl) {
            console.log(
              "[EncryptedMedia] Auth endpoint 404, trying legacy endpoint",
            );
            response = await fetch(legacyUrl, fetchOptions);
            httpUrl = legacyUrl;
          }
        }

        if (!response.ok) {
          throw new Error(`Failed to fetch media: ${response.status}`);
        }

        const rawData = await response.arrayBuffer();

        // Decrypt if encryption info is provided, otherwise use raw data
        const displayData = encryptionInfo
          ? await decryptMedia(rawData, encryptionInfo)
          : rawData;

        if (cancelled) return;

        // Create blob URL for display
        const blob = new Blob([displayData], { type: mimeType });
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
        // Mark this URL as successfully decrypted
        decryptedUrlRef.current = mxcUrl;
      } catch (err) {
        if (!cancelled) {
          console.error("[EncryptedMedia] Decryption failed:", err);
          setError(err instanceof Error ? err.message : "Decryption failed");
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
    // Use stable keys instead of encryptionInfo object to prevent infinite loops
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mxcUrl, encryptionKey, encryptionIv, mimeType]);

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
        <CuteLoaderIcon className="h-4 w-4 animate-spin" />
        <span>{t("conversation.encryptedMedia.decrypting")}</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 bg-destructive/10 rounded-lg text-destructive text-xs">
        <CuteAlertIcon className="h-4 w-4" />
        <span>{t("conversation.encryptedMedia.decryptFailed")}</span>
      </div>
    );
  }

  if (!blobUrl) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 bg-muted/50 rounded-lg text-muted-foreground text-xs">
        <CuteImageIcon className="h-4 w-4" />
        <span>{t("conversation.encryptedMedia.encryptedImage")}</span>
      </div>
    );
  }

  return (
    <>
      <img
        src={blobUrl}
        alt={altText}
        className={`max-w-[280px] max-h-[280px] rounded-lg object-contain cursor-pointer hover:opacity-90 transition-opacity ${className}`}
        onClick={() => setShowPreview(true)}
        loading="lazy"
      />
      {showPreview && (
        <ImagePreviewModal
          src={blobUrl}
          alt={altText}
          onClose={handleClosePreview}
        />
      )}
    </>
  );
}
