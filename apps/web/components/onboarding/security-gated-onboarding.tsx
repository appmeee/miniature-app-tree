"use client";

import { useMatrixCore } from "@/components/providers/matrix/core-provider";
import { OnboardingGuide } from "./onboarding-guide";

interface SecurityGatedOnboardingProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete: () => void;
}

export function SecurityGatedOnboarding({
  open,
  ...guideProps
}: SecurityGatedOnboardingProps) {
  const { securitySetupPhase } = useMatrixCore();
  return (
    <OnboardingGuide
      {...guideProps}
      open={open && securitySetupPhase === "idle"}
    />
  );
}
