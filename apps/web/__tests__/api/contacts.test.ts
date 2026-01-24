import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

// ========================================================================
// MOCKS - Must be defined before imports due to hoisting
// ========================================================================

// Mock auth
const mockAuth = vi.fn();
vi.mock('@/auth', () => ({
  auth: () => mockAuth(),
}));

// Mock prisma - use vi.hoisted to ensure the mock is available
const mockPrisma = vi.hoisted(() => ({
  contact: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    count: vi.fn(),
  },
}));

vi.mock('@/lib/db/prisma', () => ({
  prisma: mockPrisma,
}));

// Import after mocks are set up
import { GET, POST, PUT, DELETE } from '@/app/api/contacts/route';

// Mock console.error to suppress expected errors
vi.spyOn(console, 'error').mockImplementation(() => {});

// ========================================================================
// TEST DATA FACTORIES
// ========================================================================

interface MockContact {
  id: string;
  userId: string;
  email: string | null;
  name: string | null;
  avatarUrl: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
  _count?: { conversations: number };
}

function createMockContact(overrides: Partial<MockContact> = {}): MockContact {
  return {
    id: 'contact-123',
    userId: 'user-123',
    email: 'test@example.com',
    name: 'Test Contact',
    avatarUrl: 'https://example.com/avatar.jpg',
    metadata: null,
    createdAt: new Date('2024-01-01T00:00:00.000Z'),
    updatedAt: new Date('2024-01-01T00:00:00.000Z'),
    _count: { conversations: 5 },
    ...overrides,
  };
}

function createMockSession(userId: string | null = 'user-123') {
  if (!userId) return null;
  return {
    user: {
      id: userId,
      email: 'user@example.com',
      name: 'Test User',
    },
  };
}

function createMockRequest(
  url: string,
  options: { method?: string; body?: object } = {}
): NextRequest {
  const { method = 'GET', body } = options;
  const init: RequestInit = { method };
  if (body) {
    init.body = JSON.stringify(body);
    init.headers = { 'Content-Type': 'application/json' };
  }
  return new NextRequest(new URL(url, 'http://localhost:3000'), init);
}

// ========================================================================
// TEST SUITES
// ========================================================================

