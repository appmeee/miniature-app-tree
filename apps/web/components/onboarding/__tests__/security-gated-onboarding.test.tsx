import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import type { SecuritySetupPhase } from "@/components/security/security-setup-dialog";
import { SecurityGatedOnboarding } from "../security-gated-onboarding";

const matrixCore = vi.hoisted(() => ({
  securitySetupPhase: "idle" as SecuritySetupPhase,
}));

vi.mock("@/components/providers/matrix/core-provider", () => ({
  useMatrixCore: () => matrixCore,
}));

vi.mock("@/hooks/use-keyboard-navigation", () => ({
  useModifierSymbol: () => ({ cmd: "Cmd" }),
}));

const renderGuide = (open: boolean) =>
  render(
    <SecurityGatedOnboarding
      open={open}
      onOpenChange={vi.fn()}
      onComplete={vi.fn()}
    />,
  );

describe("SecurityGatedOnboarding", () => {
  afterEach(() => {
    cleanup();
    matrixCore.securitySetupPhase = "idle";
  });

  it("shows the welcome guide when no security setup is pending", () => {
    renderGuide(true);
    expect(screen.getByText("Welcome to AppMeee")).toBeInTheDocument();
  });

  it.each([
    "choose_method",
    "enter_passphrase",
    "show_recovery_key",
    "enter_recovery",
    "restoring",
    "complete",
    "error",
  ] as const)("waits while security setup is at %s", (phase) => {
    matrixCore.securitySetupPhase = phase;
    renderGuide(true);
    expect(screen.queryByText("Welcome to AppMeee")).not.toBeInTheDocument();
  });

  it("shows the guide once security setup is finished", () => {
    matrixCore.securitySetupPhase = "choose_method";
    const view = renderGuide(true);
    matrixCore.securitySetupPhase = "idle";
    view.rerender(
      <SecurityGatedOnboarding
        open
        onOpenChange={vi.fn()}
        onComplete={vi.fn()}
      />,
    );
    expect(screen.getByText("Welcome to AppMeee")).toBeInTheDocument();
  });
});
