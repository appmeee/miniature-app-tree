import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import { GET, POST } from '@/app/api/messages/route'

// Mock dependencies
vi.mock('@/auth', () => ({
  auth: vi.fn(),
}))

// Create chainable mock for updateMany
const createChainableMock = () => {
  const mockFn = vi.fn()
  mockFn.mockReturnValue({
    then: vi.fn((callback: (result: { count: number }) => void) => {
      callback({ count: 1 })
      return { catch: vi.fn() }
    }),
  })
  return mockFn
}

vi.mock('@/lib/db/prisma', () => ({
  prisma: {
    matrixRoomMapping: {
      findUnique: vi.fn(),
    },
    conversation: {
      findFirst: vi.fn(),
      update: vi.fn().mockResolvedValue({}),
    },
    message: {
      findMany: vi.fn(),
      updateMany: createChainableMock(),
    },
    performanceMetric: {
      create: vi.fn(),
    },
  },
}))

vi.mock('@/lib/monitoring/audit-logger', () => ({
  auditLogger: {
    logRateLimitExceeded: vi.fn(),
    logSuspiciousActivity: vi.fn(),
    logMessageActivity: vi.fn(),
  },
}))

vi.mock('@/lib/performance/tracker', () => ({
  createTracker: vi.fn(() => ({
    timeAsync: vi.fn((name: string, category: string, fn: () => Promise<unknown>) => fn()),
    printReport: vi.fn(),
    getReport: vi.fn(() => ({
      totalDuration: 100,
      entries: [],
      breakdown: { api: 50, db: 50 },
      slowestOperations: [],
    })),
    getTraceId: vi.fn(() => 'test-trace-id'),
  })),
  getPerformanceHeaders: vi.fn(() => ({
    'Server-Timing': 'api;dur=50.00, db;dur=50.00',
    'X-Trace-Id': 'test-trace-id',
    'X-Total-Duration': '100.00ms',
  })),
  saveTrackerMetrics: vi.fn(),
}))

vi.mock('@/lib/security/rate-limit', () => ({
  rateLimiters: {
    apiRead: {
      check: vi.fn(),
      getHeaders: vi.fn(() => ({
        'X-RateLimit-Limit': '100',
        'X-RateLimit-Remaining': '99',
        'X-RateLimit-Reset': String(Math.ceil(Date.now() / 1000) + 60),
      })),
    },
    apiWrite: {
      check: vi.fn(),
      getHeaders: vi.fn(() => ({
        'X-RateLimit-Limit': '20',
        'X-RateLimit-Remaining': '19',
        'X-RateLimit-Reset': String(Math.ceil(Date.now() / 1000) + 60),
      })),
    },
  },
}))

// Import mocked modules
import { auth } from '@/auth'
import { prisma } from '@/lib/db/prisma'
import { auditLogger } from '@/lib/monitoring/audit-logger'
import { rateLimiters } from '@/lib/security/rate-limit'

// Helper to create mock NextRequest
function createMockRequest(url: string, options: RequestInit = {}): NextRequest {
  return new NextRequest(new URL(url, 'http://localhost:3000'), options)
}

// Helper to create authenticated session
function mockAuthenticatedSession(userId = 'test-user-id', email = 'test@example.com') {
  return {
    user: { id: userId, email, name: 'Test User' },
    expires: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  }
}

// Helper to create mock conversation
function createMockConversation(overrides = {}) {
  return {
    id: 'conv-123',
    userId: 'test-user-id',
    externalId: 'external-thread-123',
    title: 'Test Conversation',
    isRead: false,
    channelId: 'channel-123',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }
}

// Helper to create mock message
function createMockMessage(overrides = {}) {
  return {
    id: 'msg-123',
    from: 'sender@example.com',
    content: 'Test message content',
    htmlContent: null,
    sentAt: new Date(),
    isRead: false,
    direction: 'INBOUND',
    metadata: {},
    channel: { type: 'GMAIL', name: 'Gmail Account' },
    ...overrides,
  }
}

