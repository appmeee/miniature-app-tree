/**
 * Email/Gmail Message Normalizer
 *
 * Transforms email message formats (primarily Gmail API) into the unified NormalizedMessage structure.
 * Handles email-specific features like subject lines, cc, bcc, reply chains, and HTML content.
 */

import type { MessageNormalizer, NormalizedMessage } from './index';

// =============================================================================
// EMAIL-SPECIFIC TYPES
// =============================================================================

interface EmailAddress {
  email: string;
  name?: string;
}

interface EmailHeader {
  name: string;
  value: string;
}

interface EmailPart {
  partId: string;
  mimeType: string;
  filename?: string;
  headers?: EmailHeader[];
  body?: {
    attachmentId?: string;
    size: number;
    data?: string; // Base64 encoded
  };
  parts?: EmailPart[];
}

interface GmailMessage {
  id: string;
  threadId: string;
  labelIds?: string[];
  snippet?: string;
  historyId?: string;
  internalDate?: string; // Unix timestamp in milliseconds as string
  payload?: {
    partId?: string;
    mimeType?: string;
    filename?: string;
    headers?: EmailHeader[];
    body?: {
      attachmentId?: string;
      size: number;
      data?: string;
    };
    parts?: EmailPart[];
  };
  sizeEstimate?: number;
  raw?: string; // Base64url encoded RFC 2822 message
}

interface ParsedEmailMessage {
  id: string;
  threadId: string;
  from: EmailAddress;
  to: EmailAddress[];
  cc?: EmailAddress[];
  bcc?: EmailAddress[];
  replyTo?: EmailAddress;
  subject: string;
  date: Date;
  text?: string;
  html?: string;
  attachments?: EmailAttachment[];
  labels?: string[];
  isRead: boolean;
  isStarred: boolean;
  messageId?: string; // RFC 2822 Message-ID
  inReplyTo?: string; // RFC 2822 In-Reply-To
  references?: string[]; // RFC 2822 References
}

interface EmailAttachment {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
  data?: string;
}

// =============================================================================
// EMAIL NORMALIZER
// =============================================================================

export class EmailNormalizer implements MessageNormalizer {
  /**
   * Parse email address string into structured format
   * Handles formats like: "Name <email@domain.com>" or "email@domain.com"
   */
  private parseEmailAddress(addressStr: string): EmailAddress {
    const match = addressStr.match(/^(?:"?([^"<]*)"?\s*)?<?([^>]+@[^>]+)>?$/);
    if (match) {
      return {
        name: match[1]?.trim() || undefined,
        email: match[2].trim().toLowerCase(),
      };
    }
    // Fallback for simple email format
    return { email: addressStr.trim().toLowerCase() };
  }

  /**
   * Parse multiple email addresses from a header value
   */
  private parseEmailAddresses(headerValue: string): EmailAddress[] {
    if (!headerValue) return [];

    // Split by comma, but not commas inside quotes
    const addresses: EmailAddress[] = [];
    let current = '';
    let inQuotes = false;

    for (const char of headerValue) {
      if (char === '"') {
        inQuotes = !inQuotes;
        current += char;
      } else if (char === ',' && !inQuotes) {
        if (current.trim()) {
          addresses.push(this.parseEmailAddress(current.trim()));
        }
        current = '';
      } else {
        current += char;
      }
    }

    if (current.trim()) {
      addresses.push(this.parseEmailAddress(current.trim()));
    }

    return addresses;
  }

  /**
   * Get header value by name from Gmail message payload
   */
  private getHeader(headers: EmailHeader[] | undefined, name: string): string | undefined {
    return headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value;
  }

  /**
   * Decode base64url encoded content
   */
  private decodeBase64(encoded: string): string {
    // Replace base64url chars with standard base64
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    try {
      // Node.js environment
      if (typeof Buffer !== 'undefined') {
        return Buffer.from(base64, 'base64').toString('utf-8');
      }
      // Browser environment
      return atob(base64);
    } catch {
      return '';
    }
  }

  /**
   * Extract text and HTML content from email parts
   */
  private extractContent(
    part: EmailPart | undefined,
    result: { text: string; html: string; attachments: EmailAttachment[] } = {
      text: '',
      html: '',
      attachments: [],
    }
  ): { text: string; html: string; attachments: EmailAttachment[] } {
    if (!part) return result;

    const mimeType = part.mimeType?.toLowerCase() || '';

    if (mimeType === 'text/plain' && part.body?.data) {
      result.text += this.decodeBase64(part.body.data);
    } else if (mimeType === 'text/html' && part.body?.data) {
      result.html += this.decodeBase64(part.body.data);
    } else if (part.filename && part.body?.attachmentId) {
      result.attachments.push({
        id: part.body.attachmentId,
        filename: part.filename,
        mimeType: part.mimeType || 'application/octet-stream',
        size: part.body.size,
      });
    }

    // Recursively process nested parts
    if (part.parts) {
      for (const subPart of part.parts) {
        this.extractContent(subPart, result);
      }
    }

    return result;
  }

  /**
   * Strip HTML tags for plain text extraction
   */
  private stripHtml(html: string): string {
    return html
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .trim();
  }

  /**
   * Check if message is read based on Gmail labels
   */
  private isMessageRead(labelIds: string[] | undefined): boolean {
    return !labelIds?.includes('UNREAD');
  }

