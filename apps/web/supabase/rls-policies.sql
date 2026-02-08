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
-- Once enabled, all access is denied by default until policies allow it.
-- Uses a helper to skip tables that don't exist yet (not yet pushed via Prisma).

CREATE OR REPLACE FUNCTION _enable_rls_if_exists(tbl text)
RETURNS void AS $f$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = tbl AND table_schema = 'public') THEN
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    END IF;
END;
$f$ LANGUAGE plpgsql;

-- Core tables
SELECT _enable_rls_if_exists('User');
SELECT _enable_rls_if_exists('Account');
SELECT _enable_rls_if_exists('Session');
SELECT _enable_rls_if_exists('Channel');
SELECT _enable_rls_if_exists('Conversation');
SELECT _enable_rls_if_exists('Message');
SELECT _enable_rls_if_exists('Contact');
SELECT _enable_rls_if_exists('ConversationContact');
SELECT _enable_rls_if_exists('SmartReply');
SELECT _enable_rls_if_exists('AuditLog');
SELECT _enable_rls_if_exists('PerformanceMetric');

-- Smart Inbox & Email Productivity tables
SELECT _enable_rls_if_exists('SplitInboxSection');
SELECT _enable_rls_if_exists('Label');
SELECT _enable_rls_if_exists('MutedSender');
SELECT _enable_rls_if_exists('Snippet');
SELECT _enable_rls_if_exists('UserPreferences');
SELECT _enable_rls_if_exists('GmailState');
SELECT _enable_rls_if_exists('GmailThread');
SELECT _enable_rls_if_exists('AutoBccRule');
SELECT _enable_rls_if_exists('AutoArchiveRule');
SELECT _enable_rls_if_exists('AutoReminder');
SELECT _enable_rls_if_exists('EmailTemplate');
SELECT _enable_rls_if_exists('EmailSignature');
SELECT _enable_rls_if_exists('AgentSettings');
SELECT _enable_rls_if_exists('ApiKey');
SELECT _enable_rls_if_exists('SharedConversation');
SELECT _enable_rls_if_exists('SharedAvailability');

-- Remaining user-scoped tables
SELECT _enable_rls_if_exists('Authenticator');
SELECT _enable_rls_if_exists('WebhookSubscription');
SELECT _enable_rls_if_exists('VerificationToken');
SELECT _enable_rls_if_exists('MatrixBridge');
SELECT _enable_rls_if_exists('MatrixEncryptionKey');
SELECT _enable_rls_if_exists('UserRecoveryKey');
SELECT _enable_rls_if_exists('UserDevice');
SELECT _enable_rls_if_exists('DiscordGuild');
SELECT _enable_rls_if_exists('VoiceCall');
SELECT _enable_rls_if_exists('AiUsageRecord');
SELECT _enable_rls_if_exists('ScheduledMessage');
SELECT _enable_rls_if_exists('ConversationComment');
SELECT _enable_rls_if_exists('SharedDraft');
SELECT _enable_rls_if_exists('DraftComment');
SELECT _enable_rls_if_exists('WorldEvent');
SELECT _enable_rls_if_exists('WorldStateProjection');
SELECT _enable_rls_if_exists('ConversationLabel');

-- Agent sub-tables (indirect via AgentSettings)
SELECT _enable_rls_if_exists('AgentFeatureSettings');
SELECT _enable_rls_if_exists('AgentPlatformSettings');
SELECT _enable_rls_if_exists('AgentContactRule');
SELECT _enable_rls_if_exists('AgentPendingAction');
SELECT _enable_rls_if_exists('AgentActionHistory');
SELECT _enable_rls_if_exists('AgentLearningData');

-- Indirect via parent (Message, VoiceCall, WorldEvent)
SELECT _enable_rls_if_exists('VoiceCallParticipant');
SELECT _enable_rls_if_exists('EmailOpen');
SELECT _enable_rls_if_exists('EmailTracking');
SELECT _enable_rls_if_exists('MatrixEventSync');
SELECT _enable_rls_if_exists('MatrixRoomMapping');
SELECT _enable_rls_if_exists('InferenceSourceEvent');

-- System/public tables (locked down to service role)
SELECT _enable_rls_if_exists('Incident');
SELECT _enable_rls_if_exists('IncidentUpdate');
SELECT _enable_rls_if_exists('ServiceStatusHistory');
SELECT _enable_rls_if_exists('StatusSubscription');
SELECT _enable_rls_if_exists('Waitlist');

-- Clean up helper function
DROP FUNCTION _enable_rls_if_exists(text);

