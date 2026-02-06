"use client";

import React, { Suspense } from "react";
import { signIn } from "next-auth/react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  CuteMailIcon,
  CuteLockIcon,
  CuteAlertIcon,
  CuteEyeIcon,
  CuteEyeOffIcon,
} from "@/components/icons/cute-icons";
import { GmailIcon, DiscordIcon } from "@/components/icons/channel-icons";
import { AppMeeeIcon } from "@/components/icons/channel-icons";
import { useTranslation } from "@/lib/i18n";
import { useWebAuthn } from "@/hooks/use-webauthn";
import { Fingerprint } from "lucide-react";

function SignInForm() {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const router = useRouter();
  const callbackUrl = searchParams.get("callbackUrl") || "/app";
  const error = searchParams.get("error");

  // WebAuthn/Passkey state
  const {
    authenticateWithPasskey,
    isSupported: isPasskeySupported,
    isLoading: isPasskeyLoading,
    error: passkeyError,
  } = useWebAuthn();

  // Email/Password login state
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const [authError, setAuthError] = React.useState("");

  const providers = [
    {
      id: "google",
      name: "Google",
      icon: GmailIcon,
    },
    {
      id: "discord",
      name: "Discord",
      icon: DiscordIcon,
    },
  ];

  const handleSignIn = async (provider: string) => {
    setIsLoading(true);
    await signIn(provider, { callbackUrl });
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setAuthError("");

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
        callbackUrl,
      });

      if (result?.error) {
        setAuthError(t("auth.errors.invalidCredentials"));
        setIsLoading(false);
      } else if (result?.ok) {
        router.push(callbackUrl);
      }
    } catch {
      setAuthError(t("auth.errors.generic"));
      setIsLoading(false);
    }
  };

  const handlePasskeySignIn = async () => {
    const result = await authenticateWithPasskey();
    if (result?.ok) {
      router.push(callbackUrl);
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
                {t("auth.signIn.title")}
              </h1>
              <p className="text-sm text-slate-500 dark:text-gray-400 mt-2">
                {t("auth.signIn.subtitle")}
              </p>
            </div>
          </div>

          {/* Content */}
          <div className="px-8 pb-8 space-y-6">
            {/* Error Messages */}
            {(error || authError) && (
              <Alert
                variant="destructive"
                className="bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800"
              >
                <CuteAlertIcon className="h-4 w-4" />
                <AlertDescription>
                  {authError ||
                    (error === "SessionExpired"
                      ? t("auth.errors.sessionExpired")
                      : t("auth.errors.signInError"))}
                </AlertDescription>
              </Alert>
            )}

            {/* Zero Trust Notice */}
            <Alert className="bg-teal-50 dark:bg-teal-900/20 border-teal-200 dark:border-teal-800">
              <CuteLockIcon className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <AlertDescription className="text-sm text-teal-800 dark:text-teal-200">
                <strong>{t("auth.security.zeroTrust")}</strong>
                <br />
                <span className="text-teal-600 dark:text-teal-400">
                  {t("auth.security.zeroTrustDesc")}
                </span>
              </AlertDescription>
            </Alert>

            {/* Passkey Authentication */}
            {isPasskeySupported && (
              <>
                <div className="space-y-3">
                  <Button
                    onClick={handlePasskeySignIn}
                    variant="outline"
                    className="w-full h-12 justify-center gap-3 bg-gradient-to-r from-teal-50 to-cyan-50 dark:from-teal-900/30 dark:to-cyan-900/30 border-teal-200 dark:border-teal-700 hover:from-teal-100 hover:to-cyan-100 dark:hover:from-teal-900/50 dark:hover:to-cyan-900/50 hover:border-teal-300 dark:hover:border-teal-600 transition-all"
                    disabled={isPasskeyLoading || isLoading}
                  >
                    <Fingerprint className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                    <span className="text-slate-700 dark:text-gray-200 font-medium">
                      {isPasskeyLoading
                        ? t("auth.signIn.passkeyLoading")
                        : t("auth.signIn.passkeyButton")}
                    </span>
                  </Button>
                  {passkeyError && (
                    <p className="text-sm text-red-600 dark:text-red-400 text-center">
                      {passkeyError}
                    </p>
                  )}
                </div>

                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <Separator className="bg-slate-200 dark:bg-gray-700" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-white dark:bg-gray-900 px-2 text-slate-400 dark:text-gray-500">
                      {t("common.or")}
                    </span>
                  </div>
                </div>
              </>
            )}

            <Tabs defaultValue="email" className="w-full">
              <TabsList className="grid w-full grid-cols-2 bg-slate-100 dark:bg-gray-800/50 p-1 rounded-xl">
                <TabsTrigger
                  value="email"
                  className="rounded-lg data-[state=active]:bg-white dark:data-[state=active]:bg-gray-700 data-[state=active]:shadow-sm"
                >
                  {t("auth.tabs.email")}
                </TabsTrigger>
                <TabsTrigger
                  value="oauth"
                  className="rounded-lg data-[state=active]:bg-white dark:data-[state=active]:bg-gray-700 data-[state=active]:shadow-sm"
                >
                  {t("auth.tabs.oauth")}
                </TabsTrigger>
              </TabsList>

              {/* Email Login Tab */}
              <TabsContent value="email" className="space-y-4 mt-6">
                <form onSubmit={handleEmailSignIn} className="space-y-4">
                  <div className="space-y-2">
                    <Label
                      htmlFor="email"
                      className="text-slate-700 dark:text-gray-300"
                    >
                      {t("auth.signIn.email")}
                    </Label>
                    <div className="relative">
                      <CuteMailIcon
                        className="absolute left-3 top-3 h-4 w-4 text-slate-400 dark:text-gray-500"
                        aria-hidden="true"
                      />
                      <Input
                        id="email"
                        type="email"
                        placeholder={t("auth.signIn.emailPlaceholder")}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="pl-10 bg-white dark:bg-gray-800 border-slate-200 dark:border-gray-700 focus:border-teal-500 dark:focus:border-teal-500 focus:ring-teal-500/20"
                        required
                        autoComplete="email"
                        disabled={isLoading}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label
                        htmlFor="password"
                        className="text-slate-700 dark:text-gray-300"
                      >
                        {t("auth.signIn.password")}
                      </Label>
                      <Link
                        href="/auth/reset-password"
                        className="text-xs text-teal-600 dark:text-teal-400 hover:underline min-h-[44px] flex items-center px-1"
                      >
                        {t("auth.signIn.forgotPassword")}
                      </Link>
                    </div>
                    <div className="relative">
                      <CuteLockIcon
                        className="absolute left-3 top-3 h-4 w-4 text-slate-400 dark:text-gray-500"
                        aria-hidden="true"
                      />
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        placeholder={t("auth.signIn.passwordPlaceholder")}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="pl-10 pr-10 bg-white dark:bg-gray-800 border-slate-200 dark:border-gray-700 focus:border-teal-500 dark:focus:border-teal-500 focus:ring-teal-500/20"
                        required
                        autoComplete="current-password"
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
                          <CuteEyeOffIcon
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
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
                      ? t("auth.signIn.buttonLoading")
                      : t("auth.signIn.button")}
                  </Button>

                  <div className="text-center text-sm min-h-[44px] flex items-center justify-center gap-1">
                    <span className="text-slate-500 dark:text-gray-400">
                      {t("auth.signIn.noAccount")}
                    </span>
                    <Link
                      href="/auth/signup"
                      className="text-teal-600 dark:text-teal-400 hover:underline font-medium min-h-[44px] flex items-center px-1"
                    >
                      {t("common.signUp")}
                    </Link>
                  </div>
                </form>
              </TabsContent>

              {/* OAuth Login Tab */}
              <TabsContent value="oauth" className="space-y-3 mt-6">
                {providers.map((provider) => {
                  const Icon = provider.icon;
                  return (
                    <Button
                      key={provider.id}
                      onClick={() => handleSignIn(provider.id)}
                      variant="outline"
                      className="w-full h-12 justify-start gap-3 bg-white dark:bg-gray-800 border-slate-200 dark:border-gray-700 hover:bg-slate-50 dark:hover:bg-gray-700 hover:border-teal-500/50 transition-all"
                      disabled={isLoading}
                    >
                      <Icon size={20} />
                      <span className="flex-1 text-left text-slate-700 dark:text-gray-200">
                        {t("auth.signIn.continueWith", {
                          provider: provider.name,
                        })}
                      </span>
                    </Button>
                  );
                })}

                <div className="relative my-6">
                  <div className="absolute inset-0 flex items-center">
                    <Separator className="bg-slate-200 dark:bg-gray-700" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-white dark:bg-gray-900 px-2 text-slate-400 dark:text-gray-500">
                      {t("common.or")}
                    </span>
                  </div>
                </div>

                <div className="text-center text-sm min-h-[44px] flex items-center justify-center gap-1">
                  <span className="text-slate-500 dark:text-gray-400">
                    {t("auth.signIn.newToAppMeee")}
                  </span>
                  <Link
                    href="/auth/signup"
                    className="text-teal-600 dark:text-teal-400 hover:underline font-medium min-h-[44px] flex items-center px-1"
                  >
                    {t("auth.signIn.createAccount")}
                  </Link>
                </div>
              </TabsContent>
            </Tabs>
          </div>

          {/* Footer */}
          <div className="px-8 pb-8 pt-4 border-t border-slate-200 dark:border-gray-800">
            <p className="text-center text-xs text-slate-500 dark:text-gray-500 flex flex-wrap items-center justify-center gap-1">
              <span>{t("auth.footer.signingInAgree")}</span>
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

export default function SignInPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-teal-100 via-cyan-50 to-white dark:from-gray-950 dark:to-gray-900">
          <div className="animate-spin h-8 w-8 border-2 border-teal-500 border-t-transparent rounded-full"></div>
        </div>
      }
    >
      <SignInForm />
    </Suspense>
  );
}
