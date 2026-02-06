import { useState, useEffect, useCallback, useRef } from "react";

/**
 * Type-safe localStorage hook with SSR support
 *
 * Features:
 * - SSR-safe: returns initialValue during server render
 * - Cross-tab synchronization via storage events
 * - JSON serialization/deserialization
 * - Error handling for quota exceeded and parsing errors
 * - TypeScript generic support
 */

type SetValue<T> = T | ((prevValue: T) => T);

interface UseLocalStorageOptions<T> {
  /** Custom serializer (defaults to JSON.stringify) */
  serializer?: (value: T) => string;
  /** Custom deserializer (defaults to JSON.parse) */
  deserializer?: (value: string) => T;
  /** Callback when storage error occurs */
  onError?: (error: Error) => void;
}

function isSSR(): boolean {
  return typeof window === "undefined";
}

function getStorageValue<T>(
  key: string,
  initialValue: T,
  deserializer: (value: string) => T,
): T {
  if (isSSR()) {
    return initialValue;
  }

  try {
    const item = window.localStorage.getItem(key);
    if (item === null) {
      return initialValue;
    }
    return deserializer(item);
  } catch {
    return initialValue;
  }
}

/**
 * Custom hook for persisting state in localStorage with SSR support
 *
 * @param key - The localStorage key
 * @param initialValue - Default value when no stored value exists
 * @param options - Optional configuration for serialization and error handling
 * @returns A tuple of [value, setValue, removeValue]
 *
 * @example
 * ```tsx
 * const [theme, setTheme, removeTheme] = useLocalStorage('theme', 'light')
 *
 * // With custom serialization
 * const [data, setData] = useLocalStorage('data', defaultData, {
 *   serializer: (v) => btoa(JSON.stringify(v)),
 *   deserializer: (v) => JSON.parse(atob(v)),
 * })
 * ```
 */
export function useLocalStorage<T>(
  key: string,
  initialValue: T,
  options: UseLocalStorageOptions<T> = {},
): [T, (value: SetValue<T>) => void, () => void] {
  const {
    serializer = JSON.stringify,
    deserializer = JSON.parse,
    onError,
  } = options;

  // Use refs to avoid stale closures and unnecessary re-renders
  const serializerRef = useRef(serializer);
  const deserializerRef = useRef(deserializer);
  const onErrorRef = useRef(onError);
  const initialValueRef = useRef(initialValue);

  // Update refs on each render
  serializerRef.current = serializer;
  deserializerRef.current = deserializer;
  onErrorRef.current = onError;
  initialValueRef.current = initialValue;

  // Initialize state with stored value or initial value
  const [storedValue, setStoredValue] = useState<T>(() => {
    return getStorageValue(key, initialValue, deserializerRef.current);
  });

  // Track if this is initial mount
  const isInitialMount = useRef(true);
  const prevKeyRef = useRef(key);

  // Update state when key changes
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    // Only update if key actually changed
    if (prevKeyRef.current !== key) {
      prevKeyRef.current = key;
      setStoredValue(
        getStorageValue(key, initialValueRef.current, deserializerRef.current),
      );
    }
  }, [key]);

  // Listen for storage events from other tabs/windows
  useEffect(() => {
    if (isSSR()) {
      return;
    }

    const handleStorageChange = (event: StorageEvent) => {
      // Only handle events from other tabs (not our own dispatches)
      // event.storageArea will be null for our synthetic events
      if (
        event.storageArea !== null &&
        (event.key === key || event.key === null)
      ) {
        setStoredValue(
          getStorageValue(
            key,
            initialValueRef.current,
            deserializerRef.current,
          ),
        );
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [key]);

  const setValue = useCallback(
    (value: SetValue<T>) => {
      if (isSSR()) {
        return;
      }

      try {
        // Allow value to be a function for functional updates
        const valueToStore =
          value instanceof Function ? value(storedValue) : value;

        setStoredValue(valueToStore);
        window.localStorage.setItem(key, serializerRef.current(valueToStore));
      } catch (error) {
        const err =
          error instanceof Error
            ? error
            : new Error("Failed to set localStorage");

        if (onErrorRef.current) {
          onErrorRef.current(err);
        } else {
          console.error(`useLocalStorage: Error setting "${key}":`, err);
        }
      }
    },
    [key, storedValue],
  );

  const removeValue = useCallback(() => {
    if (isSSR()) {
      return;
    }

    try {
      setStoredValue(initialValueRef.current);
      window.localStorage.removeItem(key);
    } catch (error) {
      const err =
        error instanceof Error
          ? error
          : new Error("Failed to remove from localStorage");

      if (onErrorRef.current) {
        onErrorRef.current(err);
      } else {
        console.error(`useLocalStorage: Error removing "${key}":`, err);
      }
    }
  }, [key]);

  return [storedValue, setValue, removeValue];
}

export default useLocalStorage;
