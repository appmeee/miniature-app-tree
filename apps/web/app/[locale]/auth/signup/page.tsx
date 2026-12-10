"use client";

import React, { Suspense } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AuthCard,
  AuthCardFallback,
} from "@/components/auth/auth-card";
import { AuthField, PasswordToggle } from "@/components/auth/auth-field";
import { AuthLegal } from "@/components/auth/auth-legal";
import {
  CuteUserIcon,
  CuteMailIcon,
  CuteLockIcon,
  CuteAlertIcon,
} from "@/components/icons/cute-icons";
import Link from "next/link";
import { useTranslation } from "@/lib/i18n";

function SignUpForm() {
  const { t } = useTranslation();
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState("");

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    if (password !== confirmPassword) {
      setError(t("auth.errors.passwordMismatch"));
      setIsLoading(false);
      return;
    }

    if (password.length < 8) {
      setError(t("auth.errors.passwordTooShort"));
      setIsLoading(false);
      return;
    }

    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || t("auth.errors.failedToCreate"));
      }

      router.push("/auth/signin?registered=true");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.errors.generic"));
      setIsLoading(false);
    }
  };

  return (
    <AuthCard
      title={t("auth.signUp.title")}
      subtitle={t("auth.signUp.subtitle")}
      footer={<AuthLegal prefix={t("auth.signUp.termsPrefix")} />}
    >
      <form onSubmit={handleSignUp} className="space-y-4">
        {error && (
          <Alert variant="destructive">
            <CuteAlertIcon className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <AuthField
          id="name"
          type="text"
          label={t("auth.signUp.name")}
          icon={CuteUserIcon}
          placeholder={t("auth.signUp.namePlaceholder")}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          disabled={isLoading}
        />

        <AuthField
          id="email"
          type="email"
          label={t("auth.signUp.email")}
          icon={CuteMailIcon}
          placeholder={t("auth.signUp.emailPlaceholder")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          disabled={isLoading}
        />

        <AuthField
          id="password"
          type={showPassword ? "text" : "password"}
          label={t("auth.signUp.password")}
          icon={CuteLockIcon}
          hint={t("auth.signUp.passwordHint")}
          placeholder={t("auth.signUp.passwordPlaceholder")}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          disabled={isLoading}
          trailing={
            <PasswordToggle
              visible={showPassword}
              onToggle={() => setShowPassword(!showPassword)}
              showLabel={t("auth.signIn.showPassword")}
              hideLabel={t("auth.signIn.hidePassword")}
              disabled={isLoading}
            />
          }
        />

        <AuthField
          id="confirmPassword"
          type={showConfirmPassword ? "text" : "password"}
          label={t("auth.signUp.confirmPassword")}
          icon={CuteLockIcon}
          placeholder={t("auth.signUp.passwordPlaceholder")}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
          disabled={isLoading}
          trailing={
            <PasswordToggle
              visible={showConfirmPassword}
              onToggle={() => setShowConfirmPassword(!showConfirmPassword)}
              showLabel={t("auth.signIn.showPassword")}
              hideLabel={t("auth.signIn.hidePassword")}
              disabled={isLoading}
            />
          }
        />

        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? t("auth.signUp.buttonLoading") : t("auth.signUp.button")}
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          {t("auth.signUp.hasAccount")}{" "}
          <Link
            href="/auth/signin"
            className="font-medium text-brand-600 hover:underline dark:text-brand-400"
          >
            {t("common.signIn")}
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}

export default function SignUpPage() {
  return (
    <Suspense fallback={<AuthCardFallback />}>
      <SignUpForm />
    </Suspense>
  );
}
