import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { Alert, AlertTitle, AlertDescription } from "../alert";

describe("Alert", () => {
  describe("rendering", () => {
    it("renders with default props", () => {
      render(<Alert>Alert content</Alert>);
      const alert = screen.getByRole("alert");
      expect(alert).toBeInTheDocument();
      expect(alert.tagName).toBe("DIV");
    });

    it("renders children correctly", () => {
      render(<Alert>Test Alert Content</Alert>);
      expect(screen.getByText("Test Alert Content")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(<Alert className="custom-class">Alert</Alert>);
      const alert = screen.getByRole("alert");
      expect(alert).toHaveClass("custom-class");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLDivElement>();
      render(<Alert ref={ref}>Alert</Alert>);
      expect(ref.current).toBeInstanceOf(HTMLDivElement);
    });

    it("spreads additional props to div element", () => {
      render(
        <Alert data-testid="test-alert" aria-label="Custom label">
          Alert
        </Alert>,
      );
      const alert = screen.getByTestId("test-alert");
      expect(alert).toHaveAttribute("aria-label", "Custom label");
    });
  });

  describe("accessibility", () => {
    it('has role="alert" for screen readers', () => {
      render(<Alert>Important message</Alert>);
      const alert = screen.getByRole("alert");
      expect(alert).toBeInTheDocument();
    });

    it("supports aria-live attribute", () => {
      render(<Alert aria-live="assertive">Urgent message</Alert>);
      const alert = screen.getByRole("alert");
      expect(alert).toHaveAttribute("aria-live", "assertive");
    });

    it("supports aria-atomic attribute", () => {
      render(<Alert aria-atomic="true">Atomic alert</Alert>);
      const alert = screen.getByRole("alert");
      expect(alert).toHaveAttribute("aria-atomic", "true");
    });

    it("supports aria-describedby", () => {
      render(
        <>
          <Alert aria-describedby="alert-desc">Alert</Alert>
          <span id="alert-desc">This is an important alert</span>
        </>,
      );
      const alert = screen.getByRole("alert");
      expect(alert).toHaveAttribute("aria-describedby", "alert-desc");
    });

    it("supports aria-labelledby", () => {
      render(
        <Alert aria-labelledby="alert-title">
          <span id="alert-title">Error</span>
          <span>Details of the error</span>
        </Alert>,
      );
      const alert = screen.getByRole("alert");
      expect(alert).toHaveAttribute("aria-labelledby", "alert-title");
    });
  });

  describe("variants", () => {
    it("renders default variant with correct styles", () => {
      render(<Alert variant="default">Default Alert</Alert>);
      const alert = screen.getByRole("alert");
      expect(alert).toHaveClass("bg-background");
      expect(alert).toHaveClass("text-foreground");
    });

    it("renders destructive variant with correct styles", () => {
      render(<Alert variant="destructive">Destructive Alert</Alert>);
      const alert = screen.getByRole("alert");
      expect(alert).toHaveClass("border-destructive/50");
      expect(alert).toHaveClass("text-destructive");
    });

    it("uses default variant when variant prop is not specified", () => {
      render(<Alert>Alert</Alert>);
      const alert = screen.getByRole("alert");
      expect(alert).toHaveClass("bg-background");
      expect(alert).toHaveClass("text-foreground");
    });
  });

  describe("base styles", () => {
    it("has relative positioning", () => {
      render(<Alert>Alert</Alert>);
      expect(screen.getByRole("alert")).toHaveClass("relative");
    });

    it("has full width", () => {
      render(<Alert>Alert</Alert>);
      expect(screen.getByRole("alert")).toHaveClass("w-full");
    });

    it("has rounded corners", () => {
      render(<Alert>Alert</Alert>);
      expect(screen.getByRole("alert")).toHaveClass("rounded-lg");
    });

    it("has border", () => {
      render(<Alert>Alert</Alert>);
      expect(screen.getByRole("alert")).toHaveClass("border");
    });

    it("has padding", () => {
      render(<Alert>Alert</Alert>);
      expect(screen.getByRole("alert")).toHaveClass("p-4");
    });
  });

  describe("icon positioning styles", () => {
    it("has correct positioning for sibling elements after svg", () => {
      render(<Alert>Alert</Alert>);
      const alert = screen.getByRole("alert");
      expect(alert).toHaveClass("[&>svg~*]:pl-7");
    });

    it("has correct positioning for div immediately after svg", () => {
      render(<Alert>Alert</Alert>);
      const alert = screen.getByRole("alert");
      expect(alert).toHaveClass("[&>svg+div]:translate-y-[-3px]");
    });

    it("has absolute positioning for svg icons", () => {
      render(<Alert>Alert</Alert>);
      const alert = screen.getByRole("alert");
      expect(alert).toHaveClass("[&>svg]:absolute");
      expect(alert).toHaveClass("[&>svg]:left-4");
      expect(alert).toHaveClass("[&>svg]:top-4");
    });

    it("has foreground text color for svg icons by default", () => {
      render(<Alert>Alert</Alert>);
      const alert = screen.getByRole("alert");
      expect(alert).toHaveClass("[&>svg]:text-foreground");
    });

    it("has destructive text color for svg icons in destructive variant", () => {
      render(<Alert variant="destructive">Alert</Alert>);
      const alert = screen.getByRole("alert");
      expect(alert).toHaveClass("[&>svg]:text-destructive");
    });
  });

  describe("displayName", () => {
    it("has correct displayName for debugging", () => {
      expect(Alert.displayName).toBe("Alert");
    });
  });
});

describe("AlertTitle", () => {
  describe("rendering", () => {
    it("renders as h5 element", () => {
      render(<AlertTitle>Title</AlertTitle>);
      const title = screen.getByRole("heading", { level: 5 });
      expect(title).toBeInTheDocument();
      expect(title.tagName).toBe("H5");
    });

    it("renders children correctly", () => {
      render(<AlertTitle>Alert Title Text</AlertTitle>);
      expect(screen.getByText("Alert Title Text")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(<AlertTitle className="custom-title">Title</AlertTitle>);
      const title = screen.getByRole("heading", { level: 5 });
      expect(title).toHaveClass("custom-title");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLParagraphElement>();
      render(<AlertTitle ref={ref}>Title</AlertTitle>);
      expect(ref.current).toBeInstanceOf(HTMLHeadingElement);
    });

    it("spreads additional props to heading element", () => {
      render(
        <AlertTitle data-testid="test-title" id="alert-title">
          Title
        </AlertTitle>,
      );
      const title = screen.getByTestId("test-title");
      expect(title).toHaveAttribute("id", "alert-title");
    });
  });

  describe("base styles", () => {
    it("has bottom margin", () => {
      render(<AlertTitle>Title</AlertTitle>);
      expect(screen.getByRole("heading", { level: 5 })).toHaveClass("mb-1");
    });

    it("has medium font weight", () => {
      render(<AlertTitle>Title</AlertTitle>);
      expect(screen.getByRole("heading", { level: 5 })).toHaveClass(
        "font-medium",
      );
    });

    it("has no line height leading", () => {
      render(<AlertTitle>Title</AlertTitle>);
      expect(screen.getByRole("heading", { level: 5 })).toHaveClass(
        "leading-none",
      );
    });

    it("has tight letter tracking", () => {
      render(<AlertTitle>Title</AlertTitle>);
      expect(screen.getByRole("heading", { level: 5 })).toHaveClass(
        "tracking-tight",
      );
    });
  });

  describe("displayName", () => {
    it("has correct displayName for debugging", () => {
      expect(AlertTitle.displayName).toBe("AlertTitle");
    });
  });
});

describe("AlertDescription", () => {
  describe("rendering", () => {
    it("renders as div element", () => {
      render(
        <AlertDescription data-testid="desc">Description</AlertDescription>,
      );
      const description = screen.getByTestId("desc");
      expect(description.tagName).toBe("DIV");
    });

    it("renders children correctly", () => {
      render(<AlertDescription>Alert description text</AlertDescription>);
      expect(screen.getByText("Alert description text")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(
        <AlertDescription className="custom-description">
          Description
        </AlertDescription>,
      );
      const description = screen.getByText("Description");
      expect(description).toHaveClass("custom-description");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLParagraphElement>();
      render(<AlertDescription ref={ref}>Description</AlertDescription>);
      expect(ref.current).toBeInstanceOf(HTMLDivElement);
    });

    it("spreads additional props to div element", () => {
      render(
        <AlertDescription data-testid="test-desc" id="alert-desc">
          Description
        </AlertDescription>,
      );
      const description = screen.getByTestId("test-desc");
      expect(description).toHaveAttribute("id", "alert-desc");
    });
  });

  describe("base styles", () => {
    it("has small text size", () => {
      render(<AlertDescription>Description</AlertDescription>);
      expect(screen.getByText("Description")).toHaveClass("text-sm");
    });

    it("has relaxed line height for nested paragraphs", () => {
      render(<AlertDescription>Description</AlertDescription>);
      expect(screen.getByText("Description")).toHaveClass(
        "[&_p]:leading-relaxed",
      );
    });
  });

  describe("displayName", () => {
    it("has correct displayName for debugging", () => {
      expect(AlertDescription.displayName).toBe("AlertDescription");
    });
  });
});

describe("Alert composition", () => {
  describe("full alert structure", () => {
    it("renders complete alert with all subcomponents", () => {
      render(
        <Alert>
          <AlertTitle>Test Title</AlertTitle>
          <AlertDescription>Test description text</AlertDescription>
        </Alert>,
      );

      expect(screen.getByRole("alert")).toBeInTheDocument();
      expect(screen.getByRole("heading", { level: 5 })).toHaveTextContent(
        "Test Title",
      );
      expect(screen.getByText("Test description text")).toBeInTheDocument();
    });

    it("maintains proper DOM hierarchy", () => {
      render(
        <Alert data-testid="alert">
          <AlertTitle>Title</AlertTitle>
          <AlertDescription data-testid="description">
            Description
          </AlertDescription>
        </Alert>,
      );

      const alert = screen.getByTestId("alert");
      const title = screen.getByRole("heading", { level: 5 });
      const description = screen.getByTestId("description");

      expect(alert).toContainElement(title);
      expect(alert).toContainElement(description);
    });

    it("renders alert with icon", () => {
      render(
        <Alert>
          <svg data-testid="icon" />
          <AlertTitle>With Icon</AlertTitle>
          <AlertDescription>Description with icon</AlertDescription>
        </Alert>,
      );

      expect(screen.getByTestId("icon")).toBeInTheDocument();
      expect(screen.getByRole("heading", { level: 5 })).toHaveTextContent(
        "With Icon",
      );
      expect(screen.getByText("Description with icon")).toBeInTheDocument();
    });
  });

  describe("partial alert structure", () => {
    it("renders alert with only title", () => {
      render(
        <Alert>
          <AlertTitle>Title Only</AlertTitle>
        </Alert>,
      );

      expect(screen.getByRole("alert")).toBeInTheDocument();
      expect(screen.getByText("Title Only")).toBeInTheDocument();
    });

    it("renders alert with only description", () => {
      render(
        <Alert>
          <AlertDescription>Description only</AlertDescription>
        </Alert>,
      );

      expect(screen.getByRole("alert")).toBeInTheDocument();
      expect(screen.getByText("Description only")).toBeInTheDocument();
    });

    it("renders alert with only icon and description", () => {
      render(
        <Alert>
          <svg data-testid="icon" />
          <AlertDescription>Icon with description</AlertDescription>
        </Alert>,
      );

      expect(screen.getByRole("alert")).toBeInTheDocument();
      expect(screen.getByTestId("icon")).toBeInTheDocument();
      expect(screen.getByText("Icon with description")).toBeInTheDocument();
    });
  });

  describe("className merging", () => {
    it("merges custom className with base styles on all components", () => {
      render(
        <Alert className="alert-custom" data-testid="alert">
          <AlertTitle className="title-custom">Title</AlertTitle>
          <AlertDescription className="desc-custom">
            Description
          </AlertDescription>
        </Alert>,
      );

      const alert = screen.getByTestId("alert");
      const title = screen.getByRole("heading", { level: 5 });
      const description = screen.getByText("Description");

      // Custom classes applied
      expect(alert).toHaveClass("alert-custom");
      expect(title).toHaveClass("title-custom");
      expect(description).toHaveClass("desc-custom");

      // Base styles preserved
      expect(alert).toHaveClass("rounded-lg");
      expect(title).toHaveClass("font-medium");
      expect(description).toHaveClass("text-sm");
    });
  });

  describe("variant with composition", () => {
    it("renders destructive alert with all subcomponents", () => {
      render(
        <Alert variant="destructive" data-testid="alert">
          <svg data-testid="icon" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>Something went wrong</AlertDescription>
        </Alert>,
      );

      const alert = screen.getByTestId("alert");
      expect(alert).toHaveClass("border-destructive/50");
      expect(alert).toHaveClass("text-destructive");
      expect(alert).toHaveClass("[&>svg]:text-destructive");
    });
  });
});

describe("Alert edge cases", () => {
  describe("empty states", () => {
    it("renders empty alert", () => {
      render(<Alert data-testid="alert" />);
      expect(screen.getByTestId("alert")).toBeInTheDocument();
    });

    it("renders empty title", () => {
      render(<AlertTitle data-testid="title" />);
      expect(screen.getByTestId("title")).toBeInTheDocument();
    });

    it("renders empty description", () => {
      render(<AlertDescription data-testid="description" />);
      expect(screen.getByTestId("description")).toBeInTheDocument();
    });
  });

  describe("complex children", () => {
    it("renders nested elements in alert", () => {
      render(
        <Alert>
          <AlertDescription>
            <div>
              <span>
                <strong>Deeply nested content</strong>
              </span>
            </div>
          </AlertDescription>
        </Alert>,
      );

      expect(screen.getByText("Deeply nested content")).toBeInTheDocument();
    });

    it("renders multiple children in description", () => {
      render(
        <AlertDescription data-testid="description">
          <p>First paragraph</p>
          <p>Second paragraph</p>
          <p>Third paragraph</p>
        </AlertDescription>,
      );

      expect(screen.getByText("First paragraph")).toBeInTheDocument();
      expect(screen.getByText("Second paragraph")).toBeInTheDocument();
      expect(screen.getByText("Third paragraph")).toBeInTheDocument();
    });

    it("renders links in alert description", () => {
      render(
        <Alert>
          <AlertDescription>
            Click <a href="/help">here</a> for more info
          </AlertDescription>
        </Alert>,
      );

      expect(screen.getByRole("link", { name: "here" })).toBeInTheDocument();
    });

    it("renders code blocks in alert description", () => {
      render(
        <Alert>
          <AlertDescription>
            Run <code data-testid="code">npm install</code> to fix this
          </AlertDescription>
        </Alert>,
      );

      expect(screen.getByTestId("code")).toHaveTextContent("npm install");
    });
  });

  describe("multiple refs", () => {
    it("supports refs on multiple alert subcomponents simultaneously", () => {
      const alertRef = createRef<HTMLDivElement>();
      const titleRef = createRef<HTMLParagraphElement>();
      const descRef = createRef<HTMLParagraphElement>();

      render(
        <Alert ref={alertRef}>
          <AlertTitle ref={titleRef}>Title</AlertTitle>
          <AlertDescription ref={descRef}>Description</AlertDescription>
        </Alert>,
      );

      expect(alertRef.current).toBeInstanceOf(HTMLDivElement);
      expect(titleRef.current).toBeInstanceOf(HTMLHeadingElement);
      expect(descRef.current).toBeInstanceOf(HTMLDivElement);
    });
  });

  describe("id and aria linking", () => {
    it("supports linking title to alert via aria-labelledby", () => {
      render(
        <Alert aria-labelledby="my-alert-title">
          <AlertTitle id="my-alert-title">Linked Title</AlertTitle>
          <AlertDescription>Description</AlertDescription>
        </Alert>,
      );

      const alert = screen.getByRole("alert");
      expect(alert).toHaveAttribute("aria-labelledby", "my-alert-title");
    });

    it("supports linking description to alert via aria-describedby", () => {
      render(
        <Alert aria-describedby="my-alert-desc">
          <AlertTitle>Title</AlertTitle>
          <AlertDescription id="my-alert-desc">
            Linked Description
          </AlertDescription>
        </Alert>,
      );

      const alert = screen.getByRole("alert");
      expect(alert).toHaveAttribute("aria-describedby", "my-alert-desc");
    });
  });
});

describe("Alert with icons", () => {
  it("renders correctly with Lucide-style icon", () => {
    render(
      <Alert>
        <svg
          data-testid="lucide-icon"
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <circle cx="12" cy="12" r="10" />
        </svg>
        <AlertTitle>Info</AlertTitle>
        <AlertDescription>This is an informational message.</AlertDescription>
      </Alert>,
    );

    expect(screen.getByTestId("lucide-icon")).toBeInTheDocument();
    expect(screen.getByText("Info")).toBeInTheDocument();
    expect(
      screen.getByText("This is an informational message."),
    ).toBeInTheDocument();
  });

  it("icon is positioned absolutely within alert", () => {
    render(
      <Alert data-testid="alert">
        <svg data-testid="icon" />
        <AlertTitle>With Icon</AlertTitle>
      </Alert>,
    );

    const alert = screen.getByTestId("alert");
    // These classes ensure the icon is absolutely positioned
    expect(alert).toHaveClass("[&>svg]:absolute");
    expect(alert).toHaveClass("[&>svg]:left-4");
    expect(alert).toHaveClass("[&>svg]:top-4");
  });

  it("content after icon has left padding", () => {
    render(
      <Alert data-testid="alert">
        <svg data-testid="icon" />
        <AlertTitle>Title After Icon</AlertTitle>
      </Alert>,
    );

    const alert = screen.getByTestId("alert");
    // This class ensures content following an svg has left padding
    expect(alert).toHaveClass("[&>svg~*]:pl-7");
  });
});
