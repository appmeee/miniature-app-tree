"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  CuteMailIcon,
  CuteLockIcon,
  CuteArrowLeftIcon,
  CuteSuccessIcon,
  CuteEyeIcon,
  CuteEyeOffIcon,
  CuteAlertIcon,
} from "@/components/icons/cute-icons";
import { AppMeeeIcon } from "@/components/icons/channel-icons";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const emailParam = searchParams.get("email") || "";
  const tokenParam = searchParams.get("token") || "";

  // Determine if we're in "request" or "reset" mode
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
    <div
      className="min-h-screen flex items-center justify-center relative overflow-hidden p-4
      bg-gradient-to-br from-teal-100 via-cyan-50 to-white
      dark:bg-gradient-to-br dark:from-gray-950 dark:via-gray-900 dark:to-gray-950"
    >
      {/* Atmospheric Background */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-teal-500/10 dark:bg-teal-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-[600px] h-[600px] bg-cyan-500/10 dark:bg-cyan-500/5 rounded-full blur-3xl" />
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
                {hasToken ? "Set new password" : "Reset password"}
              </h1>
              <p className="text-sm text-slate-500 dark:text-gray-400 mt-2">
                {hasToken
                  ? "Enter your new password below"
                  : "Enter your email and we'll send you a reset link"}
              </p>
            </div>
          </div>

          {/* Content */}
          <div className="px-8 pb-8 space-y-6">
            {error && (
              <Alert
                variant="destructive"
                className="bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800"
              >
                <CuteAlertIcon className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {success ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-center space-y-4"
              >
                <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-500/20 flex items-center justify-center">
                  <CuteSuccessIcon className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900 dark:text-gray-100">
                    {hasToken ? "Password updated!" : "Check your email"}
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-gray-400 mt-2">
                    {hasToken
                      ? "Your password has been reset. You can now sign in."
                      : "If an account exists, we sent a password reset link."}
                  </p>
                </div>
                <Link href="/auth/signin">
                  <Button className="w-full bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-600 hover:to-cyan-600 text-white">
                    Back to sign in
                  </Button>
                </Link>
              </motion.div>
            ) : hasToken ? (
              // Reset password form (with token)
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div className="space-y-2">
                  <Label
                    htmlFor="password"
                    className="text-slate-700 dark:text-gray-300"
                  >
                    New password
                  </Label>
                  <div className="relative">
                    <CuteLockIcon className="absolute left-3 top-3 h-4 w-4 text-slate-400 dark:text-gray-500" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-10 pr-10 bg-white dark:bg-gray-800 border-slate-200 dark:border-gray-700"
                      required
                      minLength={8}
                      disabled={isLoading}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? (
                        <CuteEyeOffIcon className="h-4 w-4" />
                      ) : (
                        <CuteEyeIcon className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="confirmPassword"
                    className="text-slate-700 dark:text-gray-300"
                  >
                    Confirm password
                  </Label>
                  <div className="relative">
                    <CuteLockIcon className="absolute left-3 top-3 h-4 w-4 text-slate-400 dark:text-gray-500" />
                    <Input
                      id="confirmPassword"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="pl-10 bg-white dark:bg-gray-800 border-slate-200 dark:border-gray-700"
                      required
                      minLength={8}
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-600 hover:to-cyan-600 text-white"
                  disabled={isLoading}
                >
                  {isLoading ? "Resetting..." : "Reset password"}
                </Button>
              </form>
            ) : (
              // Request reset form
              <form onSubmit={handleRequestReset} className="space-y-4">
                <div className="space-y-2">
                  <Label
                    htmlFor="email"
                    className="text-slate-700 dark:text-gray-300"
                  >
                    Email
                  </Label>
                  <div className="relative">
                    <CuteMailIcon className="absolute left-3 top-3 h-4 w-4 text-slate-400 dark:text-gray-500" />
                    <Input
                      id="email"
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-10 bg-white dark:bg-gray-800 border-slate-200 dark:border-gray-700"
                      required
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-600 hover:to-cyan-600 text-white"
                  disabled={isLoading}
                >
                  {isLoading ? "Sending..." : "Send reset link"}
                </Button>

                <div className="text-center">
                  <Link
                    href="/auth/signin"
                    className="text-sm text-slate-500 dark:text-gray-400 hover:text-teal-600 dark:hover:text-teal-400 inline-flex items-center gap-1"
                  >
                    <CuteArrowLeftIcon className="h-4 w-4" />
                    Back to sign in
                  </Link>
                </div>
              </form>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-teal-100 via-cyan-50 to-white dark:from-gray-950 dark:to-gray-900">
          <div className="animate-spin h-8 w-8 border-2 border-teal-500 border-t-transparent rounded-full"></div>
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
