import { describe, it, expect, vi, beforeEach, afterEach, Mock } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/conversations/route';

// ========================================================================
// MOCKS
// ========================================================================

// Mock auth
const mockAuth = vi.fn();
vi.mock('@/auth', () => ({
  auth: () => mockAuth(),
}));

// Mock prisma
const mockPrismaConversationFindMany = vi.fn();
vi.mock('@/lib/db/prisma', () => ({
  prisma: {
    conversation: {
      findMany: (...args: unknown[]) => mockPrismaConversationFindMany(...args),
    },
    performanceMetric: {
      create: vi.fn().mockResolvedValue({}),
    },
  },
}));

// Mock performance tracker to avoid console output clutter
vi.mock('@/lib/performance/tracker', () => ({
  createTracker: () => ({
    timeAsync: async <T>(_name: string, _category: string, fn: () => Promise<T>) => fn(),
    start: () => () => {},
    printReport: vi.fn(),
    getReport: () => ({
      totalDuration: 100,
      breakdown: {},
      entries: [],
      slowestOperations: [],
    }),
    getTraceId: () => 'test-trace-id',
  }),
  getPerformanceHeaders: () => ({
    'Server-Timing': 'api;dur=100',
    'X-Trace-Id': 'test-trace-id',
    'X-Total-Duration': '100ms',
  }),
  saveTrackerMetrics: vi.fn(),
}));

// Suppress console.error and console.log during tests
vi.spyOn(console, 'error').mockImplementation(() => {});
vi.spyOn(console, 'log').mockImplementation(() => {});

// ========================================================================
// TEST DATA FACTORIES
// ========================================================================

interface MockSession {
  user: {
    id: string;
    email?: string;
    name?: string;
  };
}

function createMockSession(overrides: Partial<MockSession> = {}): MockSession {
  return {
    user: {
      id: 'user-123',
      email: 'test@example.com',
      name: 'Test User',
      ...overrides.user,
    },
  };
}

interface MockChannel {
  id: string;
  type: string;
  name: string;
}

interface MockMessage {
  id: string;
  from: string;
  content: string;
  sentAt: Date;
  isRead: boolean;
  direction: 'INBOUND' | 'OUTBOUND';
}

interface MockConversation {
  id: string;
  title: string;
  externalId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  isStarred: boolean;
  isArchived: boolean;
  mutedUntil: Date | null;
  mutedType: string | null;
  mutedAt: Date | null;
  channel: MockChannel;
  messages: MockMessage[];
  _count: {
    messages: number;
  };
}

function createMockChannel(overrides: Partial<MockChannel> = {}): MockChannel {
  return {
    id: 'channel-123',
    type: 'GMAIL',
    name: 'My Gmail',
    ...overrides,
  };
}

function createMockMessage(overrides: Partial<MockMessage> = {}): MockMessage {
  return {
    id: 'msg-123',
    from: 'sender@example.com',
    content: 'Hello, this is a test message',
    sentAt: new Date('2024-01-15T10:00:00Z'),
    isRead: false,
    direction: 'INBOUND',
    ...overrides,
  };
}

function createMockConversation(overrides: Partial<MockConversation> = {}): MockConversation {
  return {
    id: 'conv-123',
    title: 'Test Conversation',
    externalId: 'external-123',
    metadata: null,
    createdAt: new Date('2024-01-01T00:00:00Z'),
    isStarred: false,
    isArchived: false,
    mutedUntil: null,
    mutedType: null,
    mutedAt: null,
    channel: createMockChannel(),
    messages: [createMockMessage()],
    _count: {
      messages: 1,
    },
    ...overrides,
  };
}

function createMockRequest(url: string = 'http://localhost:3000/api/conversations'): NextRequest {
  return new NextRequest(url);
}

// ========================================================================
// TEST SUITES
// ========================================================================

