import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
} from "../table";

describe("Table", () => {
  describe("rendering", () => {
    it("renders with default props", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const table = screen.getByRole("table");
      expect(table).toBeInTheDocument();
      expect(table.tagName).toBe("TABLE");
    });

    it("renders children correctly", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>Test Cell</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByText("Test Cell")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(
        <Table className="custom-table-class">
          <TableBody>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const table = screen.getByRole("table");
      expect(table).toHaveClass("custom-table-class");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLTableElement>();
      render(
        <Table ref={ref}>
          <TableBody>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(ref.current).toBeInstanceOf(HTMLTableElement);
    });

    it("spreads additional props to table element", () => {
      render(
        <Table data-testid="test-table" aria-label="Test table">
          <TableBody>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const table = screen.getByTestId("test-table");
      expect(table).toHaveAttribute("aria-label", "Test table");
    });

    it("wraps table in overflow container", () => {
      render(
        <Table data-testid="test-table">
          <TableBody>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const table = screen.getByTestId("test-table");
      const wrapper = table.parentElement;
      expect(wrapper).toHaveClass("relative");
      expect(wrapper).toHaveClass("w-full");
      expect(wrapper).toHaveClass("overflow-auto");
    });
  });

  describe("base styles", () => {
    it("has full width", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByRole("table")).toHaveClass("w-full");
    });

    it("has caption-bottom style", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByRole("table")).toHaveClass("caption-bottom");
    });

    it("has small text size", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByRole("table")).toHaveClass("text-sm");
    });
  });

  describe("displayName", () => {
    it("has correct displayName for debugging", () => {
      expect(Table.displayName).toBe("Table");
    });
  });
});

