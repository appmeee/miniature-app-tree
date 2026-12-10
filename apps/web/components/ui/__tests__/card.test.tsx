import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "../card";

describe("Card", () => {
  describe("rendering", () => {
    it("renders with default props", () => {
      render(<Card data-testid="card">Card content</Card>);
      const card = screen.getByTestId("card");
      expect(card).toBeInTheDocument();
      expect(card.tagName).toBe("DIV");
    });

    it("renders children correctly", () => {
      render(<Card>Test Card Content</Card>);
      expect(screen.getByText("Test Card Content")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(
        <Card className="custom-class" data-testid="card">
          Card
        </Card>,
      );
      const card = screen.getByTestId("card");
      expect(card).toHaveClass("custom-class");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLDivElement>();
      render(<Card ref={ref}>Card</Card>);
      expect(ref.current).toBeInstanceOf(HTMLDivElement);
    });

    it("spreads additional props to div element", () => {
      render(
        <Card data-testid="test-card" aria-label="Custom label">
          Card
        </Card>,
      );
      const card = screen.getByTestId("test-card");
      expect(card).toHaveAttribute("aria-label", "Custom label");
    });
  });

  describe("base styles", () => {
    it("has rounded corners", () => {
      render(<Card data-testid="card">Card</Card>);
      expect(screen.getByTestId("card")).toHaveClass("rounded-lg");
    });

    it("has border styles", () => {
      render(<Card data-testid="card">Card</Card>);
      const card = screen.getByTestId("card");
      expect(card).toHaveClass("border");
      expect(card).toHaveClass("border-border/50");
    });

    it("has background styles", () => {
      render(<Card data-testid="card">Card</Card>);
      const card = screen.getByTestId("card");
      expect(card).toHaveClass("bg-card/95");
      expect(card).toHaveClass("backdrop-blur-sm");
    });

    it("has text color", () => {
      render(<Card data-testid="card">Card</Card>);
      expect(screen.getByTestId("card")).toHaveClass("text-card-foreground");
    });

    it("has shadow", () => {
      render(<Card data-testid="card">Card</Card>);
      expect(screen.getByTestId("card")).toHaveClass("shadow-sm");
    });
  });

  describe("displayName", () => {
    it("has correct displayName for debugging", () => {
      expect(Card.displayName).toBe("Card");
    });
  });
});

describe("CardHeader", () => {
  describe("rendering", () => {
    it("renders with default props", () => {
      render(<CardHeader data-testid="card-header">Header</CardHeader>);
      const header = screen.getByTestId("card-header");
      expect(header).toBeInTheDocument();
      expect(header.tagName).toBe("DIV");
    });

    it("renders children correctly", () => {
      render(<CardHeader>Header Content</CardHeader>);
      expect(screen.getByText("Header Content")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(
        <CardHeader className="custom-header" data-testid="card-header">
          Header
        </CardHeader>,
      );
      const header = screen.getByTestId("card-header");
      expect(header).toHaveClass("custom-header");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLDivElement>();
      render(<CardHeader ref={ref}>Header</CardHeader>);
      expect(ref.current).toBeInstanceOf(HTMLDivElement);
    });

    it("spreads additional props to div element", () => {
      render(
        <CardHeader data-testid="test-header" role="banner">
          Header
        </CardHeader>,
      );
      const header = screen.getByTestId("test-header");
      expect(header).toHaveAttribute("role", "banner");
    });
  });

  describe("base styles", () => {
    it("has flex column layout", () => {
      render(<CardHeader data-testid="card-header">Header</CardHeader>);
      const header = screen.getByTestId("card-header");
      expect(header).toHaveClass("flex");
      expect(header).toHaveClass("flex-col");
    });

    it("has vertical spacing", () => {
      render(<CardHeader data-testid="card-header">Header</CardHeader>);
      expect(screen.getByTestId("card-header")).toHaveClass("space-y-1.5");
    });

    it("has padding", () => {
      render(<CardHeader data-testid="card-header">Header</CardHeader>);
      expect(screen.getByTestId("card-header")).toHaveClass("p-6");
    });
  });

  describe("displayName", () => {
    it("has correct displayName for debugging", () => {
      expect(CardHeader.displayName).toBe("CardHeader");
    });
  });
});

describe("CardTitle", () => {
  describe("rendering", () => {
    it("renders as h3 element", () => {
      render(<CardTitle>Title</CardTitle>);
      const title = screen.getByRole("heading", { level: 3 });
      expect(title).toBeInTheDocument();
      expect(title.tagName).toBe("H3");
    });

    it("renders children correctly", () => {
      render(<CardTitle>Card Title Text</CardTitle>);
      expect(screen.getByText("Card Title Text")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(<CardTitle className="custom-title">Title</CardTitle>);
      const title = screen.getByRole("heading", { level: 3 });
      expect(title).toHaveClass("custom-title");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLParagraphElement>();
      render(<CardTitle ref={ref}>Title</CardTitle>);
      expect(ref.current).toBeInstanceOf(HTMLHeadingElement);
    });

    it("spreads additional props to heading element", () => {
      render(
        <CardTitle data-testid="test-title" id="card-title">
          Title
        </CardTitle>,
      );
      const title = screen.getByTestId("test-title");
      expect(title).toHaveAttribute("id", "card-title");
    });
  });

  describe("base styles", () => {
    it("has correct font size", () => {
      render(<CardTitle>Title</CardTitle>);
      expect(screen.getByRole("heading", { level: 3 })).toHaveClass("text-2xl");
    });

    it("has semibold font weight", () => {
      render(<CardTitle>Title</CardTitle>);
      expect(screen.getByRole("heading", { level: 3 })).toHaveClass(
        "font-semibold",
      );
    });

    it("has no line height leading", () => {
      render(<CardTitle>Title</CardTitle>);
      expect(screen.getByRole("heading", { level: 3 })).toHaveClass(
        "leading-none",
      );
    });

    it("has tight letter tracking", () => {
      render(<CardTitle>Title</CardTitle>);
      expect(screen.getByRole("heading", { level: 3 })).toHaveClass(
        "tracking-tight",
      );
    });
  });

  describe("displayName", () => {
    it("has correct displayName for debugging", () => {
      expect(CardTitle.displayName).toBe("CardTitle");
    });
  });
});

describe("CardDescription", () => {
  describe("rendering", () => {
    it("renders as p element", () => {
      render(<CardDescription>Description</CardDescription>);
      const description = screen.getByText("Description");
      expect(description.tagName).toBe("P");
    });

    it("renders children correctly", () => {
      render(<CardDescription>Card description text</CardDescription>);
      expect(screen.getByText("Card description text")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(
        <CardDescription className="custom-description">
          Description
        </CardDescription>,
      );
      const description = screen.getByText("Description");
      expect(description).toHaveClass("custom-description");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLParagraphElement>();
      render(<CardDescription ref={ref}>Description</CardDescription>);
      expect(ref.current).toBeInstanceOf(HTMLParagraphElement);
    });

    it("spreads additional props to p element", () => {
      render(
        <CardDescription data-testid="test-desc" id="card-desc">
          Description
        </CardDescription>,
      );
      const description = screen.getByTestId("test-desc");
      expect(description).toHaveAttribute("id", "card-desc");
    });
  });

  describe("base styles", () => {
    it("has small text size", () => {
      render(<CardDescription>Description</CardDescription>);
      expect(screen.getByText("Description")).toHaveClass("text-sm");
    });

    it("has muted foreground color", () => {
      render(<CardDescription>Description</CardDescription>);
      expect(screen.getByText("Description")).toHaveClass(
        "text-muted-foreground",
      );
    });
  });

  describe("displayName", () => {
    it("has correct displayName for debugging", () => {
      expect(CardDescription.displayName).toBe("CardDescription");
    });
  });
});

describe("CardContent", () => {
  describe("rendering", () => {
    it("renders with default props", () => {
      render(<CardContent data-testid="card-content">Content</CardContent>);
      const content = screen.getByTestId("card-content");
      expect(content).toBeInTheDocument();
      expect(content.tagName).toBe("DIV");
    });

    it("renders children correctly", () => {
      render(<CardContent>Card content text</CardContent>);
      expect(screen.getByText("Card content text")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(
        <CardContent className="custom-content" data-testid="card-content">
          Content
        </CardContent>,
      );
      const content = screen.getByTestId("card-content");
      expect(content).toHaveClass("custom-content");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLDivElement>();
      render(<CardContent ref={ref}>Content</CardContent>);
      expect(ref.current).toBeInstanceOf(HTMLDivElement);
    });

    it("spreads additional props to div element", () => {
      render(
        <CardContent data-testid="test-content" role="main">
          Content
        </CardContent>,
      );
      const content = screen.getByTestId("test-content");
      expect(content).toHaveAttribute("role", "main");
    });
  });

  describe("base styles", () => {
    it("has horizontal padding", () => {
      render(<CardContent data-testid="card-content">Content</CardContent>);
      expect(screen.getByTestId("card-content")).toHaveClass("p-6");
    });

    it("has no top padding", () => {
      render(<CardContent data-testid="card-content">Content</CardContent>);
      expect(screen.getByTestId("card-content")).toHaveClass("pt-0");
    });
  });

  describe("displayName", () => {
    it("has correct displayName for debugging", () => {
      expect(CardContent.displayName).toBe("CardContent");
    });
  });
});

describe("CardFooter", () => {
  describe("rendering", () => {
    it("renders with default props", () => {
      render(<CardFooter data-testid="card-footer">Footer</CardFooter>);
      const footer = screen.getByTestId("card-footer");
      expect(footer).toBeInTheDocument();
      expect(footer.tagName).toBe("DIV");
    });

    it("renders children correctly", () => {
      render(<CardFooter>Card footer text</CardFooter>);
      expect(screen.getByText("Card footer text")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(
        <CardFooter className="custom-footer" data-testid="card-footer">
          Footer
        </CardFooter>,
      );
      const footer = screen.getByTestId("card-footer");
      expect(footer).toHaveClass("custom-footer");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLDivElement>();
      render(<CardFooter ref={ref}>Footer</CardFooter>);
      expect(ref.current).toBeInstanceOf(HTMLDivElement);
    });

    it("spreads additional props to div element", () => {
      render(
        <CardFooter data-testid="test-footer" role="contentinfo">
          Footer
        </CardFooter>,
      );
      const footer = screen.getByTestId("test-footer");
      expect(footer).toHaveAttribute("role", "contentinfo");
    });
  });

  describe("base styles", () => {
    it("has flex layout", () => {
      render(<CardFooter data-testid="card-footer">Footer</CardFooter>);
      expect(screen.getByTestId("card-footer")).toHaveClass("flex");
    });

    it("has vertically centered items", () => {
      render(<CardFooter data-testid="card-footer">Footer</CardFooter>);
      expect(screen.getByTestId("card-footer")).toHaveClass("items-center");
    });

    it("has horizontal padding", () => {
      render(<CardFooter data-testid="card-footer">Footer</CardFooter>);
      expect(screen.getByTestId("card-footer")).toHaveClass("p-6");
    });

    it("has no top padding", () => {
      render(<CardFooter data-testid="card-footer">Footer</CardFooter>);
      expect(screen.getByTestId("card-footer")).toHaveClass("pt-0");
    });
  });

  describe("displayName", () => {
    it("has correct displayName for debugging", () => {
      expect(CardFooter.displayName).toBe("CardFooter");
    });
  });
});

describe("Card composition", () => {
  describe("full card structure", () => {
    it("renders complete card with all subcomponents", () => {
      render(
        <Card data-testid="card">
          <CardHeader data-testid="header">
            <CardTitle>Test Title</CardTitle>
            <CardDescription>Test description</CardDescription>
          </CardHeader>
          <CardContent data-testid="content">
            <p>Main content</p>
          </CardContent>
          <CardFooter data-testid="footer">
            <button>Action</button>
          </CardFooter>
        </Card>,
      );

      expect(screen.getByTestId("card")).toBeInTheDocument();
      expect(screen.getByTestId("header")).toBeInTheDocument();
      expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(
        "Test Title",
      );
      expect(screen.getByText("Test description")).toBeInTheDocument();
      expect(screen.getByTestId("content")).toBeInTheDocument();
      expect(screen.getByText("Main content")).toBeInTheDocument();
      expect(screen.getByTestId("footer")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Action" }),
      ).toBeInTheDocument();
    });

    it("maintains proper DOM hierarchy", () => {
      render(
        <Card data-testid="card">
          <CardHeader data-testid="header">
            <CardTitle>Title</CardTitle>
          </CardHeader>
          <CardContent data-testid="content">Content</CardContent>
          <CardFooter data-testid="footer">Footer</CardFooter>
        </Card>,
      );

      const card = screen.getByTestId("card");
      const header = screen.getByTestId("header");
      const content = screen.getByTestId("content");
      const footer = screen.getByTestId("footer");

      expect(card).toContainElement(header);
      expect(card).toContainElement(content);
      expect(card).toContainElement(footer);
    });

    it("allows custom content in each section", () => {
      render(
        <Card>
          <CardHeader>
            <div data-testid="custom-header-content">Custom Header</div>
          </CardHeader>
          <CardContent>
            <div data-testid="custom-main-content">
              <img src="test.jpg" alt="Test" />
              <p>Paragraph</p>
            </div>
          </CardContent>
          <CardFooter>
            <div data-testid="custom-footer-content">
              <button>Cancel</button>
              <button>Submit</button>
            </div>
          </CardFooter>
        </Card>,
      );

      expect(screen.getByTestId("custom-header-content")).toBeInTheDocument();
      expect(screen.getByTestId("custom-main-content")).toBeInTheDocument();
      expect(screen.getByTestId("custom-footer-content")).toBeInTheDocument();
      expect(screen.getByRole("img", { name: "Test" })).toBeInTheDocument();
      expect(screen.getAllByRole("button")).toHaveLength(2);
    });
  });

  describe("partial card structure", () => {
    it("renders card with only header and content", () => {
      render(
        <Card data-testid="card">
          <CardHeader>
            <CardTitle>Title Only</CardTitle>
          </CardHeader>
          <CardContent>Content only</CardContent>
        </Card>,
      );

      expect(screen.getByTestId("card")).toBeInTheDocument();
      expect(screen.getByText("Title Only")).toBeInTheDocument();
      expect(screen.getByText("Content only")).toBeInTheDocument();
    });

    it("renders card with only content", () => {
      render(
        <Card data-testid="card">
          <CardContent>Just content</CardContent>
        </Card>,
      );

      expect(screen.getByTestId("card")).toBeInTheDocument();
      expect(screen.getByText("Just content")).toBeInTheDocument();
    });

    it("renders card with header without title", () => {
      render(
        <Card data-testid="card">
          <CardHeader>
            <CardDescription>Description without title</CardDescription>
          </CardHeader>
        </Card>,
      );

      expect(screen.getByTestId("card")).toBeInTheDocument();
      expect(screen.getByText("Description without title")).toBeInTheDocument();
    });
  });

  describe("accessibility in composition", () => {
    it("maintains accessible heading structure", () => {
      render(
        <Card>
          <CardHeader>
            <CardTitle>Accessible Card</CardTitle>
            <CardDescription>Description for screen readers</CardDescription>
          </CardHeader>
          <CardContent>
            <p>Content accessible to all users</p>
          </CardContent>
        </Card>,
      );

      const heading = screen.getByRole("heading", { level: 3 });
      expect(heading).toHaveTextContent("Accessible Card");
    });

    it("supports aria attributes on card components", () => {
      render(
        <Card aria-labelledby="card-title" data-testid="card">
          <CardHeader>
            <CardTitle id="card-title">Labeled Card</CardTitle>
          </CardHeader>
        </Card>,
      );

      const card = screen.getByTestId("card");
      expect(card).toHaveAttribute("aria-labelledby", "card-title");
    });

    it("supports role attribute for semantic meaning", () => {
      render(
        <Card role="article" data-testid="card">
          <CardContent>Article content</CardContent>
        </Card>,
      );

      expect(screen.getByRole("article")).toBeInTheDocument();
    });
  });

  describe("className merging", () => {
    it("merges custom className with base styles on all components", () => {
      render(
        <Card className="card-custom" data-testid="card">
          <CardHeader className="header-custom" data-testid="header">
            <CardTitle className="title-custom">Title</CardTitle>
            <CardDescription className="desc-custom">
              Description
            </CardDescription>
          </CardHeader>
          <CardContent className="content-custom" data-testid="content">
            Content
          </CardContent>
          <CardFooter className="footer-custom" data-testid="footer">
            Footer
          </CardFooter>
        </Card>,
      );

      const card = screen.getByTestId("card");
      const header = screen.getByTestId("header");
      const title = screen.getByRole("heading", { level: 3 });
      const description = screen.getByText("Description");
      const content = screen.getByTestId("content");
      const footer = screen.getByTestId("footer");

      // Custom classes applied
      expect(card).toHaveClass("card-custom");
      expect(header).toHaveClass("header-custom");
      expect(title).toHaveClass("title-custom");
      expect(description).toHaveClass("desc-custom");
      expect(content).toHaveClass("content-custom");
      expect(footer).toHaveClass("footer-custom");

      // Base styles preserved
      expect(card).toHaveClass("rounded-lg");
      expect(header).toHaveClass("flex");
      expect(title).toHaveClass("text-2xl");
      expect(description).toHaveClass("text-sm");
      expect(content).toHaveClass("p-6");
      expect(footer).toHaveClass("flex");
    });
  });
});

describe("Card edge cases", () => {
  describe("empty states", () => {
    it("renders empty card", () => {
      render(<Card data-testid="card" />);
      expect(screen.getByTestId("card")).toBeInTheDocument();
    });

    it("renders empty header", () => {
      render(<CardHeader data-testid="header" />);
      expect(screen.getByTestId("header")).toBeInTheDocument();
    });

    it("renders empty content", () => {
      render(<CardContent data-testid="content" />);
      expect(screen.getByTestId("content")).toBeInTheDocument();
    });

    it("renders empty footer", () => {
      render(<CardFooter data-testid="footer" />);
      expect(screen.getByTestId("footer")).toBeInTheDocument();
    });
  });

  describe("complex children", () => {
    it("renders nested elements in card", () => {
      render(
        <Card data-testid="card">
          <CardContent>
            <div>
              <span>
                <strong>Deeply nested content</strong>
              </span>
            </div>
          </CardContent>
        </Card>,
      );

      expect(screen.getByText("Deeply nested content")).toBeInTheDocument();
    });

    it("renders multiple children in content", () => {
      render(
        <CardContent data-testid="content">
          <p>First paragraph</p>
          <p>Second paragraph</p>
          <p>Third paragraph</p>
        </CardContent>,
      );

      expect(screen.getByText("First paragraph")).toBeInTheDocument();
      expect(screen.getByText("Second paragraph")).toBeInTheDocument();
      expect(screen.getByText("Third paragraph")).toBeInTheDocument();
    });

    it("renders interactive elements in footer", () => {
      render(
        <CardFooter data-testid="footer">
          <button>Button 1</button>
          <a href="/link">Link 1</a>
          <input type="text" placeholder="Input" />
        </CardFooter>,
      );

      expect(
        screen.getByRole("button", { name: "Button 1" }),
      ).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Link 1" })).toBeInTheDocument();
      expect(screen.getByPlaceholderText("Input")).toBeInTheDocument();
    });
  });

  describe("multiple refs", () => {
    it("supports refs on multiple card subcomponents simultaneously", () => {
      const cardRef = createRef<HTMLDivElement>();
      const headerRef = createRef<HTMLDivElement>();
      const contentRef = createRef<HTMLDivElement>();
      const footerRef = createRef<HTMLDivElement>();

      render(
        <Card ref={cardRef}>
          <CardHeader ref={headerRef}>Header</CardHeader>
          <CardContent ref={contentRef}>Content</CardContent>
          <CardFooter ref={footerRef}>Footer</CardFooter>
        </Card>,
      );

      expect(cardRef.current).toBeInstanceOf(HTMLDivElement);
      expect(headerRef.current).toBeInstanceOf(HTMLDivElement);
      expect(contentRef.current).toBeInstanceOf(HTMLDivElement);
      expect(footerRef.current).toBeInstanceOf(HTMLDivElement);
    });
  });
});
