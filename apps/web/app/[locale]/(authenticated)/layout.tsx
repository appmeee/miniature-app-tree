import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { LazyMatrixProviders } from '@/components/providers/lazy-matrix-providers';

// Skip static generation for all authenticated routes - requires auth, always fresh data
export const dynamic = 'force-dynamic';

interface AuthenticatedLayoutProps {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}

export default async function AuthenticatedLayout({
  children,
  params,
}: AuthenticatedLayoutProps) {
  const { locale } = await params;
  const session = await auth();

  if (!session?.user) {
    redirect(`/${locale}/auth/signin?callbackUrl=/${locale}/app`);
  }

  return <LazyMatrixProviders>{children}</LazyMatrixProviders>;
}
