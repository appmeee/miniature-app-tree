"use client";

import dynamic from "next/dynamic";

// Lazy load Matrix providers - defers 1.7MB WASM + SDK until after initial paint
// This improves FCP/LCP/TBT significantly
// Must be in a Client Component to use ssr: false with next/dynamic
const MatrixProviders = dynamic(
  () =>
    import("@/components/providers/matrix-providers").then(
      (mod) => mod.MatrixProviders,
    ),
  {
    ssr: false,
    loading: () => null, // Show nothing while loading - children render immediately
  },
);

interface LazyMatrixProvidersProps {
  children: React.ReactNode;
}

export function LazyMatrixProviders({ children }: LazyMatrixProvidersProps) {
  return <MatrixProviders>{children}</MatrixProviders>;
}
