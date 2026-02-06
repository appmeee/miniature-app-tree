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

// Cute lightning bolt for Ruthless Prioritization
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
      animate={animated ? { scale: [1, 1.1, 1] } : undefined}
      transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
    >
      <defs>
        <linearGradient id="lightning-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#F97316" />
        </linearGradient>
      </defs>
      {/* Glow */}
      <motion.circle
        cx="24"
        cy="24"
        r="16"
        fill="#FBBF24"
        opacity="0.2"
        animate={
          animated ? { r: [16, 18, 16], opacity: [0.2, 0.35, 0.2] } : undefined
        }
        transition={{ duration: 1, repeat: Infinity }}
      />
      {/* Bolt */}
      <path
        d="M27 8L13 26h9l-3 14 14-18h-9l3-14z"
        fill="url(#lightning-grad)"
      />
      {/* Cute sparkle eyes */}
      <circle cx="18" cy="24" r="1.5" fill="white" />
      <circle cx="24" cy="24" r="1.5" fill="white" />
      {/* Smile */}
      <path
        d="M17 28c2 2 7 2 9 0"
        stroke="white"
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
      />
    </motion.svg>
  );
}

// Cute shield for E2E Encryption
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
      animate={animated ? { y: [0, -2, 0] } : undefined}
      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
    >
      <defs>
        <linearGradient id="shield-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#14B8A6" />
        </linearGradient>
      </defs>
      {/* Shield */}
      <path
        d="M24 4L8 10v12c0 10 16 18 16 18s16-8 16-18V10L24 4z"
        fill="url(#shield-grad)"
      />
      {/* Check mark */}
      <motion.path
        d="M16 24l5 5 10-10"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        animate={animated ? { pathLength: [0, 1] } : undefined}
        transition={{ duration: 1, repeat: Infinity, repeatDelay: 2 }}
      />
      {/* Cute blush */}
      <ellipse cx="14" cy="28" rx="2" ry="1" fill="white" opacity="0.4" />
      <ellipse cx="34" cy="28" rx="2" ry="1" fill="white" opacity="0.4" />
    </motion.svg>
  );
}

// Cute message bubble for Drafts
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
      animate={animated ? { rotate: [-2, 2, -2] } : undefined}
      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
    >
      <defs>
        <linearGradient id="message-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
      </defs>
      {/* Message bubble */}
      <path
        d="M8 12a4 4 0 014-4h24a4 4 0 014 4v18a4 4 0 01-4 4H20l-8 8v-8H12a4 4 0 01-4-4V12z"
        fill="url(#message-grad)"
      />
      {/* Cute face */}
      <circle cx="18" cy="20" r="2" fill="white" />
      <circle cx="30" cy="20" r="2" fill="white" />
      <circle cx="17.5" cy="19.5" r="1" fill="currentColor" opacity="0.6" />
      <circle cx="29.5" cy="19.5" r="1" fill="currentColor" opacity="0.6" />
      {/* Typing dots animation */}
      <motion.circle
        cx="18"
        cy="28"
        r="2"
        fill="white"
        opacity="0.6"
        animate={animated ? { y: [0, -2, 0] } : undefined}
        transition={{ duration: 0.5, repeat: Infinity, delay: 0 }}
      />
      <motion.circle
        cx="24"
        cy="28"
        r="2"
        fill="white"
        opacity="0.6"
        animate={animated ? { y: [0, -2, 0] } : undefined}
        transition={{ duration: 0.5, repeat: Infinity, delay: 0.15 }}
      />
      <motion.circle
        cx="30"
        cy="28"
        r="2"
        fill="white"
        opacity="0.6"
        animate={animated ? { y: [0, -2, 0] } : undefined}
        transition={{ duration: 0.5, repeat: Infinity, delay: 0.3 }}
      />
    </motion.svg>
  );
}

