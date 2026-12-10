import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Mock sonner toast - must be before any imports that use it
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

// Mock i18n context
vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) => {
      // Handle dynamic translations with params
      if (key === "settings.webhooks.failures") {
        return `${params?.count ?? 0} failures`;
      }
      if (key === "settings.webhooks.events") {
        return `${params?.count ?? 0} events`;
      }
      if (key === "settings.webhooks.lastTriggered") {
        return `Last triggered: ${params?.date ?? "Never"}`;
      }
      if (key === "settings.webhooks.lastError") {
        return `Last error: ${params?.error ?? ""}`;
      }

      const translations: Record<string, string> = {
        "settings.webhooks.title": "Webhooks",
        "settings.webhooks.description":
          "Configure webhook endpoints to receive real-time updates.",
        "settings.webhooks.addWebhook": "Add Webhook",
        "settings.webhooks.noWebhooksConfigured": "No webhooks configured",
        "settings.webhooks.addToReceive":
          "Add a webhook to receive real-time event notifications.",
        "settings.webhooks.active": "Active",
        "settings.webhooks.disabled": "Disabled",
        "settings.webhooks.neverTriggered": "Never triggered",
        "settings.webhooks.webhookCreated": "Webhook Created",
        "settings.webhooks.copySecretNow":
          "Copy the signing secret now. It will not be shown again.",
        "settings.webhooks.configureEndpoint":
          "Configure your webhook endpoint to receive events.",
        "settings.webhooks.saveThisSecret": "Save this secret",
        "settings.webhooks.verifySecretWarning":
          "Use this secret to verify webhook signatures.",
        "settings.webhooks.signingSecret": "Signing Secret",
        "settings.webhooks.verifyingSignatures": "Verifying Signatures",
        "settings.webhooks.verifyInstructions":
          "Use HMAC SHA-256 to verify the X-Webhook-Signature header.",
        "settings.webhooks.webhookName": "Webhook Name",
        "settings.webhooks.webhookNamePlaceholder": "My Webhook",
        "settings.webhooks.endpointUrl": "Endpoint URL",
        "settings.webhooks.endpointUrlPlaceholder":
          "https://example.com/webhook",
        "settings.webhooks.eventsLabel": "Events",
        "settings.webhooks.eventGroups.messages": "Messages",
        "settings.webhooks.eventGroups.agent": "Agent",
        "settings.webhooks.eventGroups.conversations": "Conversations",
        "settings.webhooks.eventGroups.contacts": "Contacts",
        "settings.webhooks.eventGroups.sync": "Sync",
        "settings.webhooks.eventLabels.messageReceived": "Message Received",
        "settings.webhooks.eventLabels.messageReceivedDesc":
          "When a new message is received",
        "settings.webhooks.eventLabels.messageSent": "Message Sent",
        "settings.webhooks.eventLabels.messageSentDesc":
          "When a message is sent",
        "settings.webhooks.eventLabels.actionPending": "Action Pending",
        "settings.webhooks.eventLabels.actionPendingDesc":
          "When an action requires approval",
        "settings.webhooks.eventLabels.actionApproved": "Action Approved",
        "settings.webhooks.eventLabels.actionApprovedDesc":
          "When an action is approved",
        "settings.webhooks.eventLabels.actionRejected": "Action Rejected",
        "settings.webhooks.eventLabels.actionRejectedDesc":
          "When an action is rejected",
        "settings.webhooks.eventLabels.actionExecuted": "Action Executed",
        "settings.webhooks.eventLabels.actionExecutedDesc":
          "When an action is executed",
        "settings.webhooks.eventLabels.actionExpired": "Action Expired",
        "settings.webhooks.eventLabels.actionExpiredDesc":
          "When an action expires",
        "settings.webhooks.eventLabels.conversationCreated":
          "Conversation Created",
        "settings.webhooks.eventLabels.conversationCreatedDesc":
          "When a new conversation starts",
        "settings.webhooks.eventLabels.conversationUpdated":
          "Conversation Updated",
        "settings.webhooks.eventLabels.conversationUpdatedDesc":
          "When a conversation is updated",
        "settings.webhooks.eventLabels.contactCreated": "Contact Created",
        "settings.webhooks.eventLabels.contactCreatedDesc":
          "When a new contact is created",
        "settings.webhooks.eventLabels.contactUpdated": "Contact Updated",
        "settings.webhooks.eventLabels.contactUpdatedDesc":
          "When a contact is updated",
        "settings.webhooks.eventLabels.syncCompleted": "Sync Completed",
        "settings.webhooks.eventLabels.syncCompletedDesc":
          "When sync completes successfully",
        "settings.webhooks.eventLabels.syncFailed": "Sync Failed",
        "settings.webhooks.eventLabels.syncFailedDesc": "When sync fails",
        "settings.webhooks.creating": "Creating...",
        "settings.webhooks.createWebhook": "Create Webhook",
        "settings.webhooks.toast.enterName": "Please enter a webhook name",
        "settings.webhooks.toast.enterUrl": "Please enter a webhook URL",
        "settings.webhooks.toast.selectEvent":
          "Please select at least one event",
        "settings.webhooks.toast.invalidUrl": "Please enter a valid URL",
        "settings.webhooks.toast.created": "Webhook created successfully",
        "settings.webhooks.toast.failedCreate": "Failed to create webhook",
        "settings.webhooks.toast.deleted": "Webhook deleted",
        "settings.webhooks.toast.failedDelete": "Failed to delete webhook",
        "settings.webhooks.toast.enabled": "Webhook enabled",
        "settings.webhooks.toast.disabled": "Webhook disabled",
        "settings.webhooks.toast.failedUpdate": "Failed to update webhook",
        "settings.webhooks.toast.testSent": "Test webhook sent successfully",
        "settings.webhooks.toast.testFailed": "Test webhook failed",
        "settings.webhooks.toast.failedTest": "Failed to send test webhook",
        "settings.webhooks.toast.copied": "Copied to clipboard",
        "settings.apiKeys.never": "Never",
        "settings.apiKeys.done": "Done",
        "common.cancel": "Cancel",
        "tooltips.sendTestWebhook": "Send test webhook",
      };
      return translations[key] || key;
    },
  }),
}));

