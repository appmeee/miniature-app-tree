"use client";

import React, { Suspense } from "react";
import { signIn } from "next-auth/react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AuthCard,
  AuthCardFallback,
} from "@/components/auth/auth-card";
import { AuthField, PasswordToggle } from "@/components/auth/auth-field";
import { AuthLegal } from "@/components/auth/auth-legal";
import {
  CuteMailIcon,
  CuteLockIcon,
  CuteAlertIcon,
} from "@/components/icons/cute-icons";
import { GmailIcon, DiscordIcon } from "@/components/icons/channel-icons";
import { useTranslation } from "@/lib/i18n";
import { useWebAuthn } from "@/hooks/use-webauthn";
import { safeRelativePath } from "@/lib/security/safe-relative-path";
import { signInRateLimitedCode } from "@/lib/auth/sign-in-codes";
import { Fingerprint } from "lucide-react";

function SignInForm() {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const router = useRouter();
  const callbackUrl = searchParams.get("callbackUrl") || "/app";
  const destination = () =>
    safeRelativePath(callbackUrl, window.location.origin);
  const error = searchParams.get("error");
  const errorCode = searchParams.get("code");

  const {
    authenticateWithPasskey,
    isSupported: isPasskeySupported,
    isLoading: isPasskeyLoading,
    error: passkeyError,
  } = useWebAuthn();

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
    await signIn(provider, { callbackUrl: destination() });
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
        callbackUrl: destination(),
      });

      if (result?.error) {
        setAuthError(
          result.code === signInRateLimitedCode
            ? t("auth.errors.tooManyAttempts")
            : t("auth.errors.invalidCredentials"),
        );
        setIsLoading(false);
      } else if (result?.ok) {
        router.push(destination());
      }
    } catch {
      setAuthError(t("auth.errors.generic"));
      setIsLoading(false);
    }
  };

  const handlePasskeySignIn = async () => {
    const result = await authenticateWithPasskey();
    if (result?.ok) {
      router.push(destination());
    }
  };

  const divider = (
    <div className="flex items-center gap-3 text-xs uppercase text-muted-foreground">
      <Separator className="flex-1" />
      {t("common.or")}
      <Separator className="flex-1" />
    </div>
  );

  return (
    <AuthCard
      title={t("auth.signIn.title")}
      subtitle={t("auth.signIn.subtitle")}
      note={t("auth.security.zeroTrustDesc")}
      footer={<AuthLegal prefix={t("auth.footer.signingInAgree")} />}
    >
      {(error || authError) && (
        <Alert variant="destructive">
          <CuteAlertIcon className="h-4 w-4" />
          <AlertDescription>
            {authError ||
              (error === "SessionExpired"
                ? t("auth.errors.sessionExpired")
                : errorCode === signInRateLimitedCode
                  ? t("auth.errors.tooManyAttempts")
                  : t("auth.errors.signInError"))}
          </AlertDescription>
        </Alert>
      )}

      {isPasskeySupported && (
        <>
          <div className="space-y-2">
            <Button
              onClick={handlePasskeySignIn}
              variant="outline"
              className="w-full gap-2"
              disabled={isPasskeyLoading || isLoading}
            >
              <Fingerprint className="h-4 w-4" />
              {isPasskeyLoading
                ? t("auth.signIn.passkeyLoading")
                : t("auth.signIn.passkeyButton")}
            </Button>
            {passkeyError && (
              <p className="text-center text-xs text-destructive">
                {passkeyError}
              </p>
            )}
          </div>
          {divider}
        </>
      )}

      <Tabs defaultValue="email" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="email">{t("auth.tabs.email")}</TabsTrigger>
          <TabsTrigger value="oauth">{t("auth.tabs.oauth")}</TabsTrigger>
        </TabsList>

        <TabsContent value="email" className="mt-6">
          <form onSubmit={handleEmailSignIn} className="space-y-4">
            <AuthField
              id="email"
              type="email"
              label={t("auth.signIn.email")}
              icon={CuteMailIcon}
              placeholder={t("auth.signIn.emailPlaceholder")}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              disabled={isLoading}
            />

            <AuthField
              id="password"
              type={showPassword ? "text" : "password"}
              label={t("auth.signIn.password")}
              icon={CuteLockIcon}
              labelAction={
                <Link
                  href="/auth/reset-password"
                  className="text-xs text-brand-600 hover:underline dark:text-brand-400"
                >
                  {t("auth.signIn.forgotPassword")}
                </Link>
              }
              placeholder={t("auth.signIn.passwordPlaceholder")}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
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

            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading
                ? t("auth.signIn.buttonLoading")
                : t("auth.signIn.button")}
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              {t("auth.signIn.noAccount")}{" "}
              <Link
                href="/auth/signup"
                className="font-medium text-brand-600 hover:underline dark:text-brand-400"
              >
                {t("common.signUp")}
              </Link>
            </p>
          </form>
        </TabsContent>

        <TabsContent value="oauth" className="mt-6 space-y-3">
          {providers.map((provider) => {
            const Icon = provider.icon;
            return (
              <Button
                key={provider.id}
                onClick={() => handleSignIn(provider.id)}
                variant="outline"
                className="w-full justify-start gap-3"
                disabled={isLoading}
              >
                <Icon size={20} />
                {t("auth.signIn.continueWith", { provider: provider.name })}
              </Button>
            );
          })}

          <div className="py-3">{divider}</div>

          <p className="text-center text-sm text-muted-foreground">
            {t("auth.signIn.newToAppMeee")}{" "}
            <Link
              href="/auth/signup"
              className="font-medium text-brand-600 hover:underline dark:text-brand-400"
            >
              {t("auth.signIn.createAccount")}
            </Link>
          </p>
        </TabsContent>
      </Tabs>
    </AuthCard>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<AuthCardFallback />}>
      <SignInForm />
    </Suspense>
  );
}
