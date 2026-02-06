/**
 * LLM Client for Autocomplete System
 *
 * Handles LLM API integration for generating completions from GenerationSpec.
 * Supports multiple providers (OpenAI, Anthropic, Ollama, Gemini) with
 * streaming, cancellation, and structured response parsing.
 */

import type { GenerationSpec } from "./generation-spec";

// =============================================================================
// TYPES
// =============================================================================

/**
 * Risk flags identified by the LLM during generation.
 */
export interface RiskFlag {
  type:
    | "pii_leak"
    | "unverified_claim"
    | "policy_violation"
    | "forbidden_content";
  description: string;
  severity: "low" | "medium" | "high";
}

/**
 * Assumptions made by the LLM during generation.
 */
export interface Assumption {
  field: string;
  assumption: string;
  confidence: number;
}

/**
 * A single completion candidate from the LLM.
 */
export interface CompletionCandidate {
  /** The generated completion text */
  text: string;

  /** How to apply this completion to the draft */
  applyMode: "insert_at_cursor" | "replace_selection" | "append";

  /** Range to replace (only for replace_selection mode) */
  range?: { start: number; end: number };

  /** Allowed span for user modifications after applying */
  allowedModificationSpan: { start: number; end: number };

  /**
   * LLM-reported metadata (advisory, not trusted for gating decisions).
   * These values come directly from the LLM and should be treated with
   * appropriate skepticism - they inform UX but don't gate functionality.
   */
  _llmReported: {
    /** LLM's self-reported confidence (0-1) */
    confidence: number;
    /** Whether this continues existing text vs new content */
    isContinuation: boolean;
    /** Required elements the LLM claims to have included */
    elementsIncluded: string[];
    /** Risk flags identified during generation */
    riskFlags: RiskFlag[];
  };

  /** The intent this completion supports */
  intentSupported: string;

  /** Assumptions made to generate this completion */
  assumptions: Assumption[];

  /** Whether user input is needed before sending */
  needsUserInput: boolean;

  /** List of fields needing user input */
  userInputNeeded: string[];
}

/**
 * Types of actions that can be proposed by the LLM.
 */
export type ActionType =
  | "insert_availability"
  | "propose_meeting_times"
  | "attach_document"
  | "add_context_from_thread"
  | "insert_signature";

/**
 * An action proposal from the LLM that requires validation.
 */
export interface ActionProposal {
  /** Unique identifier for this proposal */
  proposalId: string;
  /** Type of action proposed */
  type: ActionType;
  /** Parameters for the action */
  parameters: Record<string, unknown>;
  /** LLM's confidence in this proposal */
  confidence: number;
  /** Always true - actions require user validation */
  requiresValidation: true;
}

/**
 * Complete response from the LLM generation.
 */
export interface LLMResponse {
  /** Generated completion candidates */
  candidates: CompletionCandidate[];

  /** Proposed actions (if allowed by spec) */
  actionProposals: ActionProposal[];

  /** Response metadata */
  meta: {
    /** Unique request identifier */
    requestId: string;
    /** Hash of the spec this response was generated for */
    specHash: string;
    /** Model version used for generation */
    modelVersion: string;
    /** Time taken for generation in milliseconds */
    generationTime: number;
    /** Total tokens used (prompt + completion) */
    tokensUsed: number;
  };
}

/**
 * Partial response for streaming.
 */
export interface PartialResponse {
  /** Index of the candidate being streamed */
  candidateIndex: number;
  /** Text chunk received */
  textDelta: string;
  /** Whether this candidate is complete */
  isComplete: boolean;
}

/**
 * Configuration for the LLM client.
 */
export interface LLMClientConfig {
  /** LLM provider to use */
  provider: "openai" | "anthropic" | "ollama" | "gemini";
  /** API key (not needed for Ollama) */
  apiKey?: string;
  /** Base URL for the API (useful for Ollama or proxies) */
  baseUrl?: string;
  /** Model identifier */
  model: string;
  /** Request timeout in milliseconds */
  timeout?: number;
  /** Maximum retry attempts */
  maxRetries?: number;
}

/**
 * Options for a generation request.
 */
