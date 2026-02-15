"use client";

import { motion } from "framer-motion";

interface IconProps {
  className?: string;
  size?: number;
  animated?: boolean;
}

// Cute seedling/sprout for Free tier - friendly and welcoming
export function FreePlanIcon({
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
      animate={animated ? { y: [0, -2, 0] } : undefined}
      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
    >
      {/* Pot */}
      <path d="M14 32h20l-2 10H16l-2-10z" fill="currentColor" opacity="0.3" />
      <path
        d="M12 30h24a2 2 0 012 2v2H10v-2a2 2 0 012-2z"
        fill="currentColor"
        opacity="0.5"
      />

      {/* Stem */}
      <path
        d="M24 30c0-8 0-12 0-12"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Left leaf */}
      <motion.ellipse
        cx="18"
        cy="20"
        rx="6"
        ry="4"
        fill="currentColor"
        style={{ transform: "rotate(-30deg)", transformOrigin: "18px 20px" }}
        animate={animated ? { rotate: [-30, -35, -30] } : undefined}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Right leaf */}
      <motion.ellipse
        cx="30"
        cy="20"
        rx="6"
        ry="4"
        fill="currentColor"
        style={{ transform: "rotate(30deg)", transformOrigin: "30px 20px" }}
        animate={animated ? { rotate: [30, 35, 30] } : undefined}
        transition={{
          duration: 3,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 0.5,
        }}
      />

      {/* Cute face on pot */}
      <circle cx="20" cy="36" r="1.5" fill="white" opacity="0.8" />
      <circle cx="28" cy="36" r="1.5" fill="white" opacity="0.8" />
      <path
        d="M22 39c1.5 1 2.5 1 4 0"
        stroke="white"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.8"
      />
    </motion.svg>
  );
}

// Happy lightning bolt for Pro tier - energetic and powerful
export function ProPlanIcon({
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
      animate={
        animated ? { scale: [1, 1.05, 1], rotate: [0, 3, -3, 0] } : undefined
      }
      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
    >
      {/* Glow effect */}
      <motion.circle
        cx="24"
        cy="24"
        r="18"
        fill="currentColor"
        opacity="0.15"
        animate={
          animated
            ? { r: [18, 20, 18], opacity: [0.15, 0.25, 0.15] }
            : undefined
        }
        transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Lightning bolt body */}
      <path d="M28 6L14 26h10l-4 16 14-20H24l4-16z" fill="currentColor" />

      {/* Cute face */}
      <circle cx="20" cy="24" r="2" fill="white" />
      <circle cx="28" cy="24" r="2" fill="white" />
      <circle cx="20" cy="23.5" r="1" fill="currentColor" opacity="0.8" />
      <circle cx="28" cy="23.5" r="1" fill="currentColor" opacity="0.8" />

      {/* Happy blush */}
      <ellipse cx="17" cy="27" rx="2" ry="1" fill="white" opacity="0.4" />
      <ellipse cx="31" cy="27" rx="2" ry="1" fill="white" opacity="0.4" />

      {/* Big smile */}
      <path
        d="M20 29c2 3 6 3 8 0"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />

      {/* Sparkles */}
      <motion.g
        animate={animated ? { opacity: [1, 0.5, 1] } : undefined}
        transition={{ duration: 0.8, repeat: Infinity }}
      >
        <path
          d="M8 12l2-2M8 12l-2-2M8 12l2 2M8 12l-2 2"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M40 8l1.5-1.5M40 8l-1.5-1.5M40 8l1.5 1.5M40 8l-1.5 1.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M38 36l1-1M38 36l-1-1M38 36l1 1M38 36l-1 1"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </motion.g>
    </motion.svg>
  );
}