-- Helper to safely create policies (skips if table doesn't exist, replaces if policy exists)
CREATE OR REPLACE FUNCTION _safe_policy(policy_sql text)
RETURNS void AS $f$
BEGIN
    EXECUTE policy_sql;
EXCEPTION
    WHEN undefined_table THEN
        -- Table doesn't exist yet, skip silently
        NULL;
    WHEN duplicate_object THEN
        -- Policy already exists, skip silently
        NULL;
END;
$f$ LANGUAGE plpgsql;

-- ========================================
-- 2. AUTH HELPER FUNCTIONS
-- ========================================
-- Supabase provides auth.uid()::text and auth.role() natively.
-- We only create a convenience wrapper for service role checks in public schema.

CREATE OR REPLACE FUNCTION public.is_service_role()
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
    USING (id = (SELECT auth.uid()::text));

-- Users can update their own profile
CREATE POLICY "users_update_own" ON "User"
    FOR UPDATE
    USING (id = (SELECT auth.uid()::text))
    WITH CHECK (id = (SELECT auth.uid()::text)); -- Prevent changing user ID

-- ========================================
-- 4. ACCOUNT TABLE POLICIES
-- ========================================
-- Users can view their own OAuth accounts
CREATE POLICY "accounts_select_own" ON "Account"
    FOR SELECT
    USING ("userId" = (SELECT auth.uid()::text));

-- ========================================
-- 5. SESSION TABLE POLICIES
-- ========================================
-- Users can view their own sessions
CREATE POLICY "sessions_select_own" ON "Session"
    FOR SELECT
    USING ("userId" = (SELECT auth.uid()::text));

-- ========================================
-- 6. CHANNEL TABLE POLICIES
-- ========================================
-- Users can view their own channels
CREATE POLICY "channels_select_own" ON "Channel"
    FOR SELECT
    USING ("userId" = (SELECT auth.uid()::text));

-- Users can create channels for themselves
CREATE POLICY "channels_insert_own" ON "Channel"
    FOR INSERT
    WITH CHECK ("userId" = (SELECT auth.uid()::text));

-- Users can update their own channels
CREATE POLICY "channels_update_own" ON "Channel"
    FOR UPDATE
    USING ("userId" = (SELECT auth.uid()::text))
    WITH CHECK ("userId" = (SELECT auth.uid()::text)); -- Prevent changing ownership

-- Users can delete their own channels
CREATE POLICY "channels_delete_own" ON "Channel"
    FOR DELETE
    USING ("userId" = (SELECT auth.uid()::text));

-- ========================================
-- 7. CONVERSATION TABLE POLICIES
-- ========================================
-- Users can view their own conversations
CREATE POLICY "conversations_select_own" ON "Conversation"
    FOR SELECT
    USING ("userId" = (SELECT auth.uid()::text));

-- Users can create conversations for themselves
CREATE POLICY "conversations_insert_own" ON "Conversation"
    FOR INSERT
    WITH CHECK ("userId" = (SELECT auth.uid()::text));

-- Users can update their own conversations
CREATE POLICY "conversations_update_own" ON "Conversation"
    FOR UPDATE
    USING ("userId" = (SELECT auth.uid()::text))
    WITH CHECK ("userId" = (SELECT auth.uid()::text));

-- Users can delete their own conversations
CREATE POLICY "conversations_delete_own" ON "Conversation"
    FOR DELETE
    USING ("userId" = (SELECT auth.uid()::text));

-- ========================================
-- 8. MESSAGE TABLE POLICIES
-- ========================================
-- Users can view their own messages
CREATE POLICY "messages_select_own" ON "Message"
    FOR SELECT
    USING ("userId" = (SELECT auth.uid()::text));

-- Users can create messages for themselves
CREATE POLICY "messages_insert_own" ON "Message"
    FOR INSERT
    WITH CHECK ("userId" = (SELECT auth.uid()::text));

-- Users can update their own messages (e.g., mark as read)
CREATE POLICY "messages_update_own" ON "Message"
    FOR UPDATE
    USING ("userId" = (SELECT auth.uid()::text))
    WITH CHECK ("userId" = (SELECT auth.uid()::text));

-- Users can delete their own messages
CREATE POLICY "messages_delete_own" ON "Message"
    FOR DELETE
    USING ("userId" = (SELECT auth.uid()::text));

-- ========================================
-- 9. CONTACT TABLE POLICIES
-- ========================================
-- Users can view their own contacts
CREATE POLICY "contacts_select_own" ON "Contact"
    FOR SELECT
    USING ("userId" = (SELECT auth.uid()::text));

-- Users can create contacts for themselves
CREATE POLICY "contacts_insert_own" ON "Contact"
    FOR INSERT
    WITH CHECK ("userId" = (SELECT auth.uid()::text));

-- Users can update their own contacts
CREATE POLICY "contacts_update_own" ON "Contact"
    FOR UPDATE
    USING ("userId" = (SELECT auth.uid()::text))
    WITH CHECK ("userId" = (SELECT auth.uid()::text));

-- Users can delete their own contacts
CREATE POLICY "contacts_delete_own" ON "Contact"
    FOR DELETE
    USING ("userId" = (SELECT auth.uid()::text));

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
        AND "Conversation"."userId" = (SELECT auth.uid()::text)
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
    USING ("userId" = (SELECT auth.uid()::text));

-- Users can create smart replies for themselves
CREATE POLICY "smart_replies_insert_own" ON "SmartReply"
    FOR INSERT
    WITH CHECK ("userId" = (SELECT auth.uid()::text));

-- Users can update their own smart replies (mark as used)
CREATE POLICY "smart_replies_update_own" ON "SmartReply"
    FOR UPDATE
    USING ("userId" = (SELECT auth.uid()::text))
    WITH CHECK ("userId" = (SELECT auth.uid()::text));

-- ========================================
-- 12. AUDITLOG TABLE POLICIES
-- ========================================
-- Users can view their own audit logs
CREATE POLICY "audit_logs_select_own" ON "AuditLog"
    FOR SELECT
    USING ("userId" = (SELECT auth.uid()::text));

-- Service can insert audit logs (typically done server-side with service key)
-- Note: Service role key bypasses RLS, so this policy may not be needed
-- Keeping it for explicit documentation of intent
CREATE POLICY "audit_logs_insert_service" ON "AuditLog"
    FOR INSERT
    WITH CHECK (
        is_service_role() OR
        "userId" = (SELECT auth.uid()::text)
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
-- 14. SMART INBOX & EMAIL PRODUCTIVITY POLICIES
-- ========================================

-- SplitInboxSection: User's custom inbox sections
CREATE POLICY "split_inbox_select_own" ON "SplitInboxSection"
    FOR SELECT
    USING ("userId" = (SELECT auth.uid()::text));

CREATE POLICY "split_inbox_insert_own" ON "SplitInboxSection"
    FOR INSERT
    WITH CHECK ("userId" = (SELECT auth.uid()::text));

CREATE POLICY "split_inbox_update_own" ON "SplitInboxSection"
    FOR UPDATE
    USING ("userId" = (SELECT auth.uid()::text))
    WITH CHECK ("userId" = (SELECT auth.uid()::text));

CREATE POLICY "split_inbox_delete_own" ON "SplitInboxSection"
    FOR DELETE
    USING ("userId" = (SELECT auth.uid()::text));

-- Label: User's message labels
CREATE POLICY "labels_select_own" ON "Label"
    FOR SELECT
    USING ("userId" = (SELECT auth.uid()::text));

CREATE POLICY "labels_insert_own" ON "Label"
    FOR INSERT
    WITH CHECK ("userId" = (SELECT auth.uid()::text));

CREATE POLICY "labels_update_own" ON "Label"
    FOR UPDATE
    USING ("userId" = (SELECT auth.uid()::text))
    WITH CHECK ("userId" = (SELECT auth.uid()::text));

CREATE POLICY "labels_delete_own" ON "Label"
    FOR DELETE
    USING ("userId" = (SELECT auth.uid()::text));

-- MutedSender: User's muted sender list
CREATE POLICY "muted_senders_select_own" ON "MutedSender"
    FOR SELECT
    USING ("userId" = (SELECT auth.uid()::text));

CREATE POLICY "muted_senders_insert_own" ON "MutedSender"
    FOR INSERT
    WITH CHECK ("userId" = (SELECT auth.uid()::text));

CREATE POLICY "muted_senders_delete_own" ON "MutedSender"
    FOR DELETE
    USING ("userId" = (SELECT auth.uid()::text));

-- Snippet: User's message templates
CREATE POLICY "snippets_select_own" ON "Snippet"
    FOR SELECT
    USING ("userId" = (SELECT auth.uid()::text));

CREATE POLICY "snippets_insert_own" ON "Snippet"
    FOR INSERT
    WITH CHECK ("userId" = (SELECT auth.uid()::text));

CREATE POLICY "snippets_update_own" ON "Snippet"
    FOR UPDATE
    USING ("userId" = (SELECT auth.uid()::text))
    WITH CHECK ("userId" = (SELECT auth.uid()::text));

CREATE POLICY "snippets_delete_own" ON "Snippet"
    FOR DELETE
    USING ("userId" = (SELECT auth.uid()::text));

-- UserPreferences: App preferences
CREATE POLICY "user_prefs_select_own" ON "UserPreferences"
    FOR SELECT
    USING ("userId" = (SELECT auth.uid()::text));

CREATE POLICY "user_prefs_insert_own" ON "UserPreferences"
    FOR INSERT
    WITH CHECK ("userId" = (SELECT auth.uid()::text));

CREATE POLICY "user_prefs_update_own" ON "UserPreferences"
    FOR UPDATE
    USING ("userId" = (SELECT auth.uid()::text))
    WITH CHECK ("userId" = (SELECT auth.uid()::text));

-- GmailState: Gmail sync state
SELECT _safe_policy('CREATE POLICY "gmail_state_select_own" ON "GmailState" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');

SELECT _safe_policy('CREATE POLICY "gmail_state_insert_own" ON "GmailState" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');

SELECT _safe_policy('CREATE POLICY "gmail_state_update_own" ON "GmailState" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');

-- GmailThread: Gmail thread mapping
SELECT _safe_policy('CREATE POLICY "gmail_thread_select_own" ON "GmailThread" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');

SELECT _safe_policy('CREATE POLICY "gmail_thread_insert_own" ON "GmailThread" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');

SELECT _safe_policy('CREATE POLICY "gmail_thread_update_own" ON "GmailThread" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');

-- AutoBccRule, AutoArchiveRule, AutoReminder: Email automation rules
SELECT _safe_policy('CREATE POLICY "auto_bcc_select_own" ON "AutoBccRule" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "auto_bcc_insert_own" ON "AutoBccRule" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "auto_bcc_update_own" ON "AutoBccRule" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "auto_bcc_delete_own" ON "AutoBccRule" FOR DELETE USING ("userId" = (SELECT auth.uid()::text));');

SELECT _safe_policy('CREATE POLICY "auto_archive_select_own" ON "AutoArchiveRule" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "auto_archive_insert_own" ON "AutoArchiveRule" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "auto_archive_update_own" ON "AutoArchiveRule" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "auto_archive_delete_own" ON "AutoArchiveRule" FOR DELETE USING ("userId" = (SELECT auth.uid()::text));');

SELECT _safe_policy('CREATE POLICY "auto_reminder_select_own" ON "AutoReminder" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "auto_reminder_insert_own" ON "AutoReminder" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "auto_reminder_update_own" ON "AutoReminder" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "auto_reminder_delete_own" ON "AutoReminder" FOR DELETE USING ("userId" = (SELECT auth.uid()::text));');

-- EmailTemplate, EmailSignature: User's email assets
SELECT _safe_policy('CREATE POLICY "email_template_select_own" ON "EmailTemplate" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "email_template_insert_own" ON "EmailTemplate" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "email_template_update_own" ON "EmailTemplate" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "email_template_delete_own" ON "EmailTemplate" FOR DELETE USING ("userId" = (SELECT auth.uid()::text));');

SELECT _safe_policy('CREATE POLICY "email_signature_select_own" ON "EmailSignature" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "email_signature_insert_own" ON "EmailSignature" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "email_signature_update_own" ON "EmailSignature" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "email_signature_delete_own" ON "EmailSignature" FOR DELETE USING ("userId" = (SELECT auth.uid()::text));');

-- AgentSettings: AI agent configuration
SELECT _safe_policy('CREATE POLICY "agent_settings_select_own" ON "AgentSettings" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "agent_settings_insert_own" ON "AgentSettings" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "agent_settings_update_own" ON "AgentSettings" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');

-- ApiKey: User's API keys
SELECT _safe_policy('CREATE POLICY "api_key_select_own" ON "ApiKey" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "api_key_insert_own" ON "ApiKey" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "api_key_update_own" ON "ApiKey" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "api_key_delete_own" ON "ApiKey" FOR DELETE USING ("userId" = (SELECT auth.uid()::text));');

-- SharedConversation: Shared conversation links
SELECT _safe_policy('CREATE POLICY "shared_conv_select_own" ON "SharedConversation" FOR SELECT USING ("sharedById" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "shared_conv_insert_own" ON "SharedConversation" FOR INSERT WITH CHECK ("sharedById" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "shared_conv_delete_own" ON "SharedConversation" FOR DELETE USING ("sharedById" = (SELECT auth.uid()::text));');

-- SharedAvailability: Scheduling availability links
SELECT _safe_policy('CREATE POLICY "shared_avail_select_own" ON "SharedAvailability" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "shared_avail_insert_own" ON "SharedAvailability" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "shared_avail_update_own" ON "SharedAvailability" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "shared_avail_delete_own" ON "SharedAvailability" FOR DELETE USING ("userId" = (SELECT auth.uid()::text));');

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
    IF is_service_role() THEN
        RETURN NEW;
    END IF;

    -- Skip validation if no auth context (internal operations)
    IF auth.uid()::text IS NULL THEN
        RETURN NEW;
    END IF;

    -- Validate ownership for authenticated users
    IF NEW."userId" != auth.uid()::text THEN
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
-- 17. REMAINING DIRECT userId TABLES
-- ========================================

-- Authenticator (WebAuthn/passkeys)
SELECT _safe_policy('CREATE POLICY "authenticator_select_own" ON "Authenticator" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "authenticator_insert_own" ON "Authenticator" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "authenticator_update_own" ON "Authenticator" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "authenticator_delete_own" ON "Authenticator" FOR DELETE USING ("userId" = (SELECT auth.uid()::text));');

-- WebhookSubscription
SELECT _safe_policy('CREATE POLICY "webhook_select_own" ON "WebhookSubscription" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "webhook_insert_own" ON "WebhookSubscription" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "webhook_update_own" ON "WebhookSubscription" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "webhook_delete_own" ON "WebhookSubscription" FOR DELETE USING ("userId" = (SELECT auth.uid()::text));');

-- MatrixBridge
SELECT _safe_policy('CREATE POLICY "matrix_bridge_select_own" ON "MatrixBridge" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "matrix_bridge_insert_own" ON "MatrixBridge" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "matrix_bridge_update_own" ON "MatrixBridge" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "matrix_bridge_delete_own" ON "MatrixBridge" FOR DELETE USING ("userId" = (SELECT auth.uid()::text));');

-- MatrixEncryptionKey
SELECT _safe_policy('CREATE POLICY "matrix_key_select_own" ON "MatrixEncryptionKey" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "matrix_key_insert_own" ON "MatrixEncryptionKey" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "matrix_key_update_own" ON "MatrixEncryptionKey" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "matrix_key_delete_own" ON "MatrixEncryptionKey" FOR DELETE USING ("userId" = (SELECT auth.uid()::text));');

-- UserRecoveryKey
SELECT _safe_policy('CREATE POLICY "recovery_key_select_own" ON "UserRecoveryKey" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "recovery_key_insert_own" ON "UserRecoveryKey" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "recovery_key_update_own" ON "UserRecoveryKey" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "recovery_key_delete_own" ON "UserRecoveryKey" FOR DELETE USING ("userId" = (SELECT auth.uid()::text));');

-- UserDevice
SELECT _safe_policy('CREATE POLICY "device_select_own" ON "UserDevice" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "device_insert_own" ON "UserDevice" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "device_update_own" ON "UserDevice" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "device_delete_own" ON "UserDevice" FOR DELETE USING ("userId" = (SELECT auth.uid()::text));');

-- DiscordGuild
SELECT _safe_policy('CREATE POLICY "discord_guild_select_own" ON "DiscordGuild" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "discord_guild_insert_own" ON "DiscordGuild" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "discord_guild_update_own" ON "DiscordGuild" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "discord_guild_delete_own" ON "DiscordGuild" FOR DELETE USING ("userId" = (SELECT auth.uid()::text));');

-- VoiceCall
SELECT _safe_policy('CREATE POLICY "voice_call_select_own" ON "VoiceCall" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "voice_call_insert_own" ON "VoiceCall" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "voice_call_update_own" ON "VoiceCall" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "voice_call_delete_own" ON "VoiceCall" FOR DELETE USING ("userId" = (SELECT auth.uid()::text));');

-- AiUsageRecord
SELECT _safe_policy('CREATE POLICY "ai_usage_select_own" ON "AiUsageRecord" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "ai_usage_insert_own" ON "AiUsageRecord" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');

-- ScheduledMessage
SELECT _safe_policy('CREATE POLICY "scheduled_msg_select_own" ON "ScheduledMessage" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "scheduled_msg_insert_own" ON "ScheduledMessage" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "scheduled_msg_update_own" ON "ScheduledMessage" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "scheduled_msg_delete_own" ON "ScheduledMessage" FOR DELETE USING ("userId" = (SELECT auth.uid()::text));');

-- ConversationComment
SELECT _safe_policy('CREATE POLICY "conv_comment_select_own" ON "ConversationComment" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "conv_comment_insert_own" ON "ConversationComment" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "conv_comment_update_own" ON "ConversationComment" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "conv_comment_delete_own" ON "ConversationComment" FOR DELETE USING ("userId" = (SELECT auth.uid()::text));');

-- SharedDraft
SELECT _safe_policy('CREATE POLICY "shared_draft_select_own" ON "SharedDraft" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "shared_draft_insert_own" ON "SharedDraft" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "shared_draft_update_own" ON "SharedDraft" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "shared_draft_delete_own" ON "SharedDraft" FOR DELETE USING ("userId" = (SELECT auth.uid()::text));');

-- DraftComment
SELECT _safe_policy('CREATE POLICY "draft_comment_select_own" ON "DraftComment" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "draft_comment_insert_own" ON "DraftComment" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "draft_comment_update_own" ON "DraftComment" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "draft_comment_delete_own" ON "DraftComment" FOR DELETE USING ("userId" = (SELECT auth.uid()::text));');

-- WorldEvent
SELECT _safe_policy('CREATE POLICY "world_event_select_own" ON "WorldEvent" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "world_event_insert_own" ON "WorldEvent" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "world_event_update_own" ON "WorldEvent" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "world_event_delete_own" ON "WorldEvent" FOR DELETE USING ("userId" = (SELECT auth.uid()::text));');

-- WorldStateProjection
SELECT _safe_policy('CREATE POLICY "world_state_select_own" ON "WorldStateProjection" FOR SELECT USING ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "world_state_insert_own" ON "WorldStateProjection" FOR INSERT WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "world_state_update_own" ON "WorldStateProjection" FOR UPDATE USING ("userId" = (SELECT auth.uid()::text)) WITH CHECK ("userId" = (SELECT auth.uid()::text));');
SELECT _safe_policy('CREATE POLICY "world_state_delete_own" ON "WorldStateProjection" FOR DELETE USING ("userId" = (SELECT auth.uid()::text));');

-- ========================================
-- 18. INDIRECT OWNERSHIP (via parent table)
-- ========================================

-- Helper: check if user owns an AgentSettings record
CREATE OR REPLACE FUNCTION is_agent_settings_owner(settings_id TEXT)
RETURNS BOOLEAN AS $f$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM "AgentSettings"
        WHERE id = settings_id AND "userId" = (SELECT auth.uid()::text)
    );
EXCEPTION WHEN undefined_table THEN RETURN FALSE;
END;
$f$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Helper: check if user owns a VoiceCall
CREATE OR REPLACE FUNCTION is_voice_call_owner(call_id TEXT)
RETURNS BOOLEAN AS $f$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM "VoiceCall"
        WHERE id = call_id AND "userId" = (SELECT auth.uid()::text)
    );