export interface GenerationOptions {
  /** Temperature for sampling (0-2, default 0.7) */
  temperature?: number;
  /** Maximum tokens to generate */
  maxTokens?: number;
  /** Number of candidates to generate */
  nCandidates?: number;
  /** Abort signal for cancellation */
  signal?: AbortSignal;
}

// =============================================================================
// PROVIDER-SPECIFIC API ENDPOINTS
// =============================================================================

const PROVIDER_ENDPOINTS: Record<string, string> = {
  openai: "https://api.openai.com/v1/chat/completions",
  anthropic: "https://api.anthropic.com/v1/messages",
  ollama: "http://localhost:11434/v1/chat/completions",
  gemini: "https://generativelanguage.googleapis.com/v1beta/models",
};

// =============================================================================
// PROMPT BUILDER
// =============================================================================

/**
 * Builds the LLM prompt from a GenerationSpec.
 *
 * Constructs a comprehensive prompt that includes:
 * - System instructions for response format
 * - Draft context and cursor position
 * - Target outcome and success criteria
 * - Required and forbidden elements
 * - Style and channel constraints
 * - Recipient context
 *
 * @param spec - The generation specification
 * @returns Formatted prompt string
 */
export function buildPrompt(spec: GenerationSpec): string {
  const sections: string[] = [];

  // System instruction section
  sections.push(`You are an AI assistant helping compose professional messages.
Your task is to generate ${spec.nCandidatesRequested} completion candidate(s) for the user's draft.

RESPONSE FORMAT:
You must respond with valid JSON matching this structure:
{
  "candidates": [
    {
      "text": "the completion text",
      "applyMode": "insert_at_cursor" | "replace_selection" | "append",
      "range": { "start": number, "end": number } | null,
      "allowedModificationSpan": { "start": 0, "end": <length of text> },
      "confidence": 0.0-1.0,
      "isContinuation": true | false,
      "elementsIncluded": ["list", "of", "included", "elements"],
      "riskFlags": [],
      "intentSupported": "description of intent",
      "assumptions": [{ "field": "name", "assumption": "what", "confidence": 0.8 }],
      "needsUserInput": false,
      "userInputNeeded": []
    }
  ],
  "actionProposals": []
}`);

  // Generation mode context
  sections.push(`GENERATION MODE: ${spec.mode}
${spec.mode === "continuation" ? "Continue the text naturally from where it ends." : ""}
${spec.mode === "rewrite" ? "Rewrite the selected portion to improve it." : ""}
${spec.mode === "options" ? "Provide multiple distinct completion options." : ""}`);

  // Draft context
  sections.push(`CURRENT DRAFT:
Text before cursor: "${spec.draft.precedingContext}"
Text after cursor: "${spec.draft.followingContext}"
Cursor position: ${spec.draft.cursorPosition}`);

  // Target outcome
  sections.push(`TARGET OUTCOME:
Goal: ${spec.targetOutcome.goal}
Success criteria:
${spec.targetOutcome.successCriteria.map((c) => `- ${c}`).join("\n")}`);

  // Required elements
  if (spec.requiredElements.length > 0) {
    sections.push(`REQUIRED ELEMENTS (must include):
${spec.requiredElements
  .sort((a, b) => b.priority - a.priority)
  .map((e) => `- [${e.type}] ${e.description} (priority: ${e.priority})`)
  .join("\n")}`);
  }

  // Forbidden elements
  if (spec.forbiddenElements.length > 0) {
    sections.push(`FORBIDDEN ELEMENTS (must NOT include):
${spec.forbiddenElements
  .map((e) => `- [${e.type}] ${e.pattern} - ${e.reason} (${e.severity})`)
  .join("\n")}`);
  }

  // Style constraints
  sections.push(`STYLE CONSTRAINTS:
- Tone: ${spec.style.tone}
- Max length: ${spec.style.maxLength} characters
- Formatting: ${spec.style.formatting.join(", ")}
${spec.style.signOff ? `- Sign-off: "${spec.style.signOff}"` : "- No sign-off required"}
- Language: ${spec.style.language}`);

  // Channel constraints
  sections.push(`CHANNEL: ${spec.channel.platform}
- Max total length: ${spec.channel.maxTotalLength} characters
- Subject line: ${spec.channel.subjectLinePolicy}`);

  // Recipient context
  sections.push(`RECIPIENT CONTEXT:
- Relationship: ${spec.recipientContext.relationshipSummary}
${
  spec.recipientContext.preferenceHints.length > 0
    ? `- Preferences: ${spec.recipientContext.preferenceHints.join(", ")}`
    : ""
}
${
  spec.recipientContext.recentTopics.length > 0
    ? `- Recent topics: ${spec.recipientContext.recentTopics.join(", ")}`
    : ""
}`);

  // Action proposals (if allowed)
  if (spec.allowActionProposals && spec.availableActions.length > 0) {
    sections.push(`AVAILABLE ACTIONS (you may propose if relevant):
${spec.availableActions.map((a) => `- ${a}`).join("\n")}

Include action proposals in the "actionProposals" array if applicable.`);
  }

  // Quality threshold
  sections.push(`QUALITY THRESHOLD:
Only return completions with confidence >= ${spec.confidenceThreshold}`);

  return sections.join("\n\n---\n\n");
}

