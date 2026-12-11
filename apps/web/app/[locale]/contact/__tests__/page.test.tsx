import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import ContactPage from "../page";

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...props
  }: {
    children: React.ReactNode;
    href: string;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/components/public/public-nav", () => ({
  PublicNav: () => <nav aria-label="Site navigation" />,
}));

vi.mock("@/components/public/public-footer", () => ({
  PublicFooter: () => <footer />,
}));

const contactResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const submitForm = async () => {
  const user = userEvent.setup();
  render(
    <I18nProvider locale="en" dictionary={en}>
      <ContactPage />
    </I18nProvider>,
  );
  await user.type(screen.getByLabelText("Name *"), "Test Visitor");
  await user.type(screen.getByLabelText("Email *"), "visitor@example.test");
  await user.click(screen.getByRole("button", { name: /send message/i }));
};

describe("ContactPage", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("gives the support address when the message could not be sent", async () => {
    fetchMock.mockResolvedValue(
      contactResponse(503, {
        error: "Your message could not be sent.",
        supportEmail: "help@example.test",
      }),
    );
    await submitForm();
    expect(
      await screen.findByText(
        "Your message could not be sent. Please write to help@example.test instead.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Message Sent!")).not.toBeInTheDocument();
  });

  it("only says the message could not be sent when there is no support address", async () => {
    fetchMock.mockResolvedValue(
      contactResponse(503, { error: "Your message could not be sent." }),
    );
    await submitForm();
    expect(
      await screen.findByText("Your message could not be sent."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/write to/i)).not.toBeInTheDocument();
    expect(screen.queryByText("Message Sent!")).not.toBeInTheDocument();
  });

  it("still shows the sent screen when the message was sent", async () => {
    fetchMock.mockResolvedValue(contactResponse(200, { success: true }));
    await submitForm();
    expect(await screen.findByText("Message Sent!")).toBeInTheDocument();
  });

  it("still shows the reason for a rejected form", async () => {
    fetchMock.mockResolvedValue(
      contactResponse(400, { error: "Please enter a valid email address" }),
    );
    await submitForm();
    expect(
      await screen.findByText("Please enter a valid email address"),
    ).toBeInTheDocument();
  });

  it("sends an empty team size when none is picked", async () => {
    fetchMock.mockResolvedValue(contactResponse(200, { success: true }));
    await submitForm();
    await screen.findByText("Message Sent!");
    const [, init] = fetchMock.mock.calls[0];
    expect(JSON.parse(init.body)).toEqual({
      name: "Test Visitor",
      email: "visitor@example.test",
      company: "",
      teamSize: "",
      interest: "setup",
      message: "",
    });
  });

  it("reads as a setup and contact page", () => {
    render(
      <I18nProvider locale="en" dictionary={en}>
        <ContactPage />
      </I18nProvider>,
    );
    expect(screen.getByText("Setup & contact")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Let's talk" })).toBeInTheDocument();
    expect(
      screen.getByText(
        "Tell us what you want set up, or ask us anything about running AppMeee yourself.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Enterprise & Sales")).not.toBeInTheDocument();
  });

  it("offers the four interests in order", () => {
    render(
      <I18nProvider locale="en" dictionary={en}>
        <ContactPage />
      </I18nProvider>,
    );
    const labels = ["Set it up for me", "Set it up for my team", "Partnership", "Something else"];
    const buttons = labels.map((label) => screen.getByRole("button", { name: label }));
    const positions = buttons.map((button) =>
      Array.from(button.parentElement?.children ?? []).indexOf(button),
    );
    expect(positions).toEqual([0, 1, 2, 3]);
    for (const old of ["Enterprise Plan", "Business Plan", "Request a Demo"]) {
      expect(screen.queryByText(old)).not.toBeInTheDocument();
    }
  });

  it("sends the chosen interest", async () => {
    fetchMock.mockResolvedValue(contactResponse(200, { success: true }));
    const user = userEvent.setup();
    render(
      <I18nProvider locale="en" dictionary={en}>
        <ContactPage />
      </I18nProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Set it up for my team" }));
    await user.type(screen.getByLabelText("Name *"), "Test Visitor");
    await user.type(screen.getByLabelText("Email *"), "visitor@example.test");
    await user.click(screen.getByRole("button", { name: /send message/i }));
    await screen.findByText("Message Sent!");
    const [, init] = fetchMock.mock.calls[0];
    expect(JSON.parse(init.body)).toMatchObject({ interest: "setup-team" });
  });

  it("labels the address field Email", () => {
    render(
      <I18nProvider locale="en" dictionary={en}>
        <ContactPage />
      </I18nProvider>,
    );
    expect(screen.getByLabelText("Email *")).toBeInTheDocument();
    expect(screen.queryByLabelText("Work Email *")).not.toBeInTheDocument();
  });

  it("keeps the company field optional", () => {
    render(
      <I18nProvider locale="en" dictionary={en}>
        <ContactPage />
      </I18nProvider>,
    );
    expect(screen.getByLabelText("Company")).not.toBeRequired();
  });

  it("tells the visitor we will reply and points to setup after sending", async () => {
    fetchMock.mockResolvedValue(contactResponse(200, { success: true }));
    await submitForm();
    await screen.findByText("Message Sent!");
    expect(
      screen.getByText(/We will get back to you within 1 business day\./),
    ).toBeInTheDocument();
    expect(screen.queryByText(/sales team/i)).not.toBeInTheDocument();
    expect(screen.queryByText("Start Free Trial")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Set it up yourself" })).toHaveAttribute(
      "href",
      "/setup",
    );
    expect(screen.getByRole("link", { name: "View Pricing" })).toHaveAttribute(
      "href",
      "/pricing",
    );
  });
});
