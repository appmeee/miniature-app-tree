-- AppMeee RLS (Row Level Security) Policies for Supabase
--
-- IMPORTANT: Test these policies in a development environment first!
-- Run with a superuser account that can bypass RLS if needed for recovery.
--
-- This script assumes:
-- 1. Table names match Prisma schema (mixed case with quotes)
-- 2. User IDs are stored as text/string type
-- 3. You're using Supabase Auth with JWT tokens

-- ========================================
-- 1. ENABLE RLS ON ALL TABLES
-- ========================================
-- Once enabled, all access is denied by default until policies allow it
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Account" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Channel" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Conversation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Message" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Contact" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ConversationContact" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SmartReply" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuditLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PerformanceMetric" ENABLE ROW LEVEL SECURITY;

-- ========================================
-- 2. CHECK/CREATE AUTH HELPER FUNCTIONS
-- ========================================
-- Only create auth.uid() if it doesn't exist in your Supabase instance
-- Supabase typically provides this, but implementation may vary
DO $$
BEGIN
    -- Check if auth.uid() already exists
    IF NOT EXISTS (
        SELECT 1 FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE n.nspname = 'auth' AND p.proname = 'uid'
    ) THEN
        -- Create auth schema if it doesn't exist
        CREATE SCHEMA IF NOT EXISTS auth;

        -- Create auth.uid() function
        CREATE OR REPLACE FUNCTION auth.uid()
        RETURNS text
        LANGUAGE sql
        STABLE
        AS $$
        SELECT COALESCE(
            current_setting('request.jwt.claim.sub', true),
            (current_setting('request.jwt.claims', true)::jsonb ->> 'sub')
        )::text;
        $$;
    END IF;
END $$;

-- Helper function to check if request is from service role
CREATE OR REPLACE FUNCTION auth.is_service_role()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT COALESCE(
        current_setting('request.jwt.claim.role', true),
        (current_setting('request.jwt.claims', true)::jsonb ->> 'role')
    ) = 'service_role';
$$;

-- ========================================
-- 3. USER TABLE POLICIES
-- ========================================
-- Users can view their own profile
CREATE POLICY "users_select_own" ON "User"
    FOR SELECT
    USING (id = (SELECT auth.uid()));

-- Users can update their own profile
CREATE POLICY "users_update_own" ON "User"
    FOR UPDATE
    USING (id = (SELECT auth.uid()))
    WITH CHECK (id = (SELECT auth.uid())); -- Prevent changing user ID

-- ========================================
-- 4. ACCOUNT TABLE POLICIES
-- ========================================
-- Users can view their own OAuth accounts
CREATE POLICY "accounts_select_own" ON "Account"
    FOR SELECT
    USING ("userId" = (SELECT auth.uid()));

-- ========================================
-- 5. SESSION TABLE POLICIES
-- ========================================
-- Users can view their own sessions
CREATE POLICY "sessions_select_own" ON "Session"
    FOR SELECT
    USING ("userId" = (SELECT auth.uid()));

-- ========================================
-- 6. CHANNEL TABLE POLICIES
-- ========================================
-- Users can view their own channels
CREATE POLICY "channels_select_own" ON "Channel"
    FOR SELECT
    USING ("userId" = (SELECT auth.uid()));

-- Users can create channels for themselves
CREATE POLICY "channels_insert_own" ON "Channel"
    FOR INSERT
    WITH CHECK ("userId" = (SELECT auth.uid()));

-- Users can update their own channels
CREATE POLICY "channels_update_own" ON "Channel"
    FOR UPDATE
    USING ("userId" = (SELECT auth.uid()))
    WITH CHECK ("userId" = (SELECT auth.uid())); -- Prevent changing ownership

-- Users can delete their own channels
CREATE POLICY "channels_delete_own" ON "Channel"
    FOR DELETE
    USING ("userId" = (SELECT auth.uid()));

-- ========================================
-- 7. CONVERSATION TABLE POLICIES
-- ========================================
-- Users can view their own conversations
CREATE POLICY "conversations_select_own" ON "Conversation"
    FOR SELECT
    USING ("userId" = (SELECT auth.uid()));

-- Users can create conversations for themselves
CREATE POLICY "conversations_insert_own" ON "Conversation"
    FOR INSERT
    WITH CHECK ("userId" = (SELECT auth.uid()));

-- Users can update their own conversations
CREATE POLICY "conversations_update_own" ON "Conversation"
    FOR UPDATE
    USING ("userId" = (SELECT auth.uid()))
    WITH CHECK ("userId" = (SELECT auth.uid()));