// =============================================================================
// RESPONSE PARSER
// =============================================================================

/**
 * Parses raw LLM output into a structured LLMResponse.
 *
 * Handles:
 * - JSON extraction from response text
 * - Validation of response structure
 * - Default value population
 * - Error handling for malformed responses
 *
 * @param raw - Raw response from the LLM
 * @param spec - The original generation spec (for correlation)
 * @param generationTime - Time taken for generation
 * @param modelVersion - Model used for generation
 * @returns Parsed LLMResponse
 */
export function parseResponse(
  raw: unknown,
  spec: GenerationSpec,
  generationTime: number,
  modelVersion: string,
): LLMResponse {
  // Default empty response
  const emptyResponse: LLMResponse = {
    candidates: [],
    actionProposals: [],
    meta: {
      requestId: spec.requestId,
      specHash: spec.specHash,
      modelVersion,
      generationTime,
      tokensUsed: 0,
    },
  };

  if (!raw || typeof raw !== "string") {
    console.warn("[LLMClient] Empty or invalid raw response");
    return emptyResponse;
  }

  try {
    // Extract JSON from response (handle markdown code blocks)
    let jsonStr = raw;

    // Strip markdown code blocks if present
    jsonStr = jsonStr
      .replace(/```json\n?/gi, "")
      .replace(/```\n?/g, "")
      .trim();

    // Find JSON object in response
    const jsonMatch = jsonStr.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.warn("[LLMClient] No JSON object found in response");
      return emptyResponse;
    }

    const parsed = JSON.parse(jsonMatch[0]);

    // Parse candidates
    const candidates: CompletionCandidate[] = [];
    const rawCandidates = parsed.candidates || [];

    for (const rawCandidate of rawCandidates) {
      if (!rawCandidate.text) continue;

      const candidate: CompletionCandidate = {
        text: String(rawCandidate.text),
        applyMode: validateApplyMode(rawCandidate.applyMode),
        range: rawCandidate.range || undefined,
        allowedModificationSpan: rawCandidate.allowedModificationSpan || {
          start: 0,
          end: String(rawCandidate.text).length,
        },
        _llmReported: {
          confidence: clamp(Number(rawCandidate.confidence) || 0.5, 0, 1),
          isContinuation: Boolean(rawCandidate.isContinuation),
          elementsIncluded: Array.isArray(rawCandidate.elementsIncluded)
            ? rawCandidate.elementsIncluded.map(String)
            : [],
          riskFlags: parseRiskFlags(rawCandidate.riskFlags),
        },
        intentSupported: String(
          rawCandidate.intentSupported || spec.targetOutcome.goal,
        ),
        assumptions: parseAssumptions(rawCandidate.assumptions),
        needsUserInput: Boolean(rawCandidate.needsUserInput),
        userInputNeeded: Array.isArray(rawCandidate.userInputNeeded)
          ? rawCandidate.userInputNeeded.map(String)
          : [],
      };

      // Only include candidates meeting confidence threshold
      if (candidate._llmReported.confidence >= spec.confidenceThreshold) {
        candidates.push(candidate);
      }
    }

    // Parse action proposals
    const actionProposals: ActionProposal[] = [];
    const rawProposals = parsed.actionProposals || [];

    for (const rawProposal of rawProposals) {
      if (!rawProposal.type) continue;

      const proposal: ActionProposal = {
        proposalId: rawProposal.proposalId || crypto.randomUUID(),
        type: validateActionType(rawProposal.type),
        parameters: rawProposal.parameters || {},
        confidence: clamp(Number(rawProposal.confidence) || 0.5, 0, 1),
        requiresValidation: true,
      };

      // Only include proposals for available actions
      if (spec.availableActions.includes(proposal.type)) {
        actionProposals.push(proposal);
      }
    }

    // Estimate tokens (rough approximation)
    const promptTokens = Math.ceil(raw.length / 4);
    const completionTokens = candidates.reduce(
      (sum, c) => sum + Math.ceil(c.text.length / 4),
      0,
    );

    return {
      candidates,
      actionProposals,
      meta: {
        requestId: spec.requestId,
        specHash: spec.specHash,
        modelVersion,
        generationTime,
        tokensUsed: promptTokens + completionTokens,
      },
    };
  } catch (error) {
    console.error("[LLMClient] Failed to parse response:", error);
    console.error("[LLMClient] Raw response:", String(raw).substring(0, 500));
    return emptyResponse;
  }
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function validateApplyMode(mode: unknown): CompletionCandidate["applyMode"] {
  const validModes = ["insert_at_cursor", "replace_selection", "append"];
  return validModes.includes(String(mode))
    ? (mode as CompletionCandidate["applyMode"])
    : "insert_at_cursor";
}

