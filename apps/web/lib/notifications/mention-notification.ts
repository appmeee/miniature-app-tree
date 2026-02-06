/**
 * @mention Email Notification Service
 *
 * Handles extracting mentions from content and sending email notifications
 * to mentioned users when they are @mentioned in comments.
 */

import { Resend } from 'resend';
import { prisma } from '@/lib/db/prisma';

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

/**
 * Mention format: @[Display Name](userId)
 * Example: @[John Doe](clx123abc) or @[Sarah](clx456def)
 */
const MENTION_REGEX = /@\[([^\]]+)\]\(([^)]+)\)/g;

/**
 * Legacy mention format for backwards compatibility: @username or @"Full Name"
 */
const LEGACY_MENTION_REGEX = /@([a-zA-Z0-9_]+|"[^"]+")(?:\s|$|[.,!?])/g;

export interface ExtractedMention {
  displayName: string;
  userId: string;
}

/**
 * Extract @mentions from comment content.
 * Supports the new format: @[Display Name](userId)
 *
 * @param content - The comment content to parse
 * @returns Array of extracted mentions with display names and user IDs
 */
export function extractMentions(content: string): ExtractedMention[] {
  const mentions: ExtractedMention[] = [];
  const matches = content.matchAll(MENTION_REGEX);

  for (const match of matches) {
    const displayName = match[1];
    const userId = match[2];
    // Avoid duplicates
    if (!mentions.some((m) => m.userId === userId)) {
      mentions.push({ displayName, userId });
    }
  }

  return mentions;
}

/**
 * Extract legacy @mentions for backwards compatibility.
 * Supports: @username and @"Full Name"
 *
 * @param content - The comment content to parse
 * @returns Array of mentioned names/usernames
 */
export function extractLegacyMentions(content: string): string[] {
  const mentions: string[] = [];
  const matches = content.matchAll(LEGACY_MENTION_REGEX);

  for (const match of matches) {
    // Remove quotes if present
    const mention = match[1].replace(/^"|"$/g, '');
    if (!mentions.includes(mention)) {
      mentions.push(mention);
    }
  }

  return mentions;
}

/**
 * Resolve legacy mention names to user IDs.
 *
 * @param mentionedNames - Array of names/usernames to resolve
 * @returns Array of user IDs
 */
export async function resolveLegacyMentionsToUserIds(
  mentionedNames: string[]
): Promise<string[]> {
  if (mentionedNames.length === 0) return [];

  const users = await prisma.user.findMany({
    where: {
      OR: [
        { name: { in: mentionedNames } },
        { id: { in: mentionedNames } },
      ],
    },
    select: { id: true },
  });

  return users.map((u) => u.id);
}

export interface MentionNotificationParams {
  mentionedUserId: string;
  commenterName: string;
  commenterImage?: string | null;
  commentContent: string;
  conversationTitle?: string;
  link: string;
}

/**
 * Generate the HTML email template for mention notifications.
 */