// Cute office building for Business tier - professional but friendly
export function BusinessPlanIcon({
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
      animate={animated ? { y: [0, -1, 0] } : undefined}
      transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
    >
      {/* Building shadow */}
      <rect
        x="12"
        y="14"
        width="24"
        height="28"
        rx="2"
        fill="currentColor"
        opacity="0.2"
      />

      {/* Main building */}
      <rect
        x="10"
        y="12"
        width="24"
        height="28"
        rx="2"
        fill="currentColor"
        opacity="0.9"
      />

      {/* Roof/top */}
      <rect x="18" y="6" width="8" height="8" rx="1" fill="currentColor" />

      {/* Windows - left column */}
      <rect
        x="14"
        y="18"
        width="4"
        height="4"
        rx="0.5"
        fill="white"
        opacity="0.9"
      />
      <rect
        x="14"
        y="26"
        width="4"
        height="4"
        rx="0.5"
        fill="white"
        opacity="0.9"
      />

      {/* Windows - right column */}
      <rect
        x="26"
        y="18"
        width="4"
        height="4"
        rx="0.5"
        fill="white"
        opacity="0.9"
      />
      <rect
        x="26"
        y="26"
        width="4"
        height="4"
        rx="0.5"
        fill="white"
        opacity="0.9"
      />

      {/* Door */}
      <rect
        x="19"
        y="32"
        width="6"
        height="8"
        rx="1"
        fill="white"
        opacity="0.9"
      />

      {/* Cute face - eyes are windows! */}
      <motion.circle
        cx="16"
        cy="20"
        r="1"
        fill="currentColor"
        animate={animated ? { scaleY: [1, 0.1, 1] } : undefined}
        transition={{ duration: 3, repeat: Infinity, repeatDelay: 2 }}
      />
      <motion.circle
        cx="28"
        cy="20"
        r="1"
        fill="currentColor"
        animate={animated ? { scaleY: [1, 0.1, 1] } : undefined}
        transition={{ duration: 3, repeat: Infinity, repeatDelay: 2 }}
      />

      {/* Antenna with blinking light */}
      <line
        x1="22"
        y1="6"
        x2="22"
        y2="2"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <motion.circle
        cx="22"
        cy="2"
        r="2"
        fill="currentColor"
        animate={animated ? { opacity: [1, 0.3, 1] } : undefined}
        transition={{ duration: 1, repeat: Infinity }}
      />

      {/* Little flag */}
      <motion.path
        d="M32 8h6l-2 3 2 3h-6V8z"
        fill="currentColor"
        opacity="0.7"
        animate={animated ? { x: [0, 1, 0] } : undefined}
        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
      />
    </motion.svg>
  );
}

// Majestic crown for Enterprise tier - royal and prestigious
export function EnterprisePlanIcon({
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
      {/* Glow effect */}
      <motion.ellipse
        cx="24"
        cy="28"
        rx="20"
        ry="12"
        fill="currentColor"
        opacity="0.1"
        animate={
          animated ? { ry: [12, 14, 12], opacity: [0.1, 0.2, 0.1] } : undefined
        }
        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Crown base */}
      <path
        d="M8 32h32v4a2 2 0 01-2 2H10a2 2 0 01-2-2v-4z"
        fill="currentColor"
      />

      {/* Crown body with points */}
      <path
        d="M8 32l4-16 8 8 4-12 4 12 8-8 4 16H8z"
        fill="currentColor"
        opacity="0.9"
      />

      {/* Jewels on points */}
      <motion.circle
        cx="12"
        cy="18"
        r="3"
        fill="white"
        opacity="0.9"
        animate={animated ? { scale: [1, 1.2, 1] } : undefined}
        transition={{ duration: 1.5, repeat: Infinity, delay: 0 }}
      />
      <motion.circle
        cx="24"
        cy="12"
        r="4"
        fill="white"
        opacity="0.9"
        animate={animated ? { scale: [1, 1.2, 1] } : undefined}
        transition={{ duration: 1.5, repeat: Infinity, delay: 0.3 }}
      />
      <motion.circle
        cx="36"
        cy="18"
        r="3"
        fill="white"
        opacity="0.9"
        animate={animated ? { scale: [1, 1.2, 1] } : undefined}
        transition={{ duration: 1.5, repeat: Infinity, delay: 0.6 }}
      />

      {/* Center gem */}
      <motion.path
        d="M24 24l-4 4h8l-4-4z"
        fill="white"
        animate={animated ? { opacity: [0.9, 1, 0.9] } : undefined}
        transition={{ duration: 1, repeat: Infinity }}
      />

      {/* Sparkles around crown */}
      <motion.g
        animate={animated ? { opacity: [0, 1, 0] } : undefined}
        transition={{ duration: 2, repeat: Infinity }}
      >
        <path
          d="M4 24l1.5-1.5M4 24l-1.5-1.5M4 24l1.5 1.5M4 24l-1.5 1.5"
          stroke="currentColor"
          strokeWidth="1"
          strokeLinecap="round"
        />
        <path
          d="M44 24l1.5-1.5M44 24l-1.5-1.5M44 24l1.5 1.5M44 24l-1.5 1.5"
          stroke="currentColor"
          strokeWidth="1"
          strokeLinecap="round"
        />
      </motion.g>
      <motion.g
        animate={animated ? { opacity: [1, 0, 1] } : undefined}
        transition={{ duration: 2, repeat: Infinity }}
      >
        <path
          d="M18 6l1-1M18 6l-1-1M18 6l1 1M18 6l-1 1"
          stroke="currentColor"
          strokeWidth="1"
          strokeLinecap="round"
        />
        <path
          d="M30 6l1-1M30 6l-1-1M30 6l1 1M30 6l-1 1"
          stroke="currentColor"
          strokeWidth="1"
          strokeLinecap="round"
        />
      </motion.g>

      {/* Little decorative dots on base */}
      <circle cx="16" cy="34" r="1.5" fill="white" opacity="0.6" />
      <circle cx="24" cy="34" r="1.5" fill="white" opacity="0.6" />
      <circle cx="32" cy="34" r="1.5" fill="white" opacity="0.6" />
    </motion.svg>
  );
}