describe('GET /api/conversations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockReset();
    mockPrismaConversationFindMany.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ======================================================================
  // AUTHENTICATION TESTS
  // ======================================================================

  describe('Authentication', () => {
    it('should return 401 when session is null', async () => {
      mockAuth.mockResolvedValue(null);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('Unauthorized');
    });

    it('should return 401 when session.user is undefined', async () => {
      mockAuth.mockResolvedValue({});

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('Unauthorized');
    });

    it('should return 401 when session.user.id is undefined', async () => {
      mockAuth.mockResolvedValue({ user: {} });

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('Unauthorized');
    });

    it('should return 401 when session.user.id is empty string', async () => {
      mockAuth.mockResolvedValue({ user: { id: '' } });

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('Unauthorized');
    });

    it('should return 401 when session.user.id is null', async () => {
      mockAuth.mockResolvedValue({ user: { id: null } });

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('Unauthorized');
    });

    it('should proceed when valid session exists', async () => {
      mockAuth.mockResolvedValue(createMockSession());
      mockPrismaConversationFindMany.mockResolvedValue([]);

      const request = createMockRequest();
      const response = await GET(request);

      expect(response.status).toBe(200);
    });
  });

  // ======================================================================
  // SUCCESSFUL RESPONSE TESTS
  // ======================================================================

  describe('Successful Response', () => {
    beforeEach(() => {
      mockAuth.mockResolvedValue(createMockSession());
    });

    it('should return empty conversations array when no conversations exist', async () => {
      mockPrismaConversationFindMany.mockResolvedValue([]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.conversations).toEqual([]);
    });

    it('should return formatted conversations', async () => {
      const conversation = createMockConversation();
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.conversations).toHaveLength(1);
      expect(data.conversations[0].id).toBe('conv-123');
    });

    it('should include all expected fields in formatted conversation', async () => {
      const conversation = createMockConversation();
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      const conv = data.conversations[0];
      expect(conv).toHaveProperty('id');
      expect(conv).toHaveProperty('channel');
      expect(conv).toHaveProperty('channelName');
      expect(conv).toHaveProperty('from');
      expect(conv).toHaveProperty('email');
      expect(conv).toHaveProperty('subject');
      expect(conv).toHaveProperty('preview');
      expect(conv).toHaveProperty('timestamp');
      expect(conv).toHaveProperty('unread');
      expect(conv).toHaveProperty('unreadCount');
      expect(conv).toHaveProperty('isStarred');
      expect(conv).toHaveProperty('isArchived');
      expect(conv).toHaveProperty('isMuted');
      expect(conv).toHaveProperty('mutedUntil');
      expect(conv).toHaveProperty('mutedType');
      expect(conv).toHaveProperty('isMutedPermanent');
      expect(conv).toHaveProperty('metadata');
      expect(conv).toHaveProperty('externalId');
    });

    it('should return multiple conversations', async () => {
      const conversations = [
        createMockConversation({ id: 'conv-1' }),
        createMockConversation({ id: 'conv-2' }),
        createMockConversation({ id: 'conv-3' }),
      ];
      mockPrismaConversationFindMany.mockResolvedValue(conversations);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations).toHaveLength(3);
    });
  });

  // ======================================================================
  // CHANNEL TYPE TESTS
  // ======================================================================

  describe('Channel Type Handling', () => {
    beforeEach(() => {
      mockAuth.mockResolvedValue(createMockSession());
    });

    it('should normalize GMAIL channel type to lowercase', async () => {
      const conversation = createMockConversation({
        channel: createMockChannel({ type: 'GMAIL' }),
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].channel).toBe('gmail');
    });

    it('should normalize SLACK channel type to lowercase', async () => {
      const conversation = createMockConversation({
        channel: createMockChannel({ type: 'SLACK' }),
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].channel).toBe('slack');
    });

    it('should normalize DISCORD channel type to lowercase', async () => {
      const conversation = createMockConversation({
        channel: createMockChannel({ type: 'DISCORD' }),
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].channel).toBe('discord');
    });

    it('should normalize MATRIX channel type to lowercase', async () => {
      const conversation = createMockConversation({
        channel: createMockChannel({ type: 'MATRIX' }),
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].channel).toBe('matrix');
    });

    it('should normalize IMESSAGE channel type to lowercase', async () => {
      const conversation = createMockConversation({
        channel: createMockChannel({ type: 'IMESSAGE' }),
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].channel).toBe('imessage');
    });

    it('should use bridgeType from metadata if present', async () => {
      const conversation = createMockConversation({
        metadata: { bridgeType: 'WHATSAPP' },
        channel: createMockChannel({ type: 'MATRIX' }),
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].channel).toBe('whatsapp');
    });
  });

  // ======================================================================
  // EMAIL PARSING TESTS
  // ======================================================================

  describe('Email Header Parsing', () => {
    beforeEach(() => {
      mockAuth.mockResolvedValue(createMockSession());
    });

    it('should parse "Name <email>" format correctly', async () => {
      const conversation = createMockConversation({
        messages: [createMockMessage({ from: 'John Doe <john@example.com>' })],
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].from).toBe('John Doe');
      expect(data.conversations[0].email).toBe('john@example.com');
    });

    it('should parse quoted "Name" <email> format correctly', async () => {
      const conversation = createMockConversation({
        messages: [createMockMessage({ from: '"Jane Smith" <jane@example.com>' })],
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].from).toBe('Jane Smith');
      expect(data.conversations[0].email).toBe('jane@example.com');
    });

    it('should handle plain email address', async () => {
      const conversation = createMockConversation({
        messages: [createMockMessage({ from: 'user@example.com' })],
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].from).toBe('user');
      expect(data.conversations[0].email).toBe('user@example.com');
    });

    it('should handle plain name without email', async () => {
      const conversation = createMockConversation({
        messages: [createMockMessage({ from: 'John Doe' })],
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].from).toBe('John Doe');
      expect(data.conversations[0].email).toBe('');
    });

    it('should use conversation title as fallback when no messages', async () => {
      const conversation = createMockConversation({
        title: 'Fallback Title',
        messages: [],
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].from).toBe('Fallback Title');
    });

    it('should use "Unknown" as fallback when no messages and no title', async () => {
      const conversation = createMockConversation({
        title: '',
        messages: [],
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].from).toBe('Unknown');
    });
  });

  // ======================================================================
  // MUTING TESTS
  // ======================================================================

  describe('Muting Functionality', () => {
    beforeEach(() => {
      mockAuth.mockResolvedValue(createMockSession());
    });

    it('should exclude muted conversations by default', async () => {
      mockPrismaConversationFindMany.mockResolvedValue([]);

      const request = createMockRequest();
      await GET(request);

      expect(mockPrismaConversationFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              { mutedUntil: null },
              expect.objectContaining({ mutedUntil: expect.anything() }),
            ]),
          }),
        })
      );
    });

    it('should include muted conversations when includeMuted=true', async () => {
      mockPrismaConversationFindMany.mockResolvedValue([]);

      const request = createMockRequest('http://localhost:3000/api/conversations?includeMuted=true');
      await GET(request);

      const callArg = mockPrismaConversationFindMany.mock.calls[0][0];
      expect(callArg.where).not.toHaveProperty('OR');
    });

    it('should not include muted when includeMuted=false', async () => {
      mockPrismaConversationFindMany.mockResolvedValue([]);

      const request = createMockRequest('http://localhost:3000/api/conversations?includeMuted=false');
      await GET(request);

      const callArg = mockPrismaConversationFindMany.mock.calls[0][0];
      expect(callArg.where).toHaveProperty('OR');
    });

    it('should mark conversation as muted when mutedUntil is in the future', async () => {
      const futureDate = new Date(Date.now() + 3600000); // 1 hour from now
      const conversation = createMockConversation({
        mutedUntil: futureDate,
        mutedType: 'TEMPORARY',
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest('http://localhost:3000/api/conversations?includeMuted=true');
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].isMuted).toBe(true);
      expect(data.conversations[0].mutedType).toBe('TEMPORARY');
    });

    it('should mark conversation as not muted when mutedUntil is in the past', async () => {
      const pastDate = new Date(Date.now() - 3600000); // 1 hour ago
      const conversation = createMockConversation({
        mutedUntil: pastDate,
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest('http://localhost:3000/api/conversations?includeMuted=true');
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].isMuted).toBe(false);
    });

    it('should mark conversation as not muted when mutedUntil is null', async () => {
      const conversation = createMockConversation({
        mutedUntil: null,
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].isMuted).toBe(false);
    });

    it('should detect permanent mute (year 9999)', async () => {
      const permanentMuteDate = new Date('9999-12-31T23:59:59Z');
      const conversation = createMockConversation({
        mutedUntil: permanentMuteDate,
        mutedType: 'PERMANENT',
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest('http://localhost:3000/api/conversations?includeMuted=true');
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].isMuted).toBe(true);
      expect(data.conversations[0].isMutedPermanent).toBe(true);
      expect(data.conversations[0].mutedUntil).toBeNull();
    });

    it('should detect permanent mute (after 2099)', async () => {
      const permanentMuteDate = new Date('2100-01-01T00:00:00Z');
      const conversation = createMockConversation({
        mutedUntil: permanentMuteDate,
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest('http://localhost:3000/api/conversations?includeMuted=true');
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].isMutedPermanent).toBe(true);
    });

    it('should return mutedUntil for temporary mutes', async () => {
      const futureDate = new Date(Date.now() + 86400000); // 1 day from now
      const conversation = createMockConversation({
        mutedUntil: futureDate,
        mutedType: 'TEMPORARY',
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest('http://localhost:3000/api/conversations?includeMuted=true');
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].isMutedPermanent).toBe(false);
      expect(data.conversations[0].mutedUntil).not.toBeNull();
    });
  });

  // ======================================================================
  // MATRIX ROOM ID TESTS
  // ======================================================================

  describe('Matrix Room ID Handling', () => {
    beforeEach(() => {
      mockAuth.mockResolvedValue(createMockSession());
    });

    it('should include matrixRoomId in metadata for MATRIX channel', async () => {
      const conversation = createMockConversation({
        externalId: '!room:matrix.org',
        channel: createMockChannel({ type: 'MATRIX' }),
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].metadata.matrixRoomId).toBe('!room:matrix.org');
    });

    it('should use matrixRoomId from metadata if already present', async () => {
      const conversation = createMockConversation({
        externalId: '!fallback:matrix.org',
        metadata: { matrixRoomId: '!primary:matrix.org' },
        channel: createMockChannel({ type: 'MATRIX' }),
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].metadata.matrixRoomId).toBe('!primary:matrix.org');
    });

    it('should not add matrixRoomId for non-MATRIX channels', async () => {
      const conversation = createMockConversation({
        externalId: 'some-external-id',
        channel: createMockChannel({ type: 'GMAIL' }),
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].metadata.matrixRoomId).toBeUndefined();
    });
  });

  // ======================================================================
  // UNREAD COUNT TESTS
  // ======================================================================

  describe('Unread Count', () => {
    beforeEach(() => {
      mockAuth.mockResolvedValue(createMockSession());
    });

    it('should return unread=true when unread count > 0', async () => {
      const conversation = createMockConversation({
        _count: { messages: 5 },
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].unread).toBe(true);
      expect(data.conversations[0].unreadCount).toBe(5);
    });

    it('should return unread=false when unread count is 0', async () => {
      const conversation = createMockConversation({
        _count: { messages: 0 },
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].unread).toBe(false);
      expect(data.conversations[0].unreadCount).toBe(0);
    });
  });

  // ======================================================================
  // STARRED/ARCHIVED TESTS
  // ======================================================================

  describe('Starred and Archived Status', () => {
    beforeEach(() => {
      mockAuth.mockResolvedValue(createMockSession());
    });

    it('should return isStarred=true when conversation is starred', async () => {
      const conversation = createMockConversation({ isStarred: true });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].isStarred).toBe(true);
    });

    it('should return isStarred=false when conversation is not starred', async () => {
      const conversation = createMockConversation({ isStarred: false });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].isStarred).toBe(false);
    });

    it('should return isArchived=true when conversation is archived', async () => {
      const conversation = createMockConversation({ isArchived: true });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].isArchived).toBe(true);
    });

    it('should return isArchived=false when conversation is not archived', async () => {
      const conversation = createMockConversation({ isArchived: false });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].isArchived).toBe(false);
    });
  });

  // ======================================================================
  // MESSAGE PREVIEW TESTS
  // ======================================================================

  describe('Message Preview', () => {
    beforeEach(() => {
      mockAuth.mockResolvedValue(createMockSession());
    });

    it('should use latest message content as preview', async () => {
      const conversation = createMockConversation({
        messages: [createMockMessage({ content: 'Latest message content' })],
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].preview).toBe('Latest message content');
    });

    it('should use "No messages yet" when no messages exist', async () => {
      const conversation = createMockConversation({ messages: [] });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].preview).toBe('No messages yet');
    });

    it('should use message sentAt as timestamp', async () => {
      const sentAt = new Date('2024-03-15T14:30:00Z');
      const conversation = createMockConversation({
        messages: [createMockMessage({ sentAt })],
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(new Date(data.conversations[0].timestamp).toISOString()).toBe(sentAt.toISOString());
    });

    it('should use createdAt as timestamp fallback when no messages', async () => {
      const createdAt = new Date('2024-01-01T00:00:00Z');
      const conversation = createMockConversation({
        createdAt,
        messages: [],
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(new Date(data.conversations[0].timestamp).toISOString()).toBe(createdAt.toISOString());
    });
  });

  // ======================================================================
  // DATABASE QUERY TESTS
  // ======================================================================

  describe('Database Query', () => {
    beforeEach(() => {
      mockAuth.mockResolvedValue(createMockSession({ user: { id: 'user-456' } }));
      mockPrismaConversationFindMany.mockResolvedValue([]);
    });

    it('should query only for authenticated user conversations', async () => {
      const request = createMockRequest();
      await GET(request);

      expect(mockPrismaConversationFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: 'user-456',
          }),
        })
      );
    });

    it('should only query active channels', async () => {
      const request = createMockRequest();
      await GET(request);

      expect(mockPrismaConversationFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            channel: { isActive: true },
          }),
        })
      );
    });

    it('should order by lastMessageAt descending', async () => {
      const request = createMockRequest();
      await GET(request);

      expect(mockPrismaConversationFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { lastMessageAt: 'desc' },
        })
      );
    });

    it('should select only one message per conversation', async () => {
      const request = createMockRequest();
      await GET(request);

      expect(mockPrismaConversationFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          select: expect.objectContaining({
            messages: expect.objectContaining({
              take: 1,
              orderBy: { sentAt: 'desc' },
            }),
          }),
        })
      );
    });
  });

  // ======================================================================
  // ERROR HANDLING TESTS
  // ======================================================================

  describe('Error Handling', () => {
    beforeEach(() => {
      mockAuth.mockResolvedValue(createMockSession());
    });

    it('should return 500 when database throws an error', async () => {
      mockPrismaConversationFindMany.mockRejectedValue(new Error('Database connection failed'));

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toBe('Internal server error');
    });

    it('should return 500 when auth throws an error', async () => {
      mockAuth.mockRejectedValue(new Error('Auth service unavailable'));

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toBe('Internal server error');
    });

    it('should handle null metadata gracefully', async () => {
      const conversation = createMockConversation({ metadata: null });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.conversations[0].metadata).toBeDefined();
    });

    it('should handle undefined message content', async () => {
      const conversation = createMockConversation({
        messages: [{ ...createMockMessage(), content: undefined as unknown as string }],
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);

      expect(response.status).toBe(200);
    });
  });

  // ======================================================================
  // PERFORMANCE HEADERS TESTS
  // ======================================================================

  describe('Performance Headers', () => {
    beforeEach(() => {
      mockAuth.mockResolvedValue(createMockSession());
      mockPrismaConversationFindMany.mockResolvedValue([]);
    });

    it('should include Server-Timing header', async () => {
      const request = createMockRequest();
      const response = await GET(request);

      expect(response.headers.get('Server-Timing')).toBeDefined();
    });

    it('should include X-Trace-Id header', async () => {
      const request = createMockRequest();
      const response = await GET(request);

      expect(response.headers.get('X-Trace-Id')).toBeDefined();
    });

    it('should include X-Total-Duration header', async () => {
      const request = createMockRequest();
      const response = await GET(request);

      expect(response.headers.get('X-Total-Duration')).toBeDefined();
    });
  });

  // ======================================================================
  // METADATA PRESERVATION TESTS
  // ======================================================================

  describe('Metadata Preservation', () => {
    beforeEach(() => {
      mockAuth.mockResolvedValue(createMockSession());
    });

    it('should preserve to field in metadata', async () => {
      const conversation = createMockConversation({
        metadata: { to: 'recipient@example.com' },
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].metadata.to).toBe('recipient@example.com');
    });

    it('should preserve cc field in metadata', async () => {
      const conversation = createMockConversation({
        metadata: { cc: ['cc1@example.com', 'cc2@example.com'] },
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].metadata.cc).toEqual(['cc1@example.com', 'cc2@example.com']);
    });

    it('should preserve bridgeType in metadata', async () => {
      const conversation = createMockConversation({
        metadata: { bridgeType: 'SIGNAL' },
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].metadata.bridgeType).toBe('SIGNAL');
    });

    it('should preserve custom metadata fields', async () => {
      const conversation = createMockConversation({
        metadata: { customField: 'customValue', anotherField: 123 },
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].metadata.customField).toBe('customValue');
      expect(data.conversations[0].metadata.anotherField).toBe(123);
    });
  });

  // ======================================================================
  // SUBJECT/TITLE TESTS
  // ======================================================================

  describe('Subject/Title Handling', () => {
    beforeEach(() => {
      mockAuth.mockResolvedValue(createMockSession());
    });

    it('should use conversation title as subject', async () => {
      const conversation = createMockConversation({ title: 'Important Meeting' });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].subject).toBe('Important Meeting');
    });

    it('should handle empty title', async () => {
      const conversation = createMockConversation({ title: '' });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].subject).toBe('');
    });

    it('should handle null-like title', async () => {
      const conversation = createMockConversation({ title: null as unknown as string });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);

      expect(response.status).toBe(200);
    });
  });

  // ======================================================================
  // EXTERNAL ID TESTS
  // ======================================================================

  describe('External ID Handling', () => {
    beforeEach(() => {
      mockAuth.mockResolvedValue(createMockSession());
    });

    it('should include externalId in response', async () => {
      const conversation = createMockConversation({ externalId: 'ext-12345' });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].externalId).toBe('ext-12345');
    });

    it('should handle null externalId', async () => {
      const conversation = createMockConversation({ externalId: null });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].externalId).toBeNull();
    });
  });

  // ======================================================================
  // CHANNEL NAME TESTS
  // ======================================================================

  describe('Channel Name', () => {
    beforeEach(() => {
      mockAuth.mockResolvedValue(createMockSession());
    });

    it('should include channel name in response', async () => {
      const conversation = createMockConversation({
        channel: createMockChannel({ name: 'Work Email' }),
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].channelName).toBe('Work Email');
    });
  });

  // ======================================================================
  // EDGE CASES
  // ======================================================================

  describe('Edge Cases', () => {
    beforeEach(() => {
      mockAuth.mockResolvedValue(createMockSession());
    });

    it('should handle conversation with empty messages array', async () => {
      const conversation = createMockConversation({ messages: [] });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.conversations[0].preview).toBe('No messages yet');
    });

    it('should handle very long message content', async () => {
      const longContent = 'A'.repeat(10000);
      const conversation = createMockConversation({
        messages: [createMockMessage({ content: longContent })],
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.conversations[0].preview).toBe(longContent);
    });

    it('should handle special characters in email addresses', async () => {
      const conversation = createMockConversation({
        messages: [createMockMessage({ from: 'user+tag@sub.example.com' })],
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].email).toBe('user+tag@sub.example.com');
    });

    it('should handle unicode characters in names', async () => {
      const conversation = createMockConversation({
        messages: [createMockMessage({ from: 'Unicodei <test@example.com>' })],
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(data.conversations[0].from).toBe('Unicodei');
    });

    it('should handle concurrent requests', async () => {
      mockPrismaConversationFindMany.mockResolvedValue([createMockConversation()]);

      const requests = Array(5).fill(null).map(() => {
        const request = createMockRequest();
        return GET(request);
      });

      const responses = await Promise.all(requests);

      responses.forEach(response => {
        expect(response.status).toBe(200);
      });
    });

    it('should handle large number of conversations', async () => {
      const conversations = Array(100).fill(null).map((_, i) =>
        createMockConversation({ id: `conv-${i}` })
      );
      mockPrismaConversationFindMany.mockResolvedValue(conversations);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.conversations).toHaveLength(100);
    });

    it('should handle message with only whitespace content', async () => {
      const conversation = createMockConversation({
        messages: [createMockMessage({ content: '   \n\t  ' })],
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.conversations[0].preview).toBe('   \n\t  ');
    });

    it('should handle message with HTML-like content in plain text', async () => {
      const conversation = createMockConversation({
        messages: [createMockMessage({ content: '<script>alert("xss")</script>' })],
      });
      mockPrismaConversationFindMany.mockResolvedValue([conversation]);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.conversations[0].preview).toBe('<script>alert("xss")</script>');
    });
  });

  // ======================================================================
  // URL PARAMETER HANDLING
  // ======================================================================

  describe('URL Parameter Handling', () => {
    beforeEach(() => {
      mockAuth.mockResolvedValue(createMockSession());
      mockPrismaConversationFindMany.mockResolvedValue([]);
    });

    it('should handle additional unknown query parameters gracefully', async () => {
      const request = createMockRequest('http://localhost:3000/api/conversations?unknownParam=value');
      const response = await GET(request);

      expect(response.status).toBe(200);
    });

    it('should handle multiple includeMuted parameters (use first)', async () => {
      const request = createMockRequest('http://localhost:3000/api/conversations?includeMuted=true&includeMuted=false');
      await GET(request);

      const callArg = mockPrismaConversationFindMany.mock.calls[0][0];
      expect(callArg.where).not.toHaveProperty('OR');
    });

    it('should handle empty query string', async () => {
      const request = createMockRequest('http://localhost:3000/api/conversations?');
      const response = await GET(request);

      expect(response.status).toBe(200);
    });

    it('should handle URL with trailing slash', async () => {
      const request = createMockRequest('http://localhost:3000/api/conversations/');
      const response = await GET(request);

      expect(response.status).toBe(200);
    });
  });
});
