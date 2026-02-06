import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Shared Conversation | AppMeee",
  description: "View a shared conversation",
  robots: {
    index: false,
    follow: false,
  },
};

export default function SharedConversationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