EXCEPTION WHEN undefined_table THEN RETURN FALSE;
END;
$f$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Helper: check if user owns a Message
CREATE OR REPLACE FUNCTION is_message_owner(msg_id TEXT)
RETURNS BOOLEAN AS $f$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM "Message"
        WHERE id = msg_id AND "userId" = (SELECT auth.uid()::text)
    );
EXCEPTION WHEN undefined_table THEN RETURN FALSE;
END;
$f$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Helper: check if user owns a WorldEvent
CREATE OR REPLACE FUNCTION is_world_event_owner(event_id TEXT)
RETURNS BOOLEAN AS $f$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM "WorldEvent"
        WHERE id = event_id AND "userId" = (SELECT auth.uid()::text)
    );
EXCEPTION WHEN undefined_table THEN RETURN FALSE;
END;
$f$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- AgentFeatureSettings (via AgentSettings)
SELECT _safe_policy('CREATE POLICY "agent_feature_select" ON "AgentFeatureSettings" FOR SELECT USING (is_agent_settings_owner("agentSettingsId"));');
SELECT _safe_policy('CREATE POLICY "agent_feature_insert" ON "AgentFeatureSettings" FOR INSERT WITH CHECK (is_agent_settings_owner("agentSettingsId"));');
SELECT _safe_policy('CREATE POLICY "agent_feature_update" ON "AgentFeatureSettings" FOR UPDATE USING (is_agent_settings_owner("agentSettingsId")) WITH CHECK (is_agent_settings_owner("agentSettingsId"));');
SELECT _safe_policy('CREATE POLICY "agent_feature_delete" ON "AgentFeatureSettings" FOR DELETE USING (is_agent_settings_owner("agentSettingsId"));');

