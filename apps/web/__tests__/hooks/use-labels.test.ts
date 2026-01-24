import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import {
  useLabels,
  type Label,
  type ConversationLabel,
  type CreateLabelInput,
  type UpdateLabelInput,
} from '@/hooks/use-labels';
import { HOOK_ERROR_CODES } from '@/hooks/error-codes';
import { DEFAULT_LABEL_COLORS } from '@/lib/labels/types';

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Mock console.error to suppress expected errors
vi.spyOn(console, 'error').mockImplementation(() => {});

// ========================================================================
// TEST DATA FACTORIES
// ========================================================================

/**
 * Helper to create a mock label
 */
function createMockLabel(overrides: Partial<Label> = {}): Label {
  return {
    id: 'label-123',
    name: 'Work',
    color: '#3b82f6',
    icon: null,
    userId: 'user-123',
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    ...overrides,
  };
}

/**
 * Helper to create a mock conversation label association
 */
function createMockConversationLabel(
  overrides: Partial<ConversationLabel> = {}
): ConversationLabel {
  return {
    conversationId: 'conv-123',
    labelId: 'label-123',
    createdAt: '2024-01-01T00:00:00.000Z',
    ...overrides,
  };
}

/**
 * Helper to create labels API response
 */
function createLabelsApiResponse(labels: Label[] = [createMockLabel()]) {
  return { labels };
}

// ========================================================================
// TEST SUITES
// ========================================================================

