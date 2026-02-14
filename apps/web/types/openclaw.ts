export interface OpenClawConnectionStatus {
  connected: boolean;
  isActive: boolean;
  isVerified: boolean;
  verificationMethod: string | null;
  verifiedAt: Date | null;
  gatewayUrl: string | null;
  gatewayReachable: boolean | null;
  lastConnectedAt: Date | null;
  lastError: string | null;
}

export interface ConnectOpenClawRequest {
  gatewayUrl: string;
  webhookToken: string;
  riskAcknowledged: boolean;
}

export interface TestConnectionResponse {
  reachable: boolean;
  latencyMs: number | null;
  error: string | null;
}

export interface VerifyChallengeResponse {
  verified: boolean;
  method: string;
  error: string | null;
}
