/**
 * Quick check if a message might contain a meeting request
 * (fast, no AI call - use before detectMeeting for filtering)
 */
export function mightContainMeeting(content: string): boolean {
  const lower = content.toLowerCase();

  const patterns = [
    /let'?s\s+(meet|sync|chat|call)/i,
    /can\s+we\s+(meet|sync|chat|call)/i,
    /schedule\s+a/i,
    /book\s+a\s+(time|slot|meeting|call)/i,
    /\b(meet|meeting|sync|call)\b.*\b(at|on|tomorrow|today|next|this)\b/i,
    /\b(tomorrow|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b.*\b(at|around)\b.*\b(am|pm|\d{1,2}:\d{2})\b/i,
  ];

  return patterns.some((pattern) => pattern.test(lower));
}