describe('Messages API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Default: rate limit allowed
    vi.mocked(rateLimiters.apiRead.check).mockResolvedValue({
      allowed: true,
      remaining: 99,
      resetAt: Date.now() + 60000,
    })
    vi.mocked(rateLimiters.apiWrite.check).mockResolvedValue({
      allowed: true,
      remaining: 19,
      resetAt: Date.now() + 60000,
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  // =========================================================================
  // GET /api/messages - Authentication Tests
  // =========================================================================
  describe('GET /api/messages - Authentication', () => {
    it('should return 401 when session is null', async () => {
      vi.mocked(auth).mockResolvedValue(null)

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.error).toBe('Unauthorized')
    })

    it('should return 401 when session has no user', async () => {
      vi.mocked(auth).mockResolvedValue({ user: undefined, expires: '' } as never)

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.error).toBe('Unauthorized')
    })

    it('should return 401 when user has no id', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { email: 'test@example.com' },
        expires: '',
      } as never)

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.error).toBe('Unauthorized')
    })

    it('should proceed when user is authenticated', async () => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(createMockConversation())
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)

      expect(response.status).toBe(200)
    })
  })

  // =========================================================================
  // GET /api/messages - Rate Limiting Tests
  // =========================================================================
  describe('GET /api/messages - Rate Limiting', () => {
    it('should return 429 when rate limit exceeded', async () => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())
      const resetAt = Date.now() + 60000
      vi.mocked(rateLimiters.apiRead.check).mockResolvedValue({
        allowed: false,
        remaining: 0,
        resetAt,
      })

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(429)
      expect(data.error).toBe('Too many requests')
      expect(data.retryAfter).toBeDefined()
    })

    it('should log rate limit exceeded event', async () => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())
      vi.mocked(rateLimiters.apiRead.check).mockResolvedValue({
        allowed: false,
        remaining: 0,
        resetAt: Date.now() + 60000,
      })

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      await GET(request)

      expect(auditLogger.logRateLimitExceeded).toHaveBeenCalledWith(
        expect.stringContaining('/api/messages'),
        'test-user-id',
        expect.objectContaining({ retryAfter: expect.any(Number) })
      )
    })

    it('should include rate limit headers when rate limited', async () => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())
      vi.mocked(rateLimiters.apiRead.check).mockResolvedValue({
        allowed: false,
        remaining: 0,
        resetAt: Date.now() + 60000,
      })

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)

      expect(response.headers.get('X-RateLimit-Limit')).toBeDefined()
      expect(response.headers.get('X-RateLimit-Remaining')).toBeDefined()
      expect(response.headers.get('X-RateLimit-Reset')).toBeDefined()
    })

    it('should proceed when rate limit not exceeded', async () => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())
      vi.mocked(rateLimiters.apiRead.check).mockResolvedValue({
        allowed: true,
        remaining: 50,
        resetAt: Date.now() + 60000,
      })
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(createMockConversation())
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)

      expect(response.status).toBe(200)
    })
  })

  // =========================================================================
  // GET /api/messages - Input Validation Tests
  // =========================================================================
  describe('GET /api/messages - Input Validation', () => {
    beforeEach(() => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())
    })

    it('should return 400 when conversationId is missing', async () => {
      const request = createMockRequest('/api/messages')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('Invalid request parameters')
      expect(data.details).toBeDefined()
    })

    it('should accept valid conversationId', async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(createMockConversation())
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)

      expect(response.status).toBe(200)
    })

    it('should accept valid limit parameter', async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(createMockConversation())
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123&limit=25')
      const response = await GET(request)

      expect(response.status).toBe(200)
    })

    it('should return 400 when limit is less than 1', async () => {
      const request = createMockRequest('/api/messages?conversationId=conv-123&limit=0')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('Invalid request parameters')
    })

    it('should return 400 when limit exceeds 100', async () => {
      const request = createMockRequest('/api/messages?conversationId=conv-123&limit=101')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('Invalid request parameters')
    })

    it('should use default limit of 50 when not specified', async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(createMockConversation())
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      await GET(request)

      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 50 })
      )
    })

    it('should accept cursor parameter', async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(createMockConversation())
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123&cursor=msg-456')
      const response = await GET(request)

      expect(response.status).toBe(200)
      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          cursor: { id: 'msg-456' },
          skip: 1,
        })
      )
    })

    it('should handle null cursor', async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(createMockConversation())
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123&cursor=')
      const response = await GET(request)

      expect(response.status).toBe(200)
    })

    it('should accept includeHtml=true parameter', async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(createMockConversation())
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123&includeHtml=true')
      const response = await GET(request)

      expect(response.status).toBe(200)
      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          select: expect.objectContaining({ htmlContent: true }),
        })
      )
    })

    it('should default includeHtml to false', async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(createMockConversation())
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      await GET(request)

      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          select: expect.objectContaining({ htmlContent: false }),
        })
      )
    })
  })

  // =========================================================================
  // GET /api/messages - Matrix Room ID Resolution Tests
  // =========================================================================
  describe('GET /api/messages - Matrix Room ID Resolution', () => {
    beforeEach(() => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())
    })

    it('should resolve Matrix room ID format', async () => {
      const matrixRoomId = '!roomId:server.com'
      vi.mocked(prisma.matrixRoomMapping.findUnique).mockResolvedValue({
        id: 'mapping-123',
        matrixRoomId,
        conversationId: 'conv-456',
        conversation: createMockConversation({ id: 'conv-456' }),
      } as never)
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(
        createMockConversation({ id: 'conv-456' })
      )
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest(
        `/api/messages?conversationId=matrix:${encodeURIComponent(matrixRoomId)}`
      )
      const response = await GET(request)

      expect(response.status).toBe(200)
      expect(prisma.matrixRoomMapping.findUnique).toHaveBeenCalledWith({
        where: { matrixRoomId },
        include: { conversation: true },
      })
    })

    it('should return roomNotSynced when Matrix room not found', async () => {
      vi.mocked(prisma.matrixRoomMapping.findUnique).mockResolvedValue(null)

      const request = createMockRequest('/api/messages?conversationId=matrix:!unknown:server.com')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.messages).toEqual([])
      expect(data.nextCursor).toBeNull()
      expect(data.roomNotSynced).toBe(true)
    })

    it('should return roomNotSynced when Matrix room belongs to different user', async () => {
      vi.mocked(prisma.matrixRoomMapping.findUnique).mockResolvedValue({
        id: 'mapping-123',
        matrixRoomId: '!roomId:server.com',
        conversationId: 'conv-456',
        conversation: createMockConversation({ id: 'conv-456', userId: 'different-user' }),
      } as never)

      const request = createMockRequest('/api/messages?conversationId=matrix:!roomId:server.com')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.roomNotSynced).toBe(true)
    })

    it('should not try to resolve non-Matrix conversation IDs', async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(createMockConversation())
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      await GET(request)

      expect(prisma.matrixRoomMapping.findUnique).not.toHaveBeenCalled()
    })
  })

  // =========================================================================
  // GET /api/messages - Authorization Tests (Zero Trust)
  // =========================================================================
  describe('GET /api/messages - Authorization (Zero Trust)', () => {
    beforeEach(() => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())
    })

    it('should return 404 when conversation not found', async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(null)

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(404)
      expect(data.error).toBe('Conversation not found')
    })

    it('should log suspicious activity when accessing unauthorized conversation', async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(null)

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      await GET(request)

      expect(auditLogger.logSuspiciousActivity).toHaveBeenCalledWith(
        'Attempted to access unauthorized conversation',
        'test-user-id',
        expect.objectContaining({
          conversationId: 'conv-123',
          resolvedId: 'conv-123',
        })
      )
    })

    it('should verify conversation belongs to authenticated user', async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(createMockConversation())
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      await GET(request)

      expect(prisma.conversation.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'conv-123',
          userId: 'test-user-id',
        },
      })
    })

    it('should verify messages belong to authenticated user', async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(createMockConversation())
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      await GET(request)

      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: 'test-user-id',
          }),
        })
      )
    })
  })

  // =========================================================================
  // GET /api/messages - Message Fetching Tests
  // =========================================================================
  describe('GET /api/messages - Message Fetching', () => {
    beforeEach(() => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(createMockConversation())
    })

    it('should return messages in ascending order by sentAt', async () => {
      const messages = [
        createMockMessage({ id: 'msg-1', sentAt: new Date('2024-01-01') }),
        createMockMessage({ id: 'msg-2', sentAt: new Date('2024-01-02') }),
      ]
      vi.mocked(prisma.message.findMany).mockResolvedValue(messages)

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.messages).toHaveLength(2)
      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { sentAt: 'asc' },
        })
      )
    })

    it('should return correct message fields', async () => {
      const messages = [createMockMessage()]
      vi.mocked(prisma.message.findMany).mockResolvedValue(messages)

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)
      const data = await response.json()

      expect(data.messages[0]).toHaveProperty('id')
      expect(data.messages[0]).toHaveProperty('from')
      expect(data.messages[0]).toHaveProperty('content')
      expect(data.messages[0]).toHaveProperty('sentAt')
      expect(data.messages[0]).toHaveProperty('isRead')
      expect(data.messages[0]).toHaveProperty('direction')
      expect(data.messages[0]).toHaveProperty('channel')
    })

    it('should select only required fields', async () => {
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      await GET(request)

      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          select: {
            id: true,
            from: true,
            content: true,
            htmlContent: false,
            sentAt: true,
            isRead: true,
            direction: true,
            metadata: true,
            channel: {
              select: { type: true, name: true },
            },
          },
        })
      )
    })

    it('should include htmlContent when includeHtml=true', async () => {
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123&includeHtml=true')
      await GET(request)

      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          select: expect.objectContaining({
            htmlContent: true,
          }),
        })
      )
    })

    it('should return empty messages array when no messages', async () => {
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)
      const data = await response.json()

      expect(data.messages).toEqual([])
    })

    it('should return threadId from conversation externalId', async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(
        createMockConversation({ externalId: 'gmail-thread-123' })
      )
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)
      const data = await response.json()

      expect(data.threadId).toBe('gmail-thread-123')
    })

    it('should return null threadId when externalId is null', async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(
        createMockConversation({ externalId: null })
      )
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)
      const data = await response.json()

      expect(data.threadId).toBeNull()
    })
  })

  // =========================================================================
  // GET /api/messages - Pagination Tests
  // =========================================================================
  describe('GET /api/messages - Pagination', () => {
    beforeEach(() => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(createMockConversation())
    })

    it('should return nextCursor when results equal limit', async () => {
      const messages = Array.from({ length: 50 }, (_, i) =>
        createMockMessage({ id: `msg-${i}` })
      )
      vi.mocked(prisma.message.findMany).mockResolvedValue(messages)

      const request = createMockRequest('/api/messages?conversationId=conv-123&limit=50')
      const response = await GET(request)
      const data = await response.json()

      expect(data.nextCursor).toBe('msg-49')
    })

    it('should return null nextCursor when results less than limit', async () => {
      const messages = Array.from({ length: 25 }, (_, i) =>
        createMockMessage({ id: `msg-${i}` })
      )
      vi.mocked(prisma.message.findMany).mockResolvedValue(messages)

      const request = createMockRequest('/api/messages?conversationId=conv-123&limit=50')
      const response = await GET(request)
      const data = await response.json()

      expect(data.nextCursor).toBeNull()
    })

    it('should return null nextCursor when no messages', async () => {
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)
      const data = await response.json()

      expect(data.nextCursor).toBeNull()
    })

    it('should apply cursor correctly for pagination', async () => {
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123&cursor=msg-50')
      await GET(request)

      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          cursor: { id: 'msg-50' },
          skip: 1,
        })
      )
    })

    it('should not apply cursor when not provided', async () => {
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      await GET(request)

      const callArgs = vi.mocked(prisma.message.findMany).mock.calls[0][0]
      expect(callArgs).not.toHaveProperty('cursor')
      expect(callArgs).not.toHaveProperty('skip')
    })

    it('should use custom limit parameter', async () => {
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123&limit=25')
      await GET(request)

      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 25 })
      )
    })
  })

  // =========================================================================
  // GET /api/messages - Read Status Update Tests
  // =========================================================================
  describe('GET /api/messages - Read Status Updates', () => {
    beforeEach(() => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(createMockConversation())
      vi.mocked(prisma.message.updateMany).mockResolvedValue({ count: 1 })
      vi.mocked(prisma.conversation.update).mockResolvedValue(createMockConversation())
    })

    it('should mark unread messages as read', async () => {
      const messages = [
        createMockMessage({ id: 'msg-1', isRead: false }),
        createMockMessage({ id: 'msg-2', isRead: false }),
      ]
      vi.mocked(prisma.message.findMany).mockResolvedValue(messages)

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      await GET(request)

      // Wait for async operations
      await new Promise((resolve) => setTimeout(resolve, 10))

      expect(prisma.message.updateMany).toHaveBeenCalledWith({
        where: {
          id: { in: ['msg-1', 'msg-2'] },
          userId: 'test-user-id',
        },
        data: { isRead: true },
      })
    })

    it('should not update read messages', async () => {
      const messages = [
        createMockMessage({ id: 'msg-1', isRead: true }),
        createMockMessage({ id: 'msg-2', isRead: true }),
      ]
      vi.mocked(prisma.message.findMany).mockResolvedValue(messages)

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      await GET(request)

      await new Promise((resolve) => setTimeout(resolve, 10))

      expect(prisma.message.updateMany).not.toHaveBeenCalled()
    })

    it('should update conversation read status after marking messages', async () => {
      const messages = [createMockMessage({ id: 'msg-1', isRead: false })]
      vi.mocked(prisma.message.findMany).mockResolvedValue(messages)

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      await GET(request)

      await new Promise((resolve) => setTimeout(resolve, 10))

      expect(prisma.conversation.update).toHaveBeenCalledWith({
        where: { id: 'conv-123' },
        data: { isRead: true },
      })
    })

    it('should handle read status update errors gracefully', async () => {
      const messages = [createMockMessage({ id: 'msg-1', isRead: false })]
      vi.mocked(prisma.message.findMany).mockResolvedValue(messages)
      vi.mocked(prisma.message.updateMany).mockRejectedValue(new Error('DB error'))

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)

      // Response should still succeed
      expect(response.status).toBe(200)

      await new Promise((resolve) => setTimeout(resolve, 10))

      // Error should be logged
      expect(consoleSpy).toHaveBeenCalledWith(
        'Failed to mark messages as read:',
        expect.any(Error)
      )

      consoleSpy.mockRestore()
    })
  })

  // =========================================================================
  // GET /api/messages - Audit Logging Tests
  // =========================================================================
  describe('GET /api/messages - Audit Logging', () => {
    beforeEach(() => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(createMockConversation())
      vi.mocked(prisma.message.findMany).mockResolvedValue([])
    })

    it('should log successful message access', async () => {
      const request = createMockRequest('/api/messages?conversationId=conv-123')
      await GET(request)

      expect(auditLogger.logMessageActivity).toHaveBeenCalledWith(
        'test-user-id',
        'MESSAGE_RECEIVED',
        'conv-123',
        'API'
      )
    })

    it('should not log activity when conversation not found', async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(null)

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      await GET(request)

      expect(auditLogger.logMessageActivity).not.toHaveBeenCalled()
    })
  })

  // =========================================================================
  // GET /api/messages - Response Headers Tests
  // =========================================================================
  describe('GET /api/messages - Response Headers', () => {
    beforeEach(() => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(createMockConversation())
      vi.mocked(prisma.message.findMany).mockResolvedValue([])
    })

    it('should include Cache-Control headers', async () => {
      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)

      expect(response.headers.get('Cache-Control')).toBe('no-store, no-cache, must-revalidate')
    })

    it('should include X-Content-Type-Options header', async () => {
      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)

      expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
    })

    it('should include performance headers', async () => {
      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)

      expect(response.headers.get('Server-Timing')).toBeDefined()
      expect(response.headers.get('X-Trace-Id')).toBeDefined()
      expect(response.headers.get('X-Total-Duration')).toBeDefined()
    })
  })

  // =========================================================================
  // GET /api/messages - Error Handling Tests
  // =========================================================================
  describe('GET /api/messages - Error Handling', () => {
    beforeEach(() => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())
    })

    it('should return 500 on database error', async () => {
      vi.mocked(prisma.conversation.findFirst).mockRejectedValue(new Error('Database error'))

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('Internal server error')

      consoleSpy.mockRestore()
    })

    it('should return 400 with Zod validation details', async () => {
      const request = createMockRequest('/api/messages?conversationId=conv-123&limit=abc')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('Invalid request parameters')
      expect(data.details).toBeDefined()
    })

    it('should log errors to console', async () => {
      vi.mocked(prisma.conversation.findFirst).mockRejectedValue(new Error('Test error'))

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      await GET(request)

      expect(consoleSpy).toHaveBeenCalledWith('Messages API error:', expect.any(Error))

      consoleSpy.mockRestore()
    })
  })

  // =========================================================================
  // POST /api/messages - Authentication Tests
  // =========================================================================
  describe('POST /api/messages - Authentication', () => {
    it('should return 401 when session is null', async () => {
      vi.mocked(auth).mockResolvedValue(null)

      const request = createMockRequest('/api/messages', {
        method: 'POST',
        body: JSON.stringify({ content: 'Test' }),
      })
      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.error).toBe('Unauthorized')
    })

    it('should return 401 when session has no user', async () => {
      vi.mocked(auth).mockResolvedValue({ user: undefined, expires: '' } as never)

      const request = createMockRequest('/api/messages', { method: 'POST' })
      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.error).toBe('Unauthorized')
    })

    it('should return 401 when user has no id', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { email: 'test@example.com' },
        expires: '',
      } as never)

      const request = createMockRequest('/api/messages', { method: 'POST' })
      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.error).toBe('Unauthorized')
    })

    it('should proceed when user is authenticated', async () => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())

      const request = createMockRequest('/api/messages', { method: 'POST' })
      const response = await POST(request)

      expect(response.status).not.toBe(401)
    })
  })

  // =========================================================================
  // POST /api/messages - Rate Limiting Tests
  // =========================================================================
  describe('POST /api/messages - Rate Limiting', () => {
    it('should return 429 when rate limit exceeded', async () => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())
      vi.mocked(rateLimiters.apiWrite.check).mockResolvedValue({
        allowed: false,
        remaining: 0,
        resetAt: Date.now() + 60000,
      })

      const request = createMockRequest('/api/messages', { method: 'POST' })
      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(429)
      expect(data.error).toBe('Too many requests')
      expect(data.retryAfter).toBeDefined()
    })

    it('should include rate limit headers when rate limited', async () => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())
      vi.mocked(rateLimiters.apiWrite.check).mockResolvedValue({
        allowed: false,
        remaining: 0,
        resetAt: Date.now() + 60000,
      })

      const request = createMockRequest('/api/messages', { method: 'POST' })
      const response = await POST(request)

      expect(response.headers.get('X-RateLimit-Limit')).toBeDefined()
    })

    it('should use apiWrite limiter (more restrictive)', async () => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())

      const request = createMockRequest('/api/messages', { method: 'POST' })
      await POST(request)

      expect(rateLimiters.apiWrite.check).toHaveBeenCalled()
      expect(rateLimiters.apiRead.check).not.toHaveBeenCalled()
    })

    it('should proceed when rate limit not exceeded', async () => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())
      vi.mocked(rateLimiters.apiWrite.check).mockResolvedValue({
        allowed: true,
        remaining: 19,
        resetAt: Date.now() + 60000,
      })

      const request = createMockRequest('/api/messages', { method: 'POST' })
      const response = await POST(request)

      expect(response.status).toBe(200)
    })
  })

  // =========================================================================
  // POST /api/messages - Success Response Tests
  // =========================================================================
  describe('POST /api/messages - Success Response', () => {
    beforeEach(() => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())
      vi.mocked(rateLimiters.apiWrite.check).mockResolvedValue({
        allowed: true,
        remaining: 19,
        resetAt: Date.now() + 60000,
      })
    })

    it('should return success message', async () => {
      const request = createMockRequest('/api/messages', { method: 'POST' })
      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.message).toBe('Message sent')
    })
  })

  // =========================================================================
  // POST /api/messages - Error Handling Tests
  // =========================================================================
  describe('POST /api/messages - Error Handling', () => {
    it('should return 500 on unexpected error', async () => {
      vi.mocked(auth).mockRejectedValue(new Error('Auth service unavailable'))

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      const request = createMockRequest('/api/messages', { method: 'POST' })
      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('Internal server error')

      consoleSpy.mockRestore()
    })

    it('should log errors to console', async () => {
      vi.mocked(auth).mockRejectedValue(new Error('Test error'))

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      const request = createMockRequest('/api/messages', { method: 'POST' })
      await POST(request)

      expect(consoleSpy).toHaveBeenCalledWith('Send message error:', expect.any(Error))

      consoleSpy.mockRestore()
    })
  })

  // =========================================================================
  // Edge Cases and Special Scenarios
  // =========================================================================
  describe('Edge Cases and Special Scenarios', () => {
    beforeEach(() => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(createMockConversation())
    })

    it('should handle very long conversation IDs', async () => {
      const longId = 'conv-' + 'a'.repeat(500)
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(null)

      const request = createMockRequest(`/api/messages?conversationId=${longId}`)
      const response = await GET(request)

      // Should not crash, just return 404
      expect(response.status).toBe(404)
    })

    it('should handle special characters in conversation ID', async () => {
      const specialId = 'conv-123!@#$%'
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(null)

      const request = createMockRequest(
        `/api/messages?conversationId=${encodeURIComponent(specialId)}`
      )
      const response = await GET(request)

      expect(response.status).toBe(404)
    })

    it('should handle multiple messages with same ID (edge case)', async () => {
      const messages = [
        createMockMessage({ id: 'msg-1', isRead: false }),
        createMockMessage({ id: 'msg-1', isRead: false }), // Duplicate
      ]
      vi.mocked(prisma.message.findMany).mockResolvedValue(messages)

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)

      expect(response.status).toBe(200)
    })

    it('should handle empty content messages', async () => {
      const messages = [createMockMessage({ content: '' })]
      vi.mocked(prisma.message.findMany).mockResolvedValue(messages)

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.messages[0].content).toBe('')
    })

    it('should handle messages with null from field', async () => {
      const messages = [createMockMessage({ from: null as unknown as string })]
      vi.mocked(prisma.message.findMany).mockResolvedValue(messages)

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.messages[0].from).toBeNull()
    })

    it('should handle large metadata objects', async () => {
      const largeMetadata = {
        headers: Array.from({ length: 100 }, (_, i) => ({ key: `header-${i}`, value: 'value' })),
        attachments: Array.from({ length: 50 }, (_, i) => ({
          filename: `file-${i}.pdf`,
          size: 1024 * 1024,
        })),
      }
      const messages = [createMockMessage({ metadata: largeMetadata })]
      vi.mocked(prisma.message.findMany).mockResolvedValue(messages)

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.messages[0].metadata).toEqual(largeMetadata)
    })

    it('should handle different channel types', async () => {
      const channels = ['GMAIL', 'SLACK', 'DISCORD', 'IMESSAGE', 'MATRIX']
      for (const channelType of channels) {
        vi.mocked(prisma.message.findMany).mockResolvedValue([
          createMockMessage({ channel: { type: channelType, name: `${channelType} Channel` } }),
        ])

        const request = createMockRequest('/api/messages?conversationId=conv-123')
        const response = await GET(request)
        const data = await response.json()

        expect(response.status).toBe(200)
        expect(data.messages[0].channel.type).toBe(channelType)
      }
    })

    it('should handle concurrent requests', async () => {
      vi.mocked(prisma.message.findMany).mockResolvedValue([createMockMessage()])

      const requests = Array.from({ length: 5 }, () =>
        createMockRequest('/api/messages?conversationId=conv-123')
      )

      const responses = await Promise.all(requests.map((req) => GET(req)))

      responses.forEach((response) => {
        expect(response.status).toBe(200)
      })
    })

    it('should handle exactly 100 limit (boundary)', async () => {
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123&limit=100')
      const response = await GET(request)

      expect(response.status).toBe(200)
      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 100 })
      )
    })

    it('should handle exactly 1 limit (boundary)', async () => {
      vi.mocked(prisma.message.findMany).mockResolvedValue([createMockMessage()])

      const request = createMockRequest('/api/messages?conversationId=conv-123&limit=1')
      const response = await GET(request)

      expect(response.status).toBe(200)
      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 1 })
      )
    })
  })

  // =========================================================================
  // Different User Scenarios
  // =========================================================================
  describe('Different User Scenarios', () => {
    it('should isolate data between different users', async () => {
      const user1Session = mockAuthenticatedSession('user-1', 'user1@example.com')
      const user2Session = mockAuthenticatedSession('user-2', 'user2@example.com')

      // User 1 request
      vi.mocked(auth).mockResolvedValue(user1Session)
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(
        createMockConversation({ userId: 'user-1' })
      )
      vi.mocked(prisma.message.findMany).mockResolvedValue([
        createMockMessage({ id: 'user1-msg' }),
      ])

      const request1 = createMockRequest('/api/messages?conversationId=conv-123')
      const response1 = await GET(request1)
      const data1 = await response1.json()

      expect(prisma.conversation.findFirst).toHaveBeenCalledWith({
        where: { id: 'conv-123', userId: 'user-1' },
      })

      // User 2 trying to access User 1's conversation
      vi.mocked(auth).mockResolvedValue(user2Session)
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(null)

      const request2 = createMockRequest('/api/messages?conversationId=conv-123')
      const response2 = await GET(request2)

      expect(response2.status).toBe(404)
    })

    it('should handle user with special characters in ID', async () => {
      const specialUserId = 'user-123!@#'
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession(specialUserId))
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(
        createMockConversation({ userId: specialUserId })
      )
      vi.mocked(prisma.message.findMany).mockResolvedValue([])

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)

      expect(response.status).toBe(200)
      expect(prisma.conversation.findFirst).toHaveBeenCalledWith({
        where: { id: 'conv-123', userId: specialUserId },
      })
    })
  })

  // =========================================================================
  // Message Content Variations
  // =========================================================================
  describe('Message Content Variations', () => {
    beforeEach(() => {
      vi.mocked(auth).mockResolvedValue(mockAuthenticatedSession())
      vi.mocked(prisma.conversation.findFirst).mockResolvedValue(createMockConversation())
    })

    it('should handle message with HTML content', async () => {
      const htmlContent = '<div><p>Hello <strong>World</strong></p></div>'
      vi.mocked(prisma.message.findMany).mockResolvedValue([
        createMockMessage({ htmlContent }),
      ])

      const request = createMockRequest('/api/messages?conversationId=conv-123&includeHtml=true')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.messages[0].htmlContent).toBe(htmlContent)
    })

    it('should handle message with unicode content', async () => {
      const unicodeContent = 'Hello World! Emojis too :)'
      vi.mocked(prisma.message.findMany).mockResolvedValue([
        createMockMessage({ content: unicodeContent }),
      ])

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.messages[0].content).toBe(unicodeContent)
    })

    it('should handle message with very long content', async () => {
      const longContent = 'a'.repeat(100000)
      vi.mocked(prisma.message.findMany).mockResolvedValue([
        createMockMessage({ content: longContent }),
      ])

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.messages[0].content.length).toBe(100000)
    })

    it('should handle message with newlines and special formatting', async () => {
      const formattedContent = 'Line 1\nLine 2\r\nLine 3\tTabbed'
      vi.mocked(prisma.message.findMany).mockResolvedValue([
        createMockMessage({ content: formattedContent }),
      ])

      const request = createMockRequest('/api/messages?conversationId=conv-123')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.messages[0].content).toBe(formattedContent)
    })
  })
})