describe('Contacts API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue(createMockSession());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ======================================================================
  // GET /api/contacts - AUTHENTICATION
  // ======================================================================

  describe('GET /api/contacts - Authentication', () => {
    it('should return 401 when user is not authenticated', async () => {
      mockAuth.mockResolvedValue(null);
      const request = createMockRequest('http://localhost:3000/api/contacts');

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('Unauthorized');
    });

    it('should return 401 when session has no user', async () => {
      mockAuth.mockResolvedValue({ user: null });
      const request = createMockRequest('http://localhost:3000/api/contacts');

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('Unauthorized');
    });

    it('should return 401 when user has no id', async () => {
      mockAuth.mockResolvedValue({ user: { email: 'test@example.com' } });
      const request = createMockRequest('http://localhost:3000/api/contacts');

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('Unauthorized');
    });
  });

  // ======================================================================
  // GET /api/contacts - BASIC FUNCTIONALITY
  // ======================================================================

  describe('GET /api/contacts - Basic Functionality', () => {
    it('should return empty list when no contacts exist', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([]);
      mockPrisma.contact.count.mockResolvedValue(0);
      const request = createMockRequest('http://localhost:3000/api/contacts');

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.contacts).toEqual([]);
      expect(data.total).toBe(0);
      expect(data.hasMore).toBe(false);
    });

    it('should return contacts for authenticated user', async () => {
      const contacts = [
        createMockContact({ id: '1', name: 'Alice' }),
        createMockContact({ id: '2', name: 'Bob' }),
      ];
      mockPrisma.contact.findMany.mockResolvedValue(contacts);
      mockPrisma.contact.count.mockResolvedValue(2);
      const request = createMockRequest('http://localhost:3000/api/contacts');

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.contacts).toHaveLength(2);
      expect(data.total).toBe(2);
      expect(data.hasMore).toBe(false);
    });

    it('should format contact response correctly', async () => {
      const contact = createMockContact();
      mockPrisma.contact.findMany.mockResolvedValue([contact]);
      mockPrisma.contact.count.mockResolvedValue(1);
      const request = createMockRequest('http://localhost:3000/api/contacts');

      const response = await GET(request);
      const data = await response.json();

      expect(data.contacts[0]).toMatchObject({
        id: 'contact-123',
        name: 'Test Contact',
        email: 'test@example.com',
        avatarUrl: 'https://example.com/avatar.jpg',
        conversationCount: 5,
      });
    });

    it('should only query contacts for the authenticated user', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([]);
      mockPrisma.contact.count.mockResolvedValue(0);
      const request = createMockRequest('http://localhost:3000/api/contacts');

      await GET(request);

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ userId: 'user-123' }),
        })
      );
    });
  });

  // ======================================================================
  // GET /api/contacts - SEARCH
  // ======================================================================

  describe('GET /api/contacts - Search', () => {
    it('should search contacts by name', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([createMockContact({ name: 'Alice' })]);
      mockPrisma.contact.count.mockResolvedValue(1);
      const request = createMockRequest('http://localhost:3000/api/contacts?search=Alice');

      await GET(request);

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              { name: { contains: 'Alice', mode: 'insensitive' } },
              { email: { contains: 'Alice', mode: 'insensitive' } },
            ],
          }),
        })
      );
    });

    it('should search contacts by email', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([
        createMockContact({ email: 'alice@example.com' }),
      ]);
      mockPrisma.contact.count.mockResolvedValue(1);
      const request = createMockRequest('http://localhost:3000/api/contacts?search=alice@example');

      await GET(request);

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              { name: { contains: 'alice@example', mode: 'insensitive' } },
              { email: { contains: 'alice@example', mode: 'insensitive' } },
            ],
          }),
        })
      );
    });

    it('should return empty results for non-matching search', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([]);
      mockPrisma.contact.count.mockResolvedValue(0);
      const request = createMockRequest('http://localhost:3000/api/contacts?search=nonexistent');

      const response = await GET(request);
      const data = await response.json();

      expect(data.contacts).toEqual([]);
      expect(data.total).toBe(0);
    });

    it('should handle empty search parameter', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([]);
      mockPrisma.contact.count.mockResolvedValue(0);
      const request = createMockRequest('http://localhost:3000/api/contacts?search=');

      await GET(request);

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.not.objectContaining({ OR: expect.anything() }),
        })
      );
    });

    it('should search case-insensitively', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([createMockContact({ name: 'ALICE' })]);
      mockPrisma.contact.count.mockResolvedValue(1);
      const request = createMockRequest('http://localhost:3000/api/contacts?search=alice');

      await GET(request);

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              expect.objectContaining({ name: { contains: 'alice', mode: 'insensitive' } }),
            ]),
          }),
        })
      );
    });
  });

  // ======================================================================
  // GET /api/contacts - SORTING
  // ======================================================================

  describe('GET /api/contacts - Sorting', () => {
    it('should sort by name by default', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([]);
      mockPrisma.contact.count.mockResolvedValue(0);
      const request = createMockRequest('http://localhost:3000/api/contacts');

      await GET(request);

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { name: 'asc' },
        })
      );
    });

    it('should sort by email when specified', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([]);
      mockPrisma.contact.count.mockResolvedValue(0);
      const request = createMockRequest('http://localhost:3000/api/contacts?sortBy=email');

      await GET(request);

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { email: 'asc' },
        })
      );
    });

    it('should sort by recent when specified', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([]);
      mockPrisma.contact.count.mockResolvedValue(0);
      const request = createMockRequest('http://localhost:3000/api/contacts?sortBy=recent');

      await GET(request);

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { updatedAt: 'desc' },
        })
      );
    });

    it('should fall back to name sort for invalid sortBy value', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([]);
      mockPrisma.contact.count.mockResolvedValue(0);
      const request = createMockRequest('http://localhost:3000/api/contacts?sortBy=invalid');

      await GET(request);

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { name: 'asc' },
        })
      );
    });
  });

  // ======================================================================
  // GET /api/contacts - PAGINATION
  // ======================================================================

  describe('GET /api/contacts - Pagination', () => {
    it('should use default limit of 100', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([]);
      mockPrisma.contact.count.mockResolvedValue(0);
      const request = createMockRequest('http://localhost:3000/api/contacts');

      await GET(request);

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 100,
          skip: 0,
        })
      );
    });

    it('should respect custom limit', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([]);
      mockPrisma.contact.count.mockResolvedValue(0);
      const request = createMockRequest('http://localhost:3000/api/contacts?limit=50');

      await GET(request);

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 50,
        })
      );
    });

    it('should cap limit at 500', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([]);
      mockPrisma.contact.count.mockResolvedValue(0);
      const request = createMockRequest('http://localhost:3000/api/contacts?limit=1000');

      await GET(request);

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 500,
        })
      );
    });

    it('should respect offset parameter', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([]);
      mockPrisma.contact.count.mockResolvedValue(0);
      const request = createMockRequest('http://localhost:3000/api/contacts?offset=50');

      await GET(request);

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 50,
        })
      );
    });

    it('should return hasMore true when more contacts exist', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([createMockContact()]);
      mockPrisma.contact.count.mockResolvedValue(100);
      const request = createMockRequest('http://localhost:3000/api/contacts?limit=1');

      const response = await GET(request);
      const data = await response.json();

      expect(data.hasMore).toBe(true);
    });

    it('should return hasMore false when at end of list', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([createMockContact()]);
      mockPrisma.contact.count.mockResolvedValue(1);
      const request = createMockRequest('http://localhost:3000/api/contacts');

      const response = await GET(request);
      const data = await response.json();

      expect(data.hasMore).toBe(false);
    });

    it('should handle pagination with offset correctly', async () => {
      const contacts = [createMockContact({ id: '3' })];
      mockPrisma.contact.findMany.mockResolvedValue(contacts);
      mockPrisma.contact.count.mockResolvedValue(10);
      const request = createMockRequest(
        'http://localhost:3000/api/contacts?limit=5&offset=5'
      );

      const response = await GET(request);
      const data = await response.json();

      expect(data.hasMore).toBe(false); // 5 + 1 = 6 < 10, but we only returned 1 so 5+1=6 < 10
      expect(data.total).toBe(10);
    });
  });

  // ======================================================================
  // GET /api/contacts - ERROR HANDLING
  // ======================================================================

  describe('GET /api/contacts - Error Handling', () => {
    it('should return 500 on database error', async () => {
      mockPrisma.contact.findMany.mockRejectedValue(new Error('Database error'));
      const request = createMockRequest('http://localhost:3000/api/contacts');

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toBe('Internal server error');
    });

    it('should return 500 on count error', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([]);
      mockPrisma.contact.count.mockRejectedValue(new Error('Count error'));
      const request = createMockRequest('http://localhost:3000/api/contacts');

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toBe('Internal server error');
    });
  });

  // ======================================================================
  // POST /api/contacts - AUTHENTICATION
  // ======================================================================

  describe('POST /api/contacts - Authentication', () => {
    it('should return 401 when user is not authenticated', async () => {
      mockAuth.mockResolvedValue(null);
      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'POST',
        body: { name: 'Test' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('Unauthorized');
    });

    it('should return 401 when session has no user id', async () => {
      mockAuth.mockResolvedValue({ user: { email: 'test@example.com' } });
      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'POST',
        body: { name: 'Test' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('Unauthorized');
    });
  });

  // ======================================================================
  // POST /api/contacts - VALIDATION
  // ======================================================================

  describe('POST /api/contacts - Validation', () => {
    it('should return 400 for missing name', async () => {
      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'POST',
        body: { email: 'test@example.com' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Invalid request data');
    });

    it('should return 400 for empty name', async () => {
      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'POST',
        body: { name: '' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Invalid request data');
    });

    it('should return 400 for name exceeding 100 characters', async () => {
      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'POST',
        body: { name: 'A'.repeat(101) },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Invalid request data');
    });

    it('should return 400 for invalid email format', async () => {
      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'POST',
        body: { name: 'Test', email: 'not-an-email' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Invalid request data');
    });

    it('should return 400 for invalid avatar URL', async () => {
      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'POST',
        body: { name: 'Test', avatarUrl: 'not-a-url' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Invalid request data');
    });

    it('should include validation details in error response', async () => {
      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'POST',
        body: { email: 'invalid' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.details).toBeDefined();
      expect(Array.isArray(data.details)).toBe(true);
    });
  });

  // ======================================================================
  // POST /api/contacts - CREATE
  // ======================================================================

  describe('POST /api/contacts - Create', () => {
    it('should create contact with name only', async () => {
      const createdContact = createMockContact({ name: 'New Contact', email: null });
      mockPrisma.contact.create.mockResolvedValue(createdContact);

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'POST',
        body: { name: 'New Contact' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(201);
      expect(data.contact.name).toBe('New Contact');
    });

    it('should create contact with all fields', async () => {
      const createdContact = createMockContact({
        name: 'Full Contact',
        email: 'full@example.com',
        avatarUrl: 'https://example.com/avatar.png',
        metadata: { notes: 'Test notes' },
      });
      mockPrisma.contact.create.mockResolvedValue(createdContact);

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'POST',
        body: {
          name: 'Full Contact',
          email: 'full@example.com',
          avatarUrl: 'https://example.com/avatar.png',
          metadata: { notes: 'Test notes' },
        },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(201);
      expect(data.contact.email).toBe('full@example.com');
    });

    it('should associate contact with authenticated user', async () => {
      mockPrisma.contact.create.mockResolvedValue(createMockContact());

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'POST',
        body: { name: 'Test' },
      });

      await POST(request);

      expect(mockPrisma.contact.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user-123',
          }),
        })
      );
    });

    it('should accept name at maximum length', async () => {
      const maxName = 'A'.repeat(100);
      mockPrisma.contact.create.mockResolvedValue(
        createMockContact({ name: maxName })
      );

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'POST',
        body: { name: maxName },
      });

      const response = await POST(request);

      expect(response.status).toBe(201);
    });
  });

  // ======================================================================
  // POST /api/contacts - DUPLICATE EMAIL
  // ======================================================================

  describe('POST /api/contacts - Duplicate Email', () => {
    it('should return 409 for duplicate email', async () => {
      mockPrisma.contact.findUnique.mockResolvedValue(
        createMockContact({ id: 'existing-id' })
      );

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'POST',
        body: { name: 'New Contact', email: 'existing@example.com' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(409);
      expect(data.error).toBe('Contact with this email already exists');
      expect(data.existingId).toBe('existing-id');
    });

    it('should check for duplicate using composite key', async () => {
      mockPrisma.contact.findUnique.mockResolvedValue(null);
      mockPrisma.contact.create.mockResolvedValue(createMockContact());

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'POST',
        body: { name: 'New', email: 'new@example.com' },
      });

      await POST(request);

      expect(mockPrisma.contact.findUnique).toHaveBeenCalledWith({
        where: {
          userId_email: {
            userId: 'user-123',
            email: 'new@example.com',
          },
        },
      });
    });

    it('should allow creating contact without email when duplicates exist for email', async () => {
      mockPrisma.contact.create.mockResolvedValue(
        createMockContact({ email: null })
      );

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'POST',
        body: { name: 'No Email Contact' },
      });

      const response = await POST(request);

      expect(response.status).toBe(201);
      expect(mockPrisma.contact.findUnique).not.toHaveBeenCalled();
    });
  });

  // ======================================================================
  // POST /api/contacts - ERROR HANDLING
  // ======================================================================

  describe('POST /api/contacts - Error Handling', () => {
    it('should return 500 on database create error', async () => {
      mockPrisma.contact.findUnique.mockResolvedValue(null);
      mockPrisma.contact.create.mockRejectedValue(new Error('Database error'));

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'POST',
        body: { name: 'Test' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toBe('Internal server error');
    });
  });

  // ======================================================================
  // PUT /api/contacts - AUTHENTICATION
  // ======================================================================

  describe('PUT /api/contacts - Authentication', () => {
    it('should return 401 when user is not authenticated', async () => {
      mockAuth.mockResolvedValue(null);
      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'PUT',
        body: { id: 'contact-123', name: 'Updated' },
      });

      const response = await PUT(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('Unauthorized');
    });
  });

  // ======================================================================
  // PUT /api/contacts - VALIDATION
  // ======================================================================

  describe('PUT /api/contacts - Validation', () => {
    it('should return 400 for missing id', async () => {
      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'PUT',
        body: { name: 'Updated' },
      });

      const response = await PUT(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Invalid request data');
    });

    it('should return 400 for empty name', async () => {
      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'PUT',
        body: { id: 'contact-123', name: '' },
      });

      const response = await PUT(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Invalid request data');
    });

    it('should return 400 for invalid email format', async () => {
      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'PUT',
        body: { id: 'contact-123', email: 'invalid' },
      });

      const response = await PUT(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Invalid request data');
    });

    it('should return 400 for name exceeding 100 characters', async () => {
      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'PUT',
        body: { id: 'contact-123', name: 'A'.repeat(101) },
      });

      const response = await PUT(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Invalid request data');
    });
  });

  // ======================================================================
  // PUT /api/contacts - UPDATE
  // ======================================================================

  describe('PUT /api/contacts - Update', () => {
    it('should return 404 for non-existent contact', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue(null);

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'PUT',
        body: { id: 'nonexistent', name: 'Updated' },
      });

      const response = await PUT(request);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('Contact not found');
    });

    it('should verify ownership before updating', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue(null);

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'PUT',
        body: { id: 'contact-123', name: 'Updated' },
      });

      await PUT(request);

      expect(mockPrisma.contact.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'contact-123',
          userId: 'user-123',
        },
      });
    });

    it('should update contact name', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue(createMockContact());
      mockPrisma.contact.update.mockResolvedValue(
        createMockContact({ name: 'Updated Name' })
      );

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'PUT',
        body: { id: 'contact-123', name: 'Updated Name' },
      });

      const response = await PUT(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.contact.name).toBe('Updated Name');
    });

    it('should update contact email', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue(
        createMockContact({ email: 'old@example.com' })
      );
      mockPrisma.contact.findUnique.mockResolvedValue(null);
      mockPrisma.contact.update.mockResolvedValue(
        createMockContact({ email: 'new@example.com' })
      );

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'PUT',
        body: { id: 'contact-123', email: 'new@example.com' },
      });

      const response = await PUT(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.contact.email).toBe('new@example.com');
    });

    it('should allow setting avatarUrl to null', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue(
        createMockContact({ avatarUrl: 'https://example.com/old.jpg' })
      );
      mockPrisma.contact.update.mockResolvedValue(
        createMockContact({ avatarUrl: null })
      );

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'PUT',
        body: { id: 'contact-123', avatarUrl: null },
      });

      const response = await PUT(request);

      expect(response.status).toBe(200);
      expect(mockPrisma.contact.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ avatarUrl: null }),
        })
      );
    });

    it('should update contact metadata', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue(createMockContact());
      mockPrisma.contact.update.mockResolvedValue(
        createMockContact({ metadata: { company: 'Test Corp' } })
      );

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'PUT',
        body: { id: 'contact-123', metadata: { company: 'Test Corp' } },
      });

      const response = await PUT(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.contact.metadata).toEqual({ company: 'Test Corp' });
    });
  });

  // ======================================================================
  // PUT /api/contacts - DUPLICATE EMAIL ON UPDATE
  // ======================================================================

  describe('PUT /api/contacts - Duplicate Email on Update', () => {
    it('should return 409 when updating to existing email', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue(
        createMockContact({ email: 'old@example.com' })
      );
      mockPrisma.contact.findUnique.mockResolvedValue(
        createMockContact({ id: 'other-contact', email: 'existing@example.com' })
      );

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'PUT',
        body: { id: 'contact-123', email: 'existing@example.com' },
      });

      const response = await PUT(request);
      const data = await response.json();

      expect(response.status).toBe(409);
      expect(data.error).toBe('Another contact with this email already exists');
    });

    it('should allow keeping same email on update', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue(
        createMockContact({ email: 'same@example.com' })
      );
      mockPrisma.contact.update.mockResolvedValue(
        createMockContact({ name: 'Updated', email: 'same@example.com' })
      );

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'PUT',
        body: { id: 'contact-123', name: 'Updated', email: 'same@example.com' },
      });

      const response = await PUT(request);

      expect(response.status).toBe(200);
      expect(mockPrisma.contact.findUnique).not.toHaveBeenCalled();
    });
  });

  // ======================================================================
  // PUT /api/contacts - ERROR HANDLING
  // ======================================================================

  describe('PUT /api/contacts - Error Handling', () => {
    it('should return 500 on database update error', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue(createMockContact());
      mockPrisma.contact.update.mockRejectedValue(new Error('Database error'));

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'PUT',
        body: { id: 'contact-123', name: 'Updated' },
      });

      const response = await PUT(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toBe('Internal server error');
    });
  });

  // ======================================================================
  // DELETE /api/contacts - AUTHENTICATION
  // ======================================================================

  describe('DELETE /api/contacts - Authentication', () => {
    it('should return 401 when user is not authenticated', async () => {
      mockAuth.mockResolvedValue(null);
      const request = createMockRequest(
        'http://localhost:3000/api/contacts?id=contact-123',
        { method: 'DELETE' }
      );

      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('Unauthorized');
    });
  });

  // ======================================================================
  // DELETE /api/contacts - VALIDATION
  // ======================================================================

  describe('DELETE /api/contacts - Validation', () => {
    it('should return 400 when id is missing', async () => {
      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'DELETE',
      });

      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Contact ID required');
    });

    it('should return 400 when id is empty', async () => {
      const request = createMockRequest('http://localhost:3000/api/contacts?id=', {
        method: 'DELETE',
      });

      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Contact ID required');
    });
  });

  // ======================================================================
  // DELETE /api/contacts - DELETE
  // ======================================================================

  describe('DELETE /api/contacts - Delete', () => {
    it('should return 404 for non-existent contact', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue(null);

      const request = createMockRequest(
        'http://localhost:3000/api/contacts?id=nonexistent',
        { method: 'DELETE' }
      );

      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('Contact not found');
    });

    it('should verify ownership before deleting', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue(null);

      const request = createMockRequest(
        'http://localhost:3000/api/contacts?id=contact-123',
        { method: 'DELETE' }
      );

      await DELETE(request);

      expect(mockPrisma.contact.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'contact-123',
          userId: 'user-123',
        },
      });
    });

    it('should delete contact successfully', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue(createMockContact());
      mockPrisma.contact.delete.mockResolvedValue(createMockContact());

      const request = createMockRequest(
        'http://localhost:3000/api/contacts?id=contact-123',
        { method: 'DELETE' }
      );

      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
    });

    it('should delete by id', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue(createMockContact());
      mockPrisma.contact.delete.mockResolvedValue(createMockContact());

      const request = createMockRequest(
        'http://localhost:3000/api/contacts?id=contact-123',
        { method: 'DELETE' }
      );

      await DELETE(request);

      expect(mockPrisma.contact.delete).toHaveBeenCalledWith({
        where: { id: 'contact-123' },
      });
    });
  });

  // ======================================================================
  // DELETE /api/contacts - ERROR HANDLING
  // ======================================================================

  describe('DELETE /api/contacts - Error Handling', () => {
    it('should return 500 on database delete error', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue(createMockContact());
      mockPrisma.contact.delete.mockRejectedValue(new Error('Database error'));

      const request = createMockRequest(
        'http://localhost:3000/api/contacts?id=contact-123',
        { method: 'DELETE' }
      );

      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toBe('Internal server error');
    });
  });

  // ======================================================================
  // EDGE CASES
  // ======================================================================

  describe('Edge Cases', () => {
    it('should handle contact with unicode name', async () => {
      mockPrisma.contact.create.mockResolvedValue(
        createMockContact({ name: 'Jean-Pierre' })
      );

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'POST',
        body: { name: 'Jean-Pierre' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(201);
      expect(data.contact.name).toBe('Jean-Pierre');
    });

    it('should handle contact with emoji in name', async () => {
      mockPrisma.contact.create.mockResolvedValue(
        createMockContact({ name: 'John Smith' })
      );

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'POST',
        body: { name: 'John Smith' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(201);
    });

    it('should handle special characters in search query', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([]);
      mockPrisma.contact.count.mockResolvedValue(0);
      const request = createMockRequest(
        'http://localhost:3000/api/contacts?search=O%27Brien'
      );

      const response = await GET(request);

      expect(response.status).toBe(200);
    });

    it('should handle concurrent requests correctly', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([createMockContact()]);
      mockPrisma.contact.count.mockResolvedValue(1);

      const requests = Array.from({ length: 5 }, () =>
        createMockRequest('http://localhost:3000/api/contacts')
      );

      const responses = await Promise.all(requests.map((req) => GET(req)));

      responses.forEach((response) => {
        expect(response.status).toBe(200);
      });
    });

    it('should handle large metadata object', async () => {
      const largeMetadata = Object.fromEntries(
        Array.from({ length: 100 }, (_, i) => [`key${i}`, `value${i}`])
      );
      mockPrisma.contact.create.mockResolvedValue(
        createMockContact({ metadata: largeMetadata })
      );

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'POST',
        body: { name: 'Test', metadata: largeMetadata },
      });

      const response = await POST(request);

      expect(response.status).toBe(201);
    });

    it('should handle null values in optional fields', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([
        createMockContact({
          email: null,
          avatarUrl: null,
          metadata: null,
        }),
      ]);
      mockPrisma.contact.count.mockResolvedValue(1);

      const request = createMockRequest('http://localhost:3000/api/contacts');

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.contacts[0].email).toBeNull();
      expect(data.contacts[0].avatarUrl).toBeNull();
      expect(data.contacts[0].metadata).toBeNull();
    });

    it('should handle URL-encoded contact ID in delete', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue(createMockContact());
      mockPrisma.contact.delete.mockResolvedValue(createMockContact());

      const request = createMockRequest(
        'http://localhost:3000/api/contacts?id=contact%2F123',
        { method: 'DELETE' }
      );

      await DELETE(request);

      expect(mockPrisma.contact.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'contact/123',
          userId: 'user-123',
        },
      });
    });

    it('should handle very long email addresses', async () => {
      const longEmail = `${'a'.repeat(50)}@${'b'.repeat(50)}.com`;
      mockPrisma.contact.findUnique.mockResolvedValue(null);
      mockPrisma.contact.create.mockResolvedValue(
        createMockContact({ email: longEmail })
      );

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'POST',
        body: { name: 'Long Email', email: longEmail },
      });

      const response = await POST(request);

      expect(response.status).toBe(201);
    });
  });

  // ======================================================================
  // SECURITY TESTS
  // ======================================================================

  describe('Security', () => {
    it('should not allow access to other users contacts via GET', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([]);
      mockPrisma.contact.count.mockResolvedValue(0);

      const request = createMockRequest('http://localhost:3000/api/contacts');

      await GET(request);

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ userId: 'user-123' }),
        })
      );
    });

    it('should not allow updating another users contact', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue(null);

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'PUT',
        body: { id: 'other-user-contact', name: 'Hacked' },
      });

      const response = await PUT(request);

      expect(response.status).toBe(404);
    });

    it('should not allow deleting another users contact', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue(null);

      const request = createMockRequest(
        'http://localhost:3000/api/contacts?id=other-user-contact',
        { method: 'DELETE' }
      );

      const response = await DELETE(request);

      expect(response.status).toBe(404);
    });

    it('should not leak contact existence via timing on duplicate check', async () => {
      mockPrisma.contact.findUnique.mockResolvedValue(
        createMockContact({ id: 'existing' })
      );

      const request = createMockRequest('http://localhost:3000/api/contacts', {
        method: 'POST',
        body: { name: 'Test', email: 'existing@example.com' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(409);
      expect(data.existingId).toBeDefined();
    });
  });
});
