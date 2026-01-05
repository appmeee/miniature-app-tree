import React, { useId } from "react";
import Image from "next/image";

interface IconProps {
  className?: string;
  size?: number;
}

export const GmailIcon = React.memo(function GmailIcon({
  className,
  size = 24,
}: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Gmail"
    >
      {/* Outlined M style Gmail logo - matches Flaticon reference */}
      {/* Left side - Light Blue */}
      <path
        d="M6 6C4.895 6 4 6.895 4 8V24C4 25.105 4.895 26 6 26H10V14L16 18.5L22 14V26H26C27.105 26 28 25.105 28 24V8C28 6.895 27.105 6 26 6H22L16 10.5L10 6H6Z"
        fill="white"
      />
      <path d="M4 24V8C4 6.895 4.895 6 6 6H10V14L4 9.5V24Z" fill="#7DD3FC" />
      {/* Right side - Green */}
      <path d="M22 26H26C27.105 26 28 25.105 28 24V9.5L22 14V26Z" fill="#34D399" />
      {/* Top right corner - Yellow */}
      <path d="M28 9.5V8C28 6.895 27.105 6 26 6H22V14L28 9.5Z" fill="#FBBF24" />
      {/* Top left corner - Coral/Salmon */}
      <path d="M4 9.5L10 14V6H6C4.895 6 4 6.895 4 8V9.5Z" fill="#F9A8D4" />
      {/* Center M - Coral/Red */}
      <path d="M10 6L16 10.5L22 6V14L16 18.5L10 14V6Z" fill="#F87171" />
      {/* Gray outline stroke */}
      <path
        d="M6 6C4.895 6 4 6.895 4 8V24C4 25.105 4.895 26 6 26H10V14L16 18.5L22 14V26H26C27.105 26 28 25.105 28 24V8C28 6.895 27.105 6 26 6H22L16 10.5L10 6H6Z"
        stroke="#64748B"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
});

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
          <rect width="24" height="24" fill="#fff" />
        </clipPath>
      </defs>
    </svg>
  );
}

export function WhatsAppIcon({ className, size = 24 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="WhatsApp"
    >
      <path
        d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"
        fill="#25D366"
      />
    </svg>
  );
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
  );
}

export function SignalIcon({ className, size = 24 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Signal"
    >
      <path
        d="M12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2.546 20.2a1.884 1.884 0 002.312 2.311l3.032-.892A9.96 9.96 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2z"
        fill="#3A76F0"
      />
      <path
        d="M17.5 14.382c0 .256-.07.506-.203.728a1.988 1.988 0 01-.556.602c-.236.166-.507.29-.797.364a3.67 3.67 0 01-.884.112c-.69 0-1.357-.148-2.002-.443a7.524 7.524 0 01-1.884-1.175 10.052 10.052 0 01-1.632-1.633 7.524 7.524 0 01-1.175-1.884A5.612 5.612 0 017.924 9.05c0-.297.038-.595.112-.893.074-.298.198-.568.364-.797.166-.236.375-.422.602-.556a1.51 1.51 0 01.728-.203c.093 0 .198.023.316.07a2.7 2.7 0 01.343.166c.111.056.246.149.406.278.16.13.357.316.593.559.222.222.389.423.5.602.111.18.167.354.167.522 0 .121-.037.246-.112.375a2.21 2.21 0 01-.278.382c-.111.13-.227.253-.346.371a2.764 2.764 0 00-.278.317.559.559 0 00-.112.325c0 .056.014.116.042.18a1.1 1.1 0 00.098.18c.037.056.088.121.153.195a9.374 9.374 0 00.195.237c.334.389.69.749 1.069 1.079.379.33.787.638 1.226.925l.237.153c.074.05.139.093.195.13.056.037.116.065.18.084a.488.488 0 00.167.028.51.51 0 00.325-.112c.093-.074.19-.167.292-.278.102-.111.214-.222.337-.334.13-.118.256-.214.382-.29a.69.69 0 01.364-.111c.168 0 .342.055.522.167.18.111.38.278.602.5.243.236.43.433.559.593.13.16.222.295.278.406.056.111.107.223.153.334.046.111.07.22.07.325z"
        fill="#fff"
      />
    </svg>
  );
}

export function OutlookIcon({ className, size = 24 }: IconProps) {
  const id = useId();
  const gradientId = `outlook-grad-${id.replace(/:/g, '')}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Outlook"
    >
      <defs>
        <linearGradient id={`${gradientId}-1`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#52D4FF" />
          <stop offset="100%" stopColor="#0078D4" />
        </linearGradient>
        <linearGradient id={`${gradientId}-2`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#3B82F6" />
        </linearGradient>
        <linearGradient id={`${gradientId}-3`} x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      {/* Envelope body - back */}
      <path
        d="M5 7C5 5.9 5.9 5 7 5H21C22.1 5 23 5.9 23 7V17C23 18.66 21.66 20 20 20H7C5.34 20 4 18.66 4 17L5 7Z"
        fill={`url(#${gradientId}-1)`}
      />
      {/* Envelope flap */}
      <path
        d="M5 7L13 12.5C13.6 12.9 14.4 12.9 15 12.5L23 7C23 5.9 22.1 5 21 5H7C5.9 5 5 5.9 5 7Z"
        fill={`url(#${gradientId}-2)`}
      />
      {/* O badge background */}
      <rect x="1" y="11" width="9" height="9" rx="2.5" fill="#1D4ED8" />
      {/* O letter */}
      <circle cx="5.5" cy="15.5" r="2.5" stroke="white" strokeWidth="1.5" fill="none" />
    </svg>
  );
}

export function IMessageIcon({ className, size = 24 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="iMessage"
    >
      <path
        d="M12 2C6.477 2 2 5.813 2 10.5c0 2.07.862 3.965 2.287 5.442-.125 1.496-.825 2.852-1.954 3.891a.5.5 0 00.325.867c2.063-.04 3.898-.814 5.227-2.006.683.134 1.394.206 2.115.206 5.523 0 10-3.813 10-8.5S17.523 2 12 2z"
        fill="#34C759"
      />
    </svg>
  );
}

export function AppMeeeIcon({ className, size = 32 }: IconProps) {
  return (
    <Image
      src="/icon.svg"
      alt="AppMeee"
      width={size}
      height={size}
      className={`rounded-[22%] ${className || ''}`}
      unoptimized
    />
  );
}
