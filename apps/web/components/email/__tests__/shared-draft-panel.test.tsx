import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderHook } from "@testing-library/react";
import { SharedDraftPanel, useSharedDraft } from "../shared-draft-panel";
import type { SharedDraftWithComments } from "@/lib/email/shared-drafts";
import type { DraftStatus } from "@prisma/client";

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div {...props}>{children}</div>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock i18n context
const mockT = vi.fn((key: string, params?: Record<string, unknown>) => {
  // Handle dynamic translations with params
  if (key === "email.sharedDraft.reviewersCount") {
    return `${params?.count ?? 0} Reviewers`;
  }
  if (key === "email.sharedDraft.line") {
    return `Line ${params?.number ?? 0}`;
  }

  const translations: Record<string, string> = {
    "email.sharedDraft.title": "Shared Draft",
    "email.sharedDraft.status.draft": "Draft",
    "email.sharedDraft.status.reviewing": "Reviewing",
    "email.sharedDraft.status.approved": "Approved",
    "email.sharedDraft.status.sent": "Sent",
    "email.sharedDraft.submitForReview": "Submit for Review",
    "email.sharedDraft.approve": "Approve",
    "email.sharedDraft.comments": "Comments",
    "email.sharedDraft.author": "Author",
    "email.sharedDraft.unknown": "Unknown",
    "email.sharedDraft.addReviewer": "Add Reviewer",
    "email.sharedDraft.userIdPlaceholder": "Enter user ID",
    "email.sharedDraft.noReviewersYet": "No reviewers yet",
    "email.sharedDraft.reviewer": "Reviewer",
    "email.sharedDraft.addCommentPlaceholder": "Add a comment...",
    "email.sharedDraft.addComment": "Add Comment",
    "email.sharedDraft.noCommentsYet": "No comments yet",
  };
  return translations[key] || key;
});

vi.mock("@/lib/i18n/context", () => ({
  useTranslation: () => ({ t: mockT }),
}));

// Mock ScrollArea component
vi.mock("@/components/ui/scroll-area", () => ({
  ScrollArea: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => (
    <div className={className} data-testid="scroll-area">
      {children}
    </div>
  ),
}));

// Helper to create mock draft data
function createMockDraft(
  overrides: Partial<SharedDraftWithComments> = {},
): SharedDraftWithComments {
  return {
    id: "draft-1",
    userId: "user-1",
    channelId: "channel-1",
    to: ["recipient@example.com"],
    cc: [],
    subject: "Test Subject",
    body: "Test body content",
    reviewers: [],
    status: "DRAFT" as DraftStatus,
    createdAt: new Date("2024-01-15"),
    updatedAt: new Date("2024-01-15"),
    author: {
      id: "user-1",
      name: "John Doe",
      email: "john@example.com",
    },
    comments: [],
    ...overrides,
  };
}

function createMockComment(
  overrides: Partial<SharedDraftWithComments["comments"][0]> = {},
) {
  return {
    id: "comment-1",
    userId: "user-2",
    content: "This looks good!",
    lineNumber: null,
    createdAt: new Date("2024-01-16"),
    author: {
      id: "user-2",
      name: "Jane Smith",
      email: "jane@example.com",
    },
    ...overrides,
  };
}