// Cute robot/AI icon for trust badges
export function CuteAIIcon({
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
      animate={animated ? { y: [0, -2, 0] } : undefined}
      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
    >
      {/* Head */}
      <rect x="10" y="12" width="28" height="24" rx="6" fill="currentColor" />

      {/* Antenna */}
      <line
        x1="24"
        y1="12"
        x2="24"
        y2="6"
        stroke="currentColor"
        strokeWidth="2"
      />
      <motion.circle
        cx="24"
        cy="4"
        r="3"
        fill="currentColor"
        animate={animated ? { scale: [1, 1.3, 1] } : undefined}
        transition={{ duration: 1, repeat: Infinity }}
      />

      {/* Eyes */}
      <circle cx="18" cy="22" r="4" fill="white" />
      <circle cx="30" cy="22" r="4" fill="white" />
      <motion.circle
        cx="19"
        cy="22"
        r="2"
        fill="currentColor"
        animate={animated ? { cx: [19, 17, 19] } : undefined}
        transition={{ duration: 2, repeat: Infinity }}
      />
      <motion.circle
        cx="31"
        cy="22"
        r="2"
        fill="currentColor"
        animate={animated ? { cx: [31, 29, 31] } : undefined}
        transition={{ duration: 2, repeat: Infinity }}
      />

      {/* Mouth - LED display smile */}
      <rect
        x="16"
        y="28"
        width="16"
        height="4"
        rx="1"
        fill="white"
        opacity="0.3"
      />
      <motion.rect
        x="18"
        y="29"
        width="12"
        height="2"
        rx="1"
        fill="white"
        animate={animated ? { width: [12, 8, 12] } : undefined}
        transition={{ duration: 1.5, repeat: Infinity }}
      />

      {/* Cheek blush */}
      <ellipse cx="12" cy="26" rx="2" ry="1.5" fill="white" opacity="0.3" />
      <ellipse cx="36" cy="26" rx="2" ry="1.5" fill="white" opacity="0.3" />

      {/* Ears/sides */}
      <rect
        x="6"
        y="18"
        width="4"
        height="10"
        rx="2"
        fill="currentColor"
        opacity="0.7"
      />
      <rect
        x="38"
        y="18"
        width="4"
        height="10"
        rx="2"
        fill="currentColor"
        opacity="0.7"
      />
    </motion.svg>
  );
}

// Shield with heart for security/trust
export function CuteShieldIcon({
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
      animate={animated ? { scale: [1, 1.05, 1] } : undefined}
      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
    >
      {/* Shield body */}
      <path
        d="M24 4L6 12v14c0 11 18 18 18 18s18-7 18-18V12L24 4z"
        fill="currentColor"
      />

      {/* Inner glow */}
      <path
        d="M24 8l-14 6v11c0 8.5 14 14 14 14s14-5.5 14-14V14L24 8z"
        fill="currentColor"
        opacity="0.7"
      />

      {/* Cute heart in center */}
      <motion.path
        d="M24 32c-6-4-10-8-10-12a5 5 0 0110 0 5 5 0 0110 0c0 4-4 8-10 12z"
        fill="white"
        animate={animated ? { scale: [1, 1.1, 1] } : undefined}
        transition={{ duration: 1, repeat: Infinity }}
      />

      {/* Sparkle */}
      <motion.circle
        cx="34"
        cy="16"
        r="2"
        fill="white"
        opacity="0.8"
        animate={animated ? { opacity: [0.8, 0.3, 0.8] } : undefined}
        transition={{ duration: 1.5, repeat: Infinity }}
      />
    </motion.svg>
  );
}

