export const SIGNATURE_SEPARATOR = "\n\n--\n";

/**
 * Extract the user's message body from a full body that may contain an appended signature.
 * Only removes the signature if it's found at the end of the body.
 */
export function extractBodyAndSignature(
  fullBody: string,
  signatureContent: string,
): { body: string; signatureFound: boolean } {
  if (!signatureContent) {
    return { body: fullBody, signatureFound: false };
  }

  const signatureBlock = SIGNATURE_SEPARATOR + signatureContent;

  if (fullBody.endsWith(signatureBlock)) {
    return {
      body: fullBody.slice(0, -signatureBlock.length).trimEnd(),
      signatureFound: true,
    };
  }

  // Fallback: try matching just the content after the last separator
  const lastSepIndex = fullBody.lastIndexOf(SIGNATURE_SEPARATOR);
  if (lastSepIndex !== -1) {
    const afterSep = fullBody.slice(lastSepIndex + SIGNATURE_SEPARATOR.length);
    if (afterSep === signatureContent) {
      return {
        body: fullBody.slice(0, lastSepIndex).trimEnd(),
        signatureFound: true,
      };
    }
  }

  return { body: fullBody, signatureFound: false };
}

/**
 * Strip HTML tags to produce plain text, preserving line breaks.
 */
function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function hasHtmlTags(content: string): boolean {
  return /<[a-z][\s\S]*>/i.test(content);
}

/**
 * Build the plain text body for the email, converting HTML signature to plain text if needed.
 * This is used as the `body` (text/plain) part of the email.
 */
export function buildPlainTextWithSignature(
  bodyText: string,
  signatureContent: string | null,
): string {
  if (!signatureContent) {
    return bodyText;
  }

  if (hasHtmlTags(signatureContent)) {
    return bodyText + SIGNATURE_SEPARATOR + stripHtml(signatureContent);
  }

  return bodyText + SIGNATURE_SEPARATOR + signatureContent;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Build the HTML body for the email.
 * Only returns HTML if the signature contains HTML tags.
 * Takes the raw message body (without signature) and the HTML signature content.
 */
export function buildHtmlBody(
  bodyText: string,
  signatureContent: string | null,
): string | undefined {
  if (!signatureContent || !hasHtmlTags(signatureContent)) {
    return undefined;
  }

  const htmlContent = bodyText
    .split("\n\n")
    .map(
      (paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, "<br>")}</p>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 14px; line-height: 1.5; color: #333;">
${htmlContent}
<br>
<div style="border-top: 1px solid #e5e5e5; padding-top: 16px; margin-top: 16px;">
${signatureContent}
</div>
</body>
</html>`;
}
