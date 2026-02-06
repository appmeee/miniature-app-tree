import { Metadata } from "next";
import { notFound } from "next/navigation";
import { AvailabilityBookingPage } from "./availability-booking-page";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface PageProps {
  params: Promise<{ locale: string; slug: string }>;
}

interface AvailabilityData {
  id: string;
  selection: {
    slots: Array<{ start: string; end: string }>;
    timezone: string;
    preferredDuration?: number;
    meetingTitle?: string;
  };
  expiresAt: string;
  isBooked: boolean;
  bookedSlot?: { start: string; end: string };
}

// ═══════════════════════════════════════════════════════════════════════════
// METADATA
// ═══════════════════════════════════════════════════════════════════════════

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const resolvedParams = await params;
  const slug = resolvedParams.slug;

  // Fetch availability data for metadata
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://appmeee.com";

  try {
    const response = await fetch(
      `${baseUrl}/api/calendar/availability?slug=${slug}`,
      {
        cache: "no-store",
      },
    );

    if (!response.ok) {
      return {
        title: "Schedule a Meeting | AppMeee",
        description: "Pick a time that works for you",
      };
    }

    const data = (await response.json()) as AvailabilityData;
    const title = data.selection.meetingTitle
      ? `Schedule: ${data.selection.meetingTitle} | AppMeee`
      : "Schedule a Meeting | AppMeee";

    return {
      title,
      description: `Pick a time that works for you. ${data.selection.slots.length} time slots available.`,
      openGraph: {
        title,
        description: `Pick a time that works for you. ${data.selection.slots.length} time slots available.`,
        type: "website",
      },
    };
  } catch {
    return {
      title: "Schedule a Meeting | AppMeee",
      description: "Pick a time that works for you",
    };
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// PAGE COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export default async function AvailabilityPage({ params }: PageProps) {
  const resolvedParams = await params;
  const slug = resolvedParams.slug;

  // Fetch availability data on the server
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://appmeee.com";

  try {
    const response = await fetch(
      `${baseUrl}/api/calendar/availability?slug=${slug}`,
      {
        cache: "no-store",
      },
    );

    if (!response.ok) {
      if (response.status === 404 || response.status === 410) {
        notFound();
      }
      throw new Error("Failed to fetch availability");
    }

    const data = (await response.json()) as AvailabilityData;

    return <AvailabilityBookingPage slug={slug} initialData={data} />;
  } catch {
    notFound();
  }
}
