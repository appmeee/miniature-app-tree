import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useLocalStorage } from "../use-local-storage";

describe("useLocalStorage", () => {
  let getItemSpy: ReturnType<typeof vi.spyOn>;
  let setItemSpy: ReturnType<typeof vi.spyOn>;
  let removeItemSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    // Clear localStorage before each test
    window.localStorage.clear();

    // Spy on localStorage methods
    getItemSpy = vi.spyOn(Storage.prototype, "getItem");
    setItemSpy = vi.spyOn(Storage.prototype, "setItem");
    removeItemSpy = vi.spyOn(Storage.prototype, "removeItem");
  });

  afterEach(() => {
    // Restore spies
    getItemSpy.mockRestore();
    setItemSpy.mockRestore();
    removeItemSpy.mockRestore();

    // Clear localStorage after each test
    window.localStorage.clear();
  });

  describe("Basic Read/Write Operations", () => {
    it("should return initial value when localStorage is empty", () => {
      const { result } = renderHook(() =>
        useLocalStorage("testKey", "initialValue"),
      );

      expect(result.current[0]).toBe("initialValue");
    });

    it("should return stored value when localStorage has data", () => {
      window.localStorage.setItem("testKey", JSON.stringify("storedValue"));

      const { result } = renderHook(() =>
        useLocalStorage("testKey", "initialValue"),
      );

      expect(result.current[0]).toBe("storedValue");
    });

    it("should update localStorage when setValue is called", () => {
      const { result } = renderHook(() =>
        useLocalStorage("testKey", "initialValue"),
      );

      act(() => {
        result.current[1]("newValue");
      });

      expect(result.current[0]).toBe("newValue");
      expect(window.localStorage.getItem("testKey")).toBe(
        JSON.stringify("newValue"),
      );
    });

    it("should support functional updates", () => {
      const { result } = renderHook(() => useLocalStorage("counter", 0));

      act(() => {
        result.current[1]((prev) => prev + 1);
      });

      expect(result.current[0]).toBe(1);

      act(() => {
        result.current[1]((prev) => prev + 5);
      });

      expect(result.current[0]).toBe(6);
    });

    it("should remove value from localStorage", () => {
      window.localStorage.setItem("testKey", JSON.stringify("storedValue"));

      const { result } = renderHook(() =>
        useLocalStorage("testKey", "initialValue"),
      );

      expect(result.current[0]).toBe("storedValue");

      act(() => {
        result.current[2](); // removeValue
      });

      expect(result.current[0]).toBe("initialValue");
      expect(window.localStorage.getItem("testKey")).toBeNull();
    });
  });

  describe("JSON Serialization", () => {
    it("should serialize and deserialize objects", () => {
      const initialObject = { name: "test", count: 0 };

      const { result } = renderHook(() =>
        useLocalStorage("objectKey", initialObject),
      );

      const newObject = { name: "updated", count: 5 };
      act(() => {
        result.current[1](newObject);
      });

      expect(result.current[0]).toEqual(newObject);
      expect(window.localStorage.getItem("objectKey")).toBe(
        JSON.stringify(newObject),
      );
    });

    it("should serialize and deserialize arrays", () => {
      const initialArray = [1, 2, 3];

      const { result } = renderHook(() =>
        useLocalStorage("arrayKey", initialArray),
      );

      const newArray = [4, 5, 6, 7];
      act(() => {
        result.current[1](newArray);
      });

      expect(result.current[0]).toEqual(newArray);
    });

    it("should handle nested objects", () => {
      const initialValue = {
        user: {
          name: "John",
          preferences: {
            theme: "dark",
            notifications: true,
          },
        },
      };

      const { result } = renderHook(() =>
        useLocalStorage("nestedKey", initialValue),
      );

      const newValue = {
        user: {
          name: "Jane",
          preferences: {
            theme: "light",
            notifications: false,
          },
        },
      };

      act(() => {
        result.current[1](newValue);
      });

      expect(result.current[0]).toEqual(newValue);
    });

    it("should handle null values", () => {
      const { result } = renderHook(() =>
        useLocalStorage<string | null>("nullKey", null),
      );

      expect(result.current[0]).toBeNull();

      act(() => {
        result.current[1]("notNull");
      });

      expect(result.current[0]).toBe("notNull");

      act(() => {
        result.current[1](null);
      });

      expect(result.current[0]).toBeNull();
    });

    it("should handle boolean values", () => {
      const { result } = renderHook(() => useLocalStorage("boolKey", false));

      expect(result.current[0]).toBe(false);

      act(() => {
        result.current[1](true);
      });

      expect(result.current[0]).toBe(true);
    });

    it("should handle numeric values including zero", () => {
      const { result } = renderHook(() => useLocalStorage("numKey", 0));

      expect(result.current[0]).toBe(0);

      act(() => {
        result.current[1](42);
      });

      expect(result.current[0]).toBe(42);

      act(() => {
        result.current[1](-10);
      });

      expect(result.current[0]).toBe(-10);
    });
  });

  describe("Custom Serialization", () => {
    it("should use custom serializer", () => {
      const customSerializer = vi.fn((value: string) => btoa(value));
      const customDeserializer = vi.fn((value: string) => atob(value));

      const { result } = renderHook(() =>
        useLocalStorage("customKey", "initial", {
          serializer: customSerializer,
          deserializer: customDeserializer,
        }),
      );

      act(() => {
        result.current[1]("customValue");
      });

      expect(customSerializer).toHaveBeenCalledWith("customValue");
      expect(window.localStorage.getItem("customKey")).toBe(
        btoa("customValue"),
      );
    });

    it("should use custom deserializer for reading", () => {
      const customDeserializer = vi.fn((value: string) => atob(value));
      window.localStorage.setItem("customKey", btoa("encoded"));

      const { result } = renderHook(() =>
        useLocalStorage("customKey", "initial", {
          deserializer: customDeserializer,
        }),
      );

      expect(result.current[0]).toBe("encoded");
      expect(customDeserializer).toHaveBeenCalled();
    });
  });

  describe("Error Handling", () => {
    it("should return initial value when localStorage.getItem throws", () => {
      getItemSpy.mockImplementationOnce(() => {
        throw new Error("Storage access denied");
      });

      const { result } = renderHook(() =>
        useLocalStorage("errorKey", "fallback"),
      );

      expect(result.current[0]).toBe("fallback");
    });

    it("should return initial value when JSON.parse fails", () => {
      window.localStorage.setItem("invalidJson", "not valid json {");

      const { result } = renderHook(() =>
        useLocalStorage("invalidJson", "default"),
      );

      expect(result.current[0]).toBe("default");
    });

    it("should call onError callback when setItem fails", () => {
      const onError = vi.fn();
      const quotaError = new Error("QuotaExceededError");

      setItemSpy.mockImplementationOnce(() => {
        throw quotaError;
      });

      const { result } = renderHook(() =>
        useLocalStorage("quotaKey", "initial", { onError }),
      );

      act(() => {
        result.current[1]("newValue");
      });

      expect(onError).toHaveBeenCalledWith(quotaError);
    });

    it("should call onError callback when removeItem fails", () => {
      const onError = vi.fn();
      const removeError = new Error("Remove failed");

      removeItemSpy.mockImplementationOnce(() => {
        throw removeError;
      });

      const { result } = renderHook(() =>
        useLocalStorage("removeErrorKey", "initial", { onError }),
      );

      act(() => {
        result.current[2]();
      });

      expect(onError).toHaveBeenCalledWith(removeError);
    });

    it("should log error to console when no onError callback provided", () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const setItemError = new Error("Storage error");

      setItemSpy.mockImplementationOnce(() => {
        throw setItemError;
      });

      const { result } = renderHook(() =>
        useLocalStorage("logErrorKey", "initial"),
      );

      act(() => {
        result.current[1]("newValue");
      });

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('useLocalStorage: Error setting "logErrorKey"'),
        setItemError,
      );

      consoleSpy.mockRestore();
    });
  });

  describe("SSR Safety", () => {
    it("should not throw during initialization", () => {
      expect(() => {
        renderHook(() => useLocalStorage("ssrKey", "ssrDefault"));
      }).not.toThrow();
    });
  });

  describe("Event Listener Management", () => {
    it("should add storage event listener on mount", () => {
      const addEventListenerSpy = vi.spyOn(window, "addEventListener");

      renderHook(() => useLocalStorage("listenerKey", "initial"));

      expect(addEventListenerSpy).toHaveBeenCalledWith(
        "storage",
        expect.any(Function),
      );

      addEventListenerSpy.mockRestore();
    });

    it("should remove storage event listener on unmount", () => {
      const removeEventListenerSpy = vi.spyOn(window, "removeEventListener");

      const { unmount } = renderHook(() =>
        useLocalStorage("listenerKey", "initial"),
      );

      unmount();

      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        "storage",
        expect.any(Function),
      );

      removeEventListenerSpy.mockRestore();
    });
  });

  describe("Type Safety", () => {
    it("should maintain type through updates", () => {
      interface User {
        id: number;
        name: string;
        email: string;
      }

      const initialUser: User = { id: 1, name: "John", email: "john@test.com" };

      const { result } = renderHook(() =>
        useLocalStorage<User>("userKey", initialUser),
      );

      const newUser: User = { id: 2, name: "Jane", email: "jane@test.com" };

      act(() => {
        result.current[1](newUser);
      });

      expect(result.current[0].id).toBe(2);
      expect(result.current[0].name).toBe("Jane");
      expect(result.current[0].email).toBe("jane@test.com");
    });

    it("should work with union types", () => {
      type Theme = "light" | "dark" | "system";

      const { result } = renderHook(() =>
        useLocalStorage<Theme>("themeKey", "system"),
      );

      act(() => {
        result.current[1]("dark");
      });

      expect(result.current[0]).toBe("dark");
    });

    it("should work with optional properties", () => {
      interface Settings {
        volume: number;
        muted?: boolean;
      }

      const { result } = renderHook(() =>
        useLocalStorage<Settings>("settingsKey", { volume: 50 }),
      );

      act(() => {
        result.current[1]({ volume: 75, muted: true });
      });

      expect(result.current[0]).toEqual({ volume: 75, muted: true });
    });
  });

  describe("Key Changes", () => {
    it("should update value when key changes", () => {
      window.localStorage.setItem("key1", JSON.stringify("value1"));
      window.localStorage.setItem("key2", JSON.stringify("value2"));

      const { result, rerender } = renderHook(
        ({ key }) => useLocalStorage(key, "default"),
        { initialProps: { key: "key1" } },
      );

      expect(result.current[0]).toBe("value1");

      rerender({ key: "key2" });

      expect(result.current[0]).toBe("value2");
    });

    it("should use new initial value when key changes to non-existent key", () => {
      window.localStorage.setItem("existingKey", JSON.stringify("existing"));

      const { result, rerender } = renderHook(
        ({ key, initial }) => useLocalStorage(key, initial),
        { initialProps: { key: "existingKey", initial: "default" } },
      );

      expect(result.current[0]).toBe("existing");

      rerender({ key: "newKey", initial: "newDefault" });

      expect(result.current[0]).toBe("newDefault");
    });
  });

  describe("Edge Cases", () => {
    it("should handle empty string key", () => {
      const { result } = renderHook(() => useLocalStorage("", "emptyKeyValue"));

      act(() => {
        result.current[1]("updated");
      });

      expect(result.current[0]).toBe("updated");
      expect(window.localStorage.getItem("")).toBe(JSON.stringify("updated"));
    });

    it("should handle empty string value", () => {
      const { result } = renderHook(() => useLocalStorage("emptyVal", ""));

      expect(result.current[0]).toBe("");

      act(() => {
        result.current[1]("notEmpty");
      });

      expect(result.current[0]).toBe("notEmpty");

      act(() => {
        result.current[1]("");
      });

      expect(result.current[0]).toBe("");
    });

    it("should handle special characters in key", () => {
      const specialKey = "app:user:settings:v2";

      const { result } = renderHook(() => useLocalStorage(specialKey, "value"));

      act(() => {
        result.current[1]("special");
      });

      expect(window.localStorage.getItem(specialKey)).toBe(
        JSON.stringify("special"),
      );
    });

    it("should handle Date ISO string serialization", () => {
      const dateString = "2024-01-15T12:00:00.000Z";

      const { result } = renderHook(() =>
        useLocalStorage("dateKey", dateString),
      );

      act(() => {
        result.current[1](new Date(dateString).toISOString());
      });

      expect(result.current[0]).toBe(dateString);
    });
  });

  describe("Concurrent Updates", () => {
    it("should handle rapid successive updates", () => {
      const { result } = renderHook(() => useLocalStorage("rapidKey", 0));

      act(() => {
        result.current[1](1);
      });

      act(() => {
        result.current[1](2);
      });

      act(() => {
        result.current[1](3);
      });

      expect(result.current[0]).toBe(3);
    });

    it("should handle functional updates in sequence", () => {
      const { result } = renderHook(() => useLocalStorage("seqKey", 0));

      act(() => {
        result.current[1]((prev) => prev + 1);
      });

      act(() => {
        result.current[1]((prev) => prev + 1);
      });

      act(() => {
        result.current[1]((prev) => prev + 1);
      });

      expect(result.current[0]).toBe(3);
    });
  });

  describe("Multiple Instances", () => {
    it("should allow multiple hooks with different keys", () => {
      const { result: result1 } = renderHook(() =>
        useLocalStorage("multiKey1", "value1"),
      );
      const { result: result2 } = renderHook(() =>
        useLocalStorage("multiKey2", "value2"),
      );

      expect(result1.current[0]).toBe("value1");
      expect(result2.current[0]).toBe("value2");

      act(() => {
        result1.current[1]("updated1");
      });

      expect(result1.current[0]).toBe("updated1");
      expect(result2.current[0]).toBe("value2");
    });
  });

  describe("Return Value Structure", () => {
    it("should return a tuple with value, setValue, and removeValue", () => {
      const { result } = renderHook(() => useLocalStorage("tupleKey", "value"));

      expect(result.current).toHaveLength(3);
      expect(typeof result.current[0]).toBe("string");
      expect(typeof result.current[1]).toBe("function");
      expect(typeof result.current[2]).toBe("function");
    });

    it("should have working functions across renders", () => {
      const { result, rerender } = renderHook(() =>
        useLocalStorage("stableKey", "value"),
      );

      const [, setValue1] = result.current;

      rerender();

      const [, setValue2] = result.current;

      expect(typeof setValue1).toBe("function");
      expect(typeof setValue2).toBe("function");
    });
  });
});
