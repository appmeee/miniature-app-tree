import { decryptFast } from "@/lib/security/encryption";
import { SafeFetchError, safeFetch } from "@/lib/security/safe-fetch";
import type { TestConnectionResponse } from "@/types/openclaw";

const REQUEST_TIMEOUT_MS = 10_000;
const CHALLENGE_TIMEOUT_MS = 30_000;

interface OpenClawClientConfig {
  gatewayUrl: string;
  encryptedToken: string;
}

interface ChallengeResult {
  success: boolean;
  response: string | null;
  error: string | null;
}

export class OpenClawClient {
  private gatewayUrl: string;
  private token: string;

  constructor(config: OpenClawClientConfig) {
    this.gatewayUrl = config.gatewayUrl.replace(/\/$/, "");
    this.token = decryptFast(config.encryptedToken);
  }

  async testConnection(): Promise<TestConnectionResponse> {
    const start = Date.now();
    try {
      const response = await safeFetch(`${this.gatewayUrl}/hooks/wake`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.token}`,
        },
        body: JSON.stringify({ text: "AppMeee connection test", mode: "now" }),
        timeoutMs: REQUEST_TIMEOUT_MS,
        redirect: "manual",
        allowConfiguredHosts: true,
      });

      const latencyMs = Date.now() - start;

      if (!response.ok) {
        return {
          reachable: false,
          latencyMs,
          error: `Gateway returned ${response.status}`,
        };
      }

      return { reachable: true, latencyMs, error: null };
    } catch (err) {
      return {
        reachable: false,
        latencyMs: null,
        error:
          err instanceof SafeFetchError ? err.message : "Connection failed",
      };
    }
  }

  /**
   * Send a verification challenge to the gateway via /hooks/agent.
   * The agent is asked to respond with the exact nonce, proving ownership.
   */
  async sendChallenge(nonce: string): Promise<ChallengeResult> {
    try {
      const response = await safeFetch(`${this.gatewayUrl}/hooks/agent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.token}`,
        },
        body: JSON.stringify({
          message: [
            `VERIFICATION CHALLENGE from AppMeee.`,
            `Reply with EXACTLY this code and nothing else: ${nonce}`,
            `This proves you control this OpenClaw gateway.`,
          ].join(" "),
          name: "AppMeee Verification",
          deliver: false,
          channel: "last",
          timeoutSeconds: 25,
        }),
        timeoutMs: CHALLENGE_TIMEOUT_MS,
        redirect: "manual",
        allowConfiguredHosts: true,
      });

      if (!response.ok) {
        return {
          success: false,
          response: null,
          error: `Gateway returned ${response.status}`,
        };
      }

      const data = await response.json();
      return {
        success: data.ok === true,
        response: data.runId ?? null,
        error: data.ok ? null : "Gateway did not accept challenge",
      };
    } catch (err) {
      return {
        success: false,
        response: null,
        error:
          err instanceof SafeFetchError
            ? err.message
            : "Challenge request failed",
      };
    }
  }
}

export function createOpenClawClient(
  gatewayUrl: string,
  encryptedToken: string,
): OpenClawClient {
  return new OpenClawClient({ gatewayUrl, encryptedToken });
}
