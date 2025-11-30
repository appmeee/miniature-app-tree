import React from 'react'

interface IconProps {
  className?: string
  size?: number
}

export function GmailIcon({ className, size = 24 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Gmail"
    >
      <path
        d="M4 4h16a2 2 0 012 2v12a2 2 0 01-2 2H4a2 2 0 01-2-2V6a2 2 0 012-2z"
        fill="#EA4335"
      />
      <path
        d="M22 6L12 13 2 6"
        stroke="#fff"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M2 6l10 7 10-7v12H2V6z"
        fill="#fff"
        fillOpacity="0.1"
      />
    </svg>
  )
}

export function SlackIcon({ className, size = 24 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Slack"
    >
      <g clipPath="url(#slack-clip)">
        <path
          d="M5.042 15.165a2.528 2.528 0 01-2.52 2.523A2.528 2.528 0 010 15.165a2.527 2.527 0 012.522-2.52h2.52v2.52zm1.271 0a2.527 2.527 0 012.521-2.52 2.527 2.527 0 012.521 2.52v6.313A2.528 2.528 0 018.834 24a2.528 2.528 0 01-2.521-2.522v-6.313z"
          fill="#E01E5A"
        />
        <path
          d="M8.834 5.042a2.528 2.528 0 01-2.521-2.52A2.528 2.528 0 018.834 0a2.527 2.527 0 012.521 2.522v2.52H8.834zm0 1.271a2.527 2.527 0 012.521 2.521 2.527 2.527 0 01-2.521 2.521H2.522A2.528 2.528 0 010 8.834a2.528 2.528 0 012.522-2.521h6.312z"
          fill="#36C5F0"
        />
        <path
          d="M18.956 8.834a2.528 2.528 0 012.52-2.521A2.528 2.528 0 0124 8.834a2.527 2.527 0 01-2.522 2.521h-2.52V8.834zm-1.271 0a2.527 2.527 0 01-2.521 2.521 2.527 2.527 0 01-2.521-2.521V2.522A2.528 2.528 0 0115.164 0a2.528 2.528 0 012.521 2.522v6.312z"
          fill="#2EB67D"
        />
        <path
          d="M15.164 18.956a2.528 2.528 0 012.521 2.52A2.528 2.528 0 0115.164 24a2.527 2.527 0 01-2.521-2.522v-2.52h2.521zm0-1.271a2.527 2.527 0 01-2.521-2.521 2.527 2.527 0 012.521-2.521h6.312A2.528 2.528 0 0124 15.164a2.528 2.528 0 01-2.522 2.521h-6.314z"
          fill="#ECB22E"
        />
      </g>
      <defs>
        <clipPath id="slack-clip">
          <rect width="24" height="24" fill="#fff"/>
        </clipPath>
      </defs>
    </svg>
  )
}

export function DiscordIcon({ className, size = 24 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Discord"
    >
      <path
        d="M20.317 4.492c-1.53-.69-3.17-1.2-4.885-1.49a.075.075 0 00-.079.037c-.211.375-.444.865-.608 1.25a18.566 18.566 0 00-5.487 0 12.36 12.36 0 00-.617-1.25.077.077 0 00-.079-.037A19.736 19.736 0 003.677 4.49a.07.07 0 00-.032.027C.533 9.046-.319 13.58.099 18.057a.082.082 0 00.031.057 19.9 19.9 0 005.993 3.03.078.078 0 00.084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 01-1.872-.892.077.077 0 01-.008-.128c.126-.094.252-.192.372-.292a.074.074 0 01.078-.01c3.927 1.793 8.18 1.793 12.061 0a.074.074 0 01.079.009c.12.099.245.198.372.292a.077.077 0 01-.007.128c-.598.35-1.22.645-1.873.891a.077.077 0 00-.041.107c.36.698.772 1.363 1.225 1.993a.076.076 0 00.085.029 19.839 19.839 0 006.002-3.03.077.077 0 00.032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 00-.031-.028zM8.02 15.278c-1.182 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.175 1.095 2.156 2.42 0 1.333-.946 2.418-2.156 2.418z"
        fill="#5865F2"
      />
    </svg>
  )
}

export function AppMeeeIcon({ className, size = 32 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="AppMeee"
    >
      {/* Outer ring with gradient */}
      <defs>
        <linearGradient id="app-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3b82f6" />
          <stop offset="50%" stopColor="#8b5cf6" />
          <stop offset="100%" stopColor="#ec4899" />
        </linearGradient>
        <linearGradient id="pulse-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#ec4899" stopOpacity="0.2" />
        </linearGradient>
      </defs>

      {/* Animated pulse ring */}
      <circle
        cx="16"
        cy="16"
        r="14"
        fill="url(#pulse-gradient)"
        className="animate-pulse"
      />

      {/* Main ring */}
      <circle
        cx="16"
        cy="16"
        r="12"
        fill="none"
        stroke="url(#app-gradient)"
        strokeWidth="2"
      />

      {/* Central hub */}
      <circle cx="16" cy="16" r="3" fill="url(#app-gradient)" />

      {/* Connection nodes */}
      <g>
        {/* Top node */}
        <circle cx="16" cy="6" r="2" fill="#3b82f6" />
        <line x1="16" y1="8" x2="16" y2="13" stroke="#3b82f6" strokeWidth="1.5" />

        {/* Right node */}
        <circle cx="26" cy="16" r="2" fill="#8b5cf6" />
        <line x1="24" y1="16" x2="19" y2="16" stroke="#8b5cf6" strokeWidth="1.5" />

        {/* Bottom node */}
        <circle cx="16" cy="26" r="2" fill="#ec4899" />
        <line x1="16" y1="24" x2="16" y2="19" stroke="#ec4899" strokeWidth="1.5" />

        {/* Left node */}
        <circle cx="6" cy="16" r="2" fill="#10b981" />
        <line x1="8" y1="16" x2="13" y2="16" stroke="#10b981" strokeWidth="1.5" />
      </g>
    </svg>
  )
}