describe("TableHeader", () => {
  describe("rendering", () => {
    it("renders as thead element", () => {
      render(
        <Table>
          <TableHeader data-testid="table-header">
            <TableRow>
              <TableHead>Header</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const header = screen.getByTestId("table-header");
      expect(header).toBeInTheDocument();
      expect(header.tagName).toBe("THEAD");
    });

    it("renders children correctly", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Header Content</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByText("Header Content")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(
        <Table>
          <TableHeader className="custom-header" data-testid="table-header">
            <TableRow>
              <TableHead>Header</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const header = screen.getByTestId("table-header");
      expect(header).toHaveClass("custom-header");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLTableSectionElement>();
      render(
        <Table>
          <TableHeader ref={ref}>
            <TableRow>
              <TableHead>Header</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(ref.current).toBeInstanceOf(HTMLTableSectionElement);
      expect(ref.current?.tagName).toBe("THEAD");
    });

    it("spreads additional props to thead element", () => {
      render(
        <Table>
          <TableHeader data-testid="test-header" role="rowgroup">
            <TableRow>
              <TableHead>Header</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const header = screen.getByTestId("test-header");
      expect(header).toHaveAttribute("role", "rowgroup");
    });
  });

  describe("base styles", () => {
    it("applies border-b to rows", () => {
      render(
        <Table>
          <TableHeader data-testid="table-header">
            <TableRow>
              <TableHead>Header</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const header = screen.getByTestId("table-header");
      expect(header).toHaveClass("[&_tr]:border-b");
    });
  });

  describe("displayName", () => {
    it("has correct displayName for debugging", () => {
      expect(TableHeader.displayName).toBe("TableHeader");
    });
  });
});

describe("TableBody", () => {
  describe("rendering", () => {
    it("renders as tbody element", () => {
      render(
        <Table>
          <TableBody data-testid="table-body">
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const body = screen.getByTestId("table-body");
      expect(body).toBeInTheDocument();
      expect(body.tagName).toBe("TBODY");
    });

    it("renders children correctly", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>Body Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByText("Body Content")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(
        <Table>
          <TableBody className="custom-body" data-testid="table-body">
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const body = screen.getByTestId("table-body");
      expect(body).toHaveClass("custom-body");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLTableSectionElement>();
      render(
        <Table>
          <TableBody ref={ref}>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(ref.current).toBeInstanceOf(HTMLTableSectionElement);
      expect(ref.current?.tagName).toBe("TBODY");
    });

    it("spreads additional props to tbody element", () => {
      render(
        <Table>
          <TableBody data-testid="test-body" role="rowgroup">
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const body = screen.getByTestId("test-body");
      expect(body).toHaveAttribute("role", "rowgroup");
    });
  });

  describe("base styles", () => {
    it("removes border from last row", () => {
      render(
        <Table>
          <TableBody data-testid="table-body">
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const body = screen.getByTestId("table-body");
      expect(body).toHaveClass("[&_tr:last-child]:border-0");
    });
  });

  describe("displayName", () => {
    it("has correct displayName for debugging", () => {
      expect(TableBody.displayName).toBe("TableBody");
    });
  });
});

describe("TableFooter", () => {
  describe("rendering", () => {
    it("renders as tfoot element", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
          <TableFooter data-testid="table-footer">
            <TableRow>
              <TableCell>Footer</TableCell>
            </TableRow>
          </TableFooter>
        </Table>,
      );
      const footer = screen.getByTestId("table-footer");
      expect(footer).toBeInTheDocument();
      expect(footer.tagName).toBe("TFOOT");
    });

    it("renders children correctly", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>Footer Content</TableCell>
            </TableRow>
          </TableFooter>
        </Table>,
      );
      expect(screen.getByText("Footer Content")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
          <TableFooter className="custom-footer" data-testid="table-footer">
            <TableRow>
              <TableCell>Footer</TableCell>
            </TableRow>
          </TableFooter>
        </Table>,
      );
      const footer = screen.getByTestId("table-footer");
      expect(footer).toHaveClass("custom-footer");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLTableSectionElement>();
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
          <TableFooter ref={ref}>
            <TableRow>
              <TableCell>Footer</TableCell>
            </TableRow>
          </TableFooter>
        </Table>,
      );
      expect(ref.current).toBeInstanceOf(HTMLTableSectionElement);
      expect(ref.current?.tagName).toBe("TFOOT");
    });

    it("spreads additional props to tfoot element", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
          <TableFooter data-testid="test-footer" role="rowgroup">
            <TableRow>
              <TableCell>Footer</TableCell>
            </TableRow>
          </TableFooter>
        </Table>,
      );
      const footer = screen.getByTestId("test-footer");
      expect(footer).toHaveAttribute("role", "rowgroup");
    });
  });

  describe("base styles", () => {
    it("has border-t", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
          <TableFooter data-testid="table-footer">
            <TableRow>
              <TableCell>Footer</TableCell>
            </TableRow>
          </TableFooter>
        </Table>,
      );
      const footer = screen.getByTestId("table-footer");
      expect(footer).toHaveClass("border-t");
    });

    it("has muted background", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
          <TableFooter data-testid="table-footer">
            <TableRow>
              <TableCell>Footer</TableCell>
            </TableRow>
          </TableFooter>
        </Table>,
      );
      const footer = screen.getByTestId("table-footer");
      expect(footer).toHaveClass("bg-muted/50");
    });

    it("has medium font weight", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
          <TableFooter data-testid="table-footer">
            <TableRow>
              <TableCell>Footer</TableCell>
            </TableRow>
          </TableFooter>
        </Table>,
      );
      const footer = screen.getByTestId("table-footer");
      expect(footer).toHaveClass("font-medium");
    });

    it("removes border from last row", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
          <TableFooter data-testid="table-footer">
            <TableRow>
              <TableCell>Footer</TableCell>
            </TableRow>
          </TableFooter>
        </Table>,
      );
      const footer = screen.getByTestId("table-footer");
      expect(footer).toHaveClass("[&>tr]:last:border-b-0");
    });
  });

  describe("displayName", () => {
    it("has correct displayName for debugging", () => {
      expect(TableFooter.displayName).toBe("TableFooter");
    });
  });
});

