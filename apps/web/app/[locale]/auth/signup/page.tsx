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
      bg-gradient-to-br from-teal-100 via-cyan-50 to-white
      dark:bg-gradient-to-br dark:from-gray-950 dark:via-gray-900 dark:to-gray-950"
    >
      {/* Atmospheric Background */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-teal-500/10 dark:bg-teal-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-[600px] h-[600px] bg-cyan-500/10 dark:bg-cyan-500/5 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-emerald-500/5 dark:bg-emerald-500/3 rounded-full blur-3xl" />
      </div>

      <motion.div
        className="w-full max-w-md relative z-10"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        {/* Card */}
        <div
          className="rounded-2xl border shadow-xl backdrop-blur-sm
          bg-white/80 border-slate-200
          dark:bg-gray-900/80 dark:border-gray-800"
        >
          {/* Header */}
          <div className="text-center space-y-4 p-8 pb-6">
            <motion.div
              className="flex justify-center"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2 }}
            >
              <div className="p-4 bg-gradient-to-br from-teal-500/20 to-cyan-500/20 rounded-2xl border border-teal-500/20">
                <AppMeeeIcon size={48} />
              </div>
            </motion.div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-gray-100">
                {t("auth.signUp.title")}
              </h1>
              <p className="text-sm text-slate-500 dark:text-gray-400 mt-2">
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
                  className="text-slate-700 dark:text-gray-300"
                >
                  {t("auth.signUp.name")}
                </Label>
                <div className="relative">
                  <CuteUserIcon
                    className="absolute left-3 top-3 h-4 w-4 text-slate-400 dark:text-gray-500"
                    aria-hidden="true"
                  />
                  <Input
                    id="name"
                    type="text"
                    placeholder={t("auth.signUp.namePlaceholder")}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="pl-10 bg-white dark:bg-gray-800 border-slate-200 dark:border-gray-700 focus:border-teal-500 dark:focus:border-teal-500 focus:ring-teal-500/20"
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="email"
                  className="text-slate-700 dark:text-gray-300"
                >
                  {t("auth.signUp.email")}
                </Label>
                <div className="relative">
                  <CuteMailIcon
                    className="absolute left-3 top-3 h-4 w-4 text-slate-400 dark:text-gray-500"
                    aria-hidden="true"
                  />
                  <Input
                    id="email"
                    type="email"
                    placeholder={t("auth.signUp.emailPlaceholder")}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-10 bg-white dark:bg-gray-800 border-slate-200 dark:border-gray-700 focus:border-teal-500 dark:focus:border-teal-500 focus:ring-teal-500/20"
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="password"
                  className="text-slate-700 dark:text-gray-300"
                >
                  {t("auth.signUp.password")}
                </Label>
                <div className="relative">
                  <CuteLockIcon
                    className="absolute left-3 top-3 h-4 w-4 text-slate-400 dark:text-gray-500"
                    aria-hidden="true"
                  />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder={t("auth.signUp.passwordPlaceholder")}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-10 pr-10 bg-white dark:bg-gray-800 border-slate-200 dark:border-gray-700 focus:border-teal-500 dark:focus:border-teal-500 focus:ring-teal-500/20"
                    required
                    disabled={isLoading}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 hover:bg-transparent text-slate-400 dark:text-gray-500"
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
                <p className="text-xs text-slate-400 dark:text-gray-500">
                  {t("auth.signUp.passwordHint")}
                </p>
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="confirmPassword"
                  className="text-slate-700 dark:text-gray-300"
                >
                  {t("auth.signUp.confirmPassword")}
                </Label>
                <div className="relative">
                  <CuteLockIcon
                    className="absolute left-3 top-3 h-4 w-4 text-slate-400 dark:text-gray-500"
                    aria-hidden="true"
                  />
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder={t("auth.signUp.passwordPlaceholder")}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="pl-10 pr-10 bg-white dark:bg-gray-800 border-slate-200 dark:border-gray-700 focus:border-teal-500 dark:focus:border-teal-500 focus:ring-teal-500/20"
                    required
                    disabled={isLoading}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 hover:bg-transparent text-slate-400 dark:text-gray-500"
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
                className="w-full bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-600 hover:to-cyan-600 text-white border-0 shadow-lg shadow-teal-500/25 hover:shadow-xl hover:shadow-teal-500/30 transition-all"
                disabled={isLoading}
              >
                {isLoading
                  ? t("auth.signUp.buttonLoading")
                  : t("auth.signUp.button")}
              </Button>

              <div className="text-center text-sm min-h-[44px] flex items-center justify-center gap-1">
                <span className="text-slate-500 dark:text-gray-400">
                  {t("auth.signUp.hasAccount")}
                </span>
                <Link
                  href="/auth/signin"
                  className="text-teal-600 dark:text-teal-400 hover:underline font-medium min-h-[44px] flex items-center px-1"
                >
                  {t("common.signIn")}
                </Link>
              </div>
            </form>
          </div>

          {/* Footer */}
          <div className="px-8 pb-8 pt-4 border-t border-slate-200 dark:border-gray-800">
            <p className="text-center text-xs text-slate-500 dark:text-gray-500 flex flex-wrap items-center justify-center gap-1">
              <span>{t("auth.signUp.termsPrefix")}</span>
              <Link
                href="/terms"
                className="font-medium text-teal-600 dark:text-teal-400 hover:underline min-h-[44px] flex items-center px-1"
              >
                {t("auth.signUp.termsLink")}
              </Link>
              <span>{t("auth.footer.and")}</span>
              <Link
                href="/privacy"
                className="font-medium text-teal-600 dark:text-teal-400 hover:underline min-h-[44px] flex items-center px-1"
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
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-teal-100 via-cyan-50 to-white dark:from-gray-950 dark:to-gray-900">
          <div className="animate-spin h-8 w-8 border-2 border-teal-500 border-t-transparent rounded-full"></div>
        </div>
      }
    >
      <SignUpForm />
    </Suspense>
  );
}
