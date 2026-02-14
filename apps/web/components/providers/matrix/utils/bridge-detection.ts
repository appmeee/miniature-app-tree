// Bridge type detection from room members

export function detectBridgeType(
  members?: { userId: string; displayName?: string }[],
): string | undefined {
  if (!members) return undefined;

  for (const member of members) {
    if (member.userId.includes("@discordbot:")) return "DISCORD";
    if (member.userId.includes("@whatsappbot:")) return "WHATSAPP";
    if (member.userId.includes("@slackbot:")) return "SLACK";
    if (member.userId.includes("@signalbot:")) return "SIGNAL";
    if (member.userId.includes("@telegrambot:")) return "TELEGRAM";
    if (member.userId.includes("@imessagebot:")) return "IMESSAGE";
    if (member.userId.includes("@linkedinbot:")) return "LINKEDIN";
    if (member.userId.includes("@gmessagesbot:")) return "GOOGLEMESSAGES";
    if (member.userId.includes("@gvoicebot:")) return "GOOGLEVOICE";
    if (member.userId.includes("@messengerbot:")) return "MESSENGER";
    if (member.userId.includes("@instagrambot:")) return "INSTAGRAM";
  }

  return undefined;
}

// Detect bridge type from a single user ID (e.g., the inviting bot)
export function detectBridgeTypeFromUser(userId: string): string | undefined {
  if (userId.includes("@discordbot:")) return "DISCORD";
  if (userId.includes("@whatsappbot:")) return "WHATSAPP";
  if (userId.includes("@slackbot:")) return "SLACK";
  if (userId.includes("@signalbot:")) return "SIGNAL";
  if (userId.includes("@telegrambot:")) return "TELEGRAM";
  if (userId.includes("@imessagebot:")) return "IMESSAGE";
  if (userId.includes("@linkedinbot:")) return "LINKEDIN";
  if (userId.includes("@gmessagesbot:")) return "GOOGLEMESSAGES";
  if (userId.includes("@gvoicebot:")) return "GOOGLEVOICE";
  if (userId.includes("@messengerbot:")) return "MESSENGER";
  if (userId.includes("@instagrambot:")) return "INSTAGRAM";
  return undefined;
}
