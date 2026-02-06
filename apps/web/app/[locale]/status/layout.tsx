// Skip static generation for status page - shows real-time data
export const dynamic = 'force-dynamic';

export default function StatusLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
