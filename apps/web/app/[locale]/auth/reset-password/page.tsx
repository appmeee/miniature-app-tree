"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AuthCard,
  AuthCardFallback,
} from "@/components/auth/auth-card";
import { AuthField, PasswordToggle } from "@/components/auth/auth-field";
import { useTranslation } from "@/lib/i18n";
import {
  CuteMailIcon,
  CuteLockIcon,
  CuteArrowLeftIcon,
  CuteSuccessIcon,
  CuteAlertIcon,
} from "@/components/icons/cute-icons";

function ResetPasswordForm() {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const emailParam = searchParams.get("email") || "";
  const tokenParam = searchParams.get("token") || "";

  const hasToken = !!tokenParam;

  const [email, setEmail] = useState(emailParam);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();

      if (res.ok) {
        setSuccess(true);
      } else {
        setError(data.error || "Something went wrong");
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      setIsLoading(false);
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      setIsLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: emailParam,
          token: tokenParam,
          password,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setSuccess(true);
      } else {
        setError(data.error || "Something went wrong");
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthCard
      title={hasToken ? "Set new password" : "Reset password"}
      subtitle={
        hasToken
          ? "Enter your new password below"
          : "Enter your email and we'll send you a reset link"
      }
    >
      {error && (
        <Alert variant="destructive">
          <CuteAlertIcon className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {success ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="space-y-4 text-center"
        >
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand-500/10">
            <CuteSuccessIcon className="h-8 w-8 text-brand-600 dark:text-brand-400" />
          </div>
          <div className="space-y-2">
            <h3 className="font-semibold text-foreground">
              {hasToken ? "Password updated!" : "Check your email"}
            </h3>
            <p className="text-sm text-muted-foreground">
              {hasToken
                ? "Your password has been reset. You can now sign in."
                : "If an account exists, we sent a password reset link."}
            </p>
          </div>
          <Button asChild className="w-full">
            <Link href="/auth/signin">Back to sign in</Link>
          </Button>
        </motion.div>
      ) : hasToken ? (
        <form onSubmit={handleResetPassword} className="space-y-4">
          <AuthField
            id="password"
            type={showPassword ? "text" : "password"}
            label="New password"
            icon={CuteLockIcon}
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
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
            type={showPassword ? "text" : "password"}
            label="Confirm password"
            icon={CuteLockIcon}
            placeholder="••••••••"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            minLength={8}
            disabled={isLoading}
          />

          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? "Resetting..." : "Reset password"}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleRequestReset} className="space-y-4">
          <AuthField
            id="email"
            type="email"
            label="Email"
            icon={CuteMailIcon}
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={isLoading}
          />

          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? "Sending..." : "Send reset link"}
          </Button>

          <div className="text-center">
            <Link
              href="/auth/signin"
              className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
            >
              <CuteArrowLeftIcon className="h-4 w-4" />
              Back to sign in
            </Link>
          </div>
        </form>
      )}
    </AuthCard>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<AuthCardFallback />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