describe("TableRow", () => {
  describe("rendering", () => {
    it("renders as tr element", () => {
      render(
        <Table>
          <TableBody>
            <TableRow data-testid="table-row">
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const row = screen.getByTestId("table-row");
      expect(row).toBeInTheDocument();
      expect(row.tagName).toBe("TR");
    });

    it("renders children correctly", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>Row Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByText("Row Content")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(
        <Table>
          <TableBody>
            <TableRow className="custom-row" data-testid="table-row">
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const row = screen.getByTestId("table-row");
      expect(row).toHaveClass("custom-row");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLTableRowElement>();
      render(
        <Table>
          <TableBody>
            <TableRow ref={ref}>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(ref.current).toBeInstanceOf(HTMLTableRowElement);
    });

    it("spreads additional props to tr element", () => {
      render(
        <Table>
          <TableBody>
            <TableRow data-testid="test-row" aria-selected="true">
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const row = screen.getByTestId("test-row");
      expect(row).toHaveAttribute("aria-selected", "true");
    });
  });

  describe("base styles", () => {
    it("has border-b", () => {
      render(
        <Table>
          <TableBody>
            <TableRow data-testid="table-row">
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const row = screen.getByTestId("table-row");
      expect(row).toHaveClass("border-b");
    });

    it("has transition-colors", () => {
      render(
        <Table>
          <TableBody>
            <TableRow data-testid="table-row">
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const row = screen.getByTestId("table-row");
      expect(row).toHaveClass("transition-colors");
    });

    it("has hover styles", () => {
      render(
        <Table>
          <TableBody>
            <TableRow data-testid="table-row">
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const row = screen.getByTestId("table-row");
      expect(row).toHaveClass("hover:bg-muted/50");
    });

    it("has selected state styles", () => {
      render(
        <Table>
          <TableBody>
            <TableRow data-testid="table-row">
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const row = screen.getByTestId("table-row");
      expect(row).toHaveClass("data-[state=selected]:bg-muted");
    });
  });

  describe("selection state", () => {
    it("applies selected background when data-state is selected", () => {
      render(
        <Table>
          <TableBody>
            <TableRow data-testid="selected-row" data-state="selected">
              <TableCell>Selected Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const row = screen.getByTestId("selected-row");
      expect(row).toHaveAttribute("data-state", "selected");
      expect(row).toHaveClass("data-[state=selected]:bg-muted");
    });
  });

  describe("displayName", () => {
    it("has correct displayName for debugging", () => {
      expect(TableRow.displayName).toBe("TableRow");
    });
  });
});

describe("TableHead", () => {
  describe("rendering", () => {
    it("renders as th element", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead data-testid="table-head">Header</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const head = screen.getByTestId("table-head");
      expect(head).toBeInTheDocument();
      expect(head.tagName).toBe("TH");
    });

    it("renders children correctly", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Header Content</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByText("Header Content")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="custom-head" data-testid="table-head">
                Header
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const head = screen.getByTestId("table-head");
      expect(head).toHaveClass("custom-head");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLTableCellElement>();
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead ref={ref}>Header</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(ref.current).toBeInstanceOf(HTMLTableCellElement);
      expect(ref.current?.tagName).toBe("TH");
    });

    it("spreads additional props to th element", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead data-testid="test-head" scope="col">
                Header
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const head = screen.getByTestId("test-head");
      expect(head).toHaveAttribute("scope", "col");
    });
  });

  describe("base styles", () => {
    it("has fixed height", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead data-testid="table-head">Header</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const head = screen.getByTestId("table-head");
      expect(head).toHaveClass("h-12");
    });

    it("has horizontal padding", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead data-testid="table-head">Header</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const head = screen.getByTestId("table-head");
      expect(head).toHaveClass("px-4");
    });

    it("has left text alignment", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead data-testid="table-head">Header</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const head = screen.getByTestId("table-head");
      expect(head).toHaveClass("text-left");
    });

    it("has middle vertical alignment", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead data-testid="table-head">Header</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const head = screen.getByTestId("table-head");
      expect(head).toHaveClass("align-middle");
    });

    it("has medium font weight", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead data-testid="table-head">Header</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const head = screen.getByTestId("table-head");
      expect(head).toHaveClass("font-medium");
    });

    it("has muted foreground color", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead data-testid="table-head">Header</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const head = screen.getByTestId("table-head");
      expect(head).toHaveClass("text-muted-foreground");
    });

    it("removes right padding when containing checkbox", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead data-testid="table-head">Header</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const head = screen.getByTestId("table-head");
      expect(head).toHaveClass("[&:has([role=checkbox])]:pr-0");
    });
  });

  describe("displayName", () => {
    it("has correct displayName for debugging", () => {
      expect(TableHead.displayName).toBe("TableHead");
    });
  });
});

describe("TableCell", () => {
  describe("rendering", () => {
    it("renders as td element", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell data-testid="table-cell">Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const cell = screen.getByTestId("table-cell");
      expect(cell).toBeInTheDocument();
      expect(cell.tagName).toBe("TD");
    });

    it("renders children correctly", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>Cell Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByText("Cell Content")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell className="custom-cell" data-testid="table-cell">
                Content
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const cell = screen.getByTestId("table-cell");
      expect(cell).toHaveClass("custom-cell");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLTableCellElement>();
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell ref={ref}>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(ref.current).toBeInstanceOf(HTMLTableCellElement);
      expect(ref.current?.tagName).toBe("TD");
    });

    it("spreads additional props to td element", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell data-testid="test-cell" aria-label="Cell label">
                Content
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const cell = screen.getByTestId("test-cell");
      expect(cell).toHaveAttribute("aria-label", "Cell label");
    });
  });

  describe("base styles", () => {
    it("has padding", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell data-testid="table-cell">Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const cell = screen.getByTestId("table-cell");
      expect(cell).toHaveClass("p-4");
    });

    it("has middle vertical alignment", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell data-testid="table-cell">Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const cell = screen.getByTestId("table-cell");
      expect(cell).toHaveClass("align-middle");
    });

    it("removes right padding when containing checkbox", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell data-testid="table-cell">Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const cell = screen.getByTestId("table-cell");
      expect(cell).toHaveClass("[&:has([role=checkbox])]:pr-0");
    });
  });

  describe("displayName", () => {
    it("has correct displayName for debugging", () => {
      expect(TableCell.displayName).toBe("TableCell");
    });
  });
});