function mentionNotificationEmailTemplate(params: MentionNotificationParams): string {
  const {
    commenterName,
    commentContent,
    conversationTitle,
    link,
  } = params;

  const title = conversationTitle || 'a conversation';
  // Escape HTML in content to prevent XSS
  const safeContent = commentContent
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replace(/\n/g, '<br>');

  const baseStyles = {
    body: 'margin: 0; padding: 0; background-color: #f8fafa; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;',
    heading: 'margin: 0; font-size: 24px; font-weight: 600; color: #0f172a;',
    text: 'margin: 0; font-size: 16px; line-height: 1.6; color: #64748b;',
    smallText: 'margin: 0; font-size: 13px; color: #94a3b8; line-height: 1.6;',
    button: 'display: inline-block; padding: 14px 28px; font-size: 15px; font-weight: 600; color: #ffffff; text-decoration: none; background-color: #0d9488; border-radius: 8px;',
  };

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="${baseStyles.body}">
  <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #f8fafa;">
    <tbody>
      <tr>
        <td align="center" valign="top" style="padding: 60px 20px;">
          <table width="480" cellspacing="0" cellpadding="0" border="0" style="width: 480px;">
            <tbody>
              <tr>
                <td align="center" style="padding-bottom: 40px;">
                  <img src="https://appmeee.com/apple-icon.png" alt="AppMeee" width="56" height="56" style="display: block; border-radius: 14px;">
                </td>
              </tr>
              <tr>
                <td align="center" style="padding-bottom: 16px;">
                  <h1 style="${baseStyles.heading}">${commenterName} mentioned you</h1>
                </td>
              </tr>
              <tr>
                <td align="center" style="padding-bottom: 24px;">
                  <p style="${baseStyles.text}">in "${title}"</p>
                </td>
              </tr>
              <tr>
                <td style="padding-bottom: 32px;">
                  <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px;">
                    <tr>
                      <td style="padding: 20px;">
                        <p style="margin: 0 0 8px 0; font-size: 14px; font-weight: 600; color: #0f172a;">${commenterName} commented:</p>
                        <p style="margin: 0; font-size: 15px; color: #374151; line-height: 1.6;">"${safeContent}"</p>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td align="center" style="padding-bottom: 60px;">
                  <a href="${link}" style="${baseStyles.button}">View Conversation</a>
                </td>
              </tr>
              <tr>
                <td align="center">
                  <p style="${baseStyles.smallText}">
                    You're receiving this because you were @mentioned.<br>
                    <a href="https://appmeee.com/settings/notifications" style="color: #94a3b8;">Manage notification settings</a>
                  </p>
                </td>
              </tr>
            </tbody>
          </table>
        </td>
      </tr>
    </tbody>
  </table>
</body>
</html>
`;
}

/**
 * Send a mention notification email to a user.
 *
 * @param params - Notification parameters
 * @returns True if email was sent successfully, false otherwise
 */
export async function sendMentionNotification(
  params: MentionNotificationParams
): Promise<boolean> {
  const { mentionedUserId, commenterName, conversationTitle } = params;

  // Get the mentioned user's email
  const mentionedUser = await prisma.user.findUnique({
    where: { id: mentionedUserId },
    select: { email: true, name: true },
  });

  if (!mentionedUser?.email) {
    console.warn(
      `[MentionNotification] User ${mentionedUserId} has no email address`
    );
    return false;
  }

  if (!resend) {
    console.warn('[MentionNotification] Resend not configured, skipping email');
    return false;
  }

  const title = conversationTitle || 'a conversation';
  const subject = `[AppMeee] ${commenterName} mentioned you in "${title}"`;

  try {
    await resend.emails.send({
      from: 'AppMeee <notifications@mail.appmeee.com>',
      to: mentionedUser.email,
      subject,
      html: mentionNotificationEmailTemplate(params),
    });

    console.log(
      `[MentionNotification] Sent notification to ${mentionedUser.email}`
    );
    return true;
  } catch (error) {
    console.error('[MentionNotification] Failed to send email:', error);
    return false;
  }
}

/**
 * Send mention notifications to all mentioned users in a comment.
 *
 * @param content - The comment content containing @mentions
 * @param commenterId - The ID of the user who wrote the comment
 * @param conversationTitle - Optional title of the conversation
 * @param link - Link to view the conversation
 * @returns Array of user IDs that were successfully notified
 */
export async function sendMentionNotifications(
  content: string,
  commenterId: string,
  conversationTitle: string | undefined,
  link: string
): Promise<string[]> {
  // Extract mentions from the new format
  const mentions = extractMentions(content);

  // Also check for legacy mentions
  const legacyMentionNames = extractLegacyMentions(content);
  const legacyMentionIds = await resolveLegacyMentionsToUserIds(legacyMentionNames);

  // Combine both types of mentions (avoiding duplicates)
  const allMentionedUserIds = [
    ...mentions.map((m) => m.userId),
    ...legacyMentionIds.filter((id) => !mentions.some((m) => m.userId === id)),
  ];

  if (allMentionedUserIds.length === 0) {
    return [];
  }

  // Get commenter info
  const commenter = await prisma.user.findUnique({
    where: { id: commenterId },
    select: { name: true, image: true },
  });

  const commenterName = commenter?.name || 'Someone';
  const notifiedUserIds: string[] = [];

  // Send notifications to each mentioned user (except the commenter)
  for (const userId of allMentionedUserIds) {
    // Don't notify yourself
    if (userId === commenterId) continue;

    const success = await sendMentionNotification({
      mentionedUserId: userId,
      commenterName,
      commenterImage: commenter?.image,
      commentContent: content,
      conversationTitle,
      link,
    });

    if (success) {
      notifiedUserIds.push(userId);
    }
  }

  return notifiedUserIds;
}

/**
 * Format content for display by rendering mentions as highlighted text.
 *
 * @param content - The raw content with @[Name](id) format
 * @returns HTML string with mentions highlighted
 */
export function formatMentionsForDisplay(content: string): string {
  return content.replace(MENTION_REGEX, (_, displayName) => {
    return `<span class="mention">@${displayName}</span>`;
  });
}

/**
 * Convert mentions to plain text for notifications.
 *
 * @param content - The raw content with @[Name](id) format
 * @returns Plain text with @Name format
 */
export function formatMentionsAsPlainText(content: string): string {
  return content.replace(MENTION_REGEX, (_, displayName) => {
    return `@${displayName}`;
  });
}