  /**
   * Parse Gmail API message into intermediate format
   */
  private parseGmailMessage(msg: GmailMessage): ParsedEmailMessage {
    const headers = msg.payload?.headers;

    // Parse from address
    const fromHeader = this.getHeader(headers, 'From') || '';
    const from = this.parseEmailAddress(fromHeader);

    // Parse recipients
    const to = this.parseEmailAddresses(this.getHeader(headers, 'To') || '');
    const cc = this.parseEmailAddresses(this.getHeader(headers, 'Cc') || '');
    const bcc = this.parseEmailAddresses(this.getHeader(headers, 'Bcc') || '');

    // Parse subject
    const subject = this.getHeader(headers, 'Subject') || '(No Subject)';

    // Parse date
    const dateHeader = this.getHeader(headers, 'Date');
    const internalDate = msg.internalDate ? parseInt(msg.internalDate, 10) : Date.now();
    const date = dateHeader ? new Date(dateHeader) : new Date(internalDate);

    // Extract content
    const content = this.extractContent(msg.payload as EmailPart);

    // Parse message threading headers
    const messageId = this.getHeader(headers, 'Message-ID');
    const inReplyTo = this.getHeader(headers, 'In-Reply-To');
    const referencesHeader = this.getHeader(headers, 'References');
    const references = referencesHeader?.split(/\s+/).filter(Boolean);

    return {
      id: msg.id,
      threadId: msg.threadId,
      from,
      to,
      cc: cc.length > 0 ? cc : undefined,
      bcc: bcc.length > 0 ? bcc : undefined,
      subject,
      date,
      text: content.text || (content.html ? this.stripHtml(content.html) : ''),
      html: content.html || undefined,
      attachments: content.attachments.length > 0 ? content.attachments : undefined,
      labels: msg.labelIds,
      isRead: this.isMessageRead(msg.labelIds),
      isStarred: msg.labelIds?.includes('STARRED') || false,
      messageId,
      inReplyTo,
      references,
    };
  }

  /**
   * Normalize an email message to the unified format
   */
  normalize(rawMessage: unknown): NormalizedMessage {
    // Handle both Gmail API format and pre-parsed format
    const msg = rawMessage as GmailMessage | ParsedEmailMessage;

    let parsed: ParsedEmailMessage;

    // Check if this is a Gmail API message or already parsed
    if ('payload' in msg || 'raw' in msg) {
      parsed = this.parseGmailMessage(msg as GmailMessage);
    } else {
      parsed = msg as ParsedEmailMessage;
    }

    // Validate required fields
    if (!parsed.id || !parsed.threadId) {
      throw new Error('Invalid email message: missing required fields (id, threadId)');
    }

    // Build sender information
    const from = {
      id: parsed.from.email,
      email: parsed.from.email,
      name: parsed.from.name,
    };

    // Build recipient list (combine to, cc, bcc)
    const to: NormalizedMessage['to'] = [];

    for (const recipient of parsed.to) {
      to.push({
        id: recipient.email,
        email: recipient.email,
        name: recipient.name,
      });
    }

    // Normalize attachments
    const attachments: NormalizedMessage['attachments'] = [];
    if (parsed.attachments) {
      for (const att of parsed.attachments) {
        attachments.push({
          id: att.id,
          name: att.filename,
          mimeType: att.mimeType,
          size: att.size,
        });
      }
    }

    // Build metadata with email-specific fields
    const metadata: Record<string, unknown> = {
      cc: parsed.cc,
      bcc: parsed.bcc,
      labels: parsed.labels,
      isStarred: parsed.isStarred,
      messageId: parsed.messageId,
      inReplyTo: parsed.inReplyTo,
      references: parsed.references,
    };

    // Remove undefined values from metadata
    for (const key of Object.keys(metadata)) {
      if (metadata[key] === undefined) {
        delete metadata[key];
      }
    }

    return {
      id: `email_${parsed.id}`,
      threadId: `email_thread_${parsed.threadId}`,
      channel: 'email',
      from,
      to,
      content: {
        text: parsed.text || '',
        html: parsed.html,
        subject: parsed.subject,
      },
      attachments,
      timestamp: parsed.date.getTime(),
      isRead: parsed.isRead,
      metadata,
    };
  }

  /**
   * Convert a normalized message back to email format for sending
   * Returns a simplified email structure suitable for sending via Gmail API
   */
  denormalize(normalized: NormalizedMessage): Record<string, unknown> {
    const metadata = normalized.metadata as Record<string, unknown>;

    // Build recipient addresses
    const toAddresses = normalized.to.map((r) => {
      // Ensure we have a valid email address
      const email = r.email || (r.id.includes('@') ? r.id : undefined);
      if (!email) {
        throw new Error(`Cannot denormalize: recipient ${r.id} has no valid email address`);
      }
      if (r.name) {
        return `"${r.name}" <${email}>`;
      }
      return email;
    });

    // Build CC addresses if present
    const ccAddresses =
      (metadata?.cc as EmailAddress[] | undefined)?.map((r) => {
        if (r.name) {
          return `"${r.name}" <${r.email}>`;
        }
        return r.email;
      }) || [];

    // Build the email structure
    const email: Record<string, unknown> = {
      to: toAddresses,
      from: normalized.from.name
        ? `"${normalized.from.name}" <${normalized.from.email}>`
        : normalized.from.email,
      subject: normalized.content.subject || '',
      text: normalized.content.text,
      html: normalized.content.html,
    };

    if (ccAddresses.length > 0) {
      email.cc = ccAddresses;
    }

    // Add threading headers for replies
    if (metadata?.inReplyTo) {
      email.inReplyTo = metadata.inReplyTo;
    }
    if (metadata?.references) {
      email.references = metadata.references;
    }

    // Add attachment info (actual attachment handling would be separate)
    if (normalized.attachments.length > 0) {
      email.attachments = normalized.attachments.map((att) => ({
        filename: att.name,
        mimeType: att.mimeType,
        size: att.size,
      }));
    }

    return email;
  }
}
