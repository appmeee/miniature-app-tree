import { isDatabaseConfigured } from "@/lib/site/database-configured";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Skip BridgeManager in serverless environments (Vercel, AWS Lambda)
    // Background intervals don't work well with serverless - they cause connection pool exhaustion
    // Use Vercel Cron Jobs or Trigger.dev for background syncs in production
    const isServerless =
      process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME;

    if (isServerless) {
      console.log(
        "[BridgeManager] Skipping background sync in serverless environment",
      );
      return;
    }

    if (!isDatabaseConfigured()) {
      console.log("[BridgeManager] Skipping background sync without a database");
      return;
    }

    // Only run background sync in self-hosted Node.js environments
    const { BridgeManager } = await import("@/lib/matrix/bridge-manager");

    // Start the Background Bridge Service
    // We delay slightly to ensure DB connection is ready
    setTimeout(() => {
      BridgeManager.getInstance().start().catch(console.error);
    }, 5000);
  }
}