// Cute eye for Observe mode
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
      {/* Eye outline */}
      <path
        d="M4 24s8-14 20-14 20 14 20 14-8 14-20 14S4 24 4 24z"
        fill="url(#eye-grad)"
        opacity="0.3"
      />
      {/* Eye white */}
      <ellipse cx="24" cy="24" rx="12" ry="10" fill="white" />
      {/* Iris */}
      <circle cx="24" cy="24" r="8" fill="url(#eye-grad)" />
      {/* Pupil */}
      <motion.circle
        cx="24"
        cy="24"
        r="4"
        fill="#1E40AF"
        animate={animated ? { cx: [24, 26, 22, 24] } : undefined}
        transition={{ duration: 3, repeat: Infinity }}
      />
      {/* Sparkle */}
      <circle cx="27" cy="21" r="2" fill="white" />
      {/* Cute lashes */}
      <path
        d="M10 18l-2-4M14 14l-1-4M38 18l2-4M34 14l1-4"
        stroke="url(#eye-grad)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </motion.svg>
  );
}

// Cute message with plus for Suggest mode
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
      animate={animated ? { scale: [1, 1.05, 1] } : undefined}
      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
    >
      <defs>
        <linearGradient id="suggest-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#14B8A6" />
          <stop offset="100%" stopColor="#0EA5E9" />
        </linearGradient>
      </defs>
      {/* Message bubble */}
      <path
        d="M6 10a4 4 0 014-4h22a4 4 0 014 4v16a4 4 0 01-4 4H18l-6 6v-6h-2a4 4 0 01-4-4V10z"
        fill="url(#suggest-grad)"
      />
      {/* Plus sign */}
      <path
        d="M21 13v10M16 18h10"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Floating sparkle */}
      <motion.g
        animate={
          animated ? { y: [0, -3, 0], opacity: [0.5, 1, 0.5] } : undefined
        }
        transition={{ duration: 1.5, repeat: Infinity }}
      >
        <circle cx="40" cy="12" r="3" fill="#0EA5E9" opacity="0.6" />
        <path
          d="M40 8v8M36 12h8"
          stroke="#14B8A6"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.8"
        />
      </motion.g>
    </motion.svg>
  );
}

// Cute robot for Delegate mode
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
      animate={animated ? { y: [0, -2, 0] } : undefined}
      transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
    >
      <defs>
        <linearGradient id="delegate-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#EF4444" />
        </linearGradient>
      </defs>
      {/* Robot head */}
      <rect
        x="10"
        y="14"
        width="28"
        height="22"
        rx="4"
        fill="url(#delegate-grad)"
      />
      {/* Antenna */}
      <line
        x1="24"
        y1="14"
        x2="24"
        y2="6"
        stroke="url(#delegate-grad)"
        strokeWidth="2"
      />
      <motion.circle
        cx="24"
        cy="4"
        r="3"
        fill="#F59E0B"
        animate={animated ? { scale: [1, 1.3, 1] } : undefined}
        transition={{ duration: 1, repeat: Infinity }}
      />
      {/* Eyes */}
      <rect x="16" y="20" width="6" height="6" rx="1" fill="white" />
      <rect x="26" y="20" width="6" height="6" rx="1" fill="white" />
      <motion.circle
        cx="19"
        cy="23"
        r="2"
        fill="#B45309"
        animate={animated ? { x: [0, 1, -1, 0] } : undefined}
        transition={{ duration: 2, repeat: Infinity }}
      />
      <motion.circle
        cx="29"
        cy="23"
        r="2"
        fill="#B45309"
        animate={animated ? { x: [0, 1, -1, 0] } : undefined}
        transition={{ duration: 2, repeat: Infinity }}
      />
      {/* Smile */}
      <rect
        x="18"
        y="30"
        width="12"
        height="3"
        rx="1.5"
        fill="white"
        opacity="0.8"
      />
      {/* Side panels */}
      <rect
        x="6"
        y="20"
        width="4"
        height="10"
        rx="2"
        fill="#F59E0B"
        opacity="0.7"
      />
      <rect
        x="38"
        y="20"
        width="4"
        height="10"
        rx="2"
        fill="#EF4444"
        opacity="0.7"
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