describe("SharedDraftPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("rendering", () => {
    it("renders with draft data", () => {
      const draft = createMockDraft();
      render(<SharedDraftPanel draft={draft} />);

      expect(screen.getByText("Shared Draft")).toBeInTheDocument();
      expect(screen.getByText("Draft")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      const draft = createMockDraft();
      const { container } = render(
        <SharedDraftPanel draft={draft} className="custom-class" />,
      );

      expect(container.firstChild).toHaveClass("custom-class");
    });

    it("displays author information", () => {
      const draft = createMockDraft();
      render(<SharedDraftPanel draft={draft} />);

      expect(screen.getByText("John Doe")).toBeInTheDocument();
      expect(screen.getByText("john@example.com")).toBeInTheDocument();
    });

    it("displays author initial in avatar", () => {
      const draft = createMockDraft();
      render(<SharedDraftPanel draft={draft} />);

      expect(screen.getByText("J")).toBeInTheDocument();
    });

    it("handles author without name", () => {
      const draft = createMockDraft({
        author: { id: "user-1", name: null, email: "john@example.com" },
      });
      render(<SharedDraftPanel draft={draft} />);

      expect(screen.getByText("Unknown")).toBeInTheDocument();
      expect(screen.getByText("U")).toBeInTheDocument();
    });
  });

  describe("status display", () => {
    const statuses: Array<{
      status: DraftStatus;
      label: string;
      colorClass: string;
    }> = [
      { status: "DRAFT", label: "Draft", colorClass: "bg-slate-500" },
      { status: "REVIEWING", label: "Reviewing", colorClass: "bg-amber-500" },
      { status: "APPROVED", label: "Approved", colorClass: "bg-emerald-500" },
      { status: "SENT", label: "Sent", colorClass: "bg-blue-500" },
    ];

    statuses.forEach(({ status, label }) => {
      it(`displays ${status} status correctly`, () => {
        const draft = createMockDraft({ status });
        render(<SharedDraftPanel draft={draft} />);

        expect(screen.getByText(label)).toBeInTheDocument();
      });
    });
  });

  describe("action buttons", () => {
    it("shows Submit for Review button when status is DRAFT", () => {
      const draft = createMockDraft({ status: "DRAFT" });
      const onSubmitReview = vi.fn();
      render(
        <SharedDraftPanel draft={draft} onSubmitReview={onSubmitReview} />,
      );

      expect(screen.getByText("Submit for Review")).toBeInTheDocument();
    });

    it("does not show Submit for Review button when onSubmitReview is not provided", () => {
      const draft = createMockDraft({ status: "DRAFT" });
      render(<SharedDraftPanel draft={draft} />);

      expect(screen.queryByText("Submit for Review")).not.toBeInTheDocument();
    });

    it("calls onSubmitReview when Submit for Review is clicked", async () => {
      const user = userEvent.setup();
      const draft = createMockDraft({ status: "DRAFT" });
      const onSubmitReview = vi.fn();
      render(
        <SharedDraftPanel draft={draft} onSubmitReview={onSubmitReview} />,
      );

      await user.click(screen.getByText("Submit for Review"));
      expect(onSubmitReview).toHaveBeenCalledTimes(1);
    });

    it("shows Approve button when status is REVIEWING", () => {
      const draft = createMockDraft({ status: "REVIEWING" });
      const onApprove = vi.fn();
      render(<SharedDraftPanel draft={draft} onApprove={onApprove} />);

      expect(screen.getByText("Approve")).toBeInTheDocument();
    });

    it("does not show Approve button when onApprove is not provided", () => {
      const draft = createMockDraft({ status: "REVIEWING" });
      render(<SharedDraftPanel draft={draft} />);

      expect(screen.queryByText("Approve")).not.toBeInTheDocument();
    });

    it("calls onApprove when Approve is clicked", async () => {
      const user = userEvent.setup();
      const draft = createMockDraft({ status: "REVIEWING" });
      const onApprove = vi.fn();
      render(<SharedDraftPanel draft={draft} onApprove={onApprove} />);

      await user.click(screen.getByText("Approve"));
      expect(onApprove).toHaveBeenCalledTimes(1);
    });

    it("does not show action buttons for APPROVED status", () => {
      const draft = createMockDraft({ status: "APPROVED" });
      const onSubmitReview = vi.fn();
      const onApprove = vi.fn();
      render(
        <SharedDraftPanel
          draft={draft}
          onSubmitReview={onSubmitReview}
          onApprove={onApprove}
        />,
      );

      expect(screen.queryByText("Submit for Review")).not.toBeInTheDocument();
      expect(screen.queryByText("Approve")).not.toBeInTheDocument();
    });

    it("does not show action buttons for SENT status", () => {
      const draft = createMockDraft({ status: "SENT" });
      const onSubmitReview = vi.fn();
      const onApprove = vi.fn();
      render(
        <SharedDraftPanel
          draft={draft}
          onSubmitReview={onSubmitReview}
          onApprove={onApprove}
        />,
      );

      expect(screen.queryByText("Submit for Review")).not.toBeInTheDocument();
      expect(screen.queryByText("Approve")).not.toBeInTheDocument();
    });
  });

  describe("tabs", () => {
    it("renders reviewers and comments tabs", () => {
      const draft = createMockDraft();
      render(<SharedDraftPanel draft={draft} />);

      // Find tabs by their container
      const tabs = screen
        .getAllByRole("button")
        .filter(
          (btn) =>
            btn.textContent?.includes("Reviewers") ||
            btn.textContent?.includes("Comments"),
        );
      expect(tabs.length).toBe(2);
    });

    it("shows reviewers tab as active by default", () => {
      const draft = createMockDraft();
      render(<SharedDraftPanel draft={draft} />);

      // Get tab buttons and check the first one (reviewers) is active
      const reviewersTab = screen
        .getAllByRole("button")
        .find((btn) => btn.textContent?.includes("Reviewers"));
      expect(reviewersTab).toHaveClass("text-primary");
    });

    it("switches to comments tab when clicked", async () => {
      const user = userEvent.setup();
      const draft = createMockDraft();
      render(<SharedDraftPanel draft={draft} />);

      const commentsTab = screen
        .getAllByRole("button")
        .find((btn) => btn.textContent?.includes("Comments"));
      await user.click(commentsTab!);

      expect(commentsTab).toHaveClass("text-primary");
    });

    it("displays correct reviewer count", () => {
      const draft = createMockDraft({ reviewers: ["user-2", "user-3"] });
      render(<SharedDraftPanel draft={draft} />);

      // The tab should show the count
      const reviewersTab = screen
        .getAllByRole("button")
        .find((btn) => btn.textContent?.includes("Reviewers"));
      expect(reviewersTab?.textContent).toContain("2");
    });

    it("displays correct comment count", () => {
      const draft = createMockDraft({
        comments: [createMockComment(), createMockComment({ id: "comment-2" })],
      });
      render(<SharedDraftPanel draft={draft} />);

      expect(screen.getByText(/Comments.*\(2\)/)).toBeInTheDocument();
    });
  });

  describe("reviewers tab", () => {
    it("shows no reviewers message when empty", () => {
      const draft = createMockDraft({ reviewers: [] });
      render(<SharedDraftPanel draft={draft} />);

      expect(screen.getByText("No reviewers yet")).toBeInTheDocument();
    });

    it("displays reviewers list", () => {
      const draft = createMockDraft({
        reviewers: ["reviewer-1", "reviewer-2"],
      });
      render(<SharedDraftPanel draft={draft} />);

      expect(screen.getByText("reviewer-1")).toBeInTheDocument();
      expect(screen.getByText("reviewer-2")).toBeInTheDocument();
    });

    it("shows reviewer avatars with first letter", () => {
      const draft = createMockDraft({ reviewers: ["alice", "bob"] });
      render(<SharedDraftPanel draft={draft} />);

      expect(screen.getByText("A")).toBeInTheDocument();
      expect(screen.getByText("B")).toBeInTheDocument();
    });

    it("renders add reviewer input", () => {
      const draft = createMockDraft();
      render(<SharedDraftPanel draft={draft} onAddReviewer={vi.fn()} />);

      expect(screen.getByPlaceholderText("Enter user ID")).toBeInTheDocument();
    });

    it("calls onAddReviewer when adding reviewer", async () => {
      const user = userEvent.setup();
      const draft = createMockDraft();
      const onAddReviewer = vi.fn();
      render(<SharedDraftPanel draft={draft} onAddReviewer={onAddReviewer} />);

      const input = screen.getByPlaceholderText("Enter user ID");
      await user.type(input, "new-reviewer");

      const addButton = screen
        .getAllByRole("button")
        .find((btn) => btn.querySelector("svg.lucide-plus"));
      expect(addButton).toBeDefined();
      await user.click(addButton!);

      expect(onAddReviewer).toHaveBeenCalledWith("new-reviewer");
    });

    it("clears input after adding reviewer", async () => {
      const user = userEvent.setup();
      const draft = createMockDraft();
      const onAddReviewer = vi.fn();
      render(<SharedDraftPanel draft={draft} onAddReviewer={onAddReviewer} />);

      const input = screen.getByPlaceholderText(
        "Enter user ID",
      ) as HTMLInputElement;
      await user.type(input, "new-reviewer");

      const addButton = screen
        .getAllByRole("button")
        .find((btn) => btn.querySelector("svg.lucide-plus"));
      await user.click(addButton!);

      expect(input.value).toBe("");
    });

    it("does not call onAddReviewer with empty input", async () => {
      const user = userEvent.setup();
      const draft = createMockDraft();
      const onAddReviewer = vi.fn();
      render(<SharedDraftPanel draft={draft} onAddReviewer={onAddReviewer} />);

      const addButton = screen
        .getAllByRole("button")
        .find((btn) => btn.querySelector("svg.lucide-plus"));
      await user.click(addButton!);

      expect(onAddReviewer).not.toHaveBeenCalled();
    });
  });

  describe("comments tab", () => {
    it("shows no comments message when empty", async () => {
      const user = userEvent.setup();
      const draft = createMockDraft({ comments: [] });
      render(<SharedDraftPanel draft={draft} />);

      await user.click(screen.getByText(/Comments.*\(0\)/));

      expect(screen.getByText("No comments yet")).toBeInTheDocument();
    });

    it("displays comments list", async () => {
      const user = userEvent.setup();
      const draft = createMockDraft({
        comments: [
          createMockComment({ content: "First comment" }),
          createMockComment({ id: "comment-2", content: "Second comment" }),
        ],
      });
      render(<SharedDraftPanel draft={draft} />);

      await user.click(screen.getByText(/Comments.*\(2\)/));

      expect(screen.getByText("First comment")).toBeInTheDocument();
      expect(screen.getByText("Second comment")).toBeInTheDocument();
    });

    it("displays comment author information", async () => {
      const user = userEvent.setup();
      const draft = createMockDraft({
        comments: [createMockComment()],
      });
      render(<SharedDraftPanel draft={draft} />);

      await user.click(screen.getByText(/Comments.*\(1\)/));

      expect(screen.getByText("Jane Smith")).toBeInTheDocument();
    });

    it("displays comment date", async () => {
      const user = userEvent.setup();
      const draft = createMockDraft({
        comments: [createMockComment()],
      });
      render(<SharedDraftPanel draft={draft} />);

      await user.click(screen.getByText(/Comments.*\(1\)/));

      // Date format depends on locale - use regex to be flexible
      expect(screen.getByText(/1\/1[56]\/2024/)).toBeInTheDocument();
    });

    it("displays line number when present", async () => {
      const user = userEvent.setup();
      const draft = createMockDraft({
        comments: [createMockComment({ lineNumber: 5 })],
      });
      render(<SharedDraftPanel draft={draft} />);

      await user.click(screen.getByText(/Comments.*\(1\)/));

      expect(screen.getByText("Line 5")).toBeInTheDocument();
    });

    it("does not display line number when null", async () => {
      const user = userEvent.setup();
      const draft = createMockDraft({
        comments: [createMockComment({ lineNumber: null })],
      });
      render(<SharedDraftPanel draft={draft} />);

      await user.click(screen.getByText(/Comments.*\(1\)/));

      expect(screen.queryByText(/Line/)).not.toBeInTheDocument();
    });

    it("handles comment author without name", async () => {
      const user = userEvent.setup();
      const draft = createMockDraft({
        comments: [
          createMockComment({
            author: { id: "user-2", name: null, email: "anon@example.com" },
          }),
        ],
      });
      render(<SharedDraftPanel draft={draft} />);

      await user.click(screen.getByText(/Comments.*\(1\)/));

      expect(screen.getByText("Unknown")).toBeInTheDocument();
    });

    it("renders add comment textarea", async () => {
      const user = userEvent.setup();
      const draft = createMockDraft();
      render(<SharedDraftPanel draft={draft} />);

      await user.click(screen.getByText(/Comments.*\(0\)/));

      expect(
        screen.getByPlaceholderText("Add a comment..."),
      ).toBeInTheDocument();
    });

    it("calls onComment when adding comment", async () => {
      const user = userEvent.setup();
      const draft = createMockDraft();
      const onComment = vi.fn();
      render(<SharedDraftPanel draft={draft} onComment={onComment} />);

      await user.click(screen.getByText(/Comments.*\(0\)/));

      const textarea = screen.getByPlaceholderText("Add a comment...");
      await user.type(textarea, "New comment text");

      await user.click(screen.getByText("Add Comment"));

      expect(onComment).toHaveBeenCalledWith("New comment text");
    });

    it("clears textarea after adding comment", async () => {
      const user = userEvent.setup();
      const draft = createMockDraft();
      const onComment = vi.fn();
      render(<SharedDraftPanel draft={draft} onComment={onComment} />);

      await user.click(screen.getByText(/Comments.*\(0\)/));

      const textarea = screen.getByPlaceholderText(
        "Add a comment...",
      ) as HTMLTextAreaElement;
      await user.type(textarea, "New comment");
      await user.click(screen.getByText("Add Comment"));

      expect(textarea.value).toBe("");
    });

    it("disables Add Comment button when textarea is empty", async () => {
      const user = userEvent.setup();
      const draft = createMockDraft();
      render(<SharedDraftPanel draft={draft} onComment={vi.fn()} />);

      await user.click(screen.getByText(/Comments.*\(0\)/));

      expect(screen.getByText("Add Comment")).toBeDisabled();
    });

    it("disables Add Comment button when textarea contains only whitespace", async () => {
      const user = userEvent.setup();
      const draft = createMockDraft();
      render(<SharedDraftPanel draft={draft} onComment={vi.fn()} />);

      await user.click(screen.getByText(/Comments.*\(0\)/));

      const textarea = screen.getByPlaceholderText("Add a comment...");
      await user.type(textarea, "   ");

      expect(screen.getByText("Add Comment")).toBeDisabled();
    });

    it("shows delete button for comments when onDeleteComment is provided", async () => {
      const user = userEvent.setup();
      const draft = createMockDraft({
        comments: [createMockComment()],
      });
      const onDeleteComment = vi.fn();
      render(
        <SharedDraftPanel draft={draft} onDeleteComment={onDeleteComment} />,
      );

      await user.click(screen.getByText(/Comments.*\(1\)/));

      // Find the delete button - it's a small icon button with Trash2 icon
      // Look for buttons that contain an svg element
      const commentContainer = screen
        .getByText("This looks good!")
        .closest(".rounded-lg");
      const deleteButton = commentContainer?.querySelector("button");
      expect(deleteButton).toBeInTheDocument();
    });

    it("calls onDeleteComment when delete button is clicked", async () => {
      const user = userEvent.setup();
      const draft = createMockDraft({
        comments: [createMockComment({ id: "comment-to-delete" })],
      });
      const onDeleteComment = vi.fn();
      render(
        <SharedDraftPanel draft={draft} onDeleteComment={onDeleteComment} />,
      );

      await user.click(screen.getByText(/Comments.*\(1\)/));

      // Find the delete button within the comment container
      const commentContainer = screen
        .getByText("This looks good!")
        .closest(".rounded-lg");
      const deleteButton = commentContainer?.querySelector("button");
      expect(deleteButton).toBeDefined();
      await user.click(deleteButton!);

      expect(onDeleteComment).toHaveBeenCalledWith("comment-to-delete");
    });

    it("does not show delete button when onDeleteComment is not provided", async () => {
      const user = userEvent.setup();
      const draft = createMockDraft({
        comments: [createMockComment()],
      });
      render(<SharedDraftPanel draft={draft} />);

      await user.click(screen.getByText(/Comments.*\(1\)/));

      // Verify the comment is displayed but no delete button in comment area
      const commentContainer = screen
        .getByText("This looks good!")
        .closest(".rounded-lg");
      const deleteButton = commentContainer?.querySelector("button");
      expect(deleteButton).toBeNull();
    });
  });
});

