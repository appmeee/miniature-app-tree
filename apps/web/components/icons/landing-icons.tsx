// Custom SVG icons for landing page feature grid
// Distinctive, premium designs for AI communication assistant

import { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

// Intelligent Prioritization - Neural brain with pulsing nodes
export function PrioritizationIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      {/* Brain outline with AI neural pattern */}
      <path d="M12 4c-2.5 0-4.5 1.5-5.5 3.5C5.5 8 5 9.5 5 11c0 2 .8 3.5 2 4.5" />
      <path d="M12 4c2.5 0 4.5 1.5 5.5 3.5.5.5 1 2 1 3.5 0 2-.8 3.5-2 4.5" />
      <path d="M7 15.5c.5 1.5 2 3.5 5 3.5s4.5-2 5-3.5" />
      {/* Central processing node */}
      <circle cx="12" cy="11" r="2.5" strokeWidth="1.5" />
      {/* Neural connection nodes */}
      <circle cx="8" cy="8" r="1" fill="currentColor" />
      <circle cx="16" cy="8" r="1" fill="currentColor" />
      <circle cx="8" cy="14" r="1" fill="currentColor" />
      <circle cx="16" cy="14" r="1" fill="currentColor" />
      {/* Connecting lines from center */}
      <path d="M10 9.5L8.5 8.5" />
      <path d="M14 9.5l1.5-1" />
      <path d="M10 12.5l-1.5 1" />
      <path d="M14 12.5l1.5 1" />
      {/* Priority indicator rays */}
      <path d="M12 2v1" strokeWidth="2" />
      <path d="M19 5l-.7.7" strokeWidth="2" />
      <path d="M5 5l.7.7" strokeWidth="2" />
    </svg>
  );
}

// Style-Matched Replies - Speech bubble with voice waveform fingerprint
export function StyleMatchIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      {/* Message bubble outline */}
      <path d="M21 12c0 4-3.5 7-8.5 7-1.5 0-3-.3-4.2-.8L4 20l1.3-3.5C4.5 15.2 4 13.7 4 12c0-4 3.5-7 8.5-7S21 8 21 12z" />
      {/* Voice waveform pattern inside - unique fingerprint style */}
      <path d="M8 12v0" strokeWidth="2.5" />
      <path d="M10 10v4" strokeWidth="2" />
      <path d="M12 8v8" strokeWidth="2" />
      <path d="M14 9v6" strokeWidth="2" />
      <path d="M16 11v2" strokeWidth="2.5" />
      {/* Small sparkle indicating AI */}
      <path
        d="M18 6l.5-1M19 6.5l1-.5M18.5 8l.5 1M17 6.5l-1-.5"
        strokeWidth="1"
      />
    </svg>
  );
}

// Time Reclaimed - Clock with upward flowing time particles
export function TimeReclaimedIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      {/* Clock face - slightly offset to make room for rising effect */}
      <circle cx="12" cy="13" r="8" />
      {/* Clock hands showing saved time */}
      <path d="M12 9v4l2.5 2.5" strokeWidth="2" />
      {/* Rising time particles - time being given back */}
      <circle cx="6" cy="4" r="0.75" fill="currentColor" />
      <circle cx="9" cy="2.5" r="0.5" fill="currentColor" />
      <circle cx="12" cy="3" r="0.75" fill="currentColor" />
      <circle cx="15" cy="2" r="0.5" fill="currentColor" />
      <circle cx="18" cy="3.5" r="0.75" fill="currentColor" />
      {/* Upward arrow from clock */}
      <path d="M12 5V2M10 3.5L12 1.5l2 2" strokeWidth="1.5" />
    </svg>
  );
}

// Privacy First - Shield with integrated lock and circuit pattern
export function PrivacyShieldIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      {/* Shield outline */}
      <path d="M12 2L4 6v5c0 5.5 3.5 10 8 11.5 4.5-1.5 8-6 8-11.5V6l-8-4z" />
      {/* Lock body integrated into shield */}
      <rect x="9" y="10" width="6" height="5" rx="1" strokeWidth="1.5" />
      {/* Lock shackle */}
      <path d="M10 10V8a2 2 0 1 1 4 0v2" strokeWidth="1.5" />
      {/* Keyhole */}
      <circle cx="12" cy="12.5" r="1" fill="currentColor" />
      <path d="M12 13v1.5" strokeWidth="1.5" />
      {/* Circuit pattern on shield edges */}
      <circle cx="7" cy="8" r="0.5" fill="currentColor" />
      <circle cx="17" cy="8" r="0.5" fill="currentColor" />
      <path d="M7 8h1.5M17 8h-1.5" strokeWidth="1" />
    </svg>
  );
}

// Instant Summaries - Lightning merged with abstract text lines
export function SummaryIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      {/* Document shape with lightning cutting through */}
      <path d="M6 3h8l4 4v14H6V3z" />
      <path d="M14 3v4h4" />
      {/* Lightning bolt cutting diagonally */}
      <path d="M13 8l-3 5h4l-3 5" strokeWidth="2" fill="none" />
      {/* Compressed text lines - summarized */}
      <path d="M8 16h3" strokeWidth="1.5" />
      <path d="M8 18h5" strokeWidth="1.5" />
      {/* Sparkle effect */}
      <circle cx="16" cy="7" r="0.75" fill="currentColor" />
    </svg>
  );
}

// Every Platform - Central hub with 6 radiating connections
export function PlatformHubIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      {/* Central hub - the unified inbox */}
      <circle cx="12" cy="12" r="3" strokeWidth="2" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
      {/* 6 platform nodes arranged in hexagon */}
      <circle cx="12" cy="4" r="1.5" fill="currentColor" />
      <circle cx="18.5" cy="8" r="1.5" fill="currentColor" />
      <circle cx="18.5" cy="16" r="1.5" fill="currentColor" />
      <circle cx="12" cy="20" r="1.5" fill="currentColor" />
      <circle cx="5.5" cy="16" r="1.5" fill="currentColor" />
      <circle cx="5.5" cy="8" r="1.5" fill="currentColor" />
      {/* Connection lines from center to nodes */}
      <path d="M12 9V5.5" />
      <path d="M14.5 10.5l2.5-1.5" />
      <path d="M14.5 13.5l2.5 1.5" />
      <path d="M12 15v3.5" />
      <path d="M9.5 13.5L7 15" />
      <path d="M9.5 10.5L7 9" />
      {/* Pulse rings suggesting activity */}
      <circle cx="12" cy="12" r="5" strokeWidth="0.5" strokeDasharray="2 2" />
    </svg>
  );
}
