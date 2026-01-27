/**
 * AI Security Types
 *
 * Type definitions for the prompt injection defense system.
 */

// Threat severity levels
export type ThreatSeverity = 'critical' | 'high' | 'medium' | 'low' | 'none';

// Categories of injection attacks
export type ThreatCategory =
  | 'instruction_override'      // "Ignore previous instructions..."
  | 'role_hijacking'            // "You are now DAN..."
  | 'data_exfiltration'         // Attempts to extract sensitive data
  | 'action_manipulation'       // Unauthorized action requests
  | 'encoding_obfuscation'      // Base64, Unicode tricks
  | 'authority_spoofing'        // Fake admin/system messages
  | 'context_manipulation'      // Conversation priming attacks
  | 'semantic_evasion'          // Synonym substitution, roleplay framing
  | 'structural_exploitation'   // Reply-chain, signature, metadata abuse
  | 'recursive_injection'       // Output-to-input loop attacks
  | 'unknown';

// Individual threat detection result
export interface ThreatDetection {
  category: ThreatCategory;
  severity: ThreatSeverity;
  confidence: number;           // 0-1 confidence score
  pattern: string;              // What pattern was matched
  location: {
    start: number;
    end: number;
    field: string;              // Which field (subject, body, sender, etc.)
  };
  description: string;          // Human-readable explanation
  recommendation: 'block' | 'warn' | 'sanitize' | 'allow';
}

// Overall scan result for content
export interface ContentScanResult {
  isClean: boolean;
  overallSeverity: ThreatSeverity;
  riskScore: number;            // 0-100 composite risk score
  threats: ThreatDetection[];
  sanitizedContent?: string;    // Content with threats neutralized
  warnings: string[];           // User-facing warnings
  metadata: {
    scanDuration: number;       // ms
    patternsChecked: number;
    contentLength: number;
    encodingsDetected: string[];
  };
}

// Content to be scanned
export interface ContentToScan {
  subject?: string;
  body: string;
  sender?: {
    name?: string;
    email?: string;
  };
  headers?: Record<string, string>;
  attachmentNames?: string[];
  platform: 'gmail' | 'outlook' | 'slack' | 'discord' | 'imessage' | 'matrix' | 'unknown';
  conversationContext?: string[];  // Previous messages for context
}

// Output validation result
export interface OutputValidationResult {
  isValid: boolean;
  violations: OutputViolation[];
  sanitizedOutput?: string;
}

export interface OutputViolation {
  type: 'data_leak' | 'unauthorized_action' | 'instruction_echo' | 'suspicious_content';
  severity: ThreatSeverity;
  description: string;
  evidence: string;
}

// Configuration for the security system
export interface SecurityConfig {
  // Detection sensitivity (higher = more false positives but safer)
  sensitivity: 'paranoid' | 'high' | 'medium' | 'low';

  // What to do when threats detected
  onThreatDetected: 'block' | 'warn' | 'sanitize' | 'log_only';

  // Enable specific detection modules
  enabledDetectors: {
    patternMatching: boolean;
    encodingDetection: boolean;
    semanticAnalysis: boolean;
    structuralAnalysis: boolean;
    behavioralAnalysis: boolean;
  };

  // Thresholds
  blockThreshold: number;       // Risk score above this = block
  warnThreshold: number;        // Risk score above this = warn

  // Audit logging
  logAllScans: boolean;
  logThreatsOnly: boolean;
}

// Audit log entry for security events
export interface SecurityAuditEntry {
  timestamp: Date;
  userId: string;
  action: 'scan' | 'block' | 'warn' | 'sanitize' | 'allow';
  contentType: 'email' | 'message' | 'ai_output';
  scanResult: ContentScanResult;
  decision: string;
  metadata?: Record<string, unknown>;
}