describe("TableCaption", () => {
  describe("rendering", () => {
    it("renders as caption element", () => {
      render(
        <Table>
          <TableCaption data-testid="table-caption">
            Table caption text
          </TableCaption>
          <TableBody>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const caption = screen.getByTestId("table-caption");
      expect(caption).toBeInTheDocument();
      expect(caption.tagName).toBe("CAPTION");
    });

    it("renders children correctly", () => {
      render(
        <Table>
          <TableCaption>Caption Content</TableCaption>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByText("Caption Content")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(
        <Table>
          <TableCaption className="custom-caption" data-testid="table-caption">
            Caption
          </TableCaption>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const caption = screen.getByTestId("table-caption");
      expect(caption).toHaveClass("custom-caption");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLTableCaptionElement>();
      render(
        <Table>
          <TableCaption ref={ref}>Caption</TableCaption>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(ref.current).toBeInstanceOf(HTMLTableCaptionElement);
    });

    it("spreads additional props to caption element", () => {
      render(
        <Table>
          <TableCaption data-testid="test-caption" id="table-caption-id">
            Caption
          </TableCaption>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const caption = screen.getByTestId("test-caption");
      expect(caption).toHaveAttribute("id", "table-caption-id");
    });
  });

  describe("base styles", () => {
    it("has top margin", () => {
      render(
        <Table>
          <TableCaption data-testid="table-caption">Caption</TableCaption>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const caption = screen.getByTestId("table-caption");
      expect(caption).toHaveClass("mt-4");
    });

    it("has small text size", () => {
      render(
        <Table>
          <TableCaption data-testid="table-caption">Caption</TableCaption>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const caption = screen.getByTestId("table-caption");
      expect(caption).toHaveClass("text-sm");
    });

    it("has muted foreground color", () => {
      render(
        <Table>
          <TableCaption data-testid="table-caption">Caption</TableCaption>
          <TableBody>
            <TableRow>
              <TableCell>Body</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const caption = screen.getByTestId("table-caption");
      expect(caption).toHaveClass("text-muted-foreground");
    });
  });

  describe("displayName", () => {
    it("has correct displayName for debugging", () => {
      expect(TableCaption.displayName).toBe("TableCaption");
    });
  });
});

describe("Table composition", () => {
  describe("full table structure", () => {
    it("renders complete table with all subcomponents", () => {
      render(
        <Table data-testid="table">
          <TableCaption>A list of invoices</TableCaption>
          <TableHeader data-testid="header">
            <TableRow>
              <TableHead>Invoice</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody data-testid="body">
            <TableRow>
              <TableCell>INV001</TableCell>
              <TableCell>Paid</TableCell>
              <TableCell>$250.00</TableCell>
            </TableRow>
            <TableRow>
              <TableCell>INV002</TableCell>
              <TableCell>Pending</TableCell>
              <TableCell>$150.00</TableCell>
            </TableRow>
          </TableBody>
          <TableFooter data-testid="footer">
            <TableRow>
              <TableCell colSpan={2}>Total</TableCell>
              <TableCell>$400.00</TableCell>
            </TableRow>
          </TableFooter>
        </Table>,
      );

      expect(screen.getByTestId("table")).toBeInTheDocument();
      expect(screen.getByText("A list of invoices")).toBeInTheDocument();
      expect(screen.getByTestId("header")).toBeInTheDocument();
      expect(screen.getByText("Invoice")).toBeInTheDocument();
      expect(screen.getByText("Status")).toBeInTheDocument();
      expect(screen.getByText("Amount")).toBeInTheDocument();
      expect(screen.getByTestId("body")).toBeInTheDocument();
      expect(screen.getByText("INV001")).toBeInTheDocument();
      expect(screen.getByText("Paid")).toBeInTheDocument();
      expect(screen.getByTestId("footer")).toBeInTheDocument();
      expect(screen.getByText("Total")).toBeInTheDocument();
      expect(screen.getByText("$400.00")).toBeInTheDocument();
    });

    it("maintains proper DOM hierarchy", () => {
      render(
        <Table data-testid="table">
          <TableHeader data-testid="header">
            <TableRow data-testid="header-row">
              <TableHead data-testid="head-cell">Header</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody data-testid="body">
            <TableRow data-testid="body-row">
              <TableCell data-testid="body-cell">Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );

      const table = screen.getByTestId("table");
      const header = screen.getByTestId("header");
      const body = screen.getByTestId("body");

      expect(table).toContainElement(header);
      expect(table).toContainElement(body);
      expect(header).toContainElement(screen.getByTestId("header-row"));
      expect(body).toContainElement(screen.getByTestId("body-row"));
    });
  });

  describe("column spanning", () => {
    it("renders cell with colSpan attribute", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell colSpan={3} data-testid="spanning-cell">
                Spanning content
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const cell = screen.getByTestId("spanning-cell");
      expect(cell).toHaveAttribute("colSpan", "3");
    });

    it("renders header with colSpan for grouped headers", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead colSpan={2} data-testid="grouped-header">
                User Info
              </TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Email</TableCell>
              <TableCell>Edit</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const groupedHeader = screen.getByTestId("grouped-header");
      expect(groupedHeader).toHaveAttribute("colSpan", "2");
    });

    it("renders footer with colSpan for totals", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>Item 1</TableCell>
              <TableCell>$100</TableCell>
              <TableCell>$100</TableCell>
            </TableRow>
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={2} data-testid="footer-label">
                Total
              </TableCell>
              <TableCell>$100</TableCell>
            </TableRow>
          </TableFooter>
        </Table>,
      );
      const footerLabel = screen.getByTestId("footer-label");
      expect(footerLabel).toHaveAttribute("colSpan", "2");
    });
  });

  describe("row spanning", () => {
    it("renders cell with rowSpan attribute", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell rowSpan={2} data-testid="spanning-cell">
                Spanning content
              </TableCell>
              <TableCell>Row 1</TableCell>
            </TableRow>
            <TableRow>
              <TableCell>Row 2</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const cell = screen.getByTestId("spanning-cell");
      expect(cell).toHaveAttribute("rowSpan", "2");
    });

    it("renders header cell with rowSpan for multi-row headers", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead rowSpan={2} data-testid="spanning-head">
                ID
              </TableHead>
              <TableHead colSpan={2}>Details</TableHead>
            </TableRow>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>1</TableCell>
              <TableCell>John</TableCell>
              <TableCell>john@example.com</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const spanningHead = screen.getByTestId("spanning-head");
      expect(spanningHead).toHaveAttribute("rowSpan", "2");
    });
  });

  describe("sorting indicators", () => {
    it("renders sortable header with aria-sort attribute", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead aria-sort="ascending" data-testid="sorted-header">
                Name
              </TableHead>
              <TableHead aria-sort="none">Email</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>John</TableCell>
              <TableCell>john@example.com</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const sortedHeader = screen.getByTestId("sorted-header");
      expect(sortedHeader).toHaveAttribute("aria-sort", "ascending");
    });

    it("renders header with descending sort indicator", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead aria-sort="descending" data-testid="sorted-header">
                Date
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>2024-01-01</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const sortedHeader = screen.getByTestId("sorted-header");
      expect(sortedHeader).toHaveAttribute("aria-sort", "descending");
    });

    it("supports custom sort indicators in header content", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>
                <span className="flex items-center">
                  Name
                  <span data-testid="sort-icon" aria-hidden="true">
                    ▲
                  </span>
                </span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>John</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByTestId("sort-icon")).toHaveTextContent("▲");
    });
  });

  describe("selection state with checkbox column", () => {
    it("renders checkbox in header for select all", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>
                <input
                  type="checkbox"
                  role="checkbox"
                  aria-label="Select all"
                  data-testid="select-all"
                />
              </TableHead>
              <TableHead>Name</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>
                <input
                  type="checkbox"
                  role="checkbox"
                  aria-label="Select row"
                />
              </TableCell>
              <TableCell>John</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByTestId("select-all")).toBeInTheDocument();
      expect(screen.getAllByRole("checkbox")).toHaveLength(2);
    });

    it("applies selected state to rows with data-state attribute", () => {
      render(
        <Table>
          <TableBody>
            <TableRow data-state="selected" data-testid="selected-row">
              <TableCell>
                <input
                  type="checkbox"
                  role="checkbox"
                  defaultChecked
                  aria-label="Select row"
                />
              </TableCell>
              <TableCell>Selected item</TableCell>
            </TableRow>
            <TableRow data-testid="unselected-row">
              <TableCell>
                <input
                  type="checkbox"
                  role="checkbox"
                  aria-label="Select row"
                />
              </TableCell>
              <TableCell>Unselected item</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const selectedRow = screen.getByTestId("selected-row");
      const unselectedRow = screen.getByTestId("unselected-row");
      expect(selectedRow).toHaveAttribute("data-state", "selected");
      expect(unselectedRow).not.toHaveAttribute("data-state");
    });

    it("handles checkbox interaction", async () => {
      const handleChange = vi.fn();
      const user = userEvent.setup();

      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>
                <input
                  type="checkbox"
                  role="checkbox"
                  aria-label="Select row"
                  onChange={handleChange}
                  data-testid="row-checkbox"
                />
              </TableCell>
              <TableCell>Item</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );

      const checkbox = screen.getByTestId("row-checkbox");
      await user.click(checkbox);
      expect(handleChange).toHaveBeenCalledTimes(1);
    });
  });

  describe("empty state", () => {
    it("renders empty table body", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody data-testid="empty-body" />
        </Table>,
      );
      const body = screen.getByTestId("empty-body");
      expect(body).toBeEmptyDOMElement();
    });

    it("renders empty state message in a spanning cell", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell colSpan={3} className="text-center">
                <span data-testid="empty-message">No data available</span>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByTestId("empty-message")).toHaveTextContent(
        "No data available",
      );
    });
  });

  describe("loading state", () => {
    it("renders loading skeleton rows", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {[1, 2, 3].map((i) => (
              <TableRow key={i} data-testid={`skeleton-row-${i}`}>
                <TableCell>
                  <div
                    className="h-4 w-24 bg-muted animate-pulse rounded"
                    data-testid={`skeleton-${i}-name`}
                  />
                </TableCell>
                <TableCell>
                  <div
                    className="h-4 w-32 bg-muted animate-pulse rounded"
                    data-testid={`skeleton-${i}-email`}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>,
      );
      expect(screen.getByTestId("skeleton-row-1")).toBeInTheDocument();
      expect(screen.getByTestId("skeleton-row-2")).toBeInTheDocument();
      expect(screen.getByTestId("skeleton-row-3")).toBeInTheDocument();
    });

    it("renders loading indicator with aria-busy", () => {
      render(
        <Table aria-busy="true" data-testid="loading-table">
          <TableBody>
            <TableRow>
              <TableCell>Loading...</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const table = screen.getByTestId("loading-table");
      expect(table).toHaveAttribute("aria-busy", "true");
    });
  });

  describe("responsive behavior", () => {
    it("table is wrapped in overflow container for horizontal scroll", () => {
      render(
        <Table data-testid="responsive-table">
          <TableHeader>
            <TableRow>
              {Array.from({ length: 10 }).map((_, i) => (
                <TableHead key={i}>Column {i + 1}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              {Array.from({ length: 10 }).map((_, i) => (
                <TableCell key={i}>Cell {i + 1}</TableCell>
              ))}
            </TableRow>
          </TableBody>
        </Table>,
      );
      const table = screen.getByTestId("responsive-table");
      const wrapper = table.parentElement;
      expect(wrapper).toHaveClass("overflow-auto");
      expect(wrapper).toHaveClass("w-full");
    });
  });

  describe("accessibility", () => {
    it("uses semantic table elements", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Header</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByRole("table")).toBeInTheDocument();
      // Both thead and tbody have implicit rowgroup roles
      expect(screen.getAllByRole("rowgroup")).toHaveLength(2);
      expect(screen.getAllByRole("row")).toHaveLength(2);
      expect(screen.getByRole("columnheader")).toBeInTheDocument();
      expect(screen.getByRole("cell")).toBeInTheDocument();
    });

    it("supports scope attribute on header cells", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead scope="col" data-testid="col-header">
                Column Header
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableHead scope="row" data-testid="row-header">
                Row Header
              </TableHead>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByTestId("col-header")).toHaveAttribute("scope", "col");
      expect(screen.getByTestId("row-header")).toHaveAttribute("scope", "row");
    });

    it("supports aria-describedby for table description", () => {
      render(
        <>
          <p id="table-description">This table shows a list of user accounts</p>
          <Table
            aria-describedby="table-description"
            data-testid="described-table"
          >
            <TableBody>
              <TableRow>
                <TableCell>Data</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </>,
      );
      const table = screen.getByTestId("described-table");
      expect(table).toHaveAttribute("aria-describedby", "table-description");
    });

    it("supports aria-labelledby for table title", () => {
      render(
        <>
          <h2 id="table-title">User Accounts</h2>
          <Table aria-labelledby="table-title" data-testid="labeled-table">
            <TableBody>
              <TableRow>
                <TableCell>Data</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </>,
      );
      const table = screen.getByTestId("labeled-table");
      expect(table).toHaveAttribute("aria-labelledby", "table-title");
    });

    it("caption provides accessible name to table", () => {
      render(
        <Table>
          <TableCaption>Monthly Expenses</TableCaption>
          <TableBody>
            <TableRow>
              <TableCell>$100</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const table = screen.getByRole("table", { name: "Monthly Expenses" });
      expect(table).toBeInTheDocument();
    });

    it("supports headers attribute for complex tables", () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead id="name-header">Name</TableHead>
              <TableHead id="q1-header">Q1</TableHead>
              <TableHead id="q2-header">Q2</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell headers="name-header" data-testid="name-cell">
                Sales
              </TableCell>
              <TableCell headers="q1-header" data-testid="q1-cell">
                $1000
              </TableCell>
              <TableCell headers="q2-header" data-testid="q2-cell">
                $1500
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByTestId("name-cell")).toHaveAttribute(
        "headers",
        "name-header",
      );
      expect(screen.getByTestId("q1-cell")).toHaveAttribute(
        "headers",
        "q1-header",
      );
      expect(screen.getByTestId("q2-cell")).toHaveAttribute(
        "headers",
        "q2-header",
      );
    });
  });

  describe("custom cell content", () => {
    it("renders complex content in cells", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>
                <div className="flex items-center gap-2">
                  <img
                    src="avatar.jpg"
                    alt="User avatar"
                    className="w-8 h-8 rounded-full"
                  />
                  <div>
                    <p data-testid="user-name">John Doe</p>
                    <p data-testid="user-email">john@example.com</p>
                  </div>
                </div>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByTestId("user-name")).toHaveTextContent("John Doe");
      expect(screen.getByTestId("user-email")).toHaveTextContent(
        "john@example.com",
      );
      expect(
        screen.getByRole("img", { name: "User avatar" }),
      ).toBeInTheDocument();
    });

    it("renders interactive elements in cells", () => {
      const handleClick = vi.fn();
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>
                <button onClick={handleClick} data-testid="action-button">
                  Edit
                </button>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const button = screen.getByTestId("action-button");
      expect(button).toBeInTheDocument();
    });

    it("renders links in cells", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>
                <a href="/user/1" data-testid="user-link">
                  View Profile
                </a>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      const link = screen.getByTestId("user-link");
      expect(link).toHaveAttribute("href", "/user/1");
    });

    it("renders badges or status indicators", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>
                <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs">
                  Active
                </span>
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell>
                <span
                  className="px-2 py-1 bg-red-100 text-red-800 rounded-full text-xs"
                  data-testid="inactive-badge"
                >
                  Inactive
                </span>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByText("Active")).toBeInTheDocument();
      expect(screen.getByTestId("inactive-badge")).toHaveTextContent(
        "Inactive",
      );
    });

    it("renders form elements in cells", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell>
                <input
                  type="text"
                  placeholder="Enter value"
                  data-testid="cell-input"
                />
              </TableCell>
              <TableCell>
                <select data-testid="cell-select">
                  <option value="a">Option A</option>
                  <option value="b">Option B</option>
                </select>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByTestId("cell-input")).toBeInTheDocument();
      expect(screen.getByTestId("cell-select")).toBeInTheDocument();
    });
  });

  describe("className merging", () => {
    it("merges custom className with base styles on all components", () => {
      render(
        <Table className="table-custom" data-testid="table">
          <TableCaption className="caption-custom" data-testid="caption">
            Caption
          </TableCaption>
          <TableHeader className="header-custom" data-testid="header">
            <TableRow className="header-row-custom" data-testid="header-row">
              <TableHead className="head-custom" data-testid="head">
                Header
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="body-custom" data-testid="body">
            <TableRow className="body-row-custom" data-testid="body-row">
              <TableCell className="cell-custom" data-testid="cell">
                Content
              </TableCell>
            </TableRow>
          </TableBody>
          <TableFooter className="footer-custom" data-testid="footer">
            <TableRow>
              <TableCell>Footer</TableCell>
            </TableRow>
          </TableFooter>
        </Table>,
      );

      // Custom classes applied
      expect(screen.getByTestId("table")).toHaveClass("table-custom");
      expect(screen.getByTestId("caption")).toHaveClass("caption-custom");
      expect(screen.getByTestId("header")).toHaveClass("header-custom");
      expect(screen.getByTestId("header-row")).toHaveClass("header-row-custom");
      expect(screen.getByTestId("head")).toHaveClass("head-custom");
      expect(screen.getByTestId("body")).toHaveClass("body-custom");
      expect(screen.getByTestId("body-row")).toHaveClass("body-row-custom");
      expect(screen.getByTestId("cell")).toHaveClass("cell-custom");
      expect(screen.getByTestId("footer")).toHaveClass("footer-custom");

      // Base styles preserved
      expect(screen.getByTestId("table")).toHaveClass("w-full");
      expect(screen.getByTestId("caption")).toHaveClass("mt-4");
      expect(screen.getByTestId("header")).toHaveClass("[&_tr]:border-b");
      expect(screen.getByTestId("body")).toHaveClass(
        "[&_tr:last-child]:border-0",
      );
      expect(screen.getByTestId("footer")).toHaveClass("border-t");
    });
  });

  describe("multiple refs", () => {
    it("supports refs on multiple table subcomponents simultaneously", () => {
      const tableRef = createRef<HTMLTableElement>();
      const headerRef = createRef<HTMLTableSectionElement>();
      const bodyRef = createRef<HTMLTableSectionElement>();
      const footerRef = createRef<HTMLTableSectionElement>();
      const rowRef = createRef<HTMLTableRowElement>();
      const headRef = createRef<HTMLTableCellElement>();
      const cellRef = createRef<HTMLTableCellElement>();
      const captionRef = createRef<HTMLTableCaptionElement>();

      render(
        <Table ref={tableRef}>
          <TableCaption ref={captionRef}>Caption</TableCaption>
          <TableHeader ref={headerRef}>
            <TableRow ref={rowRef}>
              <TableHead ref={headRef}>Header</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody ref={bodyRef}>
            <TableRow>
              <TableCell ref={cellRef}>Content</TableCell>
            </TableRow>
          </TableBody>
          <TableFooter ref={footerRef}>
            <TableRow>
              <TableCell>Footer</TableCell>
            </TableRow>
          </TableFooter>
        </Table>,
      );

      expect(tableRef.current).toBeInstanceOf(HTMLTableElement);
      expect(headerRef.current).toBeInstanceOf(HTMLTableSectionElement);
      expect(bodyRef.current).toBeInstanceOf(HTMLTableSectionElement);
      expect(footerRef.current).toBeInstanceOf(HTMLTableSectionElement);
      expect(rowRef.current).toBeInstanceOf(HTMLTableRowElement);
      expect(headRef.current).toBeInstanceOf(HTMLTableCellElement);
      expect(cellRef.current).toBeInstanceOf(HTMLTableCellElement);
      expect(captionRef.current).toBeInstanceOf(HTMLTableCaptionElement);
    });
  });
});

