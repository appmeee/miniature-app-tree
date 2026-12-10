"use client";

import React, { Suspense } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  CuteUserIcon,
  CuteMailIcon,
  CuteLockIcon,
  CuteAlertIcon,
  CuteEyeIcon,
  CuteEyeOffIcon,
} from "@/components/icons/cute-icons";
import Link from "next/link";
import { AppMeeeIcon } from "@/components/icons/channel-icons";
import { useTranslation } from "@/lib/i18n";
import { AtmosphericBackground } from "@/components/ui/atmospheric-background";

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

    // Validate passwords match
    if (password !== confirmPassword) {
      setError(t("auth.errors.passwordMismatch"));
      setIsLoading(false);
      return;
    }

    // Validate password strength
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

      // Redirect to sign in page with success message
      router.push("/auth/signin?registered=true");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.errors.generic"));
      setIsLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center relative overflow-hidden p-4
      bg-gradient-to-br from-brand-100 via-cyan-50 to-white
      dark:bg-none dark:bg-background"
    >
      <AtmosphericBackground />

      <motion.div
        className="w-full max-w-md relative z-10"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        {/* Card */}
        <div
          className="rounded-2xl border shadow-xl backdrop-blur-sm
          bg-white/80 border-black/10
          dark:bg-white/[0.03] dark:border-white/10"
        >
          {/* Header */}
          <div className="text-center space-y-4 p-8 pb-6">
            <motion.div
              className="flex justify-center"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2 }}
            >
              <div className="p-4 bg-gradient-to-br from-brand-500/20 to-cyan-500/20 rounded-2xl border border-brand-500/20">
                <AppMeeeIcon size={48} />
              </div>
            </motion.div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">
                {t("auth.signUp.title")}
              </h1>
              <p className="text-sm text-muted-foreground mt-2">
                {t("auth.signUp.subtitle")}
              </p>
            </div>
          </div>

          {/* Content */}
          <div className="px-8 pb-8 space-y-6">
            <form onSubmit={handleSignUp} className="space-y-4">
              {error && (
                <Alert
                  variant="destructive"
                  className="bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800"
                >
                  <CuteAlertIcon className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-2">
                <Label
                  htmlFor="name"
                  className="text-foreground/80 dark:text-foreground/80"
                >
                  {t("auth.signUp.name")}
                </Label>
                <div className="relative">
                  <CuteUserIcon
                    className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="name"
                    type="text"
                    placeholder={t("auth.signUp.namePlaceholder")}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="pl-10 bg-white dark:bg-white/[0.06] border-black/10 dark:border-white/10 focus:border-brand-500 dark:focus:border-brand-500 focus:ring-brand-500/20"
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="email"
                  className="text-foreground/80 dark:text-foreground/80"
                >
                  {t("auth.signUp.email")}
                </Label>
                <div className="relative">
                  <CuteMailIcon
                    className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="email"
                    type="email"
                    placeholder={t("auth.signUp.emailPlaceholder")}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-10 bg-white dark:bg-white/[0.06] border-black/10 dark:border-white/10 focus:border-brand-500 dark:focus:border-brand-500 focus:ring-brand-500/20"
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="password"
                  className="text-foreground/80 dark:text-foreground/80"
                >
                  {t("auth.signUp.password")}
                </Label>
                <div className="relative">
                  <CuteLockIcon
                    className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder={t("auth.signUp.passwordPlaceholder")}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-10 pr-10 bg-white dark:bg-white/[0.06] border-black/10 dark:border-white/10 focus:border-brand-500 dark:focus:border-brand-500 focus:ring-brand-500/20"
                    required
                    disabled={isLoading}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 hover:bg-transparent text-muted-foreground"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={
                      showPassword
                        ? t("auth.signIn.hidePassword")
                        : t("auth.signIn.showPassword")
                    }
                    disabled={isLoading}
                  >
                    {showPassword ? (
                      <CuteEyeOffIcon className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <CuteEyeIcon className="h-4 w-4" aria-hidden="true" />
                    )}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("auth.signUp.passwordHint")}
                </p>
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="confirmPassword"
                  className="text-foreground/80 dark:text-foreground/80"
                >
                  {t("auth.signUp.confirmPassword")}
                </Label>
                <div className="relative">
                  <CuteLockIcon
                    className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder={t("auth.signUp.passwordPlaceholder")}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="pl-10 pr-10 bg-white dark:bg-white/[0.06] border-black/10 dark:border-white/10 focus:border-brand-500 dark:focus:border-brand-500 focus:ring-brand-500/20"
                    required
                    disabled={isLoading}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 hover:bg-transparent text-muted-foreground"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label={
                      showConfirmPassword
                        ? t("auth.signIn.hidePassword")
                        : t("auth.signIn.showPassword")
                    }
                    disabled={isLoading}
                  >
                    {showConfirmPassword ? (
                      <CuteEyeOffIcon className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <CuteEyeIcon className="h-4 w-4" aria-hidden="true" />
                    )}
                  </Button>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full bg-gradient-to-r from-brand-500 to-cyan-500 hover:from-brand-600 hover:to-cyan-600 text-white border-0 shadow-lg shadow-brand-500/25 hover:shadow-xl hover:shadow-brand-500/30 transition-all"
                disabled={isLoading}
              >
                {isLoading
                  ? t("auth.signUp.buttonLoading")
                  : t("auth.signUp.button")}
              </Button>

              <div className="text-center text-sm min-h-[44px] flex items-center justify-center gap-1">
                <span className="text-muted-foreground">
                  {t("auth.signUp.hasAccount")}
                </span>
                <Link
                  href="/auth/signin"
                  className="text-brand-600 dark:text-brand-400 hover:underline font-medium min-h-[44px] flex items-center px-1"
                >
                  {t("common.signIn")}
                </Link>
              </div>
            </form>
          </div>

          {/* Footer */}
          <div className="px-8 pb-8 pt-4 border-t border-black/10 dark:border-white/10">
            <p className="text-center text-xs text-muted-foreground flex flex-wrap items-center justify-center gap-1">
              <span>{t("auth.signUp.termsPrefix")}</span>
              <Link
                href="/terms"
                className="font-medium text-brand-600 dark:text-brand-400 hover:underline min-h-[44px] flex items-center px-1"
              >
                {t("auth.signUp.termsLink")}
              </Link>
              <span>{t("auth.footer.and")}</span>
              <Link
                href="/privacy"
                className="font-medium text-brand-600 dark:text-brand-400 hover:underline min-h-[44px] flex items-center px-1"
              >
                {t("auth.signUp.privacyLink")}
              </Link>
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default function SignUpPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-brand-100 via-cyan-50 to-white dark:from-background dark:to-background">
          <div className="animate-spin h-8 w-8 border-2 border-brand-500 border-t-transparent rounded-full"></div>
        </div>
      }
    >
      <SignUpForm />
    </Suspense>
  );
}
