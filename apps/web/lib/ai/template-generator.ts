import { complete, type AIRequester } from "./provider";
import { scanContent, validateOutput } from "./security";
import { extractAllVariables } from "@/lib/email/templates.shared";

export interface GenerateTemplateInput {
  description: string;
  type: "email" | "snippet";
  tone?: "professional" | "friendly" | "casual" | "formal";
  category?: string;
  refinementFeedback?: string;
  previousTemplate?: {
    name?: string;
    subject?: string;
    body?: string;
    content?: string;
  };
}

export interface GeneratedTemplate {
  name: string;
  subject?: string;
  body?: string;
  content?: string;
  variables: string[];
  category: string;
  shortcut?: string;
}

export interface SuggestVariablesInput {
  variables: string[];
  conversationContext: string[];
  contactInfo?: { name?: string; email?: string; company?: string };
}

export interface VariableSuggestion {
  variable: string;
  value: string;
  confidence: number;
}

export async function generateTemplate(
  requester: AIRequester,
  input: GenerateTemplateInput,
): Promise<GeneratedTemplate> {
  const scanResult = scanContent({
    body: input.description,
    sender: { name: "user" },
    platform: "unknown",
  });

  if (scanResult.riskScore >= 80) {
    throw new Error("Content flagged for security review");
  }

  const toneGuide = input.tone
    ? `Tone: ${input.tone}. `
    : "Tone: professional. ";

  const categoryHint = input.category
    ? `Category: ${input.category}. `
    : "";

  let prompt: string;

  if (input.type === "email") {
    prompt = buildEmailPrompt(input, toneGuide, categoryHint);
  } else {
    prompt = buildSnippetPrompt(input, toneGuide, categoryHint);
  }

  if (input.refinementFeedback && input.previousTemplate) {
    prompt += `\n\nPrevious template:\n${JSON.stringify(input.previousTemplate, null, 2)}\n\nUser feedback: ${input.refinementFeedback}\nRevise the template based on the feedback.`;
  }

  const responseText = await complete(requester, prompt, {
    jsonMode: true,
    temperature: 0.7,
    maxTokens: 2048,
  });

  const outputValidation = validateOutput(responseText, input.description);
  if (!outputValidation.isValid) {
    throw new Error("AI response failed security validation");
  }

  const parsed = JSON.parse(responseText);

  if (input.type === "email") {
    const variables = extractAllVariables(
      parsed.subject || "",
      parsed.body || "",
    );
    return {
      name: parsed.name || "Untitled Template",
      subject: parsed.subject || "",
      body: parsed.body || "",
      variables,
      category: parsed.category || input.category || "custom",
    };
  }

  const contentVars = extractAllVariables("", parsed.content || "");
  return {
    name: parsed.name || "Untitled Template",
    content: parsed.content || "",
    variables: contentVars,
    category: parsed.category || input.category || "custom",
    shortcut: parsed.shortcut,
  };
}

export async function suggestVariableValues(
  requester: AIRequester,
  input: SuggestVariablesInput,
): Promise<VariableSuggestion[]> {
  if (input.variables.length === 0) return [];

  const contextSnippet = input.conversationContext.slice(-10).join("\n");

  const scanResult = scanContent({
    body: contextSnippet,
    sender: { name: "user" },
    platform: "unknown",
  });

  if (scanResult.riskScore >= 80) {
    throw new Error("Content flagged for security review");
  }

  const contactSection = input.contactInfo
    ? `\nContact info:\n- Name: ${input.contactInfo.name || "unknown"}\n- Email: ${input.contactInfo.email || "unknown"}\n- Company: ${input.contactInfo.company || "unknown"}`
    : "";

  const prompt = `You are a smart assistant helping fill in email template variables based on context.

Given the following template variables and conversation context, suggest appropriate values for each variable.

Variables to fill: ${input.variables.join(", ")}
${contactSection}

Recent conversation:
${contextSnippet}

Respond with JSON:
{
  "suggestions": [
    { "variable": "variableName", "value": "suggested value", "confidence": 0.85 }
  ]
}

Rules:
- Only suggest values you can confidently infer from the context
- Set confidence between 0 and 1 (higher = more certain)
- If you can't determine a value, set confidence below 0.3
- Keep values concise and natural
- For names, use proper capitalization`;

  const responseText = await complete(requester, prompt, {
    jsonMode: true,
    temperature: 0.3,
    maxTokens: 1024,
  });

  const outputValidation = validateOutput(responseText, contextSnippet);
  if (!outputValidation.isValid) {
    return [];
  }

  const parsed = JSON.parse(responseText);
  if (!Array.isArray(parsed.suggestions)) return [];

  return parsed.suggestions
    .filter(
      (s: { variable: string; value: string; confidence: number }) =>
        input.variables.includes(s.variable) &&
        typeof s.value === "string" &&
        s.value.trim() !== "",
    )
    .map((s: { variable: string; value: string; confidence: number }) => ({
      variable: s.variable,
      value: s.value,
      confidence: Math.min(1, Math.max(0, s.confidence || 0)),
    }));
}

function buildEmailPrompt(
  input: GenerateTemplateInput,
  toneGuide: string,
  categoryHint: string,
): string {
  return `You are a professional email template creator. Generate an email template based on the user's description.

Use {variableName} syntax (single curly braces) for dynamic values that should be filled in later. Common variables: firstName, lastName, company, date, topic, myName, etc.

${toneGuide}${categoryHint}

User description: ${input.description}

Respond with JSON:
{
  "name": "Template Name",
  "subject": "Email subject with {variables}",
  "body": "Full email body with {variables}",
  "category": "one of: sales, support, follow-up, introduction, scheduling, custom"
}

Rules:
- Create a professional, ready-to-use template
- Use {variableName} for anything that should be customized per use
- Keep variable names camelCase and descriptive
- Include a greeting and sign-off appropriate to the tone
- The body should be complete and polished, not a skeleton`;
}

function buildSnippetPrompt(
  input: GenerateTemplateInput,
  toneGuide: string,
  categoryHint: string,
): string {
  return `You are a messaging template creator. Generate a message template (snippet) based on the user's description. This is for chat/messaging, not email — no subject line needed.

Use {{variableName}} syntax (double curly braces) for dynamic values. Common variables: name, topic, company, date, etc.

${toneGuide}${categoryHint}

User description: ${input.description}

Respond with JSON:
{
  "name": "Template Name",
  "content": "Message content with {{variables}}",
  "category": "one of: sales, support, follow-up, introduction, scheduling, custom",
  "shortcut": "short-kebab-name"
}

Rules:
- Create a ready-to-use message template
- Use {{variableName}} for anything that should be customized
- Keep variable names camelCase and descriptive
- Keep it conversational and appropriate for chat/messaging
- The shortcut should be short, lowercase, with hyphens (e.g., "follow-up", "intro")`;
}