describe("useSharedDraft hook", () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("initial fetch", () => {
    it("fetches draft data on mount", async () => {
      const mockDraft = createMockDraft();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ draft: mockDraft }),
      });

      const { result } = renderHook(() => useSharedDraft("draft-1"));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(mockFetch).toHaveBeenCalledWith("/api/drafts/shared/draft-1");
      expect(result.current.draft).toEqual(mockDraft);
      expect(result.current.error).toBeNull();
    });

    it("sets loading to true initially", () => {
      mockFetch.mockImplementation(() => new Promise(() => {}));

      const { result } = renderHook(() => useSharedDraft("draft-1"));

      expect(result.current.loading).toBe(true);
    });

    it("handles fetch error", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
      });

      const { result } = renderHook(() => useSharedDraft("draft-1"));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.error).toBe("Failed to fetch draft");
      expect(result.current.draft).toBeNull();
    });

    it("handles network error", async () => {
      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      const { result } = renderHook(() => useSharedDraft("draft-1"));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.error).toBe("Network error");
      expect(result.current.draft).toBeNull();
    });

    it("handles non-Error rejection", async () => {
      mockFetch.mockRejectedValueOnce("Unknown error");

      const { result } = renderHook(() => useSharedDraft("draft-1"));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.error).toBe("Failed to fetch draft");
    });
  });

  describe("addReviewer", () => {
    it("calls correct endpoint with reviewer ID", async () => {
      const mockDraft = createMockDraft();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ draft: mockDraft }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({ draft: { ...mockDraft, reviewers: ["user-2"] } }),
        });

      const { result } = renderHook(() => useSharedDraft("draft-1"));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await act(async () => {
        await result.current.addReviewer("user-2");
      });

      expect(mockFetch).toHaveBeenCalledWith(
        "/api/drafts/shared/draft-1/share",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reviewerIds: ["user-2"] }),
        },
      );
    });

    it("throws error when API call fails", async () => {
      const mockDraft = createMockDraft();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ draft: mockDraft }),
        })
        .mockResolvedValueOnce({
          ok: false,
        });

      const { result } = renderHook(() => useSharedDraft("draft-1"));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await expect(
        act(async () => {
          await result.current.addReviewer("user-2");
        }),
      ).rejects.toThrow("Failed to add reviewer");
    });
  });

  describe("addComment", () => {
    it("calls correct endpoint with content", async () => {
      const mockDraft = createMockDraft();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ draft: mockDraft }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ draft: mockDraft }),
        });

      const { result } = renderHook(() => useSharedDraft("draft-1"));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await act(async () => {
        await result.current.addComment("Test comment");
      });

      expect(mockFetch).toHaveBeenCalledWith(
        "/api/drafts/shared/draft-1/comments",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: "Test comment",
            lineNumber: undefined,
          }),
        },
      );
    });

    it("includes line number when provided", async () => {
      const mockDraft = createMockDraft();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ draft: mockDraft }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ draft: mockDraft }),
        });

      const { result } = renderHook(() => useSharedDraft("draft-1"));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await act(async () => {
        await result.current.addComment("Line comment", 10);
      });

      expect(mockFetch).toHaveBeenCalledWith(
        "/api/drafts/shared/draft-1/comments",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: "Line comment", lineNumber: 10 }),
        },
      );
    });

    it("throws error when API call fails", async () => {
      const mockDraft = createMockDraft();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ draft: mockDraft }),
        })
        .mockResolvedValueOnce({
          ok: false,
        });

      const { result } = renderHook(() => useSharedDraft("draft-1"));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await expect(
        act(async () => {
          await result.current.addComment("Test comment");
        }),
      ).rejects.toThrow("Failed to add comment");
    });
  });

  describe("deleteComment", () => {
    it("calls correct endpoint with comment ID", async () => {
      const mockDraft = createMockDraft();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ draft: mockDraft }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ draft: mockDraft }),
        });

      const { result } = renderHook(() => useSharedDraft("draft-1"));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await act(async () => {
        await result.current.deleteComment("comment-1");
      });

      expect(mockFetch).toHaveBeenCalledWith(
        "/api/drafts/shared/draft-1/comments/comment-1",
        {
          method: "DELETE",
        },
      );
    });

    it("throws error when API call fails", async () => {
      const mockDraft = createMockDraft();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ draft: mockDraft }),
        })
        .mockResolvedValueOnce({
          ok: false,
        });

      const { result } = renderHook(() => useSharedDraft("draft-1"));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await expect(
        act(async () => {
          await result.current.deleteComment("comment-1");
        }),
      ).rejects.toThrow("Failed to delete comment");
    });
  });

  describe("submitForReview", () => {
    it("calls correct endpoint with submit_review action", async () => {
      const mockDraft = createMockDraft();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ draft: mockDraft }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({ draft: { ...mockDraft, status: "REVIEWING" } }),
        });

      const { result } = renderHook(() => useSharedDraft("draft-1"));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await act(async () => {
        await result.current.submitForReview();
      });

      expect(mockFetch).toHaveBeenCalledWith(
        "/api/drafts/shared/draft-1/status",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "submit_review" }),
        },
      );
    });

    it("throws error when API call fails", async () => {
      const mockDraft = createMockDraft();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ draft: mockDraft }),
        })
        .mockResolvedValueOnce({
          ok: false,
        });

      const { result } = renderHook(() => useSharedDraft("draft-1"));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await expect(
        act(async () => {
          await result.current.submitForReview();
        }),
      ).rejects.toThrow("Failed to submit for review");
    });
  });

  describe("approve", () => {
    it("calls correct endpoint with approve action", async () => {
      const mockDraft = createMockDraft({ status: "REVIEWING" });
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ draft: mockDraft }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({ draft: { ...mockDraft, status: "APPROVED" } }),
        });

      const { result } = renderHook(() => useSharedDraft("draft-1"));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await act(async () => {
        await result.current.approve();
      });

      expect(mockFetch).toHaveBeenCalledWith(
        "/api/drafts/shared/draft-1/status",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "approve" }),
        },
      );
    });

    it("throws error when API call fails", async () => {
      const mockDraft = createMockDraft({ status: "REVIEWING" });
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ draft: mockDraft }),
        })
        .mockResolvedValueOnce({
          ok: false,
        });

      const { result } = renderHook(() => useSharedDraft("draft-1"));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await expect(
        act(async () => {
          await result.current.approve();
        }),
      ).rejects.toThrow("Failed to approve");
    });
  });

  describe("refresh", () => {
    it("re-fetches draft data", async () => {
      const mockDraft = createMockDraft();
      const updatedDraft = { ...mockDraft, subject: "Updated Subject" };
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ draft: mockDraft }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ draft: updatedDraft }),
        });

      const { result } = renderHook(() => useSharedDraft("draft-1"));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.draft?.subject).toBe("Test Subject");

      await act(async () => {
        await result.current.refresh();
      });

      expect(result.current.draft?.subject).toBe("Updated Subject");
    });
  });

  describe("draft ID change", () => {
    it("re-fetches when draft ID changes", async () => {
      const mockDraft1 = createMockDraft({ id: "draft-1", subject: "Draft 1" });
      const mockDraft2 = createMockDraft({ id: "draft-2", subject: "Draft 2" });
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ draft: mockDraft1 }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ draft: mockDraft2 }),
        });

      const { result, rerender } = renderHook(
        ({ draftId }) => useSharedDraft(draftId),
        { initialProps: { draftId: "draft-1" } },
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.draft?.subject).toBe("Draft 1");

      rerender({ draftId: "draft-2" });

      await waitFor(() => {
        expect(result.current.draft?.subject).toBe("Draft 2");
      });

      expect(mockFetch).toHaveBeenCalledWith("/api/drafts/shared/draft-2");
    });
  });
});

describe("integration", () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("panel works with hook actions", async () => {
    const user = userEvent.setup();
    const mockDraft = createMockDraft();
    const updatedDraft = { ...mockDraft, reviewers: ["new-reviewer"] };

    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ draft: mockDraft }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ draft: updatedDraft }),
      });

    function TestComponent() {
      const { draft, loading, addReviewer } = useSharedDraft("draft-1");

      if (loading || !draft) {
        return <div data-testid="loading">Loading...</div>;
      }

      return <SharedDraftPanel draft={draft} onAddReviewer={addReviewer} />;
    }

    render(<TestComponent />);

    expect(screen.getByTestId("loading")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.queryByTestId("loading")).not.toBeInTheDocument();
    });

    const input = screen.getByPlaceholderText("Enter user ID");
    await user.type(input, "new-reviewer");

    const addButton = screen
      .getAllByRole("button")
      .find((btn) => btn.querySelector("svg.lucide-plus"));
    await user.click(addButton!);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledTimes(3);
    });
  });
});
