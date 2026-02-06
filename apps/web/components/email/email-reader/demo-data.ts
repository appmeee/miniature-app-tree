/**
 * Email Reader Demo Data
 *
 * Sample emails for testing and development.
 */

import type { EmailThread } from "./types";

export const demoEmails: EmailThread[] = [
  {
    id: "1",
    from: { name: "Sarah Chen", email: "sarah@acme.com" },
    subject: "Q4 Budget Review - Action Required",
    preview:
      "Hi team, I wanted to follow up on our discussion from yesterday regarding the Q4 budget allocations...",
    content: `Hi team,

I wanted to follow up on our discussion from yesterday regarding the Q4 budget allocations. We need to finalize these numbers by end of week.

Key points to address:
• Marketing budget increase request (+15%)
• Engineering headcount for new initiative
• Infrastructure costs for cloud migration

Please review the attached spreadsheet and send your feedback by Thursday.

Best,
Sarah`,
    timestamp: new Date(Date.now() - 1000 * 60 * 30), // 30 min ago
    isRead: false,
    isStarred: false,
    platform: "gmail",
    aiPriority: "high",
    aiSummary:
      "Budget review deadline Friday. Requests feedback on marketing +15%, engineering headcount, and cloud migration costs.",
  },
  {
    id: "2",
    from: { name: "GitHub", email: "notifications@github.com" },
    subject: "[appmeee/core] PR #342 merged: Fix voice connection stability",
    preview:
      "Your pull request has been merged into main. The changes will be deployed in the next release cycle...",
    content: `Your pull request has been merged into main.

The changes will be deployed in the next release cycle.

Merged commits:
• a1b2c3d - Fix WebRTC reconnection logic
• e4f5g6h - Add connection state recovery
• i7j8k9l - Update LiveKit SDK to v2.0

Thanks for your contribution!`,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 2), // 2 hours ago
    isRead: true,
    isStarred: false,
    platform: "gmail",
  },
  {
    id: "3",
    from: { name: "Alex Rivera", email: "alex@startup.io" },
    subject: "Coffee next week?",
    preview:
      "Hey! Been a while since we caught up. Are you free for coffee sometime next week? I have some exciting news...",
    content: `Hey!

Been a while since we caught up. Are you free for coffee sometime next week?

I have some exciting news about the new project I mentioned last time. Would love to get your thoughts on it.

Let me know what works for you!

Alex`,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 5), // 5 hours ago
    isRead: false,
    isStarred: true,
    platform: "gmail",
    aiPriority: "low",
  },
];