function validateActionType(type: unknown): ActionType {
  const validTypes: ActionType[] = [
    "insert_availability",
    "propose_meeting_times",
    "attach_document",
    "add_context_from_thread",
    "insert_signature",
  ];
  return validTypes.includes(type as ActionType)
    ? (type as ActionType)
    : "insert_signature";
}

function parseRiskFlags(flags: unknown): RiskFlag[] {
  if (!Array.isArray(flags)) return [];

  const validTypes = [
    "pii_leak",
    "unverified_claim",
    "policy_violation",
    "forbidden_content",
  ];
  const validSeverities = ["low", "medium", "high"];

  return flags
    .filter(
      (f): f is Record<string, unknown> => f !== null && typeof f === "object",
    )
    .map((f) => ({
      type: validTypes.includes(String(f.type))
        ? (f.type as RiskFlag["type"])
        : "unverified_claim",
      description: String(f.description || ""),
      severity: validSeverities.includes(String(f.severity))
        ? (f.severity as RiskFlag["severity"])
        : "low",
    }));
}

function parseAssumptions(assumptions: unknown): Assumption[] {
  if (!Array.isArray(assumptions)) return [];

  return assumptions
    .filter(
      (a): a is Record<string, unknown> => a !== null && typeof a === "object",
    )
    .map((a) => ({
      field: String(a.field || ""),
      assumption: String(a.assumption || ""),
      confidence: clamp(Number(a.confidence) || 0.5, 0, 1),
    }));
}

// =============================================================================
// LLM CLIENT CLASS
// =============================================================================

/**
 * Client for interacting with LLM APIs for completion generation.
 */
export class LLMClient {
  private config: Required<LLMClientConfig>;
  private activeRequests: Map<string, AbortController> = new Map();

  constructor(config: LLMClientConfig) {
    this.config = {
      provider: config.provider,
      apiKey: config.apiKey || "",
      baseUrl: config.baseUrl || PROVIDER_ENDPOINTS[config.provider] || "",
      model: config.model,
      timeout: config.timeout || 30000,
      maxRetries: config.maxRetries || 2,
    };
  }