-- AgentPlatformSettings (via AgentSettings)
SELECT _safe_policy('CREATE POLICY "agent_platform_select" ON "AgentPlatformSettings" FOR SELECT USING (is_agent_settings_owner("agentSettingsId"));');
SELECT _safe_policy('CREATE POLICY "agent_platform_insert" ON "AgentPlatformSettings" FOR INSERT WITH CHECK (is_agent_settings_owner("agentSettingsId"));');
SELECT _safe_policy('CREATE POLICY "agent_platform_update" ON "AgentPlatformSettings" FOR UPDATE USING (is_agent_settings_owner("agentSettingsId")) WITH CHECK (is_agent_settings_owner("agentSettingsId"));');
SELECT _safe_policy('CREATE POLICY "agent_platform_delete" ON "AgentPlatformSettings" FOR DELETE USING (is_agent_settings_owner("agentSettingsId"));');

-- AgentContactRule (via AgentSettings)
SELECT _safe_policy('CREATE POLICY "agent_contact_select" ON "AgentContactRule" FOR SELECT USING (is_agent_settings_owner("agentSettingsId"));');
SELECT _safe_policy('CREATE POLICY "agent_contact_insert" ON "AgentContactRule" FOR INSERT WITH CHECK (is_agent_settings_owner("agentSettingsId"));');
SELECT _safe_policy('CREATE POLICY "agent_contact_update" ON "AgentContactRule" FOR UPDATE USING (is_agent_settings_owner("agentSettingsId")) WITH CHECK (is_agent_settings_owner("agentSettingsId"));');
SELECT _safe_policy('CREATE POLICY "agent_contact_delete" ON "AgentContactRule" FOR DELETE USING (is_agent_settings_owner("agentSettingsId"));');