// Clock with happy face
export function CuteClockIcon({
  className = "",
  size = 24,
  animated = true,
}: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
    >
      {/* Clock body */}
      <circle cx="24" cy="24" r="20" fill="currentColor" />
      <circle cx="24" cy="24" r="17" fill="currentColor" opacity="0.8" />

      {/* Clock face */}
      <circle cx="24" cy="24" r="14" fill="white" opacity="0.2" />

      {/* Hour markers as cute dots */}
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(
        (angle, i) => (
          <circle
            key={i}
            cx={24 + 11 * Math.cos(((angle - 90) * Math.PI) / 180)}
            cy={24 + 11 * Math.sin(((angle - 90) * Math.PI) / 180)}
            r="1.5"
            fill="white"
            opacity="0.6"
          />
        ),
      )}

      {/* Hour hand - shorter, thinner */}
      <g>
        <rect x="23" y="18" width="2" height="6" rx="1" fill="white" />
        {animated && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            from="0 24 24"
            to="360 24 24"
            dur="60s"
            repeatCount="indefinite"
          />
        )}
      </g>

      {/* Minute hand - longer, thinner */}
      <g>
        <rect x="23.25" y="13" width="1.5" height="11" rx="0.75" fill="white" />
        {animated && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            from="0 24 24"
            to="360 24 24"
            dur="5s"
            repeatCount="indefinite"
          />
        )}
      </g>

      {/* Center dot */}
      <circle cx="24" cy="24" r="2" fill="white" />

      {/* Little legs */}
      <rect
        x="14"
        y="42"
        width="4"
        height="4"
        rx="1"
        fill="currentColor"
        opacity="0.7"
      />
      <rect
        x="30"
        y="42"
        width="4"
        height="4"
        rx="1"
        fill="currentColor"
        opacity="0.7"
      />

      {/* Alarm bells on top */}
      <circle cx="14" cy="8" r="4" fill="currentColor" opacity="0.7" />
      <circle cx="34" cy="8" r="4" fill="currentColor" opacity="0.7" />
      <path d="M14 4v4M34 4v4" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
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
          <stop offset="0%" stopColor="#14B8A6" />
          <stop offset="100%" stopColor="#0D9488" />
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
          <stop offset="0%" stopColor="#14B8A6" />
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

// Happy users/team icon
export function CuteUsersIcon({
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
      {/* Back person */}
      <motion.g
        animate={animated ? { x: [0, 1, 0] } : undefined}
        transition={{ duration: 2, repeat: Infinity, delay: 0.5 }}
      >
        <circle cx="34" cy="14" r="6" fill="currentColor" opacity="0.5" />
        <path
          d="M26 38c0-6 4-10 8-10s8 4 8 10"
          fill="currentColor"
          opacity="0.5"
        />
        {/* Back person face */}
        <circle cx="32" cy="13" r="1" fill="white" opacity="0.7" />
        <circle cx="36" cy="13" r="1" fill="white" opacity="0.7" />
      </motion.g>

      {/* Front person */}
      <motion.g
        animate={animated ? { x: [0, -1, 0] } : undefined}
        transition={{ duration: 2, repeat: Infinity }}
      >
        <circle cx="20" cy="16" r="8" fill="currentColor" />
        <path d="M8 42c0-8 5-14 12-14s12 6 12 14" fill="currentColor" />
        {/* Front person happy face */}
        <circle cx="17" cy="15" r="1.5" fill="white" />
        <circle cx="23" cy="15" r="1.5" fill="white" />
        <path
          d="M17 20c1.5 2 4.5 2 6 0"
          stroke="white"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Blush */}
        <ellipse cx="14" cy="18" rx="2" ry="1" fill="white" opacity="0.3" />
        <ellipse cx="26" cy="18" rx="2" ry="1" fill="white" opacity="0.3" />
      </motion.g>

      {/* Little heart between them */}
      <motion.path
        d="M30 26c-1-1-3-1-3 1s2 3 3 4c1-1 3-2 3-4s-2-2-3-1z"
        fill="currentColor"
        opacity="0.6"
        animate={
          animated
            ? { scale: [1, 1.2, 1], opacity: [0.6, 0.9, 0.6] }
            : undefined
        }
        transition={{ duration: 1, repeat: Infinity }}
      />
    </motion.svg>
  );
}