  /**
   * Generate completions from a GenerationSpec.
   *
   * @param spec - The generation specification
   * @param options - Generation options
   * @returns Promise resolving to LLMResponse
   */
  async generateCompletions(
    spec: GenerationSpec,
    options: GenerationOptions = {},
  ): Promise<LLMResponse> {
    const startTime = Date.now();
    const prompt = buildPrompt(spec);

    // Create abort controller for this request
    const abortController = new AbortController();
    this.activeRequests.set(spec.requestId, abortController);

    // Link to external signal if provided
    if (options.signal) {
      options.signal.addEventListener("abort", () => abortController.abort());
    }

    try {
      const response = await this.callLLM(prompt, {
        temperature: options.temperature ?? 0.7,
        maxTokens: options.maxTokens ?? 2048,
        nCandidates: options.nCandidates ?? spec.nCandidatesRequested,
        signal: abortController.signal,
      });

      const generationTime = Date.now() - startTime;
      return parseResponse(response, spec, generationTime, this.config.model);
    } finally {
      this.activeRequests.delete(spec.requestId);
    }
  }

  /**
   * Generate completions with streaming support.
   *
   * @param spec - The generation specification
   * @param options - Generation options
   * @yields PartialResponse chunks as they arrive
   */
  async *generateCompletionsStream(
    spec: GenerationSpec,
    options: GenerationOptions = {},
  ): AsyncGenerator<PartialResponse> {
    const prompt = buildPrompt(spec);

    // Create abort controller for this request
    const abortController = new AbortController();
    this.activeRequests.set(spec.requestId, abortController);

    // Link to external signal if provided
    if (options.signal) {
      options.signal.addEventListener("abort", () => abortController.abort());
    }

    try {
      yield* this.streamLLM(prompt, {
        temperature: options.temperature ?? 0.7,
        maxTokens: options.maxTokens ?? 2048,
        signal: abortController.signal,
      });
    } finally {
      this.activeRequests.delete(spec.requestId);
    }
  }

  /**
   * Check if the LLM provider is available.
   *
   * @returns Promise resolving to availability status
   */
  async isAvailable(): Promise<boolean> {
    try {
      // For Ollama, check the tags endpoint
      if (this.config.provider === "ollama") {
        const url = this.config.baseUrl.replace(
          "/v1/chat/completions",
          "/api/tags",
        );
        const response = await fetch(url, {
          method: "GET",
          signal: AbortSignal.timeout(2000),
        });
        return response.ok;
      }

      // For other providers, just check if API key is configured
      return Boolean(this.config.apiKey);
    } catch {
      return false;
    }
  }

  /**
   * Cancel an ongoing request.
   *
   * @param requestId - The request ID to cancel
   */
  cancel(requestId: string): void {
    const controller = this.activeRequests.get(requestId);
    if (controller) {
      controller.abort();
      this.activeRequests.delete(requestId);
    }
  }