describe("Table edge cases", () => {
  describe("empty states", () => {
    it("renders empty table", () => {
      render(<Table data-testid="empty-table" />);
      expect(screen.getByTestId("empty-table")).toBeInTheDocument();
    });

    it("renders empty header", () => {
      render(
        <Table>
          <TableHeader data-testid="empty-header" />
          <TableBody>
            <TableRow>
              <TableCell>Content</TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByTestId("empty-header")).toBeInTheDocument();
    });

    it("renders empty row", () => {
      render(
        <Table>
          <TableBody>
            <TableRow data-testid="empty-row" />
          </TableBody>
        </Table>,
      );
      expect(screen.getByTestId("empty-row")).toBeInTheDocument();
    });
  });

  describe("many rows", () => {
    it("renders table with many rows", () => {
      const rows = Array.from({ length: 100 }, (_, i) => i);
      render(
        <Table>
          <TableBody>
            {rows.map((i) => (
              <TableRow key={i} data-testid={`row-${i}`}>
                <TableCell>Row {i}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>,
      );
      expect(screen.getByTestId("row-0")).toBeInTheDocument();
      expect(screen.getByTestId("row-99")).toBeInTheDocument();
    });
  });

  describe("many columns", () => {
    it("renders table with many columns", () => {
      const columns = Array.from({ length: 20 }, (_, i) => i);
      render(
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((i) => (
                <TableHead key={i} data-testid={`col-${i}`}>
                  Col {i}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              {columns.map((i) => (
                <TableCell key={i}>Cell {i}</TableCell>
              ))}
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByTestId("col-0")).toBeInTheDocument();
      expect(screen.getByTestId("col-19")).toBeInTheDocument();
    });
  });

  describe("nested tables", () => {
    it("renders nested table inside cell", () => {
      render(
        <Table data-testid="outer-table">
          <TableBody>
            <TableRow>
              <TableCell>
                <Table data-testid="inner-table">
                  <TableBody>
                    <TableRow>
                      <TableCell data-testid="inner-cell">
                        Nested content
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByTestId("outer-table")).toBeInTheDocument();
      expect(screen.getByTestId("inner-table")).toBeInTheDocument();
      expect(screen.getByTestId("inner-cell")).toHaveTextContent(
        "Nested content",
      );
    });
  });

  describe("special characters in content", () => {
    it("renders HTML entities correctly", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell data-testid="special-cell">
                {'<script>alert("XSS")</script>'}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByTestId("special-cell")).toHaveTextContent(
        '<script>alert("XSS")</script>',
      );
    });

    it("renders unicode characters", () => {
      render(
        <Table>
          <TableBody>
            <TableRow>
              <TableCell data-testid="unicode-cell">
                Unicode: 你好 مرحبا 🎉
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>,
      );
      expect(screen.getByTestId("unicode-cell")).toHaveTextContent(
        "Unicode: 你好 مرحبا 🎉",
      );
    });
  });
});