-- AgentPendingAction (via AgentSettings)
SELECT _safe_policy('CREATE POLICY "agent_pending_select" ON "AgentPendingAction" FOR SELECT USING (is_agent_settings_owner("agentSettingsId"));');
SELECT _safe_policy('CREATE POLICY "agent_pending_insert" ON "AgentPendingAction" FOR INSERT WITH CHECK (is_agent_settings_owner("agentSettingsId"));');
SELECT _safe_policy('CREATE POLICY "agent_pending_update" ON "AgentPendingAction" FOR UPDATE USING (is_agent_settings_owner("agentSettingsId")) WITH CHECK (is_agent_settings_owner("agentSettingsId"));');
SELECT _safe_policy('CREATE POLICY "agent_pending_delete" ON "AgentPendingAction" FOR DELETE USING (is_agent_settings_owner("agentSettingsId"));');

-- AgentActionHistory (via AgentSettings)
SELECT _safe_policy('CREATE POLICY "agent_history_select" ON "AgentActionHistory" FOR SELECT USING (is_agent_settings_owner("agentSettingsId"));');
SELECT _safe_policy('CREATE POLICY "agent_history_insert" ON "AgentActionHistory" FOR INSERT WITH CHECK (is_agent_settings_owner("agentSettingsId"));');

