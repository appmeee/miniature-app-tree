"use client";

import { motion } from "framer-motion";

interface IconProps {
  className?: string;
  size?: number;
  animated?: boolean;
}

// Unified identity icon — converging nodes into one
export function CuteLightningIcon({
  className = "",
  size = 24,
  animated = true,
}: IconProps) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
    >
      <defs>
        <linearGradient id="identity-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#4A8968" />
          <stop offset="100%" stopColor="#3B6F54" />
        </linearGradient>
      </defs>
      {/* Central merged circle */}
      <circle cx="24" cy="24" r="12" fill="url(#identity-grad)" opacity="0.12" />
      <circle cx="24" cy="24" r="12" stroke="url(#identity-grad)" strokeWidth="2.5" fill="none" />
      {/* Converging outer nodes */}
      <motion.g
        animate={animated ? { opacity: [0.5, 1, 0.5] } : undefined}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      >
        {/* Top node */}
        <circle cx="24" cy="6" r="4" fill="url(#identity-grad)" opacity="0.5" />
        <line x1="24" y1="10" x2="24" y2="12" stroke="url(#identity-grad)" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
        {/* Bottom-left node */}
        <circle cx="8" cy="36" r="4" fill="url(#identity-grad)" opacity="0.5" />
        <line x1="11" y1="33.5" x2="14.5" y2="31" stroke="url(#identity-grad)" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
        {/* Bottom-right node */}
        <circle cx="40" cy="36" r="4" fill="url(#identity-grad)" opacity="0.5" />
        <line x1="37" y1="33.5" x2="33.5" y2="31" stroke="url(#identity-grad)" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
      </motion.g>
      {/* Person silhouette in center */}
      <circle cx="24" cy="21" r="4" fill="url(#identity-grad)" />
      <path d="M17 32a7 7 0 0114 0" fill="url(#identity-grad)" opacity="0.7" />
    </motion.svg>
  );
}

// Clean layered shield for Safety
export function CuteEncryptionIcon({
  className = "",
  size = 24,
  animated = true,
}: IconProps) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
    >
      <defs>
        <linearGradient id="shield-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      {/* Outer shield glow */}
      <path
        d="M24 4L8 10v12c0 10 16 18 16 18s16-8 16-18V10L24 4z"
        fill="url(#shield-grad)"
        opacity="0.1"
      />
      {/* Shield outline */}
      <path
        d="M24 6L10 11v11c0 9 14 16 14 16s14-7 14-16V11L24 6z"
        stroke="url(#shield-grad)"
        strokeWidth="2.5"
        fill="none"
      />
      {/* Inner shield layer */}
      <path
        d="M24 12L14 16v7c0 6 10 11 10 11s10-5 10-11v-7L24 12z"
        stroke="url(#shield-grad)"
        strokeWidth="2"
        fill="url(#shield-grad)"
        fillOpacity="0.15"
      />
      {/* Check mark */}
      <motion.path
        d="M18 24l4 4 8-8"
        stroke="url(#shield-grad)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        animate={animated ? { pathLength: [0, 1] } : undefined}
        transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 3, ease: "easeOut" }}
      />
    </motion.svg>
  );
}

// Clean extraction icon — document with highlighted commitment
export function CuteMessageIcon({
  className = "",
  size = 24,
  animated = true,
}: IconProps) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
    >
      <defs>
        <linearGradient id="extract-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      {/* Document background */}
      <rect x="8" y="4" width="24" height="34" rx="3" fill="url(#extract-grad)" opacity="0.1" />
      <rect x="8" y="4" width="24" height="34" rx="3" stroke="url(#extract-grad)" strokeWidth="2.5" fill="none" />
      {/* Text lines */}
      <rect x="13" y="11" width="14" height="2" rx="1" fill="url(#extract-grad)" opacity="0.3" />
      <rect x="13" y="17" width="10" height="2" rx="1" fill="url(#extract-grad)" opacity="0.3" />
      {/* Highlighted commitment line */}
      <motion.rect
        x="12"
        y="22"
        width="16"
        height="5"
        rx="2"
        fill="url(#extract-grad)"
        opacity="0.25"
        animate={animated ? { opacity: [0.15, 0.35, 0.15] } : undefined}
        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
      />
      <rect x="14" y="23.5" width="12" height="2" rx="1" fill="url(#extract-grad)" opacity="0.7" />
      {/* More text below */}
      <rect x="13" y="30" width="8" height="2" rx="1" fill="url(#extract-grad)" opacity="0.3" />
      {/* Checkmark badge */}
      <motion.g
        animate={animated ? { scale: [0.95, 1.05, 0.95] } : undefined}
        transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
        style={{ transformOrigin: "38px 34px" }}
      >
        <circle cx="38" cy="34" r="8" fill="url(#extract-grad)" opacity="0.15" />
        <circle cx="38" cy="34" r="8" stroke="url(#extract-grad)" strokeWidth="2" fill="white" fillOpacity="0.9" />
        <path d="M34 34l2.5 2.5 5-5" stroke="url(#extract-grad)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </motion.g>
    </motion.svg>
  );
}

