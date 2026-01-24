import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { render, screen, fireEvent } from '@testing-library/react';
import type { ReactNode } from 'react';

// Mock next-auth/react before importing the component
const mockUseSession = vi.fn();
vi.mock('next-auth/react', () => ({
  useSession: () => mockUseSession(),
}));

// Mock fetch globally
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Import after mocks are set up
import { FocusModeProvider, useFocusMode } from '@/contexts/focus-mode-context';

// Test wrapper component
function TestWrapper({ children }: { children: ReactNode }) {
  return <FocusModeProvider>{children}</FocusModeProvider>;
}

// Test component that uses the hook
function TestConsumer() {
  const { isFocusMode, toggleFocusMode, setFocusMode, isSyncing } = useFocusMode();
  return (
    <div>
      <span data-testid="focus-mode">{String(isFocusMode)}</span>
      <span data-testid="syncing">{String(isSyncing)}</span>
      <button data-testid="toggle" onClick={toggleFocusMode}>Toggle</button>
      <button data-testid="set-true" onClick={() => setFocusMode(true)}>Enable</button>
      <button data-testid="set-false" onClick={() => setFocusMode(false)}>Disable</button>
    </div>
  );
}

describe('FocusModeContext', () => {
  const STORAGE_KEY = 'appmeee-focus-mode';

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    document.body.removeAttribute('data-focus-mode');

    // Default mock: unauthenticated
    mockUseSession.mockReturnValue({
      data: null,
      status: 'unauthenticated',
    });

    // Default fetch mock
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ focusModeEnabled: null }),
    });
  });

  afterEach(() => {
    document.body.removeAttribute('data-focus-mode');
    localStorage.clear();
  });

  describe('FocusModeProvider', () => {
    it('should render children', () => {
      render(
        <FocusModeProvider>
          <div data-testid="child">Test Child</div>
        </FocusModeProvider>
      );
      expect(screen.getByTestId('child')).toBeInTheDocument();
    });

    it('should provide default focus mode state as false', () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );
      expect(screen.getByTestId('focus-mode').textContent).toBe('false');
    });

    it('should render multiple children', () => {
      render(
        <FocusModeProvider>
          <div data-testid="child1">Child 1</div>
          <div data-testid="child2">Child 2</div>
        </FocusModeProvider>
      );
      expect(screen.getByTestId('child1')).toBeInTheDocument();
      expect(screen.getByTestId('child2')).toBeInTheDocument();
    });

    it('should allow nested providers', () => {
      render(
        <FocusModeProvider>
          <FocusModeProvider>
            <TestConsumer />
          </FocusModeProvider>
        </FocusModeProvider>
      );
      expect(screen.getByTestId('focus-mode')).toBeInTheDocument();
    });

    it('should provide isSyncing state', () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );
      expect(screen.getByTestId('syncing').textContent).toBe('false');
    });
  });

  describe('useFocusMode hook', () => {
    it('should throw error when used outside provider', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      expect(() => {
        renderHook(() => useFocusMode());
      }).toThrow('useFocusMode must be used within FocusModeProvider');

      consoleSpy.mockRestore();
    });

    it('should return context value with all properties', () => {
      const { result } = renderHook(() => useFocusMode(), {
        wrapper: TestWrapper,
      });

      expect(result.current).toHaveProperty('isFocusMode');
      expect(result.current).toHaveProperty('toggleFocusMode');
      expect(result.current).toHaveProperty('setFocusMode');
      expect(result.current).toHaveProperty('isSyncing');
    });

    it('should return isFocusMode as boolean', () => {
      const { result } = renderHook(() => useFocusMode(), {
        wrapper: TestWrapper,
      });

      expect(typeof result.current.isFocusMode).toBe('boolean');
    });

    it('should return toggleFocusMode as function', () => {
      const { result } = renderHook(() => useFocusMode(), {
        wrapper: TestWrapper,
      });

      expect(typeof result.current.toggleFocusMode).toBe('function');
    });

    it('should return setFocusMode as function', () => {
      const { result } = renderHook(() => useFocusMode(), {
        wrapper: TestWrapper,
      });

      expect(typeof result.current.setFocusMode).toBe('function');
    });

    it('should return isSyncing as boolean', () => {
      const { result } = renderHook(() => useFocusMode(), {
        wrapper: TestWrapper,
      });

      expect(typeof result.current.isSyncing).toBe('boolean');
    });
  });

  describe('toggleFocusMode', () => {
    it('should toggle from false to true', async () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      expect(screen.getByTestId('focus-mode').textContent).toBe('false');

      await act(async () => {
        fireEvent.click(screen.getByTestId('toggle'));
      });

      expect(screen.getByTestId('focus-mode').textContent).toBe('true');
    });

    it('should toggle from true to false', async () => {
      localStorage.setItem(STORAGE_KEY, 'true');

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('focus-mode').textContent).toBe('true');
      });

      await act(async () => {
        fireEvent.click(screen.getByTestId('toggle'));
      });

      expect(screen.getByTestId('focus-mode').textContent).toBe('false');
    });

    it('should toggle multiple times', async () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      // Toggle 1: false -> true
      await act(async () => {
        fireEvent.click(screen.getByTestId('toggle'));
      });
      expect(screen.getByTestId('focus-mode').textContent).toBe('true');

      // Toggle 2: true -> false
      await act(async () => {
        fireEvent.click(screen.getByTestId('toggle'));
      });
      expect(screen.getByTestId('focus-mode').textContent).toBe('false');

      // Toggle 3: false -> true
      await act(async () => {
        fireEvent.click(screen.getByTestId('toggle'));
      });
      expect(screen.getByTestId('focus-mode').textContent).toBe('true');
    });

    it('should persist to localStorage on toggle', async () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await act(async () => {
        fireEvent.click(screen.getByTestId('toggle'));
      });

      expect(localStorage.getItem(STORAGE_KEY)).toBe('true');
    });
  });

  describe('setFocusMode', () => {
    it('should set focus mode to true', async () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await act(async () => {
        fireEvent.click(screen.getByTestId('set-true'));
      });

      expect(screen.getByTestId('focus-mode').textContent).toBe('true');
    });

    it('should set focus mode to false', async () => {
      localStorage.setItem(STORAGE_KEY, 'true');

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('focus-mode').textContent).toBe('true');
      });

      await act(async () => {
        fireEvent.click(screen.getByTestId('set-false'));
      });

      expect(screen.getByTestId('focus-mode').textContent).toBe('false');
    });

    it('should persist to localStorage when setting true', async () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await act(async () => {
        fireEvent.click(screen.getByTestId('set-true'));
      });

      expect(localStorage.getItem(STORAGE_KEY)).toBe('true');
    });

    it('should persist to localStorage when setting false', async () => {
      localStorage.setItem(STORAGE_KEY, 'true');

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await act(async () => {
        fireEvent.click(screen.getByTestId('set-false'));
      });

      expect(localStorage.getItem(STORAGE_KEY)).toBe('false');
    });

    it('should be idempotent when setting same value', async () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      // Set to false (already false)
      await act(async () => {
        fireEvent.click(screen.getByTestId('set-false'));
      });

      expect(screen.getByTestId('focus-mode').textContent).toBe('false');

      // Set to true
      await act(async () => {
        fireEvent.click(screen.getByTestId('set-true'));
      });

      // Set to true again
      await act(async () => {
        fireEvent.click(screen.getByTestId('set-true'));
      });

      expect(screen.getByTestId('focus-mode').textContent).toBe('true');
    });
  });

  describe('localStorage persistence', () => {
    it('should load true from localStorage on mount', async () => {
      localStorage.setItem(STORAGE_KEY, 'true');

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('focus-mode').textContent).toBe('true');
      });
    });

    it('should load false from localStorage on mount', async () => {
      localStorage.setItem(STORAGE_KEY, 'false');

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('focus-mode').textContent).toBe('false');
      });
    });

    it('should default to false when no localStorage value', () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      expect(screen.getByTestId('focus-mode').textContent).toBe('false');
    });

    it('should handle invalid localStorage value gracefully', () => {
      localStorage.setItem(STORAGE_KEY, 'invalid');

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      // 'invalid' !== 'true', so should be false
      expect(screen.getByTestId('focus-mode').textContent).toBe('false');
    });

    it('should handle empty string localStorage value', () => {
      localStorage.setItem(STORAGE_KEY, '');

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      expect(screen.getByTestId('focus-mode').textContent).toBe('false');
    });

    it('should update localStorage correctly on state change', async () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();

      await act(async () => {
        fireEvent.click(screen.getByTestId('toggle'));
      });

      expect(localStorage.getItem(STORAGE_KEY)).toBe('true');

      await act(async () => {
        fireEvent.click(screen.getByTestId('toggle'));
      });

      expect(localStorage.getItem(STORAGE_KEY)).toBe('false');
    });
  });

  describe('data-focus-mode attribute', () => {
    it('should set data-focus-mode attribute on body when enabled', async () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await act(async () => {
        fireEvent.click(screen.getByTestId('set-true'));
      });

      expect(document.body.getAttribute('data-focus-mode')).toBe('true');
    });

    it('should remove data-focus-mode attribute when disabled', async () => {
      localStorage.setItem(STORAGE_KEY, 'true');

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await waitFor(() => {
        expect(document.body.getAttribute('data-focus-mode')).toBe('true');
      });

      await act(async () => {
        fireEvent.click(screen.getByTestId('set-false'));
      });

      expect(document.body.getAttribute('data-focus-mode')).toBeNull();
    });

    it('should not have data-focus-mode attribute by default', () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      expect(document.body.getAttribute('data-focus-mode')).toBeNull();
    });

    it('should clean up data-focus-mode attribute on unmount', async () => {
      const { unmount } = render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await act(async () => {
        fireEvent.click(screen.getByTestId('set-true'));
      });

      expect(document.body.getAttribute('data-focus-mode')).toBe('true');

      unmount();

      expect(document.body.getAttribute('data-focus-mode')).toBeNull();
    });

    it('should update attribute when toggling', async () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      // Toggle on
      await act(async () => {
        fireEvent.click(screen.getByTestId('toggle'));
      });
      expect(document.body.getAttribute('data-focus-mode')).toBe('true');

      // Toggle off
      await act(async () => {
        fireEvent.click(screen.getByTestId('toggle'));
      });
      expect(document.body.getAttribute('data-focus-mode')).toBeNull();
    });
  });

  describe('keyboard shortcut', () => {
    it('should toggle on Cmd+Shift+F (Mac)', async () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      expect(screen.getByTestId('focus-mode').textContent).toBe('false');

      await act(async () => {
        const event = new KeyboardEvent('keydown', {
          key: 'f',
          metaKey: true,
          shiftKey: true,
          bubbles: true,
        });
        window.dispatchEvent(event);
      });

      expect(screen.getByTestId('focus-mode').textContent).toBe('true');
    });

    it('should toggle on Ctrl+Shift+F (Windows/Linux)', async () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      expect(screen.getByTestId('focus-mode').textContent).toBe('false');

      await act(async () => {
        const event = new KeyboardEvent('keydown', {
          key: 'f',
          ctrlKey: true,
          shiftKey: true,
          bubbles: true,
        });
        window.dispatchEvent(event);
      });

      expect(screen.getByTestId('focus-mode').textContent).toBe('true');
    });

    it('should toggle with uppercase F key', async () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await act(async () => {
        const event = new KeyboardEvent('keydown', {
          key: 'F',
          metaKey: true,
          shiftKey: true,
          bubbles: true,
        });
        window.dispatchEvent(event);
      });

      expect(screen.getByTestId('focus-mode').textContent).toBe('true');
    });

    it('should not toggle with just Cmd+F (no Shift)', async () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await act(async () => {
        const event = new KeyboardEvent('keydown', {
          key: 'f',
          metaKey: true,
          shiftKey: false,
          bubbles: true,
        });
        window.dispatchEvent(event);
      });

      expect(screen.getByTestId('focus-mode').textContent).toBe('false');
    });

    it('should not toggle with just Shift+F (no Cmd/Ctrl)', async () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await act(async () => {
        const event = new KeyboardEvent('keydown', {
          key: 'f',
          metaKey: false,
          ctrlKey: false,
          shiftKey: true,
          bubbles: true,
        });
        window.dispatchEvent(event);
      });

      expect(screen.getByTestId('focus-mode').textContent).toBe('false');
    });

    it('should not toggle with different key', async () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await act(async () => {
        const event = new KeyboardEvent('keydown', {
          key: 'g',
          metaKey: true,
          shiftKey: true,
          bubbles: true,
        });
        window.dispatchEvent(event);
      });

      expect(screen.getByTestId('focus-mode').textContent).toBe('false');
    });

    it('should persist to localStorage on keyboard toggle', async () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await act(async () => {
        const event = new KeyboardEvent('keydown', {
          key: 'f',
          metaKey: true,
          shiftKey: true,
          bubbles: true,
        });
        window.dispatchEvent(event);
      });

      expect(localStorage.getItem(STORAGE_KEY)).toBe('true');
    });

    it('should remove event listener on unmount', () => {
      const removeEventListenerSpy = vi.spyOn(window, 'removeEventListener');

      const { unmount } = render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      unmount();

      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        'keydown',
        expect.any(Function),
        { capture: true }
      );

      removeEventListenerSpy.mockRestore();
    });
  });

  describe('API synchronization (authenticated)', () => {
    beforeEach(() => {
      mockUseSession.mockReturnValue({
        data: { user: { id: 'test-user', email: 'test@example.com' } },
        status: 'authenticated',
      });
    });

    it('should fetch preferences on mount when authenticated', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ focusModeEnabled: true }),
      });

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith('/api/user/preferences');
      });
    });

    it('should update state from API response', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ focusModeEnabled: true }),
      });

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('focus-mode').textContent).toBe('true');
      });
    });

    it('should update localStorage from API response', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ focusModeEnabled: true }),
      });

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await waitFor(() => {
        expect(localStorage.getItem(STORAGE_KEY)).toBe('true');
      });
    });

    it('should sync to API when toggling focus mode', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ focusModeEnabled: null }),
      });

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await act(async () => {
        fireEvent.click(screen.getByTestId('toggle'));
      });

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith('/api/user/preferences', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ focusModeEnabled: true }),
        });
      });
    });

    it('should sync to API when setting focus mode', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ focusModeEnabled: null }),
      });

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await act(async () => {
        fireEvent.click(screen.getByTestId('set-true'));
      });

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith('/api/user/preferences', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ focusModeEnabled: true }),
        });
      });
    });

    it('should sync to API on keyboard shortcut', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ focusModeEnabled: null }),
      });

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await act(async () => {
        const event = new KeyboardEvent('keydown', {
          key: 'f',
          metaKey: true,
          shiftKey: true,
          bubbles: true,
        });
        window.dispatchEvent(event);
      });

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith('/api/user/preferences', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ focusModeEnabled: true }),
        });
      });
    });

    it('should show syncing state during API fetch', async () => {
      let resolveFetch: ((value: unknown) => void) | undefined;
      const fetchPromise = new Promise((resolve) => {
        resolveFetch = resolve;
      });

      mockFetch.mockReturnValue(fetchPromise);

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('syncing').textContent).toBe('true');
      });

      await act(async () => {
        resolveFetch?.({
          ok: true,
          json: () => Promise.resolve({ focusModeEnabled: false }),
        });
      });

      await waitFor(() => {
        expect(screen.getByTestId('syncing').textContent).toBe('false');
      });
    });

    it('should handle API fetch error gracefully', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      mockFetch.mockResolvedValue({
        ok: false,
        status: 500,
      });

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      // Should not crash and should keep default state
      await waitFor(() => {
        expect(screen.getByTestId('focus-mode').textContent).toBe('false');
      });

      consoleSpy.mockRestore();
    });

    it('should handle API network error gracefully', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      mockFetch.mockRejectedValue(new Error('Network error'));

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      // Should not crash
      await waitFor(() => {
        expect(screen.getByTestId('focus-mode').textContent).toBe('false');
      });

      consoleSpy.mockRestore();
    });

    it('should handle null focusModeEnabled from API', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ focusModeEnabled: null }),
      });

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      // Should keep localStorage/default value
      await waitFor(() => {
        expect(screen.getByTestId('focus-mode').textContent).toBe('false');
      });
    });

    it('should handle undefined focusModeEnabled from API', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({}),
      });

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('focus-mode').textContent).toBe('false');
      });
    });

    it('should prefer API value over localStorage', async () => {
      localStorage.setItem(STORAGE_KEY, 'false');

      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ focusModeEnabled: true }),
      });

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('focus-mode').textContent).toBe('true');
      });
    });

    it('should only fetch from API once per mount', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ focusModeEnabled: true }),
      });

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('focus-mode').textContent).toBe('true');
      });

      // Toggle should not re-fetch preferences (only PATCH)
      await act(async () => {
        fireEvent.click(screen.getByTestId('toggle'));
      });

      // Should have 1 GET and 1 PATCH
      const getCalls = mockFetch.mock.calls.filter(
        (call) => !call[1] || call[1].method !== 'PATCH'
      );
      expect(getCalls).toHaveLength(1);
    });
  });

  describe('API synchronization (unauthenticated)', () => {
    it('should not fetch preferences when unauthenticated', async () => {
      mockUseSession.mockReturnValue({
        data: null,
        status: 'unauthenticated',
      });

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      // Wait for potential async operations
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 100));
      });

      // Should not have made any fetch calls
      const getCalls = mockFetch.mock.calls.filter(
        (call) => !call[1] || call[1].method !== 'PATCH'
      );
      expect(getCalls).toHaveLength(0);
    });

    it('should not sync to API when toggling unauthenticated', async () => {
      mockUseSession.mockReturnValue({
        data: null,
        status: 'unauthenticated',
      });

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await act(async () => {
        fireEvent.click(screen.getByTestId('toggle'));
      });

      // Wait for potential async operations
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 100));
      });

      const patchCalls = mockFetch.mock.calls.filter(
        (call) => call[1]?.method === 'PATCH'
      );
      expect(patchCalls).toHaveLength(0);
    });

    it('should still persist to localStorage when unauthenticated', async () => {
      mockUseSession.mockReturnValue({
        data: null,
        status: 'unauthenticated',
      });

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await act(async () => {
        fireEvent.click(screen.getByTestId('toggle'));
      });

      expect(localStorage.getItem(STORAGE_KEY)).toBe('true');
    });
  });

  describe('session loading state', () => {
    it('should not fetch while session is loading', async () => {
      mockUseSession.mockReturnValue({
        data: null,
        status: 'loading',
      });

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 100));
      });

      const getCalls = mockFetch.mock.calls.filter(
        (call) => !call[1] || call[1].method !== 'PATCH'
      );
      expect(getCalls).toHaveLength(0);
    });
  });

  describe('edge cases', () => {
    it('should handle rapid toggling', async () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      // Rapid toggle
      for (let i = 0; i < 10; i++) {
        await act(async () => {
          fireEvent.click(screen.getByTestId('toggle'));
        });
      }

      // After 10 toggles (starting from false), should be back to false
      expect(screen.getByTestId('focus-mode').textContent).toBe('false');
    });

    it('should handle localStorage being cleared externally', async () => {
      localStorage.setItem(STORAGE_KEY, 'true');

      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('focus-mode').textContent).toBe('true');
      });

      // Clear localStorage externally
      localStorage.clear();

      // Toggle should still work and re-persist
      await act(async () => {
        fireEvent.click(screen.getByTestId('toggle'));
      });

      expect(screen.getByTestId('focus-mode').textContent).toBe('false');
      expect(localStorage.getItem(STORAGE_KEY)).toBe('false');
    });

    it('should handle concurrent setFocusMode calls', async () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
        </FocusModeProvider>
      );

      await act(async () => {
        fireEvent.click(screen.getByTestId('set-true'));
        fireEvent.click(screen.getByTestId('set-false'));
        fireEvent.click(screen.getByTestId('set-true'));
      });

      expect(screen.getByTestId('focus-mode').textContent).toBe('true');
    });

    it('should work with multiple consumers', async () => {
      render(
        <FocusModeProvider>
          <TestConsumer />
          <TestConsumer />
        </FocusModeProvider>
      );

      const toggleButtons = screen.getAllByTestId('toggle');
      const focusModeSpans = screen.getAllByTestId('focus-mode');

      // Both should start false
      expect(focusModeSpans[0].textContent).toBe('false');
      expect(focusModeSpans[1].textContent).toBe('false');

      // Toggle via first consumer
      await act(async () => {
        fireEvent.click(toggleButtons[0]);
      });

      // Both should be true
      expect(focusModeSpans[0].textContent).toBe('true');
      expect(focusModeSpans[1].textContent).toBe('true');
    });
  });
});
