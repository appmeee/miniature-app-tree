import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { Avatar, AvatarImage, AvatarFallback } from "../avatar";

// Store references to control image loading
type ImageCallback = () => void;
const imageInstances: {
  onload: ImageCallback | null;
  onerror: ImageCallback | null;
}[] = [];

// Setup proper Image mock that supports addEventListener for Radix UI
beforeEach(() => {
  imageInstances.length = 0;

  // Create a more complete mock that supports both property and event listener approaches
  vi.spyOn(globalThis, "Image", "get").mockImplementation(() => {
    return class MockImage {
      private _src = "";
      private loadListeners: ImageCallback[] = [];
      private errorListeners: ImageCallback[] = [];

      constructor() {
        const instance = {
          onload: null as ImageCallback | null,
          onerror: null as ImageCallback | null,
        };
        imageInstances.push(instance);

        // Use defineProperty to track onload/onerror setters
        Object.defineProperty(this, "onload", {
          get: () => instance.onload,
          set: (fn: ImageCallback | null) => {
            instance.onload = fn;
          },
        });
        Object.defineProperty(this, "onerror", {
          get: () => instance.onerror,
          set: (fn: ImageCallback | null) => {
            instance.onerror = fn;
          },
        });
      }

      get src() {
        return this._src;
      }

      set src(value: string) {
        this._src = value;
      }

      addEventListener(event: string, callback: ImageCallback) {
        if (event === "load") {
          this.loadListeners.push(callback);
        } else if (event === "error") {
          this.errorListeners.push(callback);
        }
      }

      removeEventListener(event: string, callback: ImageCallback) {
        if (event === "load") {
          const index = this.loadListeners.indexOf(callback);
          if (index > -1) this.loadListeners.splice(index, 1);
        } else if (event === "error") {
          const index = this.errorListeners.indexOf(callback);
          if (index > -1) this.errorListeners.splice(index, 1);
        }
      }

      // Helper to trigger load
      triggerLoad() {
        const instance = imageInstances[imageInstances.length - 1];
        if (instance?.onload) instance.onload();
        this.loadListeners.forEach((cb) => cb());
      }

      // Helper to trigger error
      triggerError() {
        const instance = imageInstances[imageInstances.length - 1];
        if (instance?.onerror) instance.onerror();
        this.errorListeners.forEach((cb) => cb());
      }
    } as unknown as typeof Image;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  imageInstances.length = 0;
});

describe("Avatar", () => {
  describe("rendering", () => {
    it("renders without crashing", () => {
      render(
        <Avatar data-testid="avatar">
          <AvatarFallback>JD</AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByTestId("avatar")).toBeInTheDocument();
    });

    it("renders children correctly", () => {
      render(
        <Avatar>
          <AvatarFallback>AB</AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByText("AB")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(
        <Avatar className="custom-avatar-class" data-testid="avatar">
          <AvatarFallback>JD</AvatarFallback>
        </Avatar>,
      );
      const avatar = screen.getByTestId("avatar");
      expect(avatar).toHaveClass("custom-avatar-class");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLSpanElement>();
      render(
        <Avatar ref={ref}>
          <AvatarFallback>JD</AvatarFallback>
        </Avatar>,
      );
      expect(ref.current).toBeInstanceOf(HTMLSpanElement);
    });

    it("spreads additional props to root element", () => {
      render(
        <Avatar data-testid="avatar" aria-label="User avatar">
          <AvatarFallback>JD</AvatarFallback>
        </Avatar>,
      );
      const avatar = screen.getByTestId("avatar");
      expect(avatar).toHaveAttribute("aria-label", "User avatar");
    });
  });

  describe("default styling", () => {
    it("has relative positioning", () => {
      render(
        <Avatar data-testid="avatar">
          <AvatarFallback>JD</AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByTestId("avatar")).toHaveClass("relative");
    });

    it("has flex display", () => {
      render(
        <Avatar data-testid="avatar">
          <AvatarFallback>JD</AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByTestId("avatar")).toHaveClass("flex");
    });

    it("has correct dimensions", () => {
      render(
        <Avatar data-testid="avatar">
          <AvatarFallback>JD</AvatarFallback>
        </Avatar>,
      );
      const avatar = screen.getByTestId("avatar");
      expect(avatar).toHaveClass("h-10");
      expect(avatar).toHaveClass("w-10");
    });

    it("has shrink-0 to prevent shrinking", () => {
      render(
        <Avatar data-testid="avatar">
          <AvatarFallback>JD</AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByTestId("avatar")).toHaveClass("shrink-0");
    });

    it("has overflow-hidden", () => {
      render(
        <Avatar data-testid="avatar">
          <AvatarFallback>JD</AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByTestId("avatar")).toHaveClass("overflow-hidden");
    });

    it("has rounded-full for circular shape", () => {
      render(
        <Avatar data-testid="avatar">
          <AvatarFallback>JD</AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByTestId("avatar")).toHaveClass("rounded-full");
    });
  });

  describe("displayName", () => {
    it("has correct displayName for debugging", () => {
      // Avatar uses AvatarPrimitive.Root.displayName
      expect(Avatar.displayName).toBeDefined();
    });
  });
});

describe("AvatarImage", () => {
  describe("displayName", () => {
    it("has correct displayName for debugging", () => {
      expect(AvatarImage.displayName).toBeDefined();
    });
  });
});

describe("AvatarFallback", () => {
  describe("rendering", () => {
    it("renders fallback content", () => {
      render(
        <Avatar>
          <AvatarFallback>JD</AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByText("JD")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(
        <Avatar>
          <AvatarFallback
            className="custom-fallback-class"
            data-testid="fallback"
          >
            JD
          </AvatarFallback>
        </Avatar>,
      );
      const fallback = screen.getByTestId("fallback");
      expect(fallback).toHaveClass("custom-fallback-class");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLSpanElement>();
      render(
        <Avatar>
          <AvatarFallback ref={ref}>JD</AvatarFallback>
        </Avatar>,
      );
      expect(ref.current).toBeInstanceOf(HTMLSpanElement);
    });

    it("spreads additional props", () => {
      render(
        <Avatar>
          <AvatarFallback data-testid="fallback" aria-label="Fallback initials">
            JD
          </AvatarFallback>
        </Avatar>,
      );
      const fallback = screen.getByTestId("fallback");
      expect(fallback).toHaveAttribute("aria-label", "Fallback initials");
    });

    it("renders with initials", () => {
      render(
        <Avatar>
          <AvatarFallback>AB</AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByText("AB")).toBeInTheDocument();
    });

    it("renders with icon as children", () => {
      render(
        <Avatar>
          <AvatarFallback data-testid="fallback">
            <svg data-testid="icon" />
          </AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByTestId("icon")).toBeInTheDocument();
    });
  });

  describe("default styling", () => {
    it("has flex display", () => {
      render(
        <Avatar>
          <AvatarFallback data-testid="fallback">JD</AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByTestId("fallback")).toHaveClass("flex");
    });

    it("has full height", () => {
      render(
        <Avatar>
          <AvatarFallback data-testid="fallback">JD</AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByTestId("fallback")).toHaveClass("h-full");
    });

    it("has full width", () => {
      render(
        <Avatar>
          <AvatarFallback data-testid="fallback">JD</AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByTestId("fallback")).toHaveClass("w-full");
    });

    it("has items-center for vertical centering", () => {
      render(
        <Avatar>
          <AvatarFallback data-testid="fallback">JD</AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByTestId("fallback")).toHaveClass("items-center");
    });

    it("has justify-center for horizontal centering", () => {
      render(
        <Avatar>
          <AvatarFallback data-testid="fallback">JD</AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByTestId("fallback")).toHaveClass("justify-center");
    });

    it("has rounded-full for circular shape", () => {
      render(
        <Avatar>
          <AvatarFallback data-testid="fallback">JD</AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByTestId("fallback")).toHaveClass("rounded-full");
    });

    it("has brand tinted background", () => {
      render(
        <Avatar>
          <AvatarFallback data-testid="fallback">JD</AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByTestId("fallback")).toHaveClass("bg-brand-500/10");
    });
  });

  describe("displayName", () => {
    it("has correct displayName for debugging", () => {
      expect(AvatarFallback.displayName).toBeDefined();
    });
  });
});

describe("Avatar with Fallback only", () => {
  describe("fallback behavior", () => {
    it("shows fallback when no image component provided", () => {
      render(
        <Avatar>
          <AvatarFallback data-testid="fallback">JD</AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByTestId("fallback")).toBeInTheDocument();
      expect(screen.getByText("JD")).toBeInTheDocument();
    });

    it("displays fallback initials", () => {
      render(
        <Avatar>
          <AvatarFallback>JD</AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByText("JD")).toBeInTheDocument();
    });

    it("displays fallback with single character", () => {
      render(
        <Avatar>
          <AvatarFallback>J</AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByText("J")).toBeInTheDocument();
    });

    it("displays fallback with emoji", () => {
      render(
        <Avatar>
          <AvatarFallback>:)</AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByText(":)")).toBeInTheDocument();
    });

    it("displays fallback with custom element", () => {
      render(
        <Avatar>
          <AvatarFallback>
            <span data-testid="custom-fallback">Custom</span>
          </AvatarFallback>
        </Avatar>,
      );
      expect(screen.getByTestId("custom-fallback")).toBeInTheDocument();
    });
  });
});

describe("Avatar composition patterns", () => {
  it("works without AvatarImage", () => {
    render(
      <Avatar data-testid="avatar">
        <AvatarFallback>AB</AvatarFallback>
      </Avatar>,
    );
    expect(screen.getByTestId("avatar")).toBeInTheDocument();
    expect(screen.getByText("AB")).toBeInTheDocument();
  });

  it("accepts multiple children including custom elements", () => {
    render(
      <Avatar data-testid="avatar">
        <AvatarFallback data-testid="fallback">JD</AvatarFallback>
        <span data-testid="extra">Extra</span>
      </Avatar>,
    );
    expect(screen.getByTestId("fallback")).toBeInTheDocument();
    expect(screen.getByTestId("extra")).toBeInTheDocument();
  });
});

describe("Avatar accessibility", () => {
  it("supports role attribute on Avatar", () => {
    render(
      <Avatar role="img" aria-label="User avatar" data-testid="avatar">
        <AvatarFallback>JD</AvatarFallback>
      </Avatar>,
    );
    const avatar = screen.getByTestId("avatar");
    expect(avatar).toHaveAttribute("role", "img");
    expect(avatar).toHaveAttribute("aria-label", "User avatar");
  });

  it("fallback can have aria-label", () => {
    render(
      <Avatar>
        <AvatarFallback aria-label="User initials JD" data-testid="fallback">
          JD
        </AvatarFallback>
      </Avatar>,
    );
    expect(screen.getByTestId("fallback")).toHaveAttribute(
      "aria-label",
      "User initials JD",
    );
  });

  it("supports aria-hidden on decorative avatar", () => {
    render(
      <Avatar aria-hidden="true" data-testid="avatar">
        <AvatarFallback>JD</AvatarFallback>
      </Avatar>,
    );
    expect(screen.getByTestId("avatar")).toHaveAttribute("aria-hidden", "true");
  });

  it("allows screen reader accessible labeling", () => {
    render(
      <Avatar
        data-testid="avatar"
        role="img"
        aria-label="Profile picture for John Doe"
      >
        <AvatarFallback>JD</AvatarFallback>
      </Avatar>,
    );
    const avatar = screen.getByTestId("avatar");
    expect(avatar).toHaveAttribute(
      "aria-label",
      "Profile picture for John Doe",
    );
    expect(avatar).toHaveAttribute("role", "img");
  });
});

describe("Avatar custom sizes", () => {
  it("allows custom size via className on Avatar", () => {
    render(
      <Avatar className="h-20 w-20" data-testid="avatar">
        <AvatarFallback>JD</AvatarFallback>
      </Avatar>,
    );
    const avatar = screen.getByTestId("avatar");
    expect(avatar).toHaveClass("h-20");
    expect(avatar).toHaveClass("w-20");
  });

  it("allows small size via className", () => {
    render(
      <Avatar className="h-6 w-6" data-testid="avatar">
        <AvatarFallback>J</AvatarFallback>
      </Avatar>,
    );
    const avatar = screen.getByTestId("avatar");
    expect(avatar).toHaveClass("h-6");
    expect(avatar).toHaveClass("w-6");
  });

  it("allows large size via className", () => {
    render(
      <Avatar className="h-32 w-32" data-testid="avatar">
        <AvatarFallback>JD</AvatarFallback>
      </Avatar>,
    );
    const avatar = screen.getByTestId("avatar");
    expect(avatar).toHaveClass("h-32");
    expect(avatar).toHaveClass("w-32");
  });

  it("preserves default sizing classes when no custom size provided", () => {
    render(
      <Avatar data-testid="avatar">
        <AvatarFallback>JD</AvatarFallback>
      </Avatar>,
    );
    const avatar = screen.getByTestId("avatar");
    expect(avatar).toHaveClass("h-10");
    expect(avatar).toHaveClass("w-10");
  });
});

describe("Avatar edge cases", () => {
  it("handles empty fallback content", () => {
    render(
      <Avatar>
        <AvatarFallback data-testid="fallback">{""}</AvatarFallback>
      </Avatar>,
    );
    expect(screen.getByTestId("fallback")).toBeInTheDocument();
    expect(screen.getByTestId("fallback")).toBeEmptyDOMElement();
  });

  it("handles special characters in fallback", () => {
    render(
      <Avatar>
        <AvatarFallback>&amp;</AvatarFallback>
      </Avatar>,
    );
    expect(screen.getByText("&")).toBeInTheDocument();
  });

  it("handles long text in fallback", () => {
    render(
      <Avatar>
        <AvatarFallback data-testid="fallback">ABCDEFGHIJ</AvatarFallback>
      </Avatar>,
    );
    expect(screen.getByTestId("fallback")).toHaveTextContent("ABCDEFGHIJ");
  });

  it("handles whitespace in fallback", () => {
    render(
      <Avatar>
        <AvatarFallback data-testid="fallback"> </AvatarFallback>
      </Avatar>,
    );
    expect(screen.getByTestId("fallback")).toBeInTheDocument();
  });

  it("handles numeric content in fallback", () => {
    render(
      <Avatar>
        <AvatarFallback data-testid="fallback">42</AvatarFallback>
      </Avatar>,
    );
    expect(screen.getByTestId("fallback")).toHaveTextContent("42");
  });

  it("handles unicode characters in fallback", () => {
    render(
      <Avatar>
        <AvatarFallback data-testid="fallback">JP</AvatarFallback>
      </Avatar>,
    );
    expect(screen.getByTestId("fallback")).toHaveTextContent("JP");
  });
});

describe("Avatar className merging", () => {
  it("merges custom className with default classes on Avatar", () => {
    render(
      <Avatar className="border-2 border-blue-500" data-testid="avatar">
        <AvatarFallback>JD</AvatarFallback>
      </Avatar>,
    );
    const avatar = screen.getByTestId("avatar");
    expect(avatar).toHaveClass("border-2");
    expect(avatar).toHaveClass("border-blue-500");
    // Default classes should still be present
    expect(avatar).toHaveClass("relative");
    expect(avatar).toHaveClass("flex");
    expect(avatar).toHaveClass("rounded-full");
  });

  it("merges custom className with default classes on AvatarFallback", () => {
    render(
      <Avatar>
        <AvatarFallback
          className="text-blue-500 font-bold"
          data-testid="fallback"
        >
          JD
        </AvatarFallback>
      </Avatar>,
    );
    const fallback = screen.getByTestId("fallback");
    expect(fallback).toHaveClass("text-blue-500");
    expect(fallback).toHaveClass("font-bold");
    // Default classes should still be present
    expect(fallback).toHaveClass("flex");
    expect(fallback).toHaveClass("items-center");
    expect(fallback).toHaveClass("justify-center");
    expect(fallback).toHaveClass("bg-brand-500/10");
  });

  it("custom classes do not override structural defaults", () => {
    render(
      <Avatar className="bg-red-500" data-testid="avatar">
        <AvatarFallback>JD</AvatarFallback>
      </Avatar>,
    );
    const avatar = screen.getByTestId("avatar");
    // Both custom and default should be present (CSS cascade handles priority)
    expect(avatar).toHaveClass("bg-red-500");
    expect(avatar).toHaveClass("overflow-hidden");
    expect(avatar).toHaveClass("shrink-0");
  });
});

describe("Avatar real-world usage patterns", () => {
  it("renders user profile avatar with fallback", () => {
    render(
      <Avatar data-testid="user-avatar">
        <AvatarFallback>CN</AvatarFallback>
      </Avatar>,
    );
    expect(screen.getByTestId("user-avatar")).toBeInTheDocument();
    expect(screen.getByText("CN")).toBeInTheDocument();
  });

  it("renders avatar in a comment/message context with custom size", () => {
    render(
      <div className="flex items-center gap-2">
        <Avatar className="h-8 w-8" data-testid="comment-avatar">
          <AvatarFallback>JD</AvatarFallback>
        </Avatar>
        <span>John Doe</span>
      </div>,
    );
    const avatar = screen.getByTestId("comment-avatar");
    expect(avatar).toHaveClass("h-8");
    expect(avatar).toHaveClass("w-8");
    expect(screen.getByText("JD")).toBeInTheDocument();
    expect(screen.getByText("John Doe")).toBeInTheDocument();
  });

  it("renders avatar with status indicator wrapper", () => {
    render(
      <div className="relative">
        <Avatar data-testid="status-avatar">
          <AvatarFallback>U</AvatarFallback>
        </Avatar>
        <span
          data-testid="status-indicator"
          className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-green-500"
        />
      </div>,
    );
    expect(screen.getByTestId("status-avatar")).toBeInTheDocument();
    expect(screen.getByTestId("status-indicator")).toBeInTheDocument();
  });

  it("renders avatar group", () => {
    render(
      <div className="flex -space-x-2">
        <Avatar data-testid="avatar-1" className="border-2 border-white">
          <AvatarFallback>A</AvatarFallback>
        </Avatar>
        <Avatar data-testid="avatar-2" className="border-2 border-white">
          <AvatarFallback>B</AvatarFallback>
        </Avatar>
        <Avatar data-testid="avatar-3" className="border-2 border-white">
          <AvatarFallback>C</AvatarFallback>
        </Avatar>
      </div>,
    );
    expect(screen.getByTestId("avatar-1")).toBeInTheDocument();
    expect(screen.getByTestId("avatar-2")).toBeInTheDocument();
    expect(screen.getByTestId("avatar-3")).toBeInTheDocument();
    expect(screen.getByText("A")).toBeInTheDocument();
    expect(screen.getByText("B")).toBeInTheDocument();
    expect(screen.getByText("C")).toBeInTheDocument();
  });

  it("renders avatar in header with name", () => {
    render(
      <header className="flex items-center justify-between p-4">
        <div className="flex items-center gap-3">
          <Avatar data-testid="header-avatar">
            <AvatarFallback>MS</AvatarFallback>
          </Avatar>
          <div>
            <p className="font-medium">Mike Smith</p>
            <p className="text-sm text-muted-foreground">mike@example.com</p>
          </div>
        </div>
      </header>,
    );
    expect(screen.getByTestId("header-avatar")).toBeInTheDocument();
    expect(screen.getByText("MS")).toBeInTheDocument();
    expect(screen.getByText("Mike Smith")).toBeInTheDocument();
    expect(screen.getByText("mike@example.com")).toBeInTheDocument();
  });

  it("renders avatar in card component", () => {
    render(
      <div className="rounded-lg border p-4">
        <div className="flex items-center space-x-4">
          <Avatar data-testid="card-avatar" className="h-12 w-12">
            <AvatarFallback className="text-lg">AB</AvatarFallback>
          </Avatar>
          <div>
            <h3 className="font-semibold">Alice Brown</h3>
            <p className="text-sm text-gray-500">Software Engineer</p>
          </div>
        </div>
      </div>,
    );
    const avatar = screen.getByTestId("card-avatar");
    expect(avatar).toHaveClass("h-12");
    expect(avatar).toHaveClass("w-12");
    expect(screen.getByText("AB")).toBeInTheDocument();
  });
});

describe("Avatar component integration", () => {
  it("renders correctly in a list of users", () => {
    const users = [
      { id: 1, name: "Alice", initials: "A" },
      { id: 2, name: "Bob", initials: "B" },
      { id: 3, name: "Charlie", initials: "C" },
    ];

    render(
      <ul>
        {users.map((user) => (
          <li key={user.id} className="flex items-center gap-2 p-2">
            <Avatar data-testid={`avatar-${user.id}`}>
              <AvatarFallback>{user.initials}</AvatarFallback>
            </Avatar>
            <span>{user.name}</span>
          </li>
        ))}
      </ul>,
    );

    users.forEach((user) => {
      expect(screen.getByTestId(`avatar-${user.id}`)).toBeInTheDocument();
      expect(screen.getByText(user.initials)).toBeInTheDocument();
      expect(screen.getByText(user.name)).toBeInTheDocument();
    });
  });

  it("handles dynamic fallback content", () => {
    const getInitials = (name: string) => {
      return name
        .split(" ")
        .map((part) => part[0])
        .join("")
        .toUpperCase();
    };

    render(
      <Avatar data-testid="dynamic-avatar">
        <AvatarFallback>{getInitials("John Doe")}</AvatarFallback>
      </Avatar>,
    );

    expect(screen.getByText("JD")).toBeInTheDocument();
  });
});
