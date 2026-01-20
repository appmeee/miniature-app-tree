'use client';

import { TabsContent } from '@/components/ui/tabs';
import { AppearanceSection } from '../appearance';

/**
 * Appearance Tab - Premium themes, accent colors, and ambient modes
 * Uses the modular AppearanceSection component
 */
export function AppearanceTab() {
  return (
    <TabsContent value="appearance" className="space-y-6">
      <AppearanceSection />
    </TabsContent>
  );
}
