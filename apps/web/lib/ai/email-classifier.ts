/**
 * AI Email Classifier Service
 *
 * Classifies emails into categories for automatic organization.
 * Uses the unified AI provider abstraction for LLM inference.
 *
 * Categories:
 * - Marketing: promotional emails, newsletters, sales campaigns
 * - News: news digests, updates, announcements
 * - Pitch: sales pitches, cold outreach, business proposals
 * - Social: social media notifications, community updates
 * - null: no clear category / personal communication
 */

import { complete, type AIRequester } from "./provider";
import { throwIfConnectionFailure } from "./connection-errors";
import { getCachedEmailClassifierPrompt } from "./system-prompt-cache";
import {
  scanContent,
  validateOutput,
  type ContentScanResult,
} from "./security";

// ═══════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════

export type EmailCategory = "Marketing" | "News" | "Pitch" | "Social";

export interface EmailInput {
  subject: string;
  body: string;
  sender: string;
}

export interface ClassificationResult {
  category: EmailCategory | null;
  confidence: number;
  securityFlags?: {
    riskScore: number;
    warnings: string[];
    blocked: boolean;
  };
}

export interface BatchClassificationResult {
  results: ClassificationResult[];
  processedCount: number;
  failedCount: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// Constants
// ═══════════════════════════════════════════════════════════════════════════

const CATEGORY_DEFINITIONS: Record<EmailCategory, string> = {
  Marketing:
    'Promotional campaigns trying to SELL you something, discount offers, limited-time deals, "act now" language, product launches with purchase CTAs, sponsored content',
  News: "Newsletters, digests, curated content roundups, industry news, weekly/daily updates, changelogs, release notes - informational content NOT trying to sell",
  Pitch:
    'Cold outreach from strangers, sales pitches, partnership requests, recruitment emails, vendor solicitations, "I noticed your company..." style emails',
  Social:
    "Social media notifications (LinkedIn, Twitter, Facebook), community forum activity, friend requests, mentions, comments on your posts",
};

const MAX_BODY_LENGTH = 2000;
const MAX_BATCH_SIZE = 20;
const DEFAULT_CONFIDENCE_THRESHOLD = 0.6;

// ═══════════════════════════════════════════════════════════════════════════
// System Prompt
// ═══════════════════════════════════════════════════════════════════════════

function buildSystemPrompt(): string {
  // Use cached system prompt since this is static
  return getCachedEmailClassifierPrompt(() => {
    const categoryList = Object.entries(CATEGORY_DEFINITIONS)
      .map(([cat, desc]) => `- ${cat}: ${desc}`)
      .join("\n");

    return `You are an email classification assistant. Categorize emails ONLY if they clearly fit a category. When in doubt, return null.

Categories:
${categoryList}

RETURN NULL for these types (do NOT categorize):
- Receipts, invoices, order confirmations, payment notifications
- Verification codes, security alerts, password resets, 2FA codes
- Account notifications (storage full, subscription renewed, etc.)
- Customer support replies, ticket updates
- Calendar invites, meeting confirmations
- Personal emails, direct replies, 1-on-1 correspondence
- Transactional emails from services you actively use

Classification Rules:
1. Be STRICT - only categorize if the email clearly fits
2. Marketing = actively trying to SELL something with promotional language
3. News = informational digests/newsletters NOT selling anything
4. Pitch = cold outreach from STRANGERS trying to get your business
5. Social = notifications from SOCIAL MEDIA platforms specifically
6. If unsure between categories or if it's transactional, return null

Response: JSON {"category": "Marketing"|"News"|"Pitch"|"Social"|null, "confidence": 0.0-1.0}`;
  });
}

function buildClassificationPrompt(email: EmailInput): string {
  const truncatedBody =
    email.body.length > MAX_BODY_LENGTH
      ? email.body.substring(0, MAX_BODY_LENGTH) + "...[truncated]"
      : email.body;

  return `Classify this email:

Sender: ${email.sender}
Subject: ${email.subject}

Body:
${truncatedBody}

Respond with JSON: {"category": "Marketing" | "News" | "Pitch" | "Social" | null, "confidence": 0.0-1.0}`;
}

function buildBatchClassificationPrompt(emails: EmailInput[]): string {
  const emailDescriptions = emails
    .map((email, index) => {
      const truncatedBody =
        email.body.length > MAX_BODY_LENGTH
          ? email.body.substring(0, MAX_BODY_LENGTH) + "...[truncated]"
          : email.body;

      return `--- Email ${index + 1} ---
Sender: ${email.sender}
Subject: ${email.subject}
Body: ${truncatedBody}`;
    })
    .join("\n\n");

  return `Classify these ${emails.length} emails:

${emailDescriptions}

Respond with JSON array: [{"category": "Marketing" | "News" | "Pitch" | "Social" | null, "confidence": 0.0-1.0}, ...]
Provide exactly ${emails.length} results in order.`;
}

// ═══════════════════════════════════════════════════════════════════════════
// Classification Functions
// ═══════════════════════════════════════════════════════════════════════════

export function unclassified(): ClassificationResult {
  return { category: null, confidence: 0 };
}

/**
 * Classify a single email into a category
 *
 * @param email - Email content to classify
 * @returns Classification result with category and confidence
 */
export async function classifyEmail(
  requester: AIRequester,
  email: EmailInput,
): Promise<ClassificationResult> {
  try {
    // ═══════════════════════════════════════════════════════════════════════
    // SECURITY: Scan email content for prompt injection attacks
    // ═══════════════════════════════════════════════════════════════════════
    const scanResult = scanContent({
      subject: email.subject,
      body: email.body,
      sender: {
        email: email.sender,
        name: email.sender.split("@")[0], // Extract name portion
      },
      platform: "gmail", // Email classification is primarily for email
    });

    // If high-risk content detected, return null classification with security flag
    if (scanResult.riskScore >= 80) {
      console.warn(
        "[SECURITY] Blocked email classification - high risk content detected",
        {
          sender: email.sender,
          subject: email.subject?.substring(0, 50),
          riskScore: scanResult.riskScore,
          threats: scanResult.threats.map((t) => t.category),
        },
      );
      return {
        category: null,
        confidence: 0,
        securityFlags: {
          riskScore: scanResult.riskScore,
          warnings: scanResult.warnings,
          blocked: true,
        },
      };
    }

    // Use sanitized content if available
    const safeEmail: EmailInput = {
      subject: email.subject, // Subject usually not sanitized
      body: scanResult.sanitizedContent || email.body,
      sender: email.sender,
    };

    const systemPrompt = buildSystemPrompt();
    const classificationPrompt = buildClassificationPrompt(safeEmail);
    const fullPrompt = `${systemPrompt}\n\n${classificationPrompt}`;

    const responseText = await complete(requester, fullPrompt, {
      temperature: 0.3,
      maxTokens: 256,
      jsonMode: true,
    });

    // ═══════════════════════════════════════════════════════════════════════
    // SECURITY: Validate AI output
    // ═══════════════════════════════════════════════════════════════════════
    const outputValidation = validateOutput(responseText, email.body);

    if (!outputValidation.isValid && !outputValidation.sanitizedOutput) {
      console.warn("[SECURITY] Email classifier output validation failed", {
        violations: outputValidation.violations.map((v) => v.type),
      });
      return {
        category: null,
        confidence: 0,
        securityFlags: {
          riskScore: scanResult.riskScore,
          warnings: ["AI output failed security validation"],
          blocked: true,
        },
      };
    }

    const safeResponseText = outputValidation.sanitizedOutput || responseText;
    const result = parseClassificationResponse(safeResponseText);

    // Add security flags if medium-risk content was detected
    if (scanResult.riskScore >= 40) {
      result.securityFlags = {
        riskScore: scanResult.riskScore,
        warnings: scanResult.warnings,
        blocked: false,
      };
    }

    return result;
  } catch (error) {
    throwIfConnectionFailure(error);
    console.error("Error classifying email:", error);
    return unclassified();
  }
}

/**
 * Classify multiple emails in a batch for efficiency
 *
 * For best performance, batches are processed in chunks of MAX_BATCH_SIZE.
 * This reduces API calls while maintaining accuracy.
 *
 * @param emails - Array of emails to classify
 * @returns Batch classification results
 */
export async function classifyEmailBatch(
  requester: AIRequester,
  emails: EmailInput[],
): Promise<BatchClassificationResult> {
  if (emails.length === 0) {
    return { results: [], processedCount: 0, failedCount: 0 };
  }

  const allResults: ClassificationResult[] = [];
  let failedCount = 0;

  // Process in chunks
  for (let i = 0; i < emails.length; i += MAX_BATCH_SIZE) {
    const chunk = emails.slice(i, i + MAX_BATCH_SIZE);
    const chunkResults = await processChunk(requester, chunk);

    for (let j = 0; j < chunk.length; j++) {
      if (chunkResults[j]) {
        allResults.push(chunkResults[j]);
      } else {
        allResults.push({ category: null, confidence: 0 });
        failedCount++;
      }
    }
  }

  return {
    results: allResults,
    processedCount: emails.length - failedCount,
    failedCount,
  };
}

/**
 * Process a chunk of emails in a single API call
 */
async function processChunk(
  requester: AIRequester,
  emails: EmailInput[],
): Promise<ClassificationResult[]> {
  try {
    // ═══════════════════════════════════════════════════════════════════════
    // SECURITY: Scan each email for prompt injection attacks
    // ═══════════════════════════════════════════════════════════════════════
    const scanResults: ContentScanResult[] = [];
    const safeEmails: EmailInput[] = [];
    const blockedIndices: Set<number> = new Set();

    for (let i = 0; i < emails.length; i++) {
      const email = emails[i];
      const scanResult = scanContent({
        subject: email.subject,
        body: email.body,
        sender: {
          email: email.sender,
          name: email.sender.split("@")[0],
        },
        platform: "gmail",
      });
      scanResults.push(scanResult);

      if (scanResult.riskScore >= 80) {
        // Mark as blocked, use placeholder
        blockedIndices.add(i);
        console.warn("[SECURITY] Blocked email in batch - high risk", {
          index: i,
          sender: email.sender,
          riskScore: scanResult.riskScore,
        });
      }

      // Use sanitized content if available
      safeEmails.push({
        subject: email.subject,
        body: scanResult.sanitizedContent || email.body,
        sender: email.sender,
      });
    }

    // If all emails are blocked, return blocked results
    if (blockedIndices.size === emails.length) {
      return emails.map((_, i) => ({
        category: null,
        confidence: 0,
        securityFlags: {
          riskScore: scanResults[i].riskScore,
          warnings: scanResults[i].warnings,
          blocked: true,
        },
      }));
    }

    // Filter out blocked emails for batch processing
    const emailsToProcess = safeEmails.filter((_, i) => !blockedIndices.has(i));

    const systemPrompt = buildSystemPrompt();
    const batchPrompt = buildBatchClassificationPrompt(emailsToProcess);
    const fullPrompt = `${systemPrompt}\n\n${batchPrompt}`;

    const responseText = await complete(requester, fullPrompt, {
      temperature: 0.3,
      maxTokens: 1024,
      jsonMode: true,
    });

    // ═══════════════════════════════════════════════════════════════════════
    // SECURITY: Validate AI output
    // ═══════════════════════════════════════════════════════════════════════
    const outputValidation = validateOutput(responseText);
    const safeResponseText = outputValidation.sanitizedOutput || responseText;

    const processedResults = parseBatchClassificationResponse(
      safeResponseText,
      emailsToProcess.length,
    );

    // Reconstruct full results array, inserting blocked results
    const fullResults: ClassificationResult[] = [];
    let processedIndex = 0;

    for (let i = 0; i < emails.length; i++) {
      if (blockedIndices.has(i)) {
        fullResults.push({
          category: null,
          confidence: 0,
          securityFlags: {
            riskScore: scanResults[i].riskScore,
            warnings: scanResults[i].warnings,
            blocked: true,
          },
        });
      } else {
        const result = processedResults[processedIndex++];
        // Add security flags for medium-risk content
        if (scanResults[i].riskScore >= 40) {
          result.securityFlags = {
            riskScore: scanResults[i].riskScore,
            warnings: scanResults[i].warnings,
            blocked: false,
          };
        }
        fullResults.push(result);
      }
    }

    return fullResults;
  } catch (error) {
    throwIfConnectionFailure(error);
    console.error("Error processing email batch:", error);
    // Fall back to individual classification
    return await fallbackToIndividualClassification(requester, emails);
  }
}

/**
 * Fall back to classifying emails individually if batch fails
 */
async function fallbackToIndividualClassification(
  requester: AIRequester,
  emails: EmailInput[],
): Promise<ClassificationResult[]> {
  const results: ClassificationResult[] = [];

  for (const email of emails) {
    try {
      const result = await classifyEmail(requester, email);
      results.push(result);
    } catch (error) {
      throwIfConnectionFailure(error);
      results.push({ category: null, confidence: 0 });
    }
  }

  return results;
}

// ═══════════════════════════════════════════════════════════════════════════
// Response Parsing
// ═══════════════════════════════════════════════════════════════════════════

function parseClassificationResponse(
  responseText: string,
): ClassificationResult {
  try {
    const parsed = JSON.parse(responseText);
    return normalizeResult(parsed);
  } catch {
    // Try to extract from malformed JSON
    return extractFallbackResult(responseText);
  }
}

function parseBatchClassificationResponse(
  responseText: string,
  expectedCount: number,
): ClassificationResult[] {
  try {
    const parsed = JSON.parse(responseText);
    const results = Array.isArray(parsed) ? parsed : parsed.results || [parsed];

    // Normalize and pad/trim to expected count
    const normalized = results.map(normalizeResult);

    while (normalized.length < expectedCount) {
      normalized.push({ category: null, confidence: 0 });
    }

    return normalized.slice(0, expectedCount);
  } catch {
    // Return empty results for all
    return Array(expectedCount).fill({ category: null, confidence: 0 });
  }
}

function normalizeResult(raw: unknown): ClassificationResult {
  if (!raw || typeof raw !== "object") {
    return { category: null, confidence: 0 };
  }

  const obj = raw as Record<string, unknown>;

  // Validate category
  const validCategories: EmailCategory[] = [
    "Marketing",
    "News",
    "Pitch",
    "Social",
  ];
  let category: EmailCategory | null = null;

  if (
    typeof obj.category === "string" &&
    validCategories.includes(obj.category as EmailCategory)
  ) {
    category = obj.category as EmailCategory;
  }

  // Validate confidence
  let confidence = 0;
  if (
    typeof obj.confidence === "number" &&
    obj.confidence >= 0 &&
    obj.confidence <= 1
  ) {
    confidence = obj.confidence;
  }

  return { category, confidence };
}

function extractFallbackResult(responseText: string): ClassificationResult {
  if (!responseText) {
    return { category: null, confidence: 0 };
  }

  try {
    // Try to find category in the response
    const categoryMatch = responseText.match(
      /"category"\s*:\s*"?(Marketing|News|Pitch|Social|null)"?/i,
    );
    const confidenceMatch = responseText.match(/"confidence"\s*:\s*([\d.]+)/);

    let category: EmailCategory | null = null;
    if (
      categoryMatch &&
      categoryMatch[1] &&
      categoryMatch[1].toLowerCase() !== "null"
    ) {
      const matched = categoryMatch[1];
      // Normalize case
      category = (matched.charAt(0).toUpperCase() +
        matched.slice(1).toLowerCase()) as EmailCategory;
    }

    let confidence = 0.5;
    if (confidenceMatch && confidenceMatch[1]) {
      confidence = Math.min(1, Math.max(0, parseFloat(confidenceMatch[1])));
    }

    return { category, confidence };
  } catch {
    return { category: null, confidence: 0 };
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// Utility Functions
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Check if classification result meets confidence threshold
 */
export function isConfidentClassification(
  result: ClassificationResult,
  threshold: number = DEFAULT_CONFIDENCE_THRESHOLD,
): boolean {
  return result.category !== null && result.confidence >= threshold;
}

/**
 * Get category display name with emoji
 */
export function getCategoryDisplay(category: EmailCategory | null): {
  name: string;
  emoji: string;
  color: string;
} {
  const displays: Record<
    EmailCategory,
    { name: string; emoji: string; color: string }
  > = {
    Marketing: { name: "Marketing", emoji: "📢", color: "#f59e0b" },
    News: { name: "News", emoji: "📰", color: "#3b82f6" },
    Pitch: { name: "Pitch", emoji: "💼", color: "#8b5cf6" },
    Social: { name: "Social", emoji: "👥", color: "#10b981" },
  };

  if (category && displays[category]) {
    return displays[category];
  }

  return { name: "Uncategorized", emoji: "📧", color: "#6b7280" };
}

/**
 * Get all available categories with their definitions
 */
export function getCategories(): Array<{
  category: EmailCategory;
  definition: string;
  display: { name: string; emoji: string; color: string };
}> {
  return (Object.keys(CATEGORY_DEFINITIONS) as EmailCategory[]).map(
    (category) => ({
      category,
      definition: CATEGORY_DEFINITIONS[category],
      display: getCategoryDisplay(category),
    }),
  );
}
