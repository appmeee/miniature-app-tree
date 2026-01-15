# Outlook Integration Plan

## Overview
Add Microsoft Outlook/365 email support to bump-api, following the same modular patterns as Gmail integration.

## Architecture Decision

**Multi-provider support**: Add `provider` column to database to allow users to connect both Gmail AND Outlook simultaneously, with account switching.

## File Structure

```
src/outlook/
├── oauth.ts           # Microsoft OAuth 2.0 (Azure AD)
├── client.ts          # Graph API client factory
├── types.ts           # Outlook-specific types
├── core.ts            # Core operations (read, send, search)
├── actions.ts         # Quick actions (archive, flag, mark read)
├── threads.ts         # Conversation handling
├── attachments.ts     # Attachment operations
├── follow-ups.ts      # Follow-up tracking
├── briefing.ts        # Inbox briefing
├── monitor.ts         # Proactive notifications
└── index.ts           # Re-exports
```

## Database Changes

### Option A: Provider column (Recommended)
```sql
ALTER TABLE user_tokens ADD COLUMN provider TEXT DEFAULT 'gmail';
ALTER TABLE user_tokens DROP CONSTRAINT user_tokens_pkey;
ALTER TABLE user_tokens ADD PRIMARY KEY (matrix_user_id, provider);
```

### New Queries
```typescript
getUserTokens(matrixUserId, provider) // Get specific provider
getUserProviders(matrixUserId)        // List connected providers
getActiveProvider(matrixUserId)       // Get currently selected provider
setActiveProvider(matrixUserId, provider) // Switch provider
```

## OAuth Flow

### Microsoft Endpoints
- Authorization: `https://login.microsoftonline.com/common/oauth2/v2.0/authorize`
- Token: `https://login.microsoftonline.com/common/oauth2/v2.0/token`

### Scopes
```
Mail.Read
Mail.Send
Mail.ReadWrite
offline_access
User.Read
```

### Express Routes
```
GET /auth/outlook/start?state=xxx
GET /auth/outlook/callback?code=xxx&state=xxx
```

## Graph API Mapping

| Gmail API | Graph API | Notes |
|-----------|-----------|-------|
| `users.messages.list` | `GET /me/messages` | |
| `users.messages.get` | `GET /me/messages/{id}` | |
| `users.messages.send` | `POST /me/sendMail` | Different format |
| `users.messages.modify` | `PATCH /me/messages/{id}` | Labels → folders |
| `threadId` | `conversationId` | Different concept |
| `labels` | `categories` / `folders` | |
| Star | Flag (`importance: high`) | |
| Archive | Move to Archive folder | |

## Implementation Steps

### Step 1: Database Schema Update
- Add `provider` column to `user_tokens`
- Add `active_provider` column or separate table
- Update `saveUserTokens()`, `getUserTokens()` to handle provider
- Maintain backward compatibility with existing Gmail tokens

### Step 2: Outlook OAuth (`src/outlook/oauth.ts`)
```typescript
initOutlookOAuth(clientId, clientSecret, redirectUri)
generateOutlookAuthUrl(matrixUserId, roomId)
generateOutlookAuthUrlFromState(state)
handleOutlookCallback(code, state)
getOutlookClient(matrixUserId)
isOutlookConnected(matrixUserId)
```

### Step 3: Graph API Client (`src/outlook/client.ts`)
```typescript
// Using @microsoft/microsoft-graph-client
import { Client } from '@microsoft/microsoft-graph-client';

getOutlookClient(matrixUserId): Promise<Client | null>
parseOutlookHeaders(message): { from, subject, date }
```

### Step 4: Core Operations (`src/outlook/core.ts`)
```typescript
getUnreadCount(matrixUserId): Promise<number | null>
getUnreadEmails(matrixUserId, maxResults): Promise<EmailSummary[] | null>
searchEmails(matrixUserId, query, maxResults): Promise<EmailSummary[] | null>
getEmailById(matrixUserId, emailId): Promise<EmailDetail | null>
sendReply(matrixUserId, conversationId, to, subject, body): Promise<boolean>
getMostRecentEmail(matrixUserId): Promise<EmailSummary | null>
```

### Step 5: Quick Actions (`src/outlook/actions.ts`)
```typescript
archiveEmail(matrixUserId, emailId): Promise<boolean>
flagEmail(matrixUserId, emailId): Promise<boolean>  // Outlook's version of star
unflagEmail(matrixUserId, emailId): Promise<boolean>
markAsRead(matrixUserId, emailId): Promise<boolean>
markAsUnread(matrixUserId, emailId): Promise<boolean>
```

### Step 6: Update Command Handlers

**New Provider-Aware Pattern:**
```typescript
// src/commands/handlers/emails.ts
export async function handleCheckUnread(roomId, senderId, query) {
  const provider = await getActiveProvider(senderId);

  if (!provider) {
    await promptConnect(roomId); // Show both Gmail & Outlook options
    return;
  }

  const emails = provider === 'outlook'
    ? await outlook.getUnreadEmails(senderId)
    : await gmail.getUnreadEmails(senderId);

  // ... rest unchanged
}
```

