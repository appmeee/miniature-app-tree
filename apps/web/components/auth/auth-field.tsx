"use client";

import * as React from "react";
import type { IconComponent } from "@/components/icons/types";
import { CuteEyeIcon, CuteEyeOffIcon } from "@/components/icons/cute-icons";
import { Button } from "@/components/ui/button";
import { Input, type InputProps } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface AuthFieldProps extends InputProps {
  id: string;
  label: string;
  icon: IconComponent;
  hint?: string;
  error?: string;
  labelAction?: React.ReactNode;
  trailing?: React.ReactNode;
}

export function AuthField({
  id,
  label,
  icon: Icon,
  hint,
  error,
  labelAction,
  trailing,
  className,
  ...inputProps
}: AuthFieldProps) {
  const messageId = `${id}-message`;
  const message = error ?? hint;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>{label}</Label>
        {labelAction}
      </div>
      <div className="relative">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        >
          <Icon className="h-4 w-4" />
        </span>
        <Input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className={cn("pl-10", trailing ? "pr-11" : undefined, className)}
          {...inputProps}
        />
        {trailing}
      </div>
      {message && (
        <p
          id={messageId}
          className={cn(
            "text-xs",
            error ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {message}
        </p>
      )}
    </div>
  );
}

interface PasswordToggleProps {
  visible: boolean;
  onToggle: () => void;
  showLabel: string;
  hideLabel: string;
  disabled?: boolean;
}

export function PasswordToggle({
  visible,
  onToggle,
  showLabel,
  hideLabel,
  disabled,
}: PasswordToggleProps) {
  const Icon = visible ? CuteEyeOffIcon : CuteEyeIcon;

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="absolute inset-y-0 right-0 h-full w-10 text-muted-foreground hover:bg-transparent touch:min-h-0 touch:min-w-0"
      onClick={onToggle}
      aria-label={visible ? hideLabel : showLabel}
      disabled={disabled}
    >
      <Icon className="h-4 w-4" />
    </Button>
  );
}