-- AgentLearningData (via AgentSettings)
SELECT _safe_policy('CREATE POLICY "agent_learning_select" ON "AgentLearningData" FOR SELECT USING (is_agent_settings_owner("agentSettingsId"));');
SELECT _safe_policy('CREATE POLICY "agent_learning_insert" ON "AgentLearningData" FOR INSERT WITH CHECK (is_agent_settings_owner("agentSettingsId"));');
SELECT _safe_policy('CREATE POLICY "agent_learning_update" ON "AgentLearningData" FOR UPDATE USING (is_agent_settings_owner("agentSettingsId")) WITH CHECK (is_agent_settings_owner("agentSettingsId"));');
SELECT _safe_policy('CREATE POLICY "agent_learning_delete" ON "AgentLearningData" FOR DELETE USING (is_agent_settings_owner("agentSettingsId"));');

-- VoiceCallParticipant (via VoiceCall)
SELECT _safe_policy('CREATE POLICY "call_participant_select" ON "VoiceCallParticipant" FOR SELECT USING (is_voice_call_owner("callId"));');
SELECT _safe_policy('CREATE POLICY "call_participant_insert" ON "VoiceCallParticipant" FOR INSERT WITH CHECK (is_voice_call_owner("callId"));');
SELECT _safe_policy('CREATE POLICY "call_participant_delete" ON "VoiceCallParticipant" FOR DELETE USING (is_voice_call_owner("callId"));');

