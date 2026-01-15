# Microsoft Teams Integration Plan

## Overview
Add full Microsoft Teams integration using Microsoft Graph API (same OAuth as Outlook).

## Files to Create

### 1. Icon (`apps/web/components/icons/channel-icons.tsx`)
- Add `TeamsIcon` component with Microsoft Teams purple (#6264A7) branding

### 2. Client (`apps/web/lib/integrations/teams/`)
```
teams/
├── client.ts    # Teams Graph API client (OAuth, messages, channels)
├── sync.ts      # Sync service for teams/channels/messages
└── index.ts     # Exports
```

**client.ts key methods:**
- `getAuthUrl()` - Microsoft OAuth URL with Teams scopes
- `exchangeCodeForTokens()` - Get access/refresh tokens
- `refreshAccessToken()` - Token refresh (reuse Outlook pattern)
- `getTeams()` - List user's teams
- `getChannels(teamId)` - List channels in a team
- `getMessages(teamId, channelId)` - Fetch channel messages
- `sendMessage(teamId, channelId, text)` - Send message

**OAuth Scopes:**
- `Team.ReadBasic.All` - List teams
- `Channel.ReadBasic.All` - List channels
- `ChannelMessage.Read.All` - Read messages
- `ChannelMessage.Send` - Send messages
- `offline_access` - Refresh token

### 3. API Routes (`apps/web/app/api/integrations/teams/`)
```
teams/
├── auth/route.ts       # OAuth flow (copy Outlook pattern)
├── sync/route.ts       # Trigger message sync
├── send/route.ts       # Send messages
├── disconnect/route.ts # Disconnect account
└── status/route.ts     # Connection status
```

### 4. UI Component (`apps/web/components/integrations/teams-login.tsx`)
- OAuth-based login (similar to Gmail/Outlook pattern)
- Show connected teams/channels after auth

### 5. Database Schema (`apps/web/prisma/schema.prisma`)
- Add `TEAMS` to `ChannelType` enum

### 6. Integrations Modal (`apps/web/components/integrations/integrations-modal.tsx`)
- Add Teams to platforms array
- Import TeamsLogin component

## Implementation Order

1. **Schema** - Add TEAMS to ChannelType enum, run `pnpm db:push`
2. **Icon** - Create TeamsIcon in channel-icons.tsx
3. **Client** - Create teams/client.ts with Graph API methods
4. **Sync** - Create teams/sync.ts for message syncing
5. **API Routes** - Create all 5 route handlers
6. **UI** - Create TeamsLogin, add to integrations modal
7. **Demo** - Add Teams to animated-inbox-demo channels

## Key Patterns to Follow

- **OAuth**: Copy Outlook's auth route (same Microsoft endpoints)
- **Token storage**: Use existing `encryptCredentials`/`decryptCredentials`
- **Sync**: Follow Slack pattern (channels → messages)
- **Message model**: Use existing Conversation/Message schema with metadata

## Environment Variables
Reuse existing Microsoft credentials:
- `MICROSOFT_CLIENT_ID` (already set for Outlook)
- `MICROSOFT_CLIENT_SECRET` (already set for Outlook)

## Teams-Specific Notes
- Teams has nested structure: Teams → Channels → Messages
- Store `teamId` and `channelId` in conversation metadata
- Thread replies use `replyToId` parameter
