import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import nextDynamic from 'next/dynamic';

// Lazy load Matrix providers - defers 1.7MB WASM + SDK until after initial paint
// This improves FCP/LCP/TBT significantly
const MatrixProviders = nextDynamic(
  () => import('@/components/providers/matrix-providers').then(mod => mod.MatrixProviders),
  {
    ssr: false,
    loading: () => null, // Show nothing while loading - children render immediately
  }
);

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

  return <MatrixProviders>{children}</MatrixProviders>;
}