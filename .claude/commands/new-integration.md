# New Integration Checklist

Create a new messaging platform integration for: $ARGUMENTS

## Required Files

### Web App (`apps/web/`)

1. **Client** - `lib/integrations/{platform}/client.ts`
   - OAuth token handling
   - API client wrapper
   - Methods: `getMessages()`, `sendMessage()`, `getConversations()`

2. **Auth Route** - `app/api/integrations/{platform}/auth/route.ts`
   - OAuth callback handler
   - Store encrypted credentials in Channel

3. **Sync Route** - `app/api/integrations/{platform}/sync/route.ts`
   - Pull messages into unified Message table
   - Handle pagination and rate limits

4. **Send Route** - `app/api/integrations/{platform}/send/route.ts`
   - Send message via platform API
   - Return confirmation

5. **Status Route** - `app/api/integrations/{platform}/status/route.ts`
   - Check connection health
   - Return channel status

### Database

6. **Schema Update** - `prisma/schema.prisma`
   - Add to ChannelType enum if needed

### UI Components

7. **Connect Button** - `components/integrations/{platform}/`
   - OAuth flow trigger
   - Connection status display

## Patterns to Follow

- See existing integrations: `@apps/web/lib/integrations/discord/`
- Use `encryptCredentials()` for token storage
- Validate all inputs with Zod
- Add audit logging for connections
- Rate limit sync endpoints

## Testing Checklist

- [ ] OAuth flow completes successfully
- [ ] Messages sync correctly (inbound/outbound)
- [ ] Sending messages works
- [ ] Error handling for revoked tokens
- [ ] Rate limiting respected
