import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactElement, ReactNode } from "react";
import {
  fireEvent,
  render as renderInDom,
  screen,
  waitFor,
} from "@testing-library/react";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import SignInPage from "../page";

const { push, signIn, authenticateWithPasskey, search } = vi.hoisted(() => ({
  push: vi.fn(),
  signIn: vi.fn(),
  authenticateWithPasskey: vi.fn(),
  search: { params: new URLSearchParams() },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/en/auth/signin",
  useSearchParams: () => search.params,
}));

vi.mock("next-auth/react", () => ({ signIn }));

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...props
  }: {
    children: ReactNode;
    href: string;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/hooks/use-webauthn", () => ({
  useWebAuthn: () => ({
    authenticateWithPasskey,
    isSupported: true,
    isLoading: false,
    error: null,
  }),
}));

vi.mock("next-themes", () => ({
  useTheme: () => ({ setTheme: vi.fn(), resolvedTheme: "light" }),
}));

const WithI18n = ({ children }: { children: ReactNode }) => (
  <I18nProvider locale="en" dictionary={en}>
    {children}
  </I18nProvider>
);

const render = (ui: ReactElement) => renderInDom(ui, { wrapper: WithI18n });

const openWithCallback = (callbackUrl: string) => {
  search.params = new URLSearchParams({ callbackUrl });
  render(<SignInPage />);
};

const signInWithEmail = () => {
  fireEvent.change(screen.getByLabelText(en.auth.signIn.email, { selector: "input" }), {
    target: { value: "person@example.test" },
  });
  fireEvent.change(screen.getByLabelText(en.auth.signIn.password, { selector: "input" }), {
    target: { value: "a-password" },
  });
  fireEvent.click(screen.getByRole("button", { name: en.auth.signIn.button }));
};

describe("sign-in page destination", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    signIn.mockResolvedValue({ ok: true, error: undefined });
    authenticateWithPasskey.mockResolvedValue({ ok: true });
  });

  it.each([
    "https://other.example/",
    `${window.location.origin}@other.example/`,
    "//other.example",
    "/\\other.example",
  ])("goes to the inbox instead of %s after an email sign-in", async (callbackUrl) => {
    openWithCallback(callbackUrl);

    signInWithEmail();

    await waitFor(() => expect(push).toHaveBeenCalledWith("/app"));
    expect(signIn).toHaveBeenCalledWith(
      "credentials",
      expect.objectContaining({ callbackUrl: "/app" }),
    );
  });

  it("goes to a path on the same site after an email sign-in", async () => {
    openWithCallback("/en/app");

    signInWithEmail();

    await waitFor(() => expect(push).toHaveBeenCalledWith("/en/app"));
  });

  it("goes to the inbox instead of another site after a passkey sign-in", async () => {
    openWithCallback("/\\other.example");

    fireEvent.click(
      screen.getByRole("button", { name: en.auth.signIn.passkeyButton }),
    );

    await waitFor(() => expect(push).toHaveBeenCalledWith("/app"));
  });
});

describe("sign-in page refusals", () => {
  const tooManyAttempts =
    "Too many sign-in attempts. Wait a few minutes and try again.";

  beforeEach(() => {
    vi.clearAllMocks();
    search.params = new URLSearchParams();
  });

  it("says when sign-in attempts are over the limit", async () => {
    signIn.mockResolvedValue({
      ok: false,
      error: "CredentialsSignin",
      code: "rate_limited",
      status: 200,
      url: null,
    });
    render(<SignInPage />);

    signInWithEmail();

    expect(await screen.findByText(tooManyAttempts)).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
  });

  it("still says the email or password is wrong for other refusals", async () => {
    signIn.mockResolvedValue({
      ok: false,
      error: "CredentialsSignin",
      code: "credentials",
      status: 200,
      url: null,
    });
    render(<SignInPage />);

    signInWithEmail();

    expect(
      await screen.findByText(en.auth.errors.invalidCredentials),
    ).toBeTruthy();
  });

  it("says so when the limit arrives in the address after a redirect", () => {
    search.params = new URLSearchParams({
      error: "CredentialsSignin",
      code: "rate_limited",
    });

    render(<SignInPage />);

    expect(screen.getByText(tooManyAttempts)).toBeTruthy();
  });
});