// Clean eye icon for Manual/Observe mode
export function CuteEyeIcon({
  className = "",
  size = 24,
  animated = true,
}: IconProps) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
    >
      <defs>
        <linearGradient id="eye-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
      </defs>
      {/* Eye shape */}
      <path
        d="M4 24s8-14 20-14 20 14 20 14-8 14-20 14S4 24 4 24z"
        fill="url(#eye-grad)"
        opacity="0.15"
      />
      <path
        d="M4 24s8-14 20-14 20 14 20 14-8 14-20 14S4 24 4 24z"
        stroke="url(#eye-grad)"
        strokeWidth="2.5"
        fill="none"
      />
      {/* Iris ring */}
      <circle cx="24" cy="24" r="9" stroke="url(#eye-grad)" strokeWidth="2.5" fill="white" fillOpacity="0.9" />
      {/* Pupil with subtle movement */}
      <motion.g
        animate={animated ? { x: [0, 1.5, -1.5, 0] } : undefined}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      >
        <circle cx="24" cy="24" r="5" fill="url(#eye-grad)" />
      </motion.g>
      {/* Light reflection */}
      <circle cx="27" cy="21" r="2" fill="white" opacity="0.9" />
    </motion.svg>
  );
}

// Clean suggest icon for Semi-Auto mode
export function CuteSuggestIcon({
  className = "",
  size = 24,
  animated = true,
}: IconProps) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
    >
      <defs>
        <linearGradient id="suggest-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#4A8968" />
          <stop offset="100%" stopColor="#0EA5E9" />
        </linearGradient>
      </defs>
      {/* Message bubble outline */}
      <path
        d="M6 10a4 4 0 014-4h22a4 4 0 014 4v16a4 4 0 01-4 4H18l-6 6v-6h-2a4 4 0 01-4-4V10z"
        fill="url(#suggest-grad)"
        opacity="0.15"
      />
      <path
        d="M6 10a4 4 0 014-4h22a4 4 0 014 4v16a4 4 0 01-4 4H18l-6 6v-6h-2a4 4 0 01-4-4V10z"
        stroke="url(#suggest-grad)"
        strokeWidth="2.5"
        fill="none"
      />
      {/* Lines representing text suggestion */}
      <rect x="14" y="14" width="18" height="2.5" rx="1.25" fill="url(#suggest-grad)" opacity="0.6" />
      <rect x="14" y="20" width="12" height="2.5" rx="1.25" fill="url(#suggest-grad)" opacity="0.4" />
      {/* Sparkle/AI indicator */}
      <motion.g
        animate={animated ? { opacity: [0.4, 1, 0.4], scale: [0.9, 1.1, 0.9] } : undefined}
        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        style={{ transformOrigin: "40px 10px" }}
      >
        <path
          d="M40 4l1.5 3.5L45 9l-3.5 1.5L40 14l-1.5-3.5L35 9l3.5-1.5z"
          fill="url(#suggest-grad)"
        />
      </motion.g>
    </motion.svg>
  );
}

// Clean autopilot icon for Full-Auto/Delegate mode
export function CuteDelegateIcon({
  className = "",
  size = 24,
  animated = true,
}: IconProps) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
    >
      <defs>
        <linearGradient id="delegate-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#EF4444" />
        </linearGradient>
      </defs>
      {/* Outer gear ring */}
      <motion.g
        animate={animated ? { rotate: [0, 360] } : undefined}
        transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
        style={{ transformOrigin: "24px 24px" }}
      >
        <path
          d="M24 4l3 5h5.5l1.5 5 4.5 2.5-1 5.5 3.5 4.5-3.5 4.5 1 5.5-4.5 2.5-1.5 5H27l-3 5-3-5h-5.5l-1.5-5-4.5-2.5 1-5.5L7 24l3.5-4.5-1-5.5 4.5-2.5 1.5-5H21l3-5z"
          stroke="url(#delegate-grad)"
          strokeWidth="2"
          fill="url(#delegate-grad)"
          fillOpacity="0.1"
        />
      </motion.g>
      {/* Inner circle */}
      <circle cx="24" cy="24" r="11" stroke="url(#delegate-grad)" strokeWidth="2.5" fill="white" fillOpacity="0.9" />
      {/* Lightning bolt — automation/speed */}
      <motion.path
        d="M26 16l-7 10h5l-1 6 7-10h-5l1-6z"
        fill="url(#delegate-grad)"
        animate={animated ? { opacity: [0.7, 1, 0.7] } : undefined}
        transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
      />
    </motion.svg>
  );
}