-- Users can delete their own conversations
CREATE POLICY "conversations_delete_own" ON "Conversation"
    FOR DELETE
    USING ("userId" = (SELECT auth.uid()));

-- ========================================
-- 8. MESSAGE TABLE POLICIES
-- ========================================
-- Users can view their own messages
CREATE POLICY "messages_select_own" ON "Message"
    FOR SELECT
    USING ("userId" = (SELECT auth.uid()));

-- Users can create messages for themselves
CREATE POLICY "messages_insert_own" ON "Message"
    FOR INSERT
    WITH CHECK ("userId" = (SELECT auth.uid()));

-- Users can update their own messages (e.g., mark as read)
CREATE POLICY "messages_update_own" ON "Message"
    FOR UPDATE
    USING ("userId" = (SELECT auth.uid()))
    WITH CHECK ("userId" = (SELECT auth.uid()));

-- Users can delete their own messages
CREATE POLICY "messages_delete_own" ON "Message"
    FOR DELETE
    USING ("userId" = (SELECT auth.uid()));

-- ========================================
-- 9. CONTACT TABLE POLICIES
-- ========================================
-- Users can view their own contacts
CREATE POLICY "contacts_select_own" ON "Contact"
    FOR SELECT
    USING ("userId" = (SELECT auth.uid()));

-- Users can create contacts for themselves
CREATE POLICY "contacts_insert_own" ON "Contact"
    FOR INSERT
    WITH CHECK ("userId" = (SELECT auth.uid()));

-- Users can update their own contacts
CREATE POLICY "contacts_update_own" ON "Contact"
    FOR UPDATE
    USING ("userId" = (SELECT auth.uid()))
    WITH CHECK ("userId" = (SELECT auth.uid()));

-- Users can delete their own contacts
CREATE POLICY "contacts_delete_own" ON "Contact"
    FOR DELETE
    USING ("userId" = (SELECT auth.uid()));

