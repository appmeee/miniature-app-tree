import React from "react";
import { type AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { type ReadonlyURLSearchParams } from "next/navigation";
import { toast } from "sonner";

interface UseOAuthSyncParams {
  searchParams: ReadonlyURLSearchParams;
  router: AppRouterInstance;
}

/**
 * Hook to handle OAuth success redirects.
 * After OAuth flow completes, triggers sync for the connected platform
 * and cleans up the URL query parameters.
 */
export function useOAuthSync({
  searchParams,
  router,
}: UseOAuthSyncParams): void {
  React.useEffect(() => {
    const success = searchParams.get("success");
    if (!success) return;

    const triggerSync = async () => {
      if (success === "gmail") {
        toast.info("Syncing Gmail...", { id: "gmail-sync" });
        try {
          const res = await fetch("/api/integrations/gmail/sync", {
            method: "POST",
          });
          const data = await res.json();
          if (data.success) {
            toast.success(`Synced ${data.synced} emails`, { id: "gmail-sync" });
          } else {
            toast.error("Gmail sync failed", { id: "gmail-sync" });
          }
        } catch {
          toast.error("Gmail sync failed", { id: "gmail-sync" });
        }
      } else if (success === "outlook") {
        toast.info("Syncing Outlook...", { id: "outlook-sync" });
        try {
          const res = await fetch("/api/integrations/outlook/sync", {
            method: "POST",
          });
          const data = await res.json();
          if (data.success) {
            toast.success(`Synced ${data.synced} emails`, {
              id: "outlook-sync",
            });
          } else {
            toast.error("Outlook sync failed", { id: "outlook-sync" });
          }
        } catch {
          toast.error("Outlook sync failed", { id: "outlook-sync" });
        }
      }
      // Clear the success param from URL
      const url = new URL(window.location.href);
      url.searchParams.delete("success");
      router.replace(url.pathname + url.search, { scroll: false });
    };

    triggerSync();
  }, [searchParams, router]);
}
