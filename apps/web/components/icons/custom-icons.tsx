import React from "react";

interface IconProps {
  className?: string;
  size?: number;
}

export const PriorityPulseIcon = React.memo(function PriorityPulseIcon({
  className,
  size = 24,
}: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Priority pulse"
    >
      <g>
        <circle cx="12" cy="12" r="2" fill="currentColor" />
        <circle
          cx="12"
          cy="12"
          r="6"
          stroke="currentColor"
          strokeWidth="1.5"
          opacity="0.6"
          className="animate-ping"
        />
        <circle
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="1"
          opacity="0.3"
          className="animate-ping"
          style={{ animationDelay: "0.5s" }}
        />
      </g>
    </svg>
  );
});

export function ThreadConnectionIcon({ className, size = 24 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Thread connection"
    >
      <path
        d="M5 8a2 2 0 100-4 2 2 0 000 4zM19 8a2 2 0 100-4 2 2 0 000 4zM12 20a2 2 0 100-4 2 2 0 000 4z"
        fill="currentColor"
      />
      <path
        d="M6.5 6.5L12 18M17.5 6.5L12 18"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray="2 2"
      />
    </svg>
  );
}

export function AmbientModeIcon({ className, size = 24 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Ambient mode"
    >
      <defs>
        <linearGradient id="ambient-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.2" />
          <stop offset="50%" stopColor="currentColor" stopOpacity="0.5" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="10" fill="url(#ambient-grad)" />
      <circle cx="12" cy="12" r="6" fill="url(#ambient-grad)" />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
    </svg>
  );
}

export function SmartReplyIcon({ className, size = 24 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Smart reply"
    >
      <path
        d="M3 5.5A2.5 2.5 0 015.5 3h13A2.5 2.5 0 0121 5.5v9a2.5 2.5 0 01-2.5 2.5h-5.586a1 1 0 00-.707.293l-2.5 2.5a1 1 0 01-1.414 0l-2.5-2.5A1 1 0 005.086 17H5.5A2.5 2.5 0 013 14.5v-9z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <g className="animate-pulse">
        <circle cx="8" cy="10" r="1" fill="currentColor" />
        <circle cx="12" cy="10" r="1" fill="currentColor" opacity="0.7" />
        <circle cx="16" cy="10" r="1" fill="currentColor" opacity="0.4" />
      </g>
    </svg>
  );
}

export function WorkspaceFlowIcon({ className, size = 24 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Workspace flow"
    >
      <defs>
        <linearGradient id="flow-grad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0" />
          <stop offset="50%" stopColor="currentColor" stopOpacity="1" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M2 12C2 12 4 6 12 6C20 6 22 12 22 12C22 12 20 18 12 18C4 18 2 12 2 12Z"
        stroke="url(#flow-grad)"
        strokeWidth="2"
        className="animate-pulse"
      />
      <circle cx="12" cy="12" r="3" fill="currentColor" />
    </svg>
  );
}