describe('useLabels', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ======================================================================
  // INITIAL STATE
  // ======================================================================

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createLabelsApiResponse()),
      });

      const { result } = renderHook(() => useLabels({ autoFetch: false }));

      expect(result.current.labels).toEqual([]);
      expect(result.current.conversationLabels).toEqual([]);
      expect(result.current.isLoading).toBe(true);
      expect(result.current.error).toBeNull();
      expect(result.current.isSaving).toBe(false);
      expect(result.current.defaultColors).toEqual(DEFAULT_LABEL_COLORS);
    });

    it('should not fetch labels when autoFetch is false', async () => {
      const { result } = renderHook(() => useLabels({ autoFetch: false }));

      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
      });

      expect(mockFetch).not.toHaveBeenCalled();
      expect(result.current.isLoading).toBe(true);
    });

    it('should expose default label colors from types', () => {
      const { result } = renderHook(() => useLabels({ autoFetch: false }));

      expect(result.current.defaultColors).toContain('#ef4444'); // red
      expect(result.current.defaultColors).toContain('#3b82f6'); // blue
      expect(result.current.defaultColors.length).toBe(16);
    });
  });

  // ======================================================================
  // FETCHING LABELS LIST
  // ======================================================================

  describe('Fetching Labels List', () => {
    it('should fetch labels on mount when autoFetch is true (default)', async () => {
      const mockLabels = [
        createMockLabel({ id: '1', name: 'Important' }),
        createMockLabel({ id: '2', name: 'Work' }),
      ];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createLabelsApiResponse(mockLabels)),
      });

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(mockFetch).toHaveBeenCalledWith('/api/labels');
      expect(result.current.labels).toHaveLength(2);
      expect(result.current.labels[0].name).toBe('Important');
      expect(result.current.labels[1].name).toBe('Work');
    });

    it('should return empty list for user with no labels', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels: [] }),
      });

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.labels).toEqual([]);
    });

    it('should handle API error response', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: 'Unauthorized' }),
      });

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBe('Unauthorized');
      expect(result.current.labels).toEqual([]);
    });

    it('should use default error message when API returns no error', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({}),
      });

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBe(HOOK_ERROR_CODES.LABELS.FETCH_FAILED);
    });

    it('should handle network error', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBe('Network error');
    });

    it('should handle non-Error thrown values', async () => {
      mockFetch.mockRejectedValueOnce('Unknown error');

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBe(HOOK_ERROR_CODES.LABELS.FETCH_FAILED);
    });

    it('should handle empty response gracefully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      });

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.labels).toEqual([]);
    });
  });

  // ======================================================================
  // CREATING LABELS
  // ======================================================================

  describe('Creating Labels', () => {
    beforeEach(async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createLabelsApiResponse([])),
      });
    });

    it('should create a label successfully', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const newLabel = createMockLabel({
        id: 'new-label-id',
        name: 'Project X',
        color: '#ef4444',
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ label: newLabel }),
      });

      const input: CreateLabelInput = {
        name: 'Project X',
        color: '#ef4444',
      };

      let createdLabel: Label;
      await act(async () => {
        createdLabel = await result.current.createLabel(input);
      });

      expect(createdLabel!.name).toBe('Project X');
      expect(createdLabel!.color).toBe('#ef4444');
      expect(mockFetch).toHaveBeenCalledWith('/api/labels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
    });

    it('should create label with optional icon', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const labelWithIcon = createMockLabel({
        name: 'Starred',
        icon: 'star',
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ label: labelWithIcon }),
      });

      await act(async () => {
        const created = await result.current.createLabel({
          name: 'Starred',
          color: '#f59e0b',
          icon: 'star',
        });
        expect(created.icon).toBe('star');
      });
    });

    it('should add created label to local state immediately', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.labels).toHaveLength(0);

      const newLabel = createMockLabel({ id: 'new-1', name: 'Alpha' });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ label: newLabel }),
      });

      await act(async () => {
        await result.current.createLabel({ name: 'Alpha', color: '#3b82f6' });
      });

      expect(result.current.labels).toHaveLength(1);
      expect(result.current.labels[0].name).toBe('Alpha');
    });

    it('should sort labels alphabetically after creation', async () => {
      mockFetch.mockReset();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve(
            createLabelsApiResponse([createMockLabel({ id: '1', name: 'Zebra' })])
          ),
      });

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const newLabel = createMockLabel({ id: '2', name: 'Apple' });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ label: newLabel }),
      });

      await act(async () => {
        await result.current.createLabel({ name: 'Apple', color: '#3b82f6' });
      });

      expect(result.current.labels[0].name).toBe('Apple');
      expect(result.current.labels[1].name).toBe('Zebra');
    });

    it('should return 409 for duplicate label name', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve({ error: 'Label already exists' }),
      });

      let thrownError: Error | undefined;
      await act(async () => {
        try {
          await result.current.createLabel({ name: 'Work', color: '#3b82f6' });
        } catch (err) {
          thrownError = err as Error;
        }
      });

      expect(thrownError?.message).toBe(HOOK_ERROR_CODES.LABELS.NAME_EXISTS);
      expect(result.current.error).toBe(HOOK_ERROR_CODES.LABELS.NAME_EXISTS);
    });

    it('should handle create error with API error message', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve({ error: 'Invalid color format' }),
      });

      let thrownError: Error | undefined;
      await act(async () => {
        try {
          await result.current.createLabel({ name: 'Test', color: 'invalid' });
        } catch (err) {
          thrownError = err as Error;
        }
      });

      expect(thrownError?.message).toBe('Invalid color format');
      expect(result.current.error).toBe('Invalid color format');
      expect(result.current.isSaving).toBe(false);
    });

    it('should use default error message on create failure', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: () => Promise.resolve({}),
      });

      await expect(
        act(async () => {
          await result.current.createLabel({ name: 'Test', color: '#3b82f6' });
        })
      ).rejects.toThrow(HOOK_ERROR_CODES.LABELS.CREATE_FAILED);
    });

    it('should handle network error on create', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      await expect(
        act(async () => {
          await result.current.createLabel({ name: 'Test', color: '#3b82f6' });
        })
      ).rejects.toThrow('Network error');

      expect(result.current.isSaving).toBe(false);
    });
  });

  // ======================================================================
  // UPDATING LABELS
  // ======================================================================

  describe('Updating Labels', () => {
    beforeEach(async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve(
            createLabelsApiResponse([createMockLabel({ id: 'label-1' })])
          ),
      });
    });

    it('should update label name successfully', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const updatedLabel = createMockLabel({
        id: 'label-1',
        name: 'New Name',
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ label: updatedLabel }),
      });

      let updated: Label;
      await act(async () => {
        updated = await result.current.updateLabel('label-1', { name: 'New Name' });
      });

      expect(updated!.name).toBe('New Name');
      expect(mockFetch).toHaveBeenCalledWith('/api/labels/label-1', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'New Name' }),
      });
    });

    it('should update label color successfully', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const updatedLabel = createMockLabel({
        id: 'label-1',
        color: '#ef4444',
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ label: updatedLabel }),
      });

      await act(async () => {
        const updated = await result.current.updateLabel('label-1', { color: '#ef4444' });
        expect(updated.color).toBe('#ef4444');
      });
    });

    it('should update label icon successfully', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const updatedLabel = createMockLabel({
        id: 'label-1',
        icon: 'star',
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ label: updatedLabel }),
      });

      await act(async () => {
        const updated = await result.current.updateLabel('label-1', { icon: 'star' });
        expect(updated.icon).toBe('star');
      });
    });

    it('should allow setting icon to null', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const updatedLabel = createMockLabel({
        id: 'label-1',
        icon: null,
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ label: updatedLabel }),
      });

      await act(async () => {
        const updated = await result.current.updateLabel('label-1', { icon: null });
        expect(updated.icon).toBeNull();
      });
    });

    it('should update local state immediately after update', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.labels[0].name).toBe('Work');

      const updatedLabel = createMockLabel({
        id: 'label-1',
        name: 'Updated Work',
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ label: updatedLabel }),
      });

      await act(async () => {
        await result.current.updateLabel('label-1', { name: 'Updated Work' });
      });

      expect(result.current.labels[0].name).toBe('Updated Work');
    });

    it('should return 404 for non-existent label', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve({ error: 'Label not found' }),
      });

      await expect(
        act(async () => {
          await result.current.updateLabel('nonexistent', { name: 'New' });
        })
      ).rejects.toThrow(HOOK_ERROR_CODES.LABELS.NOT_FOUND);
    });

    it('should return 409 when updating to duplicate name', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve({ error: 'Name already exists' }),
      });

      await expect(
        act(async () => {
          await result.current.updateLabel('label-1', { name: 'Existing Name' });
        })
      ).rejects.toThrow(HOOK_ERROR_CODES.LABELS.NAME_EXISTS);
    });
  });

  // ======================================================================
  // DELETING LABELS
  // ======================================================================

  describe('Deleting Labels', () => {
    beforeEach(async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve(
            createLabelsApiResponse([
              createMockLabel({ id: 'label-1', name: 'Work' }),
              createMockLabel({ id: 'label-2', name: 'Personal' }),
            ])
          ),
      });
    });

    it('should delete a label successfully', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.labels).toHaveLength(2);

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

      let deleted: boolean;
      await act(async () => {
        deleted = await result.current.deleteLabel('label-1');
      });

      expect(deleted!).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith('/api/labels/label-1', {
        method: 'DELETE',
      });
    });

    it('should remove label from local state immediately', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.labels).toHaveLength(2);

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

      await act(async () => {
        await result.current.deleteLabel('label-1');
      });

      expect(result.current.labels).toHaveLength(1);
      expect(result.current.labels[0].id).toBe('label-2');
    });

    it('should return 404 for non-existent label', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve({ error: 'Label not found' }),
      });

      await expect(
        act(async () => {
          await result.current.deleteLabel('nonexistent');
        })
      ).rejects.toThrow(HOOK_ERROR_CODES.LABELS.NOT_FOUND);

      // Labels should not be modified on error
      expect(result.current.labels).toHaveLength(2);
    });

    it('should handle delete error', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: () => Promise.resolve({ error: 'Internal server error' }),
      });

      await expect(
        act(async () => {
          await result.current.deleteLabel('label-1');
        })
      ).rejects.toThrow('Internal server error');

      expect(result.current.labels).toHaveLength(2);
    });
  });

  // ======================================================================
  // GET LABEL BY ID
  // ======================================================================

  describe('Get Label By ID', () => {
    beforeEach(async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createLabelsApiResponse()),
      });
    });

    it('should get label by id with stats', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const labelWithStats = createMockLabel({
        id: 'label-1',
        conversationCount: 5,
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ label: labelWithStats }),
      });

      let found: Label | null;
      await act(async () => {
        found = await result.current.getLabelById('label-1');
      });

      expect(found).not.toBeNull();
      expect(found!.conversationCount).toBe(5);
    });

    it('should return null for non-existent label', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve({ error: 'Not found' }),
      });

      let found: Label | null = null;
      await act(async () => {
        found = await result.current.getLabelById('nonexistent');
      });

      expect(found).toBeNull();
    });

    it('should return null on network error', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      let found: Label | null = null;
      await act(async () => {
        found = await result.current.getLabelById('label-1');
      });

      expect(found).toBeNull();
    });
  });

  // ======================================================================
  // CONVERSATION LABELS - FETCHING
  // ======================================================================

  describe('Conversation Labels - Fetching', () => {
    it('should fetch conversation labels when conversationId is provided', async () => {
      const labels = [createMockLabel({ id: 'label-1', name: 'Work' })];
      const conversationLabels = [createMockLabel({ id: 'label-1', name: 'Work' })];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels: conversationLabels }),
      });

      const { result } = renderHook(() => useLabels({ conversationId: 'conv-123' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.conversationLabels).toHaveLength(1);
      expect(mockFetch).toHaveBeenCalledWith('/api/conversations/conv-123/labels');
    });

    it('should fetch conversation labels manually', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels: [] }),
      });

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const conversationLabels = [createMockLabel()];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels: conversationLabels }),
      });

      let fetched: Label[];
      await act(async () => {
        fetched = await result.current.fetchConversationLabels('conv-456');
      });

      expect(fetched!).toHaveLength(1);
      expect(result.current.conversationLabels).toHaveLength(1);
    });

    it('should handle conversation labels fetch error', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels: [] }),
      });

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: 'Conversation not found' }),
      });

      let fetched: Label[];
      await act(async () => {
        fetched = await result.current.fetchConversationLabels('nonexistent');
      });

      expect(fetched!).toEqual([]);
      expect(result.current.error).toBe('Conversation not found');
    });
  });

  // ======================================================================
  // CONVERSATION LABELS - ADDING
  // ======================================================================

  describe('Conversation Labels - Adding', () => {
    beforeEach(async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve(
            createLabelsApiResponse([createMockLabel({ id: 'label-1', name: 'Work' })])
          ),
      });
    });

    it('should add label to conversation successfully', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const conversationLabel = createMockConversationLabel();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ conversationLabel }),
      });

      let added: ConversationLabel;
      await act(async () => {
        added = await result.current.addLabelToConversation('conv-123', 'label-1');
      });

      expect(added!).toBeDefined();
      expect(added!.labelId).toBe('label-123');
      expect(mockFetch).toHaveBeenCalledWith('/api/conversations/conv-123/labels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ labelId: 'label-1' }),
      });
    });

    it('should return 404 when label not found', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve({ error: 'Label not found' }),
      });

      await expect(
        act(async () => {
          await result.current.addLabelToConversation('conv-123', 'nonexistent');
        })
      ).rejects.toThrow('Label not found');
    });

    it('should return 404 when conversation not found', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve({ error: 'Conversation not found' }),
      });

      await expect(
        act(async () => {
          await result.current.addLabelToConversation('nonexistent', 'label-1');
        })
      ).rejects.toThrow('Conversation not found');
    });
  });

  // ======================================================================
  // CONVERSATION LABELS - REMOVING
  // ======================================================================

  describe('Conversation Labels - Removing', () => {
    beforeEach(async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createLabelsApiResponse()),
      });
    });

    it('should remove label from conversation successfully', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

      let removed: boolean;
      await act(async () => {
        removed = await result.current.removeLabelFromConversation('conv-123', 'label-1');
      });

      expect(removed!).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        '/api/conversations/conv-123/labels?labelId=label-1',
        { method: 'DELETE' }
      );
    });

    it('should return 404 when label not found', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve({ error: 'Label not found' }),
      });

      await expect(
        act(async () => {
          await result.current.removeLabelFromConversation('conv-123', 'nonexistent');
        })
      ).rejects.toThrow('Label not found');
    });
  });

  // ======================================================================
  // CONVERSATION LABELS - BULK SET
  // ======================================================================

  describe('Conversation Labels - Bulk Set', () => {
    beforeEach(async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve(
            createLabelsApiResponse([
              createMockLabel({ id: 'label-1' }),
              createMockLabel({ id: 'label-2' }),
            ])
          ),
      });
    });

    it('should set all labels for conversation successfully', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const returnedLabels = [createMockLabel({ id: 'label-1' })];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels: returnedLabels }),
      });

      let updated: Label[];
      await act(async () => {
        updated = await result.current.setConversationLabels('conv-123', ['label-1']);
      });

      expect(updated!).toHaveLength(1);
      expect(result.current.conversationLabels).toHaveLength(1);
      expect(mockFetch).toHaveBeenCalledWith('/api/conversations/conv-123/labels', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ labelIds: ['label-1'] }),
      });
    });

    it('should clear all labels when empty array provided', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels: [] }),
      });

      let updated: Label[];
      await act(async () => {
        updated = await result.current.setConversationLabels('conv-123', []);
      });

      expect(updated!).toEqual([]);
      expect(result.current.conversationLabels).toEqual([]);
    });

    it('should return 404 for non-existent conversation', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve({ error: 'Conversation not found' }),
      });

      await expect(
        act(async () => {
          await result.current.setConversationLabels('nonexistent', ['label-1']);
        })
      ).rejects.toThrow(HOOK_ERROR_CODES.LABELS.CONVERSATION_NOT_FOUND);
    });

    it('should return error for invalid label IDs', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve({ error: 'Invalid label IDs: invalid-1, invalid-2' }),
      });

      await expect(
        act(async () => {
          await result.current.setConversationLabels('conv-123', ['invalid-1', 'invalid-2']);
        })
      ).rejects.toThrow(HOOK_ERROR_CODES.LABELS.INVALID_LABEL_IDS);
    });
  });

  // ======================================================================
  // TOGGLE LABEL ON CONVERSATION (OPTIMISTIC UPDATE)
  // ======================================================================

  describe('Toggle Label On Conversation', () => {
    it('should toggle label off with optimistic update', async () => {
      const labels = [createMockLabel({ id: 'label-1', name: 'Work' })];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels }),
      });

      const { result } = renderHook(() => useLabels({ conversationId: 'conv-123' }));

      await waitFor(() => {
        expect(result.current.conversationLabels).toHaveLength(1);
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

      await act(async () => {
        await result.current.toggleLabelOnConversation('conv-123', 'label-1');
      });

      expect(result.current.conversationLabels).toHaveLength(0);
    });

    it('should toggle label on with optimistic update', async () => {
      const labels = [createMockLabel({ id: 'label-1', name: 'Work' })];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels: [] }),
      });

      const { result } = renderHook(() => useLabels({ conversationId: 'conv-123' }));

      await waitFor(() => {
        expect(result.current.labels).toHaveLength(1);
        expect(result.current.conversationLabels).toHaveLength(0);
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ conversationLabel: createMockConversationLabel() }),
      });

      await act(async () => {
        await result.current.toggleLabelOnConversation('conv-123', 'label-1');
      });

      expect(result.current.conversationLabels).toHaveLength(1);
    });

    it('should revert optimistic update on error', async () => {
      const labels = [createMockLabel({ id: 'label-1', name: 'Work' })];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels }),
      });

      const { result } = renderHook(() => useLabels({ conversationId: 'conv-123' }));

      await waitFor(() => {
        expect(result.current.conversationLabels).toHaveLength(1);
      });

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: () => Promise.resolve({ error: 'Server error' }),
      });

      await expect(
        act(async () => {
          await result.current.toggleLabelOnConversation('conv-123', 'label-1');
        })
      ).rejects.toThrow();

      // Should revert back
      expect(result.current.conversationLabels).toHaveLength(1);
    });
  });

  // ======================================================================
  // LABEL COLOR VALIDATION
  // ======================================================================

  describe('Label Color Validation', () => {
    beforeEach(async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createLabelsApiResponse()),
      });
    });

    it('should validate correct hex colors', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.isValidLabelColor('#ff0000')).toBe(true);
      expect(result.current.isValidLabelColor('#AABBCC')).toBe(true);
      expect(result.current.isValidLabelColor('#123456')).toBe(true);
    });

    it('should reject invalid hex colors', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.isValidLabelColor('ff0000')).toBe(false); // missing #
      expect(result.current.isValidLabelColor('#fff')).toBe(false); // too short
      expect(result.current.isValidLabelColor('#gggggg')).toBe(false); // invalid chars
      expect(result.current.isValidLabelColor('red')).toBe(false); // named color
      expect(result.current.isValidLabelColor('rgb(255,0,0)')).toBe(false); // rgb format
      expect(result.current.isValidLabelColor('#ff0000ff')).toBe(false); // 8 chars (alpha)
    });
  });

  // ======================================================================
  // SYSTEM LABELS
  // ======================================================================

  describe('System Labels', () => {
    beforeEach(async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createLabelsApiResponse()),
      });
    });

    it('should identify system labels', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.isSystemLabel(createMockLabel({ name: 'Important' }))).toBe(true);
      expect(result.current.isSystemLabel(createMockLabel({ name: 'Starred' }))).toBe(true);
      expect(result.current.isSystemLabel(createMockLabel({ name: 'Follow Up' }))).toBe(true);
      expect(result.current.isSystemLabel(createMockLabel({ name: 'Urgent' }))).toBe(true);
    });

    it('should not identify custom labels as system labels', async () => {
      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.isSystemLabel(createMockLabel({ name: 'Work' }))).toBe(false);
      expect(result.current.isSystemLabel(createMockLabel({ name: 'Personal' }))).toBe(false);
      expect(result.current.isSystemLabel(createMockLabel({ name: 'Project X' }))).toBe(false);
    });
  });

  // ======================================================================
  // LOADING STATES
  // ======================================================================

  describe('Loading States', () => {
    it('should set isLoading to true during fetch', async () => {
      let resolveJson: () => void;
      const jsonPromise = new Promise<{ labels: Label[] }>((resolve) => {
        resolveJson = () => resolve({ labels: [] });
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => jsonPromise,
      });

      const { result } = renderHook(() => useLabels());

      expect(result.current.isLoading).toBe(true);

      await act(async () => {
        resolveJson!();
        await jsonPromise;
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });
    });

    it('should set isLoading to false after fetch error', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });
    });

    it('should set isSaving during mutations', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createLabelsApiResponse()),
      });

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      let resolveCreate: () => void;
      const createPromise = new Promise<{ label: Label }>((resolve) => {
        resolveCreate = () => resolve({ label: createMockLabel() });
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => createPromise,
      });

      let createResultPromise: Promise<Label>;
      act(() => {
        createResultPromise = result.current.createLabel({
          name: 'New Label',
          color: '#3b82f6',
        });
      });

      expect(result.current.isSaving).toBe(true);

      await act(async () => {
        resolveCreate!();
        await createResultPromise;
      });

      expect(result.current.isSaving).toBe(false);
    });
  });

  // ======================================================================
  // REFETCH
  // ======================================================================

  describe('Refetch', () => {
    it('should allow manual refetch', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve(createLabelsApiResponse([createMockLabel({ id: '1' })])),
      });

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.labels).toHaveLength(1);

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve(
            createLabelsApiResponse([
              createMockLabel({ id: '1' }),
              createMockLabel({ id: '2' }),
            ])
          ),
      });

      await act(async () => {
        await result.current.refetch();
      });

      expect(result.current.labels).toHaveLength(2);
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('should clear error on refetch', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: 'Error' }),
      });

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBe('Error');

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createLabelsApiResponse()),
      });

      await act(async () => {
        await result.current.refetch();
      });

      expect(result.current.error).toBeNull();
    });
  });

  // ======================================================================
  // EDGE CASES
  // ======================================================================

  describe('Edge Cases', () => {
    it('should handle label with maximum name length', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createLabelsApiResponse([])),
      });

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const maxLengthName = 'A'.repeat(50);
      const label = createMockLabel({ name: maxLengthName });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ label }),
      });

      await act(async () => {
        const created = await result.current.createLabel({
          name: maxLengthName,
          color: '#ff0000',
        });
        expect(created.name.length).toBe(50);
      });
    });

    it('should handle label with unicode characters in name', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createLabelsApiResponse([])),
      });

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const unicodeName = 'Work Tasks';
      const label = createMockLabel({ name: unicodeName });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ label }),
      });

      await act(async () => {
        const created = await result.current.createLabel({
          name: unicodeName,
          color: '#ff0000',
        });
        expect(created.name).toBe(unicodeName);
      });
    });

    it('should handle concurrent label creation', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createLabelsApiResponse([])),
      });

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const label1 = createMockLabel({ id: 'l1', name: 'Label 1' });
      const label2 = createMockLabel({ id: 'l2', name: 'Label 2' });

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ label: label1 }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ label: label2 }),
        });

      await act(async () => {
        await Promise.all([
          result.current.createLabel({ name: 'Label 1', color: '#ff0000' }),
          result.current.createLabel({ name: 'Label 2', color: '#00ff00' }),
        ]);
      });

      expect(result.current.labels).toHaveLength(2);
    });

    it('should preserve labels state when updating conversation labels', async () => {
      const labels = [
        createMockLabel({ id: 'label-1', name: 'Work' }),
        createMockLabel({ id: 'label-2', name: 'Personal' }),
      ];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels: [labels[0]] }),
      });

      const { result } = renderHook(() => useLabels({ conversationId: 'conv-123' }));

      await waitFor(() => {
        expect(result.current.labels).toHaveLength(2);
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels: labels }),
      });

      await act(async () => {
        await result.current.setConversationLabels('conv-123', ['label-1', 'label-2']);
      });

      // Main labels should still be intact
      expect(result.current.labels).toHaveLength(2);
    });

    it('should update conversation labels when label is deleted', async () => {
      const labels = [createMockLabel({ id: 'label-1', name: 'Work' })];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels }),
      });

      const { result } = renderHook(() => useLabels({ conversationId: 'conv-123' }));

      await waitFor(() => {
        expect(result.current.conversationLabels).toHaveLength(1);
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

      await act(async () => {
        await result.current.deleteLabel('label-1');
      });

      expect(result.current.labels).toHaveLength(0);
      expect(result.current.conversationLabels).toHaveLength(0);
    });

    it('should update conversation labels when label is updated', async () => {
      const labels = [createMockLabel({ id: 'label-1', name: 'Work' })];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels }),
      });

      const { result } = renderHook(() => useLabels({ conversationId: 'conv-123' }));

      await waitFor(() => {
        expect(result.current.conversationLabels).toHaveLength(1);
        expect(result.current.conversationLabels[0].name).toBe('Work');
      });

      const updatedLabel = createMockLabel({ id: 'label-1', name: 'Updated Work' });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ label: updatedLabel }),
      });

      await act(async () => {
        await result.current.updateLabel('label-1', { name: 'Updated Work' });
      });

      expect(result.current.labels[0].name).toBe('Updated Work');
      expect(result.current.conversationLabels[0].name).toBe('Updated Work');
    });

    it('should URL-encode conversation ID when fetching labels', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels: [] }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels: [] }),
      });

      const matrixId = 'matrix:!room:server';
      renderHook(() => useLabels({ conversationId: matrixId }));

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          `/api/conversations/${encodeURIComponent(matrixId)}/labels`
        );
      });
    });

    it('should URL-encode label ID when deleting', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ labels: [] }),
      });

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

      const labelId = 'label/with/slashes';
      await act(async () => {
        await result.current.deleteLabel(labelId);
      });

      expect(mockFetch).toHaveBeenCalledWith(
        `/api/labels/${encodeURIComponent(labelId)}`,
        { method: 'DELETE' }
      );
    });
  });

  // ======================================================================
  // ERROR HANDLING EDGE CASES
  // ======================================================================

  describe('Error Handling Edge Cases', () => {
    it('should clear error when mutation starts', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createLabelsApiResponse()),
      });

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      // Trigger an error first
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve({ error: 'Create error' }),
      });

      await act(async () => {
        try {
          await result.current.createLabel({ name: 'Test', color: '#3b82f6' });
        } catch {
          // Expected
        }
      });

      expect(result.current.error).toBe('Create error');

      // Start another mutation
      let resolveCreate: () => void;
      const createPromise = new Promise<{ label: Label }>((resolve) => {
        resolveCreate = () => resolve({ label: createMockLabel() });
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => createPromise,
      });

      let createResultPromise: Promise<Label>;
      act(() => {
        createResultPromise = result.current.createLabel({ name: 'Test2', color: '#3b82f6' });
      });

      // Error should be cleared when mutation starts
      expect(result.current.error).toBeNull();

      await act(async () => {
        resolveCreate!();
        await createResultPromise;
      });
    });

    it('should handle non-Error thrown values on create', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createLabelsApiResponse()),
      });

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockRejectedValueOnce('Unknown');

      let thrownError: unknown;
      await act(async () => {
        try {
          await result.current.createLabel({ name: 'New', color: '#3b82f6' });
        } catch (err) {
          thrownError = err;
        }
      });

      expect(thrownError).toBeDefined();
      expect(result.current.error).toBe(HOOK_ERROR_CODES.LABELS.CREATE_FAILED);
    });

    it('should handle non-Error thrown values on update', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve(createLabelsApiResponse([createMockLabel({ id: 'label-1' })])),
      });

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockRejectedValueOnce('Unknown');

      let thrownError: unknown;
      await act(async () => {
        try {
          await result.current.updateLabel('label-1', { name: 'New' });
        } catch (err) {
          thrownError = err;
        }
      });

      expect(thrownError).toBeDefined();
      expect(result.current.error).toBe(HOOK_ERROR_CODES.LABELS.UPDATE_FAILED);
    });

    it('should handle non-Error thrown values on delete', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve(createLabelsApiResponse([createMockLabel({ id: 'label-1' })])),
      });

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockRejectedValueOnce('Unknown');

      let thrownError: unknown;
      await act(async () => {
        try {
          await result.current.deleteLabel('label-1');
        } catch (err) {
          thrownError = err;
        }
      });

      expect(thrownError).toBeDefined();
      expect(result.current.error).toBe(HOOK_ERROR_CODES.LABELS.DELETE_FAILED);
    });
  });

  // ======================================================================
  // ALL DEFAULT COLORS VALIDATION
  // ======================================================================

  describe('Default Colors Validation', () => {
    it('should validate all default label colors as valid', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createLabelsApiResponse()),
      });

      const { result } = renderHook(() => useLabels());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      for (const color of DEFAULT_LABEL_COLORS) {
        expect(result.current.isValidLabelColor(color)).toBe(true);
      }
    });
  });
});