-- ========================================
-- 10. CONVERSATIONCONTACT TABLE POLICIES
-- ========================================
-- Helper function to check conversation ownership
CREATE OR REPLACE FUNCTION is_conversation_owner(conv_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT EXISTS (
        SELECT 1 FROM "Conversation"
        WHERE "Conversation".id = conv_id
        AND "Conversation"."userId" = (SELECT auth.uid())
    );
$$;

-- Users can view contacts for their conversations
CREATE POLICY "conversation_contacts_select" ON "ConversationContact"
    FOR SELECT
    USING (is_conversation_owner("conversationId"));

-- Users can add contacts to their conversations
CREATE POLICY "conversation_contacts_insert" ON "ConversationContact"
    FOR INSERT
    WITH CHECK (is_conversation_owner("conversationId"));

-- Users can remove contacts from their conversations
CREATE POLICY "conversation_contacts_delete" ON "ConversationContact"
    FOR DELETE
    USING (is_conversation_owner("conversationId"));

-- ========================================
-- 11. SMARTREPLY TABLE POLICIES
-- ========================================
-- Users can view their own smart replies
CREATE POLICY "smart_replies_select_own" ON "SmartReply"
    FOR SELECT
    USING ("userId" = (SELECT auth.uid()));

-- Users can create smart replies for themselves
CREATE POLICY "smart_replies_insert_own" ON "SmartReply"
    FOR INSERT
    WITH CHECK ("userId" = (SELECT auth.uid()));

-- Users can update their own smart replies (mark as used)
CREATE POLICY "smart_replies_update_own" ON "SmartReply"
    FOR UPDATE
    USING ("userId" = (SELECT auth.uid()))
    WITH CHECK ("userId" = (SELECT auth.uid()));

-- ========================================
-- 12. AUDITLOG TABLE POLICIES
-- ========================================
-- Users can view their own audit logs
CREATE POLICY "audit_logs_select_own" ON "AuditLog"
    FOR SELECT
    USING ("userId" = (SELECT auth.uid()));

-- Service can insert audit logs (typically done server-side with service key)
-- Note: Service role key bypasses RLS, so this policy may not be needed
-- Keeping it for explicit documentation of intent
CREATE POLICY "audit_logs_insert_service" ON "AuditLog"
    FOR INSERT
    WITH CHECK (
        auth.is_service_role() OR
        "userId" = (SELECT auth.uid())
    );

-- ========================================
-- 13. PERFORMANCEMETRIC TABLE POLICIES
-- ========================================
-- Performance metrics are typically admin/service only
-- Service role key bypasses RLS, so minimal policies needed
-- Add policies if you want specific admin users to view metrics

-- ========================================
-- 14. CREATE INDEXES FOR PERFORMANCE
-- ========================================
-- These indexes support both application queries and RLS policy checks
CREATE INDEX IF NOT EXISTS idx_user_email ON "User"(email);
CREATE INDEX IF NOT EXISTS idx_user_id ON "User"(id);
CREATE INDEX IF NOT EXISTS idx_channel_userid_type ON "Channel"("userId", type);
CREATE INDEX IF NOT EXISTS idx_channel_userid ON "Channel"("userId");
CREATE INDEX IF NOT EXISTS idx_conversation_userid_lastmessage ON "Conversation"("userId", "lastMessageAt");
CREATE INDEX IF NOT EXISTS idx_conversation_userid ON "Conversation"("userId");
CREATE INDEX IF NOT EXISTS idx_conversation_channelid ON "Conversation"("channelId");
CREATE INDEX IF NOT EXISTS idx_message_userid_sentat ON "Message"("userId", "sentAt");
CREATE INDEX IF NOT EXISTS idx_message_conversationid ON "Message"("conversationId");
CREATE INDEX IF NOT EXISTS idx_message_userid ON "Message"("userId");
CREATE INDEX IF NOT EXISTS idx_contact_userid_email ON "Contact"("userId", email);
CREATE INDEX IF NOT EXISTS idx_contact_userid ON "Contact"("userId");
CREATE INDEX IF NOT EXISTS idx_conversationcontact_conversationid ON "ConversationContact"("conversationId");
CREATE INDEX IF NOT EXISTS idx_smartreply_userid ON "SmartReply"("userId");
CREATE INDEX IF NOT EXISTS idx_smartreply_messageid ON "SmartReply"("messageId");
CREATE INDEX IF NOT EXISTS idx_auditlog_userid_timestamp ON "AuditLog"("userId", timestamp);
CREATE INDEX IF NOT EXISTS idx_auditlog_userid ON "AuditLog"("userId");
CREATE INDEX IF NOT EXISTS idx_performancemetric_timestamp ON "PerformanceMetric"(timestamp);
CREATE INDEX IF NOT EXISTS idx_performancemetric_endpoint_method ON "PerformanceMetric"(endpoint, method);

-- ========================================
-- 15. GRANT PERMISSIONS
-- ========================================
-- Grant necessary permissions to authenticated users
-- RLS policies will still apply to restrict access
GRANT SELECT, INSERT, UPDATE, DELETE ON "User" TO authenticated;
GRANT SELECT ON "Account" TO authenticated;
GRANT SELECT ON "Session" TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON "Channel" TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON "Conversation" TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON "Message" TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON "Contact" TO authenticated;
GRANT SELECT, INSERT, DELETE ON "ConversationContact" TO authenticated;
GRANT SELECT, INSERT, UPDATE ON "SmartReply" TO authenticated;
GRANT SELECT, INSERT ON "AuditLog" TO authenticated;

-- Grant permissions for sequences (for INSERT operations)
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- Service role inherently bypasses RLS when using service key
-- No need for explicit grants to service_role

-- ========================================
-- 16. SECURITY TRIGGERS (OPTIONAL)
-- ========================================
-- Only add these if you want extra validation beyond RLS
-- Consider if RLS policies are sufficient for your security needs

-- Function to validate user ownership with service role exemption
CREATE OR REPLACE FUNCTION validate_user_ownership()
RETURNS TRIGGER AS $$
BEGIN
    -- Skip validation for service role operations
    IF auth.is_service_role() THEN
        RETURN NEW;
    END IF;

    -- Skip validation if no auth context (internal operations)
    IF auth.uid() IS NULL THEN
        RETURN NEW;
    END IF;

    -- Validate ownership for authenticated users
    IF NEW."userId" != auth.uid() THEN
        RAISE EXCEPTION 'Operation not allowed: you can only modify your own data';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Apply triggers only if you need extra validation beyond RLS
-- Uncomment to enable:
-- CREATE TRIGGER validate_channel_ownership
--     BEFORE INSERT OR UPDATE ON "Channel"
--     FOR EACH ROW EXECUTE FUNCTION validate_user_ownership();

-- ========================================
-- 17. TESTING RECOMMENDATIONS
-- ========================================
-- Test these policies by:
-- 1. As authenticated user: Use a valid JWT token
-- 2. As anonymous: No auth header
-- 3. As service: Use service_role key
-- 4. Create test users and verify isolation
-- 5. Test all CRUD operations per table

-- Emergency recovery policy (REMOVE IN PRODUCTION):
-- CREATE POLICY "temp_admin_access" ON "User"
--     FOR ALL
--     USING (email = 'admin@example.com');

COMMENT ON SCHEMA public IS 'AppMeee messaging platform - RLS enabled';