-- EmailOpen (via Message)
SELECT _safe_policy('CREATE POLICY "email_open_select" ON "EmailOpen" FOR SELECT USING (is_message_owner("messageId"));');
SELECT _safe_policy('CREATE POLICY "email_open_insert" ON "EmailOpen" FOR INSERT WITH CHECK (is_message_owner("messageId"));');

-- EmailTracking (via Message)
SELECT _safe_policy('CREATE POLICY "email_tracking_select" ON "EmailTracking" FOR SELECT USING (is_message_owner("messageId"));');
SELECT _safe_policy('CREATE POLICY "email_tracking_insert" ON "EmailTracking" FOR INSERT WITH CHECK (is_message_owner("messageId"));');
SELECT _safe_policy('CREATE POLICY "email_tracking_update" ON "EmailTracking" FOR UPDATE USING (is_message_owner("messageId")) WITH CHECK (is_message_owner("messageId"));');

-- MatrixEventSync (via Message)
SELECT _safe_policy('CREATE POLICY "matrix_event_select" ON "MatrixEventSync" FOR SELECT USING (is_message_owner("messageId"));');
SELECT _safe_policy('CREATE POLICY "matrix_event_insert" ON "MatrixEventSync" FOR INSERT WITH CHECK (is_message_owner("messageId"));');