**Or Abstract Interface:**
```typescript
// src/email/provider.ts
interface EmailProvider {
  getUnreadEmails(userId: string, max?: number): Promise<EmailSummary[] | null>;
  searchEmails(userId: string, query: string): Promise<EmailSummary[] | null>;
  sendReply(...): Promise<boolean>;
  // ... etc
}

function getProvider(userId: string): EmailProvider {
  const active = getActiveProvider(userId);
  return active === 'outlook' ? outlookProvider : gmailProvider;
}
```

### Step 7: Intent Parser Updates
```typescript
// Add new actions
'connect_outlook'
'switch_provider'
'list_providers'

// Example quick matches
"connect outlook" → connect_outlook
"switch to gmail" → switch_provider { provider: 'gmail' }
"which email?" → list_providers
```

### Step 8: Main App Integration
```typescript
// src/index.ts
import { initOutlookOAuth, handleOutlookCallback } from './outlook/index.js';

// Initialize
initOutlookOAuth(
  process.env.OUTLOOK_CLIENT_ID!,
  process.env.OUTLOOK_CLIENT_SECRET!,
  process.env.OUTLOOK_REDIRECT_URI!
);

// Routes
app.get('/auth/outlook/start', ...);
app.get('/auth/outlook/callback', ...);
```

## Environment Variables
```bash
# Add to .env
OUTLOOK_CLIENT_ID=
OUTLOOK_CLIENT_SECRET=
OUTLOOK_REDIRECT_URI=http://localhost:3001/auth/outlook/callback
```

## Azure AD App Registration Setup

### Step 1: Create App Registration
1. Go to [Azure Portal](https://portal.azure.com)
2. Navigate to **Azure Active Directory** → **App registrations**
3. Click **New registration**
4. Configure:
   - **Name**: `Bump API` (or your preferred name)
   - **Supported account types**: Select **"Accounts in any organizational directory and personal Microsoft accounts"**
   - **Redirect URI**: Select **Web** and enter `http://localhost:3001/auth/outlook/callback`
5. Click **Register**

### Step 2: Get Client ID
1. On the app overview page, copy the **Application (client) ID**
2. Save as `OUTLOOK_CLIENT_ID` in your `.env`

### Step 3: Create Client Secret
1. Go to **Certificates & secrets** in the left menu
2. Click **New client secret**
3. Add a description (e.g., "Bump API Secret")
4. Choose expiration (24 months recommended)
5. Click **Add**
6. **IMPORTANT**: Copy the secret **Value** immediately (it won't be shown again)
7. Save as `OUTLOOK_CLIENT_SECRET` in your `.env`

### Step 4: Configure API Permissions
1. Go to **API permissions** in the left menu
2. Click **Add a permission**
3. Select **Microsoft Graph**
4. Select **Delegated permissions**
5. Add these permissions:
   - `Mail.Read`
   - `Mail.Send`
   - `Mail.ReadWrite`
   - `offline_access`
   - `User.Read`
6. Click **Add permissions**
7. (Optional) Click **Grant admin consent** if you're an admin

### Step 5: Update Redirect URIs (Production)
When deploying to production:
1. Go to **Authentication** in the left menu
2. Add your production callback URL (e.g., `https://api.yourdomain.com/auth/outlook/callback`)

## NPM Dependencies
```bash
pnpm add @microsoft/microsoft-graph-client @azure/msal-node
```

## User Commands

| Command | Action |
|---------|--------|
| "connect outlook" | Start Outlook OAuth |
| "connect gmail" | Start Gmail OAuth |
| "switch to outlook" | Change active provider |
| "switch to gmail" | Change active provider |
| "which email?" | Show connected accounts |
| "disconnect outlook" | Remove Outlook connection |

## Testing Checklist
- [ ] OAuth flow completes successfully
- [ ] Tokens stored with correct provider
- [ ] Token refresh works
- [ ] Read emails works
- [ ] Search emails works
- [ ] Send reply works
- [ ] Quick actions work
- [ ] Provider switching works
- [ ] Both providers can be connected simultaneously
- [ ] Proactive monitoring works for Outlook

## Files to Modify

1. `src/db/index.ts` - Add provider column, update queries
2. `src/index.ts` - Add Outlook OAuth routes
3. `src/commands/ai/intent.ts` - Add outlook intents
4. `src/commands/ai/types.ts` - Add outlook actions
5. `src/commands/handler.ts` - Route outlook commands
6. `src/commands/handlers/connect.ts` - Add Outlook connect/disconnect
7. `src/commands/handlers/*.ts` - Update to be provider-aware
8. `.env.example` - Add Outlook variables

## Files to Create

1. `src/outlook/oauth.ts`
2. `src/outlook/client.ts`
3. `src/outlook/types.ts`
4. `src/outlook/core.ts`
5. `src/outlook/actions.ts`
6. `src/outlook/threads.ts`
7. `src/outlook/attachments.ts`
8. `src/outlook/follow-ups.ts`
9. `src/outlook/briefing.ts`
10. `src/outlook/monitor.ts`
11. `src/outlook/index.ts`