  /**
   * Make the actual LLM API call.
   */
  private async callLLM(
    prompt: string,
    options: {
      temperature: number;
      maxTokens: number;
      nCandidates: number;
      signal: AbortSignal;
    },
  ): Promise<string> {
    const { provider, apiKey, baseUrl, model, timeout, maxRetries } =
      this.config;

    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const response = await this.makeRequest(
          provider,
          apiKey,
          baseUrl,
          model,
          prompt,
          options,
          timeout,
        );

        return response;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        // Don't retry on abort
        if (options.signal.aborted) {
          throw new Error("Request cancelled");
        }

        // Don't retry on non-retryable errors
        if (!this.isRetryableError(lastError)) {
          throw lastError;
        }

        // Exponential backoff
        if (attempt < maxRetries) {
          const delay = 1000 * Math.pow(2, attempt);
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    throw lastError || new Error("LLM request failed");
  }

  /**
   * Make provider-specific API request.
   */
  private async makeRequest(
    provider: string,
    apiKey: string,
    baseUrl: string,
    model: string,
    prompt: string,
    options: {
      temperature: number;
      maxTokens: number;
      nCandidates: number;
      signal: AbortSignal;
    },
    timeout: number,
  ): Promise<string> {
    // Create timeout abort signal
    const timeoutController = new AbortController();
    const timeoutId = setTimeout(() => timeoutController.abort(), timeout);

    // Combine signals
    const combinedSignal = this.combineAbortSignals(
      options.signal,
      timeoutController.signal,
    );

    try {
      switch (provider) {
        case "openai":
          return await this.callOpenAI(
            apiKey,
            baseUrl,
            model,
            prompt,
            options,
            combinedSignal,
          );

        case "anthropic":
          return await this.callAnthropic(
            apiKey,
            baseUrl,
            model,
            prompt,
            options,
            combinedSignal,
          );

        case "ollama":
          return await this.callOllama(
            baseUrl,
            model,
            prompt,
            options,
            combinedSignal,
          );

        case "gemini":
          return await this.callGemini(
            apiKey,
            model,
            prompt,
            options,
            combinedSignal,
          );

        default:
          throw new Error(`Unsupported provider: ${provider}`);
      }
    } finally {
      clearTimeout(timeoutId);
    }
  }

  private async callOpenAI(
    apiKey: string,
    baseUrl: string,
    model: string,
    prompt: string,
    options: { temperature: number; maxTokens: number; nCandidates: number },
    signal: AbortSignal,
  ): Promise<string> {
    const response = await fetch(baseUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: prompt }],
        temperature: options.temperature,
        max_tokens: options.maxTokens,
        n: options.nCandidates,
        response_format: { type: "json_object" },
      }),
      signal,
    });

    if (!response.ok) {
      throw new Error(
        `OpenAI API error: ${response.status} ${response.statusText}`,
      );
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || "";
  }

  private async callAnthropic(
    apiKey: string,
    baseUrl: string,
    model: string,
    prompt: string,
    options: { temperature: number; maxTokens: number },
    signal: AbortSignal,
  ): Promise<string> {
    const response = await fetch(baseUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: options.maxTokens,
        messages: [{ role: "user", content: prompt }],
      }),
      signal,
    });

    if (!response.ok) {
      throw new Error(
        `Anthropic API error: ${response.status} ${response.statusText}`,
      );
    }

    const data = await response.json();
    return data.content?.[0]?.text || "";
  }

  private async callOllama(
    baseUrl: string,
    model: string,
    prompt: string,
    options: { temperature: number; maxTokens: number },
    signal: AbortSignal,
  ): Promise<string> {
    // Use the native Ollama API format
    const ollamaUrl = baseUrl.replace("/v1/chat/completions", "/api/generate");

    const response = await fetch(ollamaUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        prompt,
        stream: false,
        options: {
          temperature: options.temperature,
          num_predict: options.maxTokens,
        },
        format: "json",
      }),
      signal,
    });

    if (!response.ok) {
      throw new Error(
        `Ollama API error: ${response.status} ${response.statusText}`,
      );
    }

    const data = await response.json();
    // Handle thinking models that put response in different field
    return data.response || data.thinking || "";
  }

  private async callGemini(
    apiKey: string,
    model: string,
    prompt: string,
    options: { temperature: number; maxTokens: number },
    signal: AbortSignal,
  ): Promise<string> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: options.temperature,
          maxOutputTokens: options.maxTokens,
          responseMimeType: "application/json",
        },
      }),
      signal,
    });

    if (!response.ok) {
      throw new Error(
        `Gemini API error: ${response.status} ${response.statusText}`,
      );
    }

    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
  }

  /**
   * Stream LLM response.
   */
  private async *streamLLM(
    prompt: string,
    options: {
      temperature: number;
      maxTokens: number;
      signal: AbortSignal;
    },
  ): AsyncGenerator<PartialResponse> {
    const { provider, apiKey, baseUrl, model } = this.config;

    // Currently only OpenAI and Ollama support streaming
    if (provider !== "openai" && provider !== "ollama") {
      throw new Error(`Streaming not supported for provider: ${provider}`);
    }

    const url =
      provider === "ollama"
        ? baseUrl.replace("/v1/chat/completions", "/api/generate")
        : baseUrl;

    const body =
      provider === "ollama"
        ? JSON.stringify({
            model,
            prompt,
            stream: true,
            options: {
              temperature: options.temperature,
              num_predict: options.maxTokens,
            },
          })
        : JSON.stringify({
            model,
            messages: [{ role: "user", content: prompt }],
            temperature: options.temperature,
            max_tokens: options.maxTokens,
            stream: true,
          });

    const headers: HeadersInit = {
      "Content-Type": "application/json",
    };

    if (provider === "openai") {
      headers["Authorization"] = `Bearer ${apiKey}`;
    }

    const response = await fetch(url, {
      method: "POST",
      headers,
      body,
      signal: options.signal,
    });

    if (!response.ok || !response.body) {
      throw new Error(`Stream API error: ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.trim() || line.startsWith(":")) continue;

          const data = line.replace(/^data: /, "");
          if (data === "[DONE]") {
            yield { candidateIndex: 0, textDelta: "", isComplete: true };
            return;
          }

          try {
            const parsed = JSON.parse(data);
            const textDelta =
              provider === "ollama"
                ? parsed.response || ""
                : parsed.choices?.[0]?.delta?.content || "";

            if (textDelta) {
              yield { candidateIndex: 0, textDelta, isComplete: false };
            }

            // Check for completion
            if (provider === "ollama" && parsed.done) {
              yield { candidateIndex: 0, textDelta: "", isComplete: true };
              return;
            }
          } catch {
            // Skip malformed JSON lines
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  private isRetryableError(error: Error): boolean {
    const message = error.message.toLowerCase();
    return (
      message.includes("rate limit") ||
      message.includes("429") ||
      message.includes("network") ||
      message.includes("timeout") ||
      message.includes("500") ||
      message.includes("502") ||
      message.includes("503") ||
      message.includes("504") ||
      message.includes("overloaded")
    );
  }

  private combineAbortSignals(...signals: AbortSignal[]): AbortSignal {
    const controller = new AbortController();

    for (const signal of signals) {
      if (signal.aborted) {
        controller.abort();
        return controller.signal;
      }
      signal.addEventListener("abort", () => controller.abort());
    }

    return controller.signal;
  }
}

// =============================================================================
// SINGLETON INSTANCE
// =============================================================================

/**
 * Get the default LLMClientConfig from environment variables.
 */
function getDefaultConfig(): LLMClientConfig {
  // Determine provider
  const envProvider = process.env.AI_PROVIDER as
    | LLMClientConfig["provider"]
    | undefined;
  const hasOllamaUrl = Boolean(process.env.OLLAMA_BASE_URL);
  const hasOpenAI = Boolean(process.env.OPENAI_API_KEY);
  const hasAnthropic = Boolean(process.env.ANTHROPIC_API_KEY);
  const hasGemini = Boolean(
    process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GOOGLE_AI_API_KEY,
  );

  let provider: LLMClientConfig["provider"] = "ollama";
  let apiKey: string | undefined;
  let model: string;
  let baseUrl: string | undefined;

  if (envProvider) {
    provider = envProvider;
  } else if (hasOllamaUrl) {
    provider = "ollama";
  } else if (hasGemini) {
    provider = "gemini";
  } else if (hasOpenAI) {
    provider = "openai";
  } else if (hasAnthropic) {
    provider = "anthropic";
  }

  switch (provider) {
    case "openai":
      apiKey = process.env.OPENAI_API_KEY;
      model = process.env.OPENAI_MODEL || "gpt-4o-mini";
      break;
    case "anthropic":
      apiKey = process.env.ANTHROPIC_API_KEY;
      model = process.env.ANTHROPIC_MODEL || "claude-3-5-sonnet-20241022";
      break;
    case "ollama":
      baseUrl =
        process.env.OLLAMA_BASE_URL ||
        "http://localhost:11434/v1/chat/completions";
      model = process.env.OLLAMA_MODEL || "qwen2.5:7b";
      break;
    case "gemini":
      apiKey =
        process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
        process.env.GOOGLE_AI_API_KEY;
      model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
      break;
  }

  return {
    provider,
    apiKey,
    baseUrl,
    model: model!,
    timeout: Number(process.env.LLM_TIMEOUT) || 30000,
    maxRetries: Number(process.env.LLM_MAX_RETRIES) || 2,
  };
}

/**
 * Singleton LLM client instance with default configuration.
 */
export const llmClient = new LLMClient(getDefaultConfig());

/**
 * Create a new LLMClient with custom configuration.
 */
export function createLLMClient(config: LLMClientConfig): LLMClient {
  return new LLMClient(config);
}