-- MatrixRoomMapping (via Conversation)
SELECT _safe_policy('CREATE POLICY "matrix_room_select" ON "MatrixRoomMapping" FOR SELECT USING (is_conversation_owner("conversationId"));');
SELECT _safe_policy('CREATE POLICY "matrix_room_insert" ON "MatrixRoomMapping" FOR INSERT WITH CHECK (is_conversation_owner("conversationId"));');
SELECT _safe_policy('CREATE POLICY "matrix_room_update" ON "MatrixRoomMapping" FOR UPDATE USING (is_conversation_owner("conversationId")) WITH CHECK (is_conversation_owner("conversationId"));');
SELECT _safe_policy('CREATE POLICY "matrix_room_delete" ON "MatrixRoomMapping" FOR DELETE USING (is_conversation_owner("conversationId"));');

-- ConversationLabel (junction — via Conversation ownership)
SELECT _safe_policy('CREATE POLICY "conv_label_select" ON "ConversationLabel" FOR SELECT USING (is_conversation_owner("conversationId"));');
SELECT _safe_policy('CREATE POLICY "conv_label_insert" ON "ConversationLabel" FOR INSERT WITH CHECK (is_conversation_owner("conversationId"));');
SELECT _safe_policy('CREATE POLICY "conv_label_delete" ON "ConversationLabel" FOR DELETE USING (is_conversation_owner("conversationId"));');

-- InferenceSourceEvent (via WorldEvent)
SELECT _safe_policy('CREATE POLICY "inference_source_select" ON "InferenceSourceEvent" FOR SELECT USING (is_world_event_owner("inferenceEventId"));');
SELECT _safe_policy('CREATE POLICY "inference_source_insert" ON "InferenceSourceEvent" FOR INSERT WITH CHECK (is_world_event_owner("inferenceEventId"));');

-- ========================================
-- 19. SYSTEM/PUBLIC TABLES (service role only)
-- ========================================
-- These tables have RLS enabled but NO user policies,
-- meaning only the service_role key can access them.

-- VerificationToken: service role only (used by NextAuth internally)
SELECT _safe_policy('CREATE POLICY "verification_token_service" ON "VerificationToken" FOR ALL USING (auth.role() = ''service_role'');');

-- Waitlist: anyone can insert (signup), only service role can read
SELECT _safe_policy('CREATE POLICY "waitlist_insert_public" ON "Waitlist" FOR INSERT WITH CHECK (true);');
SELECT _safe_policy('CREATE POLICY "waitlist_select_service" ON "Waitlist" FOR SELECT USING (auth.role() = ''service_role'');');

-- Incident: public read, service role write
SELECT _safe_policy('CREATE POLICY "incident_select_public" ON "Incident" FOR SELECT USING (true);');
SELECT _safe_policy('CREATE POLICY "incident_modify_service" ON "Incident" FOR ALL USING (auth.role() = ''service_role'');');

-- IncidentUpdate: public read, service role write
SELECT _safe_policy('CREATE POLICY "incident_update_select_public" ON "IncidentUpdate" FOR SELECT USING (true);');
SELECT _safe_policy('CREATE POLICY "incident_update_modify_service" ON "IncidentUpdate" FOR ALL USING (auth.role() = ''service_role'');');

-- ServiceStatusHistory: public read, service role write
SELECT _safe_policy('CREATE POLICY "service_status_select_public" ON "ServiceStatusHistory" FOR SELECT USING (true);');
SELECT _safe_policy('CREATE POLICY "service_status_modify_service" ON "ServiceStatusHistory" FOR ALL USING (auth.role() = ''service_role'');');

-- StatusSubscription: users manage own, service role full access
SELECT _safe_policy('CREATE POLICY "status_sub_insert" ON "StatusSubscription" FOR INSERT WITH CHECK (true);');
SELECT _safe_policy('CREATE POLICY "status_sub_service" ON "StatusSubscription" FOR ALL USING (auth.role() = ''service_role'');');

-- ========================================
-- 20. TESTING RECOMMENDATIONS
-- ========================================
-- Test these policies by:
-- 1. As authenticated user: Use a valid JWT token
-- 2. As anonymous: No auth header
-- 3. As service: Use service_role key
-- 4. Create test users and verify isolation
-- 5. Test all CRUD operations per table

-- Emergency recovery policy (REMOVE IN PRODUCTION):
-- SELECT _safe_policy('CREATE POLICY "temp_admin_access" ON "User" -- FOR ALL -- USING (email = ''admin@example.com'');');

-- Clean up policy helper
DROP FUNCTION IF EXISTS _safe_policy(text);

COMMENT ON SCHEMA public IS 'AppMeee messaging platform - RLS enabled';