// Mock framer-motion if used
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

import { WebhooksSection } from "../webhooks-section";
import { toast } from "sonner";

// Mock clipboard API - store original and restore after each test
let originalClipboard: Clipboard | undefined;

// Helper to create mock webhook data
interface WebhookSubscription {
  id: string;
  name: string;
  url: string;
  events: string[];
  isActive: boolean;
  failCount: number;
  lastError: string | null;
  lastTriggeredAt: string | null;
  createdAt: string;
}

function createMockWebhook(
  overrides: Partial<WebhookSubscription> = {},
): WebhookSubscription {
  return {
    id: "webhook-1",
    name: "Test Webhook",
    url: "https://example.com/webhook",
    events: ["message.received", "message.sent"],
    isActive: true,
    failCount: 0,
    lastError: null,
    lastTriggeredAt: null,
    createdAt: "2024-01-15T00:00:00.000Z",
    ...overrides,
  };
}

describe("WebhooksSection", () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = mockFetch;
    // Store original clipboard before userEvent might modify it
    originalClipboard = navigator.clipboard;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    // Restore clipboard if needed
    if (originalClipboard) {
      Object.defineProperty(navigator, "clipboard", {
        value: originalClipboard,
        writable: true,
        configurable: true,
      });
    }
  });

  describe("loading state", () => {
    it("shows loading spinner while fetching webhooks", async () => {
      // Never resolve the fetch to keep loading state
      mockFetch.mockImplementation(() => new Promise(() => {}));

      const { container } = render(<WebhooksSection />);

      // The component shows a spinner with animate-spin class while loading
      expect(container.querySelector(".animate-spin")).toBeInTheDocument();
    });

    it("removes loading spinner after fetch completes", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks: [] }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(document.querySelector(".animate-spin")).not.toBeInTheDocument();
      });
    });
  });

  describe("rendering", () => {
    it("renders the webhooks section with title and description", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks: [] }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("Webhooks")).toBeInTheDocument();
        expect(
          screen.getByText(
            "Configure webhook endpoints to receive real-time updates.",
          ),
        ).toBeInTheDocument();
      });
    });

    it("renders add webhook button", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks: [] }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });
    });
  });

  describe("empty state", () => {
    it("shows empty state message when no webhooks exist", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks: [] }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("No webhooks configured")).toBeInTheDocument();
        expect(
          screen.getByText(
            "Add a webhook to receive real-time event notifications.",
          ),
        ).toBeInTheDocument();
      });
    });
  });

  describe("list of existing webhooks", () => {
    it("displays list of webhooks", async () => {
      const webhooks = [
        createMockWebhook({ id: "webhook-1", name: "First Webhook" }),
        createMockWebhook({ id: "webhook-2", name: "Second Webhook" }),
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("First Webhook")).toBeInTheDocument();
        expect(screen.getByText("Second Webhook")).toBeInTheDocument();
      });
    });

    it("displays webhook URL", async () => {
      const webhooks = [
        createMockWebhook({ url: "https://myapp.com/webhook" }),
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByText("https://myapp.com/webhook"),
        ).toBeInTheDocument();
      });
    });

    it("displays event count for each webhook", async () => {
      const webhooks = [
        createMockWebhook({ events: ["message.received", "message.sent"] }),
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("2 events")).toBeInTheDocument();
      });
    });

    it("displays active badge for active webhook", async () => {
      const webhooks = [createMockWebhook({ isActive: true, failCount: 0 })];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("Active")).toBeInTheDocument();
      });
    });

    it("displays disabled badge for inactive webhook", async () => {
      const webhooks = [createMockWebhook({ isActive: false })];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("Disabled")).toBeInTheDocument();
      });
    });

    it("displays failure count badge when there are failures", async () => {
      const webhooks = [createMockWebhook({ isActive: true, failCount: 3 })];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("3 failures")).toBeInTheDocument();
      });
    });

    it("displays last triggered date when available", async () => {
      const webhooks = [
        createMockWebhook({ lastTriggeredAt: "2024-01-20T00:00:00.000Z" }),
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText(/Last triggered/i)).toBeInTheDocument();
      });
    });

    it("displays never triggered message when lastTriggeredAt is null", async () => {
      const webhooks = [createMockWebhook({ lastTriggeredAt: null })];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("Never triggered")).toBeInTheDocument();
      });
    });

    it("displays last error when present", async () => {
      const webhooks = [createMockWebhook({ lastError: "Connection timeout" })];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByText(/Last error.*Connection timeout/i),
        ).toBeInTheDocument();
      });
    });

    it("applies opacity styling to inactive webhooks", async () => {
      const webhooks = [
        createMockWebhook({ id: "inactive-webhook", isActive: false }),
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        const webhookCard = screen
          .getByText("Test Webhook")
          .closest("[data-settings-row]");
        expect(webhookCard).toHaveClass("opacity-60");
      });
    });
  });

  describe("create new webhook form", () => {
    it("opens create dialog when add webhook button is clicked", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks: [] }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(
          screen.getByText(
            "Configure your webhook endpoint to receive events.",
          ),
        ).toBeInTheDocument();
      });
    });

    it("renders webhook name input", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks: [] }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(screen.getByText("Webhook Name")).toBeInTheDocument();
        expect(screen.getByPlaceholderText("My Webhook")).toBeInTheDocument();
      });
    });

    it("renders endpoint URL input", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks: [] }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(screen.getByText("Endpoint URL")).toBeInTheDocument();
        expect(
          screen.getByPlaceholderText("https://example.com/webhook"),
        ).toBeInTheDocument();
      });
    });

    it("renders event type checkboxes", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks: [] }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(screen.getByText("Events")).toBeInTheDocument();
        expect(screen.getByText("Messages")).toBeInTheDocument();
        expect(screen.getByText("Message Received")).toBeInTheDocument();
        expect(screen.getByText("Message Sent")).toBeInTheDocument();
      });
    });

    it("renders all event groups", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks: [] }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(screen.getByText("Messages")).toBeInTheDocument();
        expect(screen.getByText("Agent")).toBeInTheDocument();
        expect(screen.getByText("Conversations")).toBeInTheDocument();
        expect(screen.getByText("Contacts")).toBeInTheDocument();
        expect(screen.getByText("Sync")).toBeInTheDocument();
      });
    });

    it("renders cancel and create buttons", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks: [] }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /cancel/i }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /create webhook/i }),
        ).toBeInTheDocument();
      });
    });

    it("closes dialog when cancel button is clicked", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks: [] }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /cancel/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /cancel/i }));

      await waitFor(() => {
        expect(
          screen.queryByText(
            "Configure your webhook endpoint to receive events.",
          ),
        ).not.toBeInTheDocument();
      });
    });
  });

  describe("URL input validation", () => {
    it("shows error toast when URL is empty", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks: [] }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(screen.getByPlaceholderText("My Webhook")).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText("My Webhook"),
        "Test Webhook",
      );
      await user.click(screen.getByRole("button", { name: /create webhook/i }));

      expect(toast.error).toHaveBeenCalledWith("Please enter a webhook URL");
    });

    it("shows error toast when URL is invalid", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks: [] }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(screen.getByPlaceholderText("My Webhook")).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText("My Webhook"),
        "Test Webhook",
      );
      await user.type(
        screen.getByPlaceholderText("https://example.com/webhook"),
        "not-a-valid-url",
      );

      // Click a checkbox to select an event
      await user.click(screen.getByText("Message Received"));

      await user.click(screen.getByRole("button", { name: /create webhook/i }));

      expect(toast.error).toHaveBeenCalledWith("Please enter a valid URL");
    });

    it("shows error toast when name is empty", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks: [] }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /create webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /create webhook/i }));

      expect(toast.error).toHaveBeenCalledWith("Please enter a webhook name");
    });
  });

  describe("event type checkboxes", () => {
    it("toggles event selection when checkbox is clicked", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks: [] }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(screen.getByText("Message Received")).toBeInTheDocument();
      });

      // Find the label containing "Message Received" and click it
      const messageReceivedLabel = screen
        .getByText("Message Received")
        .closest("label");
      await user.click(messageReceivedLabel!);

      // Verify the checkbox is now checked (by looking for the checked state)
      const checkbox = messageReceivedLabel?.querySelector('[role="checkbox"]');
      expect(checkbox).toHaveAttribute("data-state", "checked");
    });

    it("shows error toast when no events are selected", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks: [] }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(screen.getByPlaceholderText("My Webhook")).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText("My Webhook"),
        "Test Webhook",
      );
      await user.type(
        screen.getByPlaceholderText("https://example.com/webhook"),
        "https://example.com/webhook",
      );
      await user.click(screen.getByRole("button", { name: /create webhook/i }));

      expect(toast.error).toHaveBeenCalledWith(
        "Please select at least one event",
      );
    });

    it("allows selecting multiple events", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks: [] }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(screen.getByText("Message Received")).toBeInTheDocument();
      });

      // Select multiple events
      const messageReceivedLabel = screen
        .getByText("Message Received")
        .closest("label");
      const messageSentLabel = screen
        .getByText("Message Sent")
        .closest("label");

      await user.click(messageReceivedLabel!);
      await user.click(messageSentLabel!);

      // Verify both checkboxes are checked
      const checkbox1 =
        messageReceivedLabel?.querySelector('[role="checkbox"]');
      const checkbox2 = messageSentLabel?.querySelector('[role="checkbox"]');
      expect(checkbox1).toHaveAttribute("data-state", "checked");
      expect(checkbox2).toHaveAttribute("data-state", "checked");
    });

    it("can toggle event off after selecting", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks: [] }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(screen.getByText("Message Received")).toBeInTheDocument();
      });

      const messageReceivedLabel = screen
        .getByText("Message Received")
        .closest("label");

      // Toggle on
      await user.click(messageReceivedLabel!);
      let checkbox = messageReceivedLabel?.querySelector('[role="checkbox"]');
      expect(checkbox).toHaveAttribute("data-state", "checked");

      // Toggle off
      await user.click(messageReceivedLabel!);
      checkbox = messageReceivedLabel?.querySelector('[role="checkbox"]');
      expect(checkbox).toHaveAttribute("data-state", "unchecked");
    });
  });

  describe("secret key generation", () => {
    it("displays secret key after successful webhook creation", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              id: "new-webhook",
              name: "Test Webhook",
              url: "https://example.com/webhook",
              secret: "whsec_test_secret_key_123",
              events: ["message.received"],
              createdAt: "2024-01-15T00:00:00.000Z",
            }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks: [createMockWebhook()] }),
        });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(screen.getByPlaceholderText("My Webhook")).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText("My Webhook"),
        "Test Webhook",
      );
      await user.type(
        screen.getByPlaceholderText("https://example.com/webhook"),
        "https://example.com/webhook",
      );

      const messageReceivedLabel = screen
        .getByText("Message Received")
        .closest("label");
      await user.click(messageReceivedLabel!);

      await user.click(screen.getByRole("button", { name: /create webhook/i }));

      await waitFor(() => {
        expect(screen.getByText("Webhook Created")).toBeInTheDocument();
        expect(
          screen.getByDisplayValue("whsec_test_secret_key_123"),
        ).toBeInTheDocument();
      });
    });

    it("shows warning about saving the secret", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              id: "new-webhook",
              name: "Test Webhook",
              url: "https://example.com/webhook",
              secret: "whsec_test_secret_key_123",
              events: ["message.received"],
              createdAt: "2024-01-15T00:00:00.000Z",
            }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks: [createMockWebhook()] }),
        });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(screen.getByPlaceholderText("My Webhook")).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText("My Webhook"),
        "Test Webhook",
      );
      await user.type(
        screen.getByPlaceholderText("https://example.com/webhook"),
        "https://example.com/webhook",
      );

      const messageReceivedLabel = screen
        .getByText("Message Received")
        .closest("label");
      await user.click(messageReceivedLabel!);

      await user.click(screen.getByRole("button", { name: /create webhook/i }));

      await waitFor(() => {
        expect(screen.getByText("Save this secret")).toBeInTheDocument();
        expect(
          screen.getByText("Use this secret to verify webhook signatures."),
        ).toBeInTheDocument();
      });
    });

    it("copies secret to clipboard when copy button is clicked", async () => {
      const user = userEvent.setup();
      // Spy on clipboard after userEvent has set it up
      const writeTextSpy = vi
        .spyOn(navigator.clipboard, "writeText")
        .mockResolvedValue();

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              id: "new-webhook",
              name: "Test Webhook",
              url: "https://example.com/webhook",
              secret: "whsec_test_secret_key_123",
              events: ["message.received"],
              createdAt: "2024-01-15T00:00:00.000Z",
            }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks: [createMockWebhook()] }),
        });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(screen.getByPlaceholderText("My Webhook")).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText("My Webhook"),
        "Test Webhook",
      );
      await user.type(
        screen.getByPlaceholderText("https://example.com/webhook"),
        "https://example.com/webhook",
      );

      const messageReceivedLabel = screen
        .getByText("Message Received")
        .closest("label");
      await user.click(messageReceivedLabel!);

      await user.click(screen.getByRole("button", { name: /create webhook/i }));

      await waitFor(() => {
        expect(
          screen.getByDisplayValue("whsec_test_secret_key_123"),
        ).toBeInTheDocument();
      });

      // Find and click the copy button (sibling of the input)
      const secretInput = screen.getByDisplayValue("whsec_test_secret_key_123");
      const copyButton = secretInput.parentElement?.querySelector("button");
      await user.click(copyButton!);

      expect(writeTextSpy).toHaveBeenCalledWith("whsec_test_secret_key_123");
      expect(toast.success).toHaveBeenCalledWith("Copied to clipboard");

      writeTextSpy.mockRestore();
    });
  });

  describe("test webhook button", () => {
    it("sends test webhook when test button is clicked", async () => {
      const user = userEvent.setup();
      const webhooks = [createMockWebhook({ id: "webhook-1" })];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ success: true }),
        });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("Test Webhook")).toBeInTheDocument();
      });

      // Find the test button (zap icon button)
      const testButton = screen.getByRole("button", {
        name: /send test webhook/i,
      });
      await user.click(testButton);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/v1/webhooks/webhook-1/test",
          { method: "POST" },
        );
      });

      expect(toast.success).toHaveBeenCalledWith(
        "Test webhook sent successfully",
      );
    });

    it("shows error toast when test fails", async () => {
      const user = userEvent.setup();
      const webhooks = [createMockWebhook({ id: "webhook-1" })];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({ success: false, error: "Connection refused" }),
        });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("Test Webhook")).toBeInTheDocument();
      });

      const testButton = screen.getByRole("button", {
        name: /send test webhook/i,
      });
      await user.click(testButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith("Connection refused");
      });
    });

    it("disables test button when webhook is inactive", async () => {
      const webhooks = [createMockWebhook({ isActive: false })];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("Test Webhook")).toBeInTheDocument();
      });

      const testButton = screen.getByRole("button", {
        name: /send test webhook/i,
      });
      expect(testButton).toBeDisabled();
    });

    it("shows loading state during test", async () => {
      const user = userEvent.setup();
      const webhooks = [createMockWebhook({ id: "webhook-1" })];

      // Create a promise that we can control
      let resolveTest: (value: unknown) => void;
      const testPromise = new Promise((resolve) => {
        resolveTest = resolve;
      });

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks }),
        })
        .mockImplementationOnce(() => testPromise);

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("Test Webhook")).toBeInTheDocument();
      });

      const testButton = screen.getByRole("button", {
        name: /send test webhook/i,
      });
      await user.click(testButton);

      // Button should show loading state (spinner inside)
      await waitFor(() => {
        const spinner = testButton.querySelector(".animate-spin");
        expect(spinner).toBeInTheDocument();
      });

      // Clean up by resolving the promise
      await act(async () => {
        resolveTest!({
          ok: true,
          json: () => Promise.resolve({ success: true }),
        });
      });
    });
  });

  describe("delete webhook", () => {
    it("deletes webhook when delete button is clicked", async () => {
      const user = userEvent.setup();
      const webhooks = [createMockWebhook({ id: "webhook-1" })];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("Test Webhook")).toBeInTheDocument();
      });

      // Find the delete button (trash icon)
      const deleteButtons = screen.getAllByRole("button");
      const deleteButton = deleteButtons.find((btn) =>
        btn.classList.contains("text-destructive"),
      );
      await user.click(deleteButton!);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith("/api/v1/webhooks/webhook-1", {
          method: "DELETE",
        });
      });

      expect(toast.success).toHaveBeenCalledWith("Webhook deleted");
    });

    it("removes webhook from list after successful deletion", async () => {
      const user = userEvent.setup();
      const webhooks = [
        createMockWebhook({ id: "webhook-1", name: "Webhook to Delete" }),
      ];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("Webhook to Delete")).toBeInTheDocument();
      });

      const deleteButtons = screen.getAllByRole("button");
      const deleteButton = deleteButtons.find((btn) =>
        btn.classList.contains("text-destructive"),
      );
      await user.click(deleteButton!);

      await waitFor(() => {
        expect(screen.queryByText("Webhook to Delete")).not.toBeInTheDocument();
      });
    });

    it("shows error toast when delete fails", async () => {
      const user = userEvent.setup();
      const webhooks = [createMockWebhook({ id: "webhook-1" })];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks }),
        })
        .mockResolvedValueOnce({
          ok: false,
          json: () => Promise.resolve({ error: "Delete failed" }),
        });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("Test Webhook")).toBeInTheDocument();
      });

      const deleteButtons = screen.getAllByRole("button");
      const deleteButton = deleteButtons.find((btn) =>
        btn.classList.contains("text-destructive"),
      );
      await user.click(deleteButton!);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith("Failed to delete webhook");
      });
    });

    it("shows loading state during deletion", async () => {
      const user = userEvent.setup();
      const webhooks = [createMockWebhook({ id: "webhook-1" })];

      let resolveDelete: (value: unknown) => void;
      const deletePromise = new Promise((resolve) => {
        resolveDelete = resolve;
      });

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks }),
        })
        .mockImplementationOnce(() => deletePromise);

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("Test Webhook")).toBeInTheDocument();
      });

      const deleteButtons = screen.getAllByRole("button");
      const deleteButton = deleteButtons.find((btn) =>
        btn.classList.contains("text-destructive"),
      );
      await user.click(deleteButton!);

      await waitFor(() => {
        const spinner = deleteButton?.querySelector(".animate-spin");
        expect(spinner).toBeInTheDocument();
      });

      await act(async () => {
        resolveDelete!({
          ok: true,
          json: () => Promise.resolve({}),
        });
      });
    });
  });

  describe("enable/disable toggle", () => {
    it("toggles webhook active state", async () => {
      const user = userEvent.setup();
      const webhooks = [createMockWebhook({ id: "webhook-1", isActive: true })];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("Test Webhook")).toBeInTheDocument();
      });

      const switchElement = screen.getByRole("switch");
      expect(switchElement).toHaveAttribute("data-state", "checked");

      await user.click(switchElement);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith("/api/v1/webhooks/webhook-1", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isActive: false }),
        });
      });

      expect(toast.success).toHaveBeenCalledWith("Webhook disabled");
    });

    it("enables webhook when toggled on", async () => {
      const user = userEvent.setup();
      const webhooks = [
        createMockWebhook({ id: "webhook-1", isActive: false }),
      ];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("Test Webhook")).toBeInTheDocument();
      });

      const switchElement = screen.getByRole("switch");
      expect(switchElement).toHaveAttribute("data-state", "unchecked");

      await user.click(switchElement);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith("/api/v1/webhooks/webhook-1", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isActive: true }),
        });
      });

      expect(toast.success).toHaveBeenCalledWith("Webhook enabled");
    });

    it("shows error toast when toggle fails", async () => {
      const user = userEvent.setup();
      const webhooks = [createMockWebhook({ id: "webhook-1", isActive: true })];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks }),
        })
        .mockResolvedValueOnce({
          ok: false,
          json: () => Promise.resolve({ error: "Update failed" }),
        });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("Test Webhook")).toBeInTheDocument();
      });

      const switchElement = screen.getByRole("switch");
      await user.click(switchElement);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith("Failed to update webhook");
      });
    });

    it("resets fail count when enabling webhook", async () => {
      const user = userEvent.setup();
      const webhooks = [
        createMockWebhook({ id: "webhook-1", isActive: false, failCount: 5 }),
      ];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("Test Webhook")).toBeInTheDocument();
      });

      const switchElement = screen.getByRole("switch");
      await user.click(switchElement);

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith("Webhook enabled");
      });

      // After enabling, the failCount should be reset (shown as Active, not failures)
      await waitFor(() => {
        expect(screen.getByText("Active")).toBeInTheDocument();
        expect(screen.queryByText(/failures/)).not.toBeInTheDocument();
      });
    });
  });

  describe("error handling", () => {
    it("handles fetch error gracefully", async () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(consoleSpy).toHaveBeenCalledWith(
          "Failed to fetch webhooks:",
          expect.any(Error),
        );
      });

      // Should still render with empty state
      await waitFor(() => {
        expect(screen.getByText("No webhooks configured")).toBeInTheDocument();
      });

      consoleSpy.mockRestore();
    });

    it("handles create webhook error", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks: [] }),
        })
        .mockResolvedValueOnce({
          ok: false,
          json: () => Promise.resolve({ error: "Server error" }),
        });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(screen.getByPlaceholderText("My Webhook")).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText("My Webhook"),
        "Test Webhook",
      );
      await user.type(
        screen.getByPlaceholderText("https://example.com/webhook"),
        "https://example.com/webhook",
      );

      const messageReceivedLabel = screen
        .getByText("Message Received")
        .closest("label");
      await user.click(messageReceivedLabel!);

      await user.click(screen.getByRole("button", { name: /create webhook/i }));

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith("Server error");
      });
    });

    it("handles test webhook network error", async () => {
      const user = userEvent.setup();
      const webhooks = [createMockWebhook({ id: "webhook-1" })];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks }),
        })
        .mockRejectedValueOnce(new Error("Network error"));

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("Test Webhook")).toBeInTheDocument();
      });

      const testButton = screen.getByRole("button", {
        name: /send test webhook/i,
      });
      await user.click(testButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith("Failed to send test webhook");
      });
    });

    it("handles delete webhook network error", async () => {
      const user = userEvent.setup();
      const webhooks = [createMockWebhook({ id: "webhook-1" })];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks }),
        })
        .mockRejectedValueOnce(new Error("Network error"));

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("Test Webhook")).toBeInTheDocument();
      });

      const deleteButtons = screen.getAllByRole("button");
      const deleteButton = deleteButtons.find((btn) =>
        btn.classList.contains("text-destructive"),
      );
      await user.click(deleteButton!);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith("Failed to delete webhook");
      });
    });

    it("handles toggle webhook network error", async () => {
      const user = userEvent.setup();
      const webhooks = [createMockWebhook({ id: "webhook-1", isActive: true })];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks }),
        })
        .mockRejectedValueOnce(new Error("Network error"));

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(screen.getByText("Test Webhook")).toBeInTheDocument();
      });

      const switchElement = screen.getByRole("switch");
      await user.click(switchElement);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith("Failed to update webhook");
      });
    });
  });

  describe("dialog state management", () => {
    it("resets form when dialog is closed and reopened", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ webhooks: [] }),
      });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      // Open dialog
      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(screen.getByPlaceholderText("My Webhook")).toBeInTheDocument();
      });

      // Fill in some data
      const nameInput = screen.getByPlaceholderText("My Webhook");
      await user.type(nameInput, "Test Webhook");

      // Verify the text was entered
      expect(nameInput).toHaveValue("Test Webhook");

      // Close dialog using the close button in the dialog (X button)
      // Or use keyboard escape
      await user.keyboard("{Escape}");

      // Wait for dialog to be completely unmounted
      await waitFor(
        () => {
          expect(
            screen.queryByText(
              "Configure your webhook endpoint to receive events.",
            ),
          ).not.toBeInTheDocument();
        },
        { timeout: 3000 },
      );

      // Wait a bit more to ensure state is reset
      await new Promise((resolve) => setTimeout(resolve, 100));

      // Reopen dialog
      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      // Wait for dialog to open
      await waitFor(
        () => {
          expect(
            screen.getByText(
              "Configure your webhook endpoint to receive events.",
            ),
          ).toBeInTheDocument();
        },
        { timeout: 2000 },
      );

      // Now check if the input is empty
      const newNameInput = screen.getByPlaceholderText("My Webhook");
      expect(newNameInput).toHaveValue("");
    });

    it("shows done button after webhook creation", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              id: "new-webhook",
              name: "Test Webhook",
              url: "https://example.com/webhook",
              secret: "whsec_test_secret_key_123",
              events: ["message.received"],
              createdAt: "2024-01-15T00:00:00.000Z",
            }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks: [createMockWebhook()] }),
        });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(screen.getByPlaceholderText("My Webhook")).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText("My Webhook"),
        "Test Webhook",
      );
      await user.type(
        screen.getByPlaceholderText("https://example.com/webhook"),
        "https://example.com/webhook",
      );

      const messageReceivedLabel = screen
        .getByText("Message Received")
        .closest("label");
      await user.click(messageReceivedLabel!);

      await user.click(screen.getByRole("button", { name: /create webhook/i }));

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /done/i }),
        ).toBeInTheDocument();
      });
    });

    it("closes dialog when done button is clicked after creation", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              id: "new-webhook",
              name: "Test Webhook",
              url: "https://example.com/webhook",
              secret: "whsec_test_secret_key_123",
              events: ["message.received"],
              createdAt: "2024-01-15T00:00:00.000Z",
            }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks: [createMockWebhook()] }),
        });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(screen.getByPlaceholderText("My Webhook")).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText("My Webhook"),
        "Test Webhook",
      );
      await user.type(
        screen.getByPlaceholderText("https://example.com/webhook"),
        "https://example.com/webhook",
      );

      const messageReceivedLabel = screen
        .getByText("Message Received")
        .closest("label");
      await user.click(messageReceivedLabel!);

      await user.click(screen.getByRole("button", { name: /create webhook/i }));

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /done/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /done/i }));

      await waitFor(() => {
        expect(screen.queryByText("Webhook Created")).not.toBeInTheDocument();
      });
    });
  });

  describe("creating button state", () => {
    it("shows creating text while webhook is being created", async () => {
      const user = userEvent.setup();

      let resolveCreate: (value: unknown) => void;
      const createPromise = new Promise((resolve) => {
        resolveCreate = resolve;
      });

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks: [] }),
        })
        .mockImplementationOnce(() => createPromise);

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(screen.getByPlaceholderText("My Webhook")).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText("My Webhook"),
        "Test Webhook",
      );
      await user.type(
        screen.getByPlaceholderText("https://example.com/webhook"),
        "https://example.com/webhook",
      );

      const messageReceivedLabel = screen
        .getByText("Message Received")
        .closest("label");
      await user.click(messageReceivedLabel!);

      await user.click(screen.getByRole("button", { name: /create webhook/i }));

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /creating/i }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /creating/i }),
        ).toBeDisabled();
      });

      await act(async () => {
        resolveCreate!({
          ok: true,
          json: () =>
            Promise.resolve({
              id: "new-webhook",
              name: "Test Webhook",
              url: "https://example.com/webhook",
              secret: "whsec_test",
              events: ["message.received"],
              createdAt: "2024-01-15T00:00:00.000Z",
            }),
        });
      });
    });
  });

  describe("webhook creation success flow", () => {
    it("shows success toast after webhook creation", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              id: "new-webhook",
              name: "Test Webhook",
              url: "https://example.com/webhook",
              secret: "whsec_test_secret_key_123",
              events: ["message.received"],
              createdAt: "2024-01-15T00:00:00.000Z",
            }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks: [createMockWebhook()] }),
        });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(screen.getByPlaceholderText("My Webhook")).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText("My Webhook"),
        "Test Webhook",
      );
      await user.type(
        screen.getByPlaceholderText("https://example.com/webhook"),
        "https://example.com/webhook",
      );

      const messageReceivedLabel = screen
        .getByText("Message Received")
        .closest("label");
      await user.click(messageReceivedLabel!);

      await user.click(screen.getByRole("button", { name: /create webhook/i }));

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith(
          "Webhook created successfully",
        );
      });
    });

    it("refreshes webhook list after creation", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ webhooks: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              id: "new-webhook",
              name: "New Webhook",
              url: "https://example.com/webhook",
              secret: "whsec_test",
              events: ["message.received"],
              createdAt: "2024-01-15T00:00:00.000Z",
            }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              webhooks: [
                createMockWebhook({ id: "new-webhook", name: "New Webhook" }),
              ],
            }),
        });

      render(<WebhooksSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /add webhook/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /add webhook/i }));

      await waitFor(() => {
        expect(screen.getByPlaceholderText("My Webhook")).toBeInTheDocument();
      });

      await user.type(screen.getByPlaceholderText("My Webhook"), "New Webhook");
      await user.type(
        screen.getByPlaceholderText("https://example.com/webhook"),
        "https://example.com/webhook",
      );

      const messageReceivedLabel = screen
        .getByText("Message Received")
        .closest("label");
      await user.click(messageReceivedLabel!);

      await user.click(screen.getByRole("button", { name: /create webhook/i }));

      // Verify fetch was called to refresh the list
      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledTimes(3);
        expect(mockFetch).toHaveBeenLastCalledWith("/api/v1/webhooks");
      });
    });
  });
});
