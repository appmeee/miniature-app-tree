/**
 * Email Reader Types
 *
 * Shared type definitions for the email reader component system.
 * Matches EmailThread format for compatibility with existing inbox views.
 */

// Individual email message within a thread
export interface EmailMessage {
  id: string;
  from: {
    name: string;
    email: string;
    avatar?: string;
  };
  to?: string[];
  cc?: string[];
  htmlContent?: string;
  content?: string;
  timestamp: Date;
  isRead: boolean;
}

// Label attached to an email/conversation
export interface EmailLabel {
  id: string;
  name: string;
  color: string | null;
  icon?: string | null;
}

export interface EmailThread {
  id: string;
  conversationId?: string;
  // Platform-specific IDs for API calls
  threadId?: string; // Gmail thread ID
  messageId?: string; // Outlook message ID / Gmail message ID
  externalId?: string; // Generic external platform ID
  from: {
    name: string;
    email: string;
    avatar?: string;
  };
  to?: string[];
  cc?: string[];
  subject: string;
  preview: string;
  htmlContent?: string;
  content?: string;
  timestamp: Date;
  isRead: boolean;
  isStarred: boolean;
  labels?: EmailLabel[];
  // Extended fields for our concept
  platform?: "gmail" | "outlook" | "icloud";
  aiPriority?: "critical" | "high" | "normal" | "low";
  aiSummary?: string;
  // Threading support - all messages in this thread
  messages?: EmailMessage[];
  messageCount?: number;
}

export interface EmailAttachment {
  filename: string;
  mimeType: string;
  data: string; // base64-encoded file content
}

export interface SendReplyParams {
  emailId: string;
  threadId?: string;
  messageId?: string;
  platform?: "gmail" | "outlook" | "icloud";
  body: string;
  // HTML body for rich content (signatures with formatting)
  htmlBody?: string;
  mode: "reply" | "reply-all" | "forward";
  forwardTo?: string;
  attachments?: EmailAttachment[];
}

export interface SendNewEmailParams {
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  body: string;
  // HTML body for rich content (signatures with formatting)
  htmlBody?: string;
  platform?: "gmail" | "outlook" | "icloud";
  // Template support
  templateId?: string;
  // Signature support
  signatureId?: string;
  attachments?: EmailAttachment[];
}

export interface EmailReaderConceptProps {
  emails: EmailThread[];
  selectedEmailId?: string;
  onSelectEmail?: (id: string) => void;
  onStarEmail: (id: string) => void;
  onArchiveEmail: (id: string) => void;
  onDeleteEmail: (id: string) => void;
  onMarkAsRead?: (id: string) => void;
  onMarkUnread?: (id: string) => Promise<void>;
  onSendReply?: (
    params: SendReplyParams,
  ) => Promise<{ success: boolean; error?: string }>;
  onSendNewEmail?: (
    params: SendNewEmailParams,
  ) => Promise<{ success: boolean; error?: string }>;
  onAISmartReply?: () => Promise<string | null>;
  className?: string;
}
