import { complete, type AIRequester } from "./provider";
import { throwIfConnectionFailure } from "./connection-errors";
import { scanContent, validateOutput } from "./security";
import type { EmailInput } from "./email-classifier";

export interface CustomLabel {
  name: string;
  prompt: string;
  color: string;
}

export interface CustomLabelMatch {
  name: string;
  confidence: number;
}

const MAX_BODY_LENGTH = 2000;
const CONFIDENCE_THRESHOLD = 0.6;

/**
 * Build the system prompt for custom label classification.
 */
export function buildCustomLabelPrompt(labels: CustomLabel[]): string {
  const labelList = labels.map((l) => `- ${l.name}: ${l.prompt}`).join("\n");

  return `You are an email classification assistant. Classify emails against these custom categories.

Custom Categories:
${labelList}

Rules:
1. An email can match MULTIPLE categories
2. Only match if the email CLEARLY fits the category description
3. Confidence should reflect how well it fits (0.0 = no match, 1.0 = perfect match)

Response: JSON {"labels": [{"name": "CategoryName", "confidence": 0.0-1.0}, ...]}
Return empty labels array if no categories match.`;
}

export function noCustomLabelMatches(): CustomLabelMatch[] {
  return [];
}

/**
 * Classify an email against user-defined custom labels.
 * Returns labels that match above the confidence threshold.
 */
export async function classifyWithCustomLabels(
  requester: AIRequester,
  email: EmailInput,
  customLabels: CustomLabel[],
  threshold: number = CONFIDENCE_THRESHOLD,
): Promise<CustomLabelMatch[]> {
  if (customLabels.length === 0) {
    return [];
  }

  try {
    const scanResult = scanContent({
      subject: email.subject,
      body: email.body,
      sender: {
        email: email.sender,
        name: email.sender.split("@")[0],
      },
      platform: "gmail",
    });

    if (scanResult.riskScore >= 80) {
      return [];
    }

    const safeEmail: EmailInput = {
      subject: email.subject,
      body: scanResult.sanitizedContent || email.body,
      sender: email.sender,
    };

    const truncatedBody =
      safeEmail.body.length > MAX_BODY_LENGTH
        ? safeEmail.body.substring(0, MAX_BODY_LENGTH) + "...[truncated]"
        : safeEmail.body;

    const systemPrompt = buildCustomLabelPrompt(customLabels);
    const userPrompt = `Classify this email:

Sender: ${safeEmail.sender}
Subject: ${safeEmail.subject}

Body:
${truncatedBody}

Respond with JSON: {"labels": [{"name": "CategoryName", "confidence": 0.0-1.0}, ...]}`;

    const responseText = await complete(
      requester,
      `${systemPrompt}\n\n${userPrompt}`,
      {
        temperature: 0.3,
        maxTokens: 256,
        jsonMode: true,
      },
    );

    const outputValidation = validateOutput(responseText, email.body);
    const safeResponse = outputValidation.sanitizedOutput || responseText;

    return parseCustomLabelResponse(safeResponse, customLabels, threshold);
  } catch (error) {
    throwIfConnectionFailure(error);
    console.error("[CustomClassifier] Error:", error);
    return [];
  }
}

function parseCustomLabelResponse(
  responseText: string,
  validLabels: CustomLabel[],
  threshold: number,
): CustomLabelMatch[] {
  try {
    const parsed = JSON.parse(responseText);
    const labels = Array.isArray(parsed.labels) ? parsed.labels : [];
    const validNames = new Set(validLabels.map((l) => l.name));

    return labels
      .filter(
        (l: { name?: string; confidence?: number }) =>
          typeof l.name === "string" &&
          validNames.has(l.name) &&
          typeof l.confidence === "number" &&
          l.confidence >= threshold,
      )
      .map((l: { name: string; confidence: number }) => ({
        name: l.name,
        confidence: l.confidence,
      }));
  } catch {
    return [];
  }
}
