"use client";

import { TabsContent } from "@/components/ui/tabs";
import { AIConnectionSection } from "../ai-connection-section";

export function AITab() {
  return (
    <TabsContent value="ai" className="space-y-8">
      <AIConnectionSection />
    </TabsContent>
  );
}
