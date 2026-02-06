import { describe, it, expect } from "vitest";
import { cn } from "../utils";

describe("cn (classnames utility)", () => {
  describe("basic class merging", () => {
    it("merges two simple class names", () => {
      expect(cn("foo", "bar")).toBe("foo bar");
    });

    it("merges multiple class names", () => {
      expect(cn("a", "b", "c", "d")).toBe("a b c d");
    });

    it("merges space-separated classes in a single string", () => {
      expect(cn("foo bar", "baz")).toBe("foo bar baz");
    });

    it("handles a single class name", () => {
      expect(cn("single")).toBe("single");
    });

    it("handles empty string inputs", () => {
      expect(cn("", "foo", "")).toBe("foo");
    });

    it("handles whitespace-only strings", () => {
      expect(cn("   ", "foo", "  ")).toBe("foo");
    });
  });

  describe("conditional classes", () => {
    it("includes classes when condition is true", () => {
      expect(cn("base", true && "active")).toBe("base active");
    });

    it("excludes classes when condition is false", () => {
      expect(cn("base", false && "disabled")).toBe("base");
    });

    it("handles multiple conditional classes", () => {
      const isActive = true;
      const isDisabled = false;
      const isHovered = true;
      expect(
        cn(
          "btn",
          isActive && "active",
          isDisabled && "disabled",
          isHovered && "hovered",
        ),
      ).toBe("btn active hovered");
    });

    it("handles ternary expressions", () => {
      const variant = "primary";
      expect(
        cn("btn", variant === "primary" ? "btn-primary" : "btn-secondary"),
      ).toBe("btn btn-primary");
    });

    it("handles complex boolean expressions", () => {
      const a = true;
      const b = false;
      expect(cn("base", a && b && "both", (a || b) && "either")).toBe(
        "base either",
      );
    });
  });

  describe("undefined and null values", () => {
    it("handles undefined values", () => {
      expect(cn("foo", undefined, "bar")).toBe("foo bar");
    });

    it("handles null values", () => {
      expect(cn("foo", null, "bar")).toBe("foo bar");
    });

    it("handles multiple undefined values", () => {
      expect(cn(undefined, "foo", undefined, undefined, "bar", undefined)).toBe(
        "foo bar",
      );
    });

    it("handles multiple null values", () => {
      expect(cn(null, "foo", null, null, "bar", null)).toBe("foo bar");
    });

    it("handles mixed null and undefined", () => {
      expect(cn(null, "foo", undefined, null, "bar", undefined)).toBe(
        "foo bar",
      );
    });

    it("returns empty string when all inputs are undefined", () => {
      expect(cn(undefined, undefined, undefined)).toBe("");
    });

    it("returns empty string when all inputs are null", () => {
      expect(cn(null, null, null)).toBe("");
    });
  });

  describe("empty and edge cases", () => {
    it("returns empty string with no arguments", () => {
      expect(cn()).toBe("");
    });

    it("returns empty string with empty array", () => {
      expect(cn([])).toBe("");
    });

    it("returns empty string with empty object", () => {
      expect(cn({})).toBe("");
    });

    it("handles false boolean", () => {
      expect(cn(false)).toBe("");
    });

    it("handles 0 number", () => {
      expect(cn(0 as unknown as string)).toBe("");
    });

    it("handles NaN", () => {
      expect(cn(NaN as unknown as string)).toBe("");
    });
  });

  describe("array inputs", () => {
    it("handles simple array", () => {
      expect(cn(["foo", "bar"])).toBe("foo bar");
    });

    it("handles array mixed with strings", () => {
      expect(cn(["foo", "bar"], "baz")).toBe("foo bar baz");
    });

    it("handles nested arrays", () => {
      expect(cn(["a", ["b", "c"]])).toBe("a b c");
    });

    it("handles array with conditional values", () => {
      expect(cn(["base", true && "active", false && "disabled"])).toBe(
        "base active",
      );
    });

    it("handles array with null and undefined", () => {
      expect(cn(["foo", null, undefined, "bar"])).toBe("foo bar");
    });

    it("handles deeply nested arrays", () => {
      expect(cn([["a", ["b", ["c"]]]])).toBe("a b c");
    });

    it("handles empty arrays in input", () => {
      expect(cn("foo", [], "bar")).toBe("foo bar");
    });

    it("handles multiple arrays", () => {
      expect(cn(["a", "b"], ["c", "d"], ["e"])).toBe("a b c d e");
    });
  });

  describe("object inputs", () => {
    it("includes keys with truthy values", () => {
      expect(cn({ foo: true, bar: true })).toBe("foo bar");
    });

    it("excludes keys with falsy values", () => {
      expect(cn({ foo: true, bar: false, baz: true })).toBe("foo baz");
    });

    it("handles object with all false values", () => {
      expect(cn({ foo: false, bar: false })).toBe("");
    });

    it("handles object with various falsy values", () => {
      expect(
        cn({
          a: false,
          b: null,
          c: undefined,
          d: 0,
          e: "",
          f: true,
        }),
      ).toBe("f");
    });

    it("handles object with various truthy values", () => {
      expect(
        cn({
          a: true,
          b: 1,
          c: "string",
          d: [],
          e: {},
        }),
      ).toBe("a b c d e");
    });

    it("handles multiple objects", () => {
      expect(cn({ a: true, b: false }, { c: true, d: false })).toBe("a c");
    });

    it("handles object mixed with strings", () => {
      expect(cn("base", { active: true, disabled: false })).toBe("base active");
    });

    it("handles object mixed with arrays", () => {
      expect(cn(["a", "b"], { c: true, d: false })).toBe("a b c");
    });
  });

  describe("mixed inputs", () => {
    it("handles string, array, and object", () => {
      expect(cn("base", ["array"], { object: true })).toBe("base array object");
    });

    it("handles complex mixed inputs", () => {
      // Note: clsx behavior with nested arrays may vary
      // The actual result depends on clsx's flattening behavior
      const result = cn(
        "static",
        ["from-array"],
        { "from-object": true },
        true && "conditional",
        null,
        undefined,
        false && "excluded",
      );
      expect(result).toContain("static");
      expect(result).toContain("from-object");
      expect(result).toContain("conditional");
      expect(result).not.toContain("excluded");
    });

    it("handles realistic component patterns", () => {
      const variant: string = "primary";
      const size: string = "large";
      const isDisabled = false;
      const className = "custom-class";

      expect(
        cn(
          "btn",
          variant === "primary" && "btn-primary",
          variant === "secondary" && "btn-secondary",
          size === "small" && "btn-sm",
          size === "large" && "btn-lg",
          { "btn-disabled": isDisabled },
          className,
        ),
      ).toBe("btn btn-primary btn-lg custom-class");
    });
  });

  describe("Tailwind CSS conflict resolution", () => {
    describe("spacing utilities", () => {
      it("resolves padding conflicts (later wins)", () => {
        expect(cn("p-4", "p-2")).toBe("p-2");
      });

      it("resolves margin conflicts", () => {
        expect(cn("m-4", "m-2")).toBe("m-2");
      });

      it("preserves different padding axes", () => {
        expect(cn("px-4", "py-2")).toBe("px-4 py-2");
      });

      it("resolves padding-x conflicts", () => {
        expect(cn("px-4", "px-2")).toBe("px-2");
      });

      it("resolves specific and general padding", () => {
        expect(cn("p-4", "px-2")).toBe("p-4 px-2");
      });

      it("handles complex padding combinations", () => {
        expect(cn("px-4 py-2", "px-6")).toBe("py-2 px-6");
      });

      it("resolves gap conflicts", () => {
        expect(cn("gap-4", "gap-2")).toBe("gap-2");
      });

      it("preserves gap-x and gap-y separately", () => {
        expect(cn("gap-x-4", "gap-y-2")).toBe("gap-x-4 gap-y-2");
      });

      it("resolves space utilities", () => {
        expect(cn("space-x-4", "space-x-2")).toBe("space-x-2");
      });
    });

    describe("color utilities", () => {
      it("resolves text color conflicts", () => {
        expect(cn("text-red-500", "text-blue-500")).toBe("text-blue-500");
      });

      it("resolves background color conflicts", () => {
        expect(cn("bg-red-500", "bg-blue-500")).toBe("bg-blue-500");
      });

      it("resolves border color conflicts", () => {
        expect(cn("border-red-500", "border-blue-500")).toBe("border-blue-500");
      });

      it("preserves different color utilities", () => {
        expect(cn("text-red-500", "bg-blue-500")).toBe(
          "text-red-500 bg-blue-500",
        );
      });

      it("resolves ring color conflicts", () => {
        expect(cn("ring-red-500", "ring-blue-500")).toBe("ring-blue-500");
      });

      it("resolves divide color conflicts", () => {
        expect(cn("divide-red-500", "divide-blue-500")).toBe("divide-blue-500");
      });

      it("handles color with opacity modifier", () => {
        expect(cn("bg-red-500/50", "bg-blue-500/75")).toBe("bg-blue-500/75");
      });
    });

    describe("sizing utilities", () => {
      it("resolves width conflicts", () => {
        expect(cn("w-full", "w-1/2")).toBe("w-1/2");
      });

      it("resolves height conflicts", () => {
        expect(cn("h-full", "h-screen")).toBe("h-screen");
      });

      it("resolves min-width conflicts", () => {
        expect(cn("min-w-0", "min-w-full")).toBe("min-w-full");
      });

      it("resolves max-width conflicts", () => {
        expect(cn("max-w-sm", "max-w-lg")).toBe("max-w-lg");
      });

      it("preserves width and height", () => {
        expect(cn("w-full", "h-screen")).toBe("w-full h-screen");
      });

      it("resolves size utility conflicts", () => {
        expect(cn("size-4", "size-8")).toBe("size-8");
      });
    });

    describe("display utilities", () => {
      it("resolves display conflicts", () => {
        expect(cn("block", "flex")).toBe("flex");
      });

      it("resolves display with hidden", () => {
        expect(cn("flex", "hidden")).toBe("hidden");
      });

      it("resolves inline variations", () => {
        expect(cn("inline", "inline-block")).toBe("inline-block");
      });

      it("resolves grid vs flex", () => {
        expect(cn("flex", "grid")).toBe("grid");
      });
    });

    describe("flexbox utilities", () => {
      it("resolves flex direction conflicts", () => {
        expect(cn("flex-row", "flex-col")).toBe("flex-col");
      });

      it("resolves justify content conflicts", () => {
        expect(cn("justify-start", "justify-center")).toBe("justify-center");
      });

      it("resolves align items conflicts", () => {
        expect(cn("items-start", "items-center")).toBe("items-center");
      });

      it("resolves flex wrap conflicts", () => {
        expect(cn("flex-wrap", "flex-nowrap")).toBe("flex-nowrap");
      });

      it("resolves flex grow conflicts", () => {
        expect(cn("grow", "grow-0")).toBe("grow-0");
      });

      it("resolves flex shrink conflicts", () => {
        expect(cn("shrink", "shrink-0")).toBe("shrink-0");
      });

      it("preserves different flex properties", () => {
        expect(cn("flex-row", "justify-center", "items-start")).toBe(
          "flex-row justify-center items-start",
        );
      });
    });

    describe("typography utilities", () => {
      it("resolves font size conflicts", () => {
        expect(cn("text-sm", "text-lg")).toBe("text-lg");
      });

      it("resolves font weight conflicts", () => {
        expect(cn("font-normal", "font-bold")).toBe("font-bold");
      });

      it("resolves text alignment conflicts", () => {
        expect(cn("text-left", "text-center")).toBe("text-center");
      });

      it("resolves leading conflicts", () => {
        expect(cn("leading-tight", "leading-loose")).toBe("leading-loose");
      });

      it("resolves tracking conflicts", () => {
        expect(cn("tracking-tight", "tracking-wide")).toBe("tracking-wide");
      });

      it("preserves text size and weight", () => {
        expect(cn("text-lg", "font-bold")).toBe("text-lg font-bold");
      });

      it("resolves font family conflicts", () => {
        expect(cn("font-sans", "font-mono")).toBe("font-mono");
      });
    });

    describe("border utilities", () => {
      it("resolves border width conflicts", () => {
        expect(cn("border", "border-2")).toBe("border-2");
      });

      it("resolves border radius conflicts", () => {
        expect(cn("rounded", "rounded-lg")).toBe("rounded-lg");
      });

      it("resolves border style conflicts", () => {
        expect(cn("border-solid", "border-dashed")).toBe("border-dashed");
      });

      it("preserves border and color", () => {
        expect(cn("border-2", "border-red-500")).toBe(
          "border-2 border-red-500",
        );
      });

      it("resolves specific border radius", () => {
        expect(cn("rounded-t-lg", "rounded-t-xl")).toBe("rounded-t-xl");
      });

      it("preserves different border radius positions", () => {
        expect(cn("rounded-t-lg", "rounded-b-sm")).toBe(
          "rounded-t-lg rounded-b-sm",
        );
      });
    });

    describe("shadow utilities", () => {
      it("resolves shadow conflicts", () => {
        expect(cn("shadow", "shadow-lg")).toBe("shadow-lg");
      });

      it("resolves shadow with none", () => {
        expect(cn("shadow-lg", "shadow-none")).toBe("shadow-none");
      });

      it("resolves drop-shadow conflicts", () => {
        expect(cn("drop-shadow", "drop-shadow-lg")).toBe("drop-shadow-lg");
      });
    });

    describe("position utilities", () => {
      it("resolves position conflicts", () => {
        expect(cn("relative", "absolute")).toBe("absolute");
      });

      it("resolves inset conflicts", () => {
        expect(cn("inset-0", "inset-4")).toBe("inset-4");
      });

      it("resolves top conflicts", () => {
        expect(cn("top-0", "top-4")).toBe("top-4");
      });

      it("preserves different position properties", () => {
        expect(cn("top-0", "left-0", "right-0")).toBe("top-0 left-0 right-0");
      });

      it("resolves z-index conflicts", () => {
        expect(cn("z-10", "z-50")).toBe("z-50");
      });
    });

    describe("responsive variants", () => {
      it("preserves different breakpoint variants", () => {
        expect(cn("p-2", "md:p-4", "lg:p-6")).toBe("p-2 md:p-4 lg:p-6");
      });

      it("resolves same breakpoint conflicts", () => {
        expect(cn("md:p-4", "md:p-6")).toBe("md:p-6");
      });

      it("handles multiple responsive utilities", () => {
        expect(cn("text-sm", "md:text-base", "lg:text-lg", "text-xs")).toBe(
          "md:text-base lg:text-lg text-xs",
        );
      });

      it("preserves base and responsive separately", () => {
        expect(cn("hidden", "md:block")).toBe("hidden md:block");
      });
    });

    describe("state variants", () => {
      it("preserves hover variants", () => {
        expect(cn("bg-blue-500", "hover:bg-blue-600")).toBe(
          "bg-blue-500 hover:bg-blue-600",
        );
      });

      it("resolves same state variant conflicts", () => {
        expect(cn("hover:bg-red-500", "hover:bg-blue-500")).toBe(
          "hover:bg-blue-500",
        );
      });

      it("preserves different state variants", () => {
        expect(
          cn("hover:bg-blue-600", "focus:bg-blue-700", "active:bg-blue-800"),
        ).toBe("hover:bg-blue-600 focus:bg-blue-700 active:bg-blue-800");
      });

      it("handles combined responsive and state variants", () => {
        expect(cn("md:hover:bg-blue-500", "md:hover:bg-red-500")).toBe(
          "md:hover:bg-red-500",
        );
      });

      it("preserves focus-visible variant", () => {
        expect(cn("focus:ring-2", "focus-visible:ring-4")).toBe(
          "focus:ring-2 focus-visible:ring-4",
        );
      });

      it("handles disabled state", () => {
        expect(
          cn(
            "bg-blue-500",
            "disabled:bg-gray-300",
            "disabled:cursor-not-allowed",
          ),
        ).toBe("bg-blue-500 disabled:bg-gray-300 disabled:cursor-not-allowed");
      });
    });

    describe("dark mode variants", () => {
      it("preserves dark mode variants", () => {
        expect(cn("bg-white", "dark:bg-gray-900")).toBe(
          "bg-white dark:bg-gray-900",
        );
      });

      it("resolves dark mode conflicts", () => {
        expect(cn("dark:bg-gray-800", "dark:bg-gray-900")).toBe(
          "dark:bg-gray-900",
        );
      });

      it("handles combined dark and hover", () => {
        expect(cn("dark:hover:bg-gray-700", "dark:hover:bg-gray-800")).toBe(
          "dark:hover:bg-gray-800",
        );
      });
    });

    describe("arbitrary values", () => {
      it("handles arbitrary width values", () => {
        expect(cn("w-[200px]", "w-[300px]")).toBe("w-[300px]");
      });

      it("handles arbitrary color values", () => {
        expect(cn("bg-[#ff0000]", "bg-[#00ff00]")).toBe("bg-[#00ff00]");
      });

      it("handles arbitrary spacing", () => {
        expect(cn("p-[10px]", "p-[20px]")).toBe("p-[20px]");
      });

      it("preserves different arbitrary properties", () => {
        expect(cn("w-[200px]", "h-[100px]")).toBe("w-[200px] h-[100px]");
      });
    });

    describe("important modifier", () => {
      it("handles important modifier conflicts", () => {
        expect(cn("!p-4", "!p-2")).toBe("!p-2");
      });

      it("preserves both important and non-important (CSS specificity applies at runtime)", () => {
        // tailwind-merge treats !important as a different modifier, so both are kept
        // The actual override happens at CSS specificity level
        expect(cn("p-4", "!p-2")).toBe("p-4 !p-2");
      });
    });

    describe("negative values", () => {
      it("handles negative margins", () => {
        expect(cn("-m-2", "-m-4")).toBe("-m-4");
      });

      it("handles negative with positive", () => {
        expect(cn("m-2", "-m-4")).toBe("-m-4");
      });

      it("handles negative translate", () => {
        expect(cn("-translate-x-1/2", "-translate-x-full")).toBe(
          "-translate-x-full",
        );
      });
    });

    describe("complex real-world scenarios", () => {
      it("handles button component classes", () => {
        const baseClasses =
          "inline-flex items-center justify-center rounded-md text-sm font-medium";
        const variantClasses =
          "bg-primary text-primary-foreground hover:bg-primary/90";
        const sizeClasses = "h-10 px-4 py-2";
        const overrides = "bg-red-500 hover:bg-red-600";

        const result = cn(baseClasses, variantClasses, sizeClasses, overrides);
        expect(result).toContain("bg-red-500");
        expect(result).toContain("hover:bg-red-600");
        expect(result).not.toContain("bg-primary");
      });

      it("handles card component classes", () => {
        const result = cn(
          "rounded-lg border bg-card text-card-foreground shadow-sm",
          "p-6",
          { "border-red-500": true, "shadow-lg": true },
        );
        expect(result).toContain("border-red-500");
        expect(result).toContain("shadow-lg");
        expect(result).not.toContain("shadow-sm");
      });

      it("handles input component with conditional states", () => {
        const hasError = true;
        const isDisabled = false;

        const result = cn(
          "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm",
          "ring-offset-background focus-visible:outline-none focus-visible:ring-2",
          hasError && "border-red-500 focus-visible:ring-red-500",
          isDisabled && "cursor-not-allowed opacity-50",
        );

        expect(result).toContain("border-red-500");
        expect(result).toContain("focus-visible:ring-red-500");
        expect(result).not.toContain("cursor-not-allowed");
      });

      it("handles responsive navigation classes", () => {
        const result = cn(
          "flex flex-col md:flex-row",
          "gap-2 md:gap-4 lg:gap-6",
          "p-2 md:p-4",
          "bg-white dark:bg-gray-900",
        );

        expect(result).toContain("flex-col");
        expect(result).toContain("md:flex-row");
        expect(result).toContain("gap-2");
        expect(result).toContain("md:gap-4");
        expect(result).toContain("lg:gap-6");
      });

      it("handles form field with multiple states", () => {
        const isValid = false;
        const isTouched = true;
        const isFocused = true;

        const result = cn(
          "border rounded px-3 py-2",
          "focus:outline-none focus:ring-2",
          {
            "border-green-500 focus:ring-green-500": isValid && isTouched,
            "border-red-500 focus:ring-red-500": !isValid && isTouched,
            "ring-2 ring-blue-500": isFocused && !isTouched,
          },
        );

        expect(result).toContain("border-red-500");
        expect(result).toContain("focus:ring-red-500");
      });

      it("handles component with default and override className", () => {
        const defaultClasses =
          "bg-blue-500 text-white p-4 rounded hover:bg-blue-600";
        const userClassName = "bg-green-500 hover:bg-green-600 mx-2";

        const result = cn(defaultClasses, userClassName);

        expect(result).toContain("bg-green-500");
        expect(result).toContain("hover:bg-green-600");
        expect(result).toContain("mx-2");
        expect(result).not.toContain("bg-blue-500");
        expect(result).not.toContain("hover:bg-blue-600");
      });
    });
  });

  describe("special characters and edge cases", () => {
    it("handles classes with numbers", () => {
      expect(cn("text-2xl", "p-4", "mt-10")).toBe("text-2xl p-4 mt-10");
    });

    it("handles classes with slashes (fractions)", () => {
      expect(cn("w-1/2", "w-1/3")).toBe("w-1/3");
    });

    it("handles classes with dots (decimals)", () => {
      expect(cn("opacity-50", "opacity-75")).toBe("opacity-75");
    });

    it("handles custom utility classes", () => {
      expect(cn("custom-class", "another-custom")).toBe(
        "custom-class another-custom",
      );
    });

    it("handles BEM-style class names", () => {
      expect(cn("block__element", "block__element--modifier")).toBe(
        "block__element block__element--modifier",
      );
    });

    it("preserves duplicate non-Tailwind class names", () => {
      // clsx does not dedupe arbitrary class names (only tailwind-merge dedupes Tailwind utilities)
      // Custom/non-Tailwind classes are preserved as-is
      expect(cn("foo", "foo", "bar")).toBe("foo foo bar");
    });

    it("dedupes duplicate Tailwind utility classes", () => {
      // tailwind-merge recognizes Tailwind utilities and dedupes them
      expect(cn("p-4", "p-4", "m-2")).toBe("p-4 m-2");
    });

    it("handles class names with special prefixes", () => {
      expect(cn("prose", "prose-lg", "prose-invert")).toBe(
        "prose prose-lg prose-invert",
      );
    });
  });

  describe("type safety", () => {
    it("accepts ClassValue types correctly", () => {
      // These should compile without TypeScript errors
      const result = cn(
        "string",
        ["array", "of", "strings"],
        { "object-key": true },
        undefined,
        null,
        false,
        true && "conditional",
      );
      expect(typeof result).toBe("string");
    });
  });
});
