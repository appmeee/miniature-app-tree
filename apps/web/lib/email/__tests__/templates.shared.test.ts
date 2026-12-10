import { describe, it, expect, vi } from "vitest";
import {
  extractVariables,
  extractAllVariables,
  applyVariables,
  applyTemplate,
  getMissingVariables,
  createTemplateSchema,
  updateTemplateSchema,
  listTemplatesSchema,
  createLocalizedTemplateSchema,
  DEFAULT_TEMPLATES,
  TEMPLATE_VALIDATION_I18N_KEYS,
  TEMPLATE_VALIDATION_DEFAULTS,
  type EmailTemplate,
  type VariableValues,
  type TemplateCategory,
  type TranslatorFn,
} from "../templates.shared";

// =============================================================================
// VARIABLE EXTRACTION TESTS
// =============================================================================

describe("extractVariables", () => {
  describe("basic extraction", () => {
    it("extracts single variable from content", () => {
      const result = extractVariables("Hello {firstName}!");
      expect(result).toEqual(["firstName"]);
    });

    it("extracts multiple variables from content", () => {
      const result = extractVariables("Hi {firstName}, welcome to {company}!");
      expect(result).toEqual(["company", "firstName"]); // sorted alphabetically
    });

    it("returns unique variables only (no duplicates)", () => {
      const result = extractVariables(
        "{firstName} and {firstName} and {lastName}",
      );
      expect(result).toEqual(["firstName", "lastName"]);
    });

    it("returns sorted variables alphabetically", () => {
      const result = extractVariables("{zebra} {apple} {mango}");
      expect(result).toEqual(["apple", "mango", "zebra"]);
    });
  });

  describe("variable naming patterns", () => {
    it("extracts variables starting with lowercase letter", () => {
      const result = extractVariables("{firstName}");
      expect(result).toEqual(["firstName"]);
    });

    it("extracts variables starting with uppercase letter", () => {
      const result = extractVariables("{FirstName}");
      expect(result).toEqual(["FirstName"]);
    });

    it("extracts variables with underscores", () => {
      const result = extractVariables("{first_name} {last_name}");
      expect(result).toEqual(["first_name", "last_name"]);
    });

    it("extracts variables with numbers", () => {
      const result = extractVariables("{item1} {item2} {value123}");
      expect(result).toEqual(["item1", "item2", "value123"]);
    });

    it("extracts mixed case variables", () => {
      const result = extractVariables("{camelCase} {PascalCase} {UPPER_CASE}");
      // Sorted alphabetically (case-sensitive: uppercase letters come before lowercase)
      expect(result).toEqual(["PascalCase", "UPPER_CASE", "camelCase"]);
    });
  });

  describe("invalid variable patterns", () => {
    it("ignores variables starting with numbers", () => {
      const result = extractVariables("{1invalid} {valid}");
      expect(result).toEqual(["valid"]);
    });

    it("ignores variables starting with underscores", () => {
      const result = extractVariables("{_invalid} {valid}");
      expect(result).toEqual(["valid"]);
    });

    it("ignores empty braces", () => {
      const result = extractVariables("Hello {} world");
      expect(result).toEqual([]);
    });

    it("ignores variables with special characters", () => {
      const result = extractVariables("{first-name} {first.name} {valid}");
      expect(result).toEqual(["valid"]);
    });

    it("ignores variables with spaces", () => {
      const result = extractVariables("{first name} {valid}");
      expect(result).toEqual(["valid"]);
    });
  });

  describe("edge cases", () => {
    it("returns empty array for empty string", () => {
      const result = extractVariables("");
      expect(result).toEqual([]);
    });

    it("returns empty array for null-ish content", () => {
      // Testing runtime behavior with falsy values
      expect(extractVariables(null as unknown as string)).toEqual([]);
      expect(extractVariables(undefined as unknown as string)).toEqual([]);
    });

    it("returns empty array for content without variables", () => {
      const result = extractVariables("Hello world, no variables here!");
      expect(result).toEqual([]);
    });

    it("handles nested braces - inner brace is still matched", () => {
      // The regex matches {notVariable} inside {{notVariable}}
      const result = extractVariables("{{notVariable}} {valid}");
      expect(result).toEqual(["notVariable", "valid"]);
    });

    it("handles adjacent variables", () => {
      const result = extractVariables("{first}{second}");
      expect(result).toEqual(["first", "second"]);
    });

    it("handles variables at start and end", () => {
      const result = extractVariables("{start} middle {end}");
      expect(result).toEqual(["end", "start"]);
    });

    it("handles multiline content", () => {
      const result = extractVariables(`
        Line 1: {var1}
        Line 2: {var2}
        Line 3: {var3}
      `);
      expect(result).toEqual(["var1", "var2", "var3"]);
    });

    it("handles very long variable names", () => {
      const longName = "a".repeat(100);
      const result = extractVariables(`{${longName}}`);
      expect(result).toEqual([longName]);
    });
  });
});

describe("extractAllVariables", () => {
  it("extracts variables from both subject and body", () => {
    const result = extractAllVariables(
      "Subject: {greeting}",
      "Body: {message}",
    );
    expect(result).toEqual(["greeting", "message"]);
  });

  it("deduplicates variables across subject and body", () => {
    const result = extractAllVariables(
      "Hi {firstName}",
      "Dear {firstName}, welcome!",
    );
    expect(result).toEqual(["firstName"]);
  });

  it("combines and sorts variables from both sources", () => {
    const result = extractAllVariables("{z} {a}", "{m} {b}");
    expect(result).toEqual(["a", "b", "m", "z"]);
  });

  it("handles empty subject", () => {
    const result = extractAllVariables("", "{bodyVar}");
    expect(result).toEqual(["bodyVar"]);
  });

  it("handles empty body", () => {
    const result = extractAllVariables("{subjectVar}", "");
    expect(result).toEqual(["subjectVar"]);
  });

  it("handles both empty", () => {
    const result = extractAllVariables("", "");
    expect(result).toEqual([]);
  });
});

// =============================================================================
// VARIABLE APPLICATION TESTS
// =============================================================================

describe("applyVariables", () => {
  describe("basic substitution", () => {
    it("replaces single variable with value", () => {
      const result = applyVariables("Hello {firstName}!", {
        firstName: "John",
      });
      expect(result).toBe("Hello John!");
    });

    it("replaces multiple variables with values", () => {
      const result = applyVariables("Hi {firstName} {lastName}!", {
        firstName: "John",
        lastName: "Doe",
      });
      expect(result).toBe("Hi John Doe!");
    });

    it("replaces duplicate variables with same value", () => {
      const result = applyVariables("{name} is {name}", { name: "test" });
      expect(result).toBe("test is test");
    });
  });

  describe("missing values", () => {
    it("keeps placeholder when value is not provided", () => {
      const result = applyVariables("Hello {firstName} {lastName}!", {
        firstName: "John",
      });
      expect(result).toBe("Hello John {lastName}!");
    });

    it("keeps placeholder when value is undefined", () => {
      const result = applyVariables("Hello {name}!", {
        name: undefined,
      } as unknown as VariableValues);
      expect(result).toBe("Hello {name}!");
    });

    it("replaces with empty string when value is empty", () => {
      const result = applyVariables("Hello {name}!", { name: "" });
      expect(result).toBe("Hello !");
    });

    it("keeps all placeholders when no values provided", () => {
      const result = applyVariables("{a} {b} {c}", {});
      expect(result).toBe("{a} {b} {c}");
    });
  });

  describe("special value handling", () => {
    it("handles values with special characters", () => {
      const result = applyVariables("Email: {email}", {
        email: "test@example.com",
      });
      expect(result).toBe("Email: test@example.com");
    });

    it("handles values with braces", () => {
      const result = applyVariables("Code: {code}", { code: "{brackets}" });
      expect(result).toBe("Code: {brackets}");
    });

    it("handles values with newlines", () => {
      const result = applyVariables("Message: {msg}", {
        msg: "Line1\nLine2",
      });
      expect(result).toBe("Message: Line1\nLine2");
    });

    it("handles values with regex special characters", () => {
      const result = applyVariables("Pattern: {pattern}", {
        pattern: ".*?+$^",
      });
      expect(result).toBe("Pattern: .*?+$^");
    });

    it("handles numeric string values", () => {
      const result = applyVariables("Count: {count}", { count: "42" });
      expect(result).toBe("Count: 42");
    });
  });

  describe("edge cases", () => {
    it("returns empty string for empty content", () => {
      const result = applyVariables("", { name: "John" });
      expect(result).toBe("");
    });

    it("returns empty string for null-ish content", () => {
      // Testing runtime behavior with falsy values
      expect(applyVariables(null as unknown as string, { name: "John" })).toBe(
        "",
      );
      expect(
        applyVariables(undefined as unknown as string, { name: "John" }),
      ).toBe("");
    });

    it("returns original content when no variables present", () => {
      const result = applyVariables("No variables here", { name: "John" });
      expect(result).toBe("No variables here");
    });

    it("handles extra values not in template", () => {
      const result = applyVariables("{a}", { a: "1", b: "2", c: "3" });
      expect(result).toBe("1");
    });
  });
});

describe("applyTemplate", () => {
  it("applies variables to both subject and body", () => {
    const template = {
      subject: "Hello {name}",
      body: "Dear {name}, welcome to {company}!",
    };
    const values = { name: "John", company: "Acme" };

    const result = applyTemplate(template, values);

    expect(result).toEqual({
      subject: "Hello John",
      body: "Dear John, welcome to Acme!",
    });
  });

  it("handles missing values in both subject and body", () => {
    const template = {
      subject: "{greeting} {name}",
      body: "Body {name}",
    };
    const values = { name: "John" };

    const result = applyTemplate(template, values);

    expect(result).toEqual({
      subject: "{greeting} John",
      body: "Body John",
    });
  });

  it("handles empty subject", () => {
    const template = { subject: "", body: "Body {name}" };
    const values = { name: "John" };

    const result = applyTemplate(template, values);

    expect(result).toEqual({
      subject: "",
      body: "Body John",
    });
  });

  it("handles empty body", () => {
    const template = { subject: "Subject {name}", body: "" };
    const values = { name: "John" };

    const result = applyTemplate(template, values);

    expect(result).toEqual({
      subject: "Subject John",
      body: "",
    });
  });
});

// =============================================================================
// MISSING VARIABLES TESTS
// =============================================================================

describe("getMissingVariables", () => {
  it("returns empty array when all variables provided", () => {
    const template = { variables: ["firstName", "lastName"] };
    const values = { firstName: "John", lastName: "Doe" };

    const result = getMissingVariables(template, values);

    expect(result).toEqual([]);
  });

  it("returns missing variable names", () => {
    const template = { variables: ["firstName", "lastName", "email"] };
    const values = { firstName: "John" };

    const result = getMissingVariables(template, values);

    expect(result).toEqual(["lastName", "email"]);
  });

  it("treats empty string as missing", () => {
    const template = { variables: ["firstName", "lastName"] };
    const values = { firstName: "John", lastName: "" };

    const result = getMissingVariables(template, values);

    expect(result).toEqual(["lastName"]);
  });

  it("treats undefined as missing", () => {
    const template = { variables: ["firstName", "lastName"] };
    const values = {
      firstName: "John",
      lastName: undefined,
    } as unknown as VariableValues;

    const result = getMissingVariables(template, values);

    expect(result).toEqual(["lastName"]);
  });

  it("returns all variables when no values provided", () => {
    const template = { variables: ["a", "b", "c"] };
    const values = {};

    const result = getMissingVariables(template, values);

    expect(result).toEqual(["a", "b", "c"]);
  });

  it("returns empty array when template has no variables", () => {
    const template = { variables: [] };
    const values = { extra: "value" };

    const result = getMissingVariables(template, values);

    expect(result).toEqual([]);
  });

  it("preserves order of template variables", () => {
    const template = { variables: ["z", "a", "m"] };
    const values = {};

    const result = getMissingVariables(template, values);

    expect(result).toEqual(["z", "a", "m"]);
  });
});

// =============================================================================
// VALIDATION SCHEMA TESTS
// =============================================================================

describe("createTemplateSchema", () => {
  describe("valid inputs", () => {
    it("accepts minimal valid template", () => {
      const result = createTemplateSchema.safeParse({
        name: "Test",
        body: "Hello world",
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.name).toBe("Test");
        expect(result.data.body).toBe("Hello world");
        expect(result.data.subject).toBe("");
      }
    });

    it("accepts full template with all fields", () => {
      const result = createTemplateSchema.safeParse({
        name: "Full Template",
        subject: "Subject line",
        body: "Body content",
        category: "sales",
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.name).toBe("Full Template");
        expect(result.data.subject).toBe("Subject line");
        expect(result.data.body).toBe("Body content");
        expect(result.data.category).toBe("sales");
      }
    });

    it("accepts null category", () => {
      const result = createTemplateSchema.safeParse({
        name: "Test",
        body: "Body",
        category: null,
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.category).toBeNull();
      }
    });

    it("accepts template at max name length (100)", () => {
      const result = createTemplateSchema.safeParse({
        name: "a".repeat(100),
        body: "Body",
      });

      expect(result.success).toBe(true);
    });

    it("accepts template at max subject length (500)", () => {
      const result = createTemplateSchema.safeParse({
        name: "Test",
        subject: "a".repeat(500),
        body: "Body",
      });

      expect(result.success).toBe(true);
    });

    it("accepts template at max body length (50000)", () => {
      const result = createTemplateSchema.safeParse({
        name: "Test",
        body: "a".repeat(50000),
      });

      expect(result.success).toBe(true);
    });
  });

  describe("invalid inputs", () => {
    it("rejects empty name", () => {
      const result = createTemplateSchema.safeParse({
        name: "",
        body: "Body",
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe(
          TEMPLATE_VALIDATION_DEFAULTS.nameRequired,
        );
      }
    });

    it("rejects name exceeding 100 characters", () => {
      const result = createTemplateSchema.safeParse({
        name: "a".repeat(101),
        body: "Body",
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe(
          TEMPLATE_VALIDATION_DEFAULTS.nameTooLong,
        );
      }
    });

    it("rejects subject exceeding 500 characters", () => {
      const result = createTemplateSchema.safeParse({
        name: "Test",
        subject: "a".repeat(501),
        body: "Body",
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe(
          TEMPLATE_VALIDATION_DEFAULTS.subjectTooLong,
        );
      }
    });

    it("rejects empty body", () => {
      const result = createTemplateSchema.safeParse({
        name: "Test",
        body: "",
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe(
          TEMPLATE_VALIDATION_DEFAULTS.bodyRequired,
        );
      }
    });

    it("rejects body exceeding 50000 characters", () => {
      const result = createTemplateSchema.safeParse({
        name: "Test",
        body: "a".repeat(50001),
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe(
          TEMPLATE_VALIDATION_DEFAULTS.bodyTooLong,
        );
      }
    });

    it("rejects missing name", () => {
      const result = createTemplateSchema.safeParse({
        body: "Body",
      });

      expect(result.success).toBe(false);
    });

    it("rejects missing body", () => {
      const result = createTemplateSchema.safeParse({
        name: "Test",
      });

      expect(result.success).toBe(false);
    });

    it("rejects category exceeding 50 characters", () => {
      const result = createTemplateSchema.safeParse({
        name: "Test",
        body: "Body",
        category: "a".repeat(51),
      });

      expect(result.success).toBe(false);
    });
  });
});

describe("updateTemplateSchema", () => {
  it("accepts partial updates", () => {
    const result = updateTemplateSchema.safeParse({ name: "New Name" });
    expect(result.success).toBe(true);
  });

  it("accepts empty object", () => {
    const result = updateTemplateSchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it("accepts only body update", () => {
    const result = updateTemplateSchema.safeParse({ body: "New body" });
    expect(result.success).toBe(true);
  });

  it("accepts only subject update", () => {
    const result = updateTemplateSchema.safeParse({ subject: "New subject" });
    expect(result.success).toBe(true);
  });

  it("accepts only category update", () => {
    const result = updateTemplateSchema.safeParse({ category: "support" });
    expect(result.success).toBe(true);
  });

  it("still validates max lengths on partial updates", () => {
    const result = updateTemplateSchema.safeParse({ name: "a".repeat(101) });
    expect(result.success).toBe(false);
  });

  it("leaves subject unset when an update omits it", () => {
    expect(updateTemplateSchema.parse({ name: "New Name" })).toEqual({
      name: "New Name",
    });
  });

  it("keeps an empty update empty", () => {
    expect(updateTemplateSchema.parse({})).toEqual({});
  });
});

describe("listTemplatesSchema", () => {
  it("accepts empty object with defaults", () => {
    const result = listTemplatesSchema.safeParse({});

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.limit).toBe(50);
      expect(result.data.offset).toBe(0);
    }
  });

  it("accepts search parameter", () => {
    const result = listTemplatesSchema.safeParse({ search: "meeting" });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.search).toBe("meeting");
    }
  });

  it("accepts category filter", () => {
    const result = listTemplatesSchema.safeParse({ category: "sales" });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.category).toBe("sales");
    }
  });

  it("accepts custom limit", () => {
    const result = listTemplatesSchema.safeParse({ limit: 25 });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.limit).toBe(25);
    }
  });

  it("accepts custom offset", () => {
    const result = listTemplatesSchema.safeParse({ offset: 100 });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.offset).toBe(100);
    }
  });

  it("rejects limit below 1", () => {
    const result = listTemplatesSchema.safeParse({ limit: 0 });
    expect(result.success).toBe(false);
  });

  it("rejects limit above 100", () => {
    const result = listTemplatesSchema.safeParse({ limit: 101 });
    expect(result.success).toBe(false);
  });

  it("rejects negative offset", () => {
    const result = listTemplatesSchema.safeParse({ offset: -1 });
    expect(result.success).toBe(false);
  });

  it("accepts max limit of 100", () => {
    const result = listTemplatesSchema.safeParse({ limit: 100 });
    expect(result.success).toBe(true);
  });

  it("accepts min limit of 1", () => {
    const result = listTemplatesSchema.safeParse({ limit: 1 });
    expect(result.success).toBe(true);
  });
});

describe("createLocalizedTemplateSchema", () => {
  const mockTranslator: TranslatorFn = vi.fn((key: string) => {
    const translations: Record<string, string> = {
      [TEMPLATE_VALIDATION_I18N_KEYS.nameRequired]: "Le nom est requis",
      [TEMPLATE_VALIDATION_I18N_KEYS.nameTooLong]: "Le nom est trop long",
      [TEMPLATE_VALIDATION_I18N_KEYS.subjectTooLong]: "Le sujet est trop long",
      [TEMPLATE_VALIDATION_I18N_KEYS.bodyRequired]: "Le corps est requis",
      [TEMPLATE_VALIDATION_I18N_KEYS.bodyTooLong]: "Le corps est trop long",
    };
    return translations[key] || key;
  });

  it("creates schema with translated error messages", () => {
    const schema = createLocalizedTemplateSchema(mockTranslator);
    const result = schema.safeParse({ name: "", body: "" });

    expect(result.success).toBe(false);
    if (!result.success) {
      const nameError = result.error.issues.find((i) => i.path[0] === "name");
      expect(nameError?.message).toBe("Le nom est requis");
    }
  });

  it("calls translator function with correct keys", () => {
    createLocalizedTemplateSchema(mockTranslator);

    expect(mockTranslator).toHaveBeenCalledWith(
      TEMPLATE_VALIDATION_I18N_KEYS.nameRequired,
    );
    expect(mockTranslator).toHaveBeenCalledWith(
      TEMPLATE_VALIDATION_I18N_KEYS.nameTooLong,
    );
    expect(mockTranslator).toHaveBeenCalledWith(
      TEMPLATE_VALIDATION_I18N_KEYS.subjectTooLong,
    );
    expect(mockTranslator).toHaveBeenCalledWith(
      TEMPLATE_VALIDATION_I18N_KEYS.bodyRequired,
    );
    expect(mockTranslator).toHaveBeenCalledWith(
      TEMPLATE_VALIDATION_I18N_KEYS.bodyTooLong,
    );
  });

  it("validates same constraints as default schema", () => {
    const schema = createLocalizedTemplateSchema(mockTranslator);

    // Valid
    expect(schema.safeParse({ name: "Test", body: "Body" }).success).toBe(true);

    // Invalid name too long
    expect(
      schema.safeParse({ name: "a".repeat(101), body: "Body" }).success,
    ).toBe(false);

    // Invalid body too long
    expect(
      schema.safeParse({ name: "Test", body: "a".repeat(50001) }).success,
    ).toBe(false);
  });
});

// =============================================================================
// I18N CONSTANTS TESTS
// =============================================================================

describe("TEMPLATE_VALIDATION_I18N_KEYS", () => {
  it("has all required keys", () => {
    expect(TEMPLATE_VALIDATION_I18N_KEYS.nameRequired).toBeDefined();
    expect(TEMPLATE_VALIDATION_I18N_KEYS.nameTooLong).toBeDefined();
    expect(TEMPLATE_VALIDATION_I18N_KEYS.subjectTooLong).toBeDefined();
    expect(TEMPLATE_VALIDATION_I18N_KEYS.bodyRequired).toBeDefined();
    expect(TEMPLATE_VALIDATION_I18N_KEYS.bodyTooLong).toBeDefined();
  });

  it("keys follow i18n naming convention", () => {
    Object.values(TEMPLATE_VALIDATION_I18N_KEYS).forEach((key) => {
      expect(key).toMatch(/^templates\.validation\./);
    });
  });
});

describe("TEMPLATE_VALIDATION_DEFAULTS", () => {
  it("has matching keys with i18n keys", () => {
    const i18nKeys = Object.keys(TEMPLATE_VALIDATION_I18N_KEYS);
    const defaultKeys = Object.keys(TEMPLATE_VALIDATION_DEFAULTS);

    expect(i18nKeys.sort()).toEqual(defaultKeys.sort());
  });

  it("all default messages are non-empty strings", () => {
    Object.values(TEMPLATE_VALIDATION_DEFAULTS).forEach((message) => {
      expect(typeof message).toBe("string");
      expect(message.length).toBeGreaterThan(0);
    });
  });
});

// =============================================================================
// DEFAULT TEMPLATES TESTS
// =============================================================================

describe("DEFAULT_TEMPLATES", () => {
  it("has expected number of templates", () => {
    expect(DEFAULT_TEMPLATES.length).toBe(15);
  });

  it("all templates have required fields", () => {
    DEFAULT_TEMPLATES.forEach((template) => {
      expect(template.name).toBeDefined();
      expect(template.name.length).toBeGreaterThan(0);
      expect(template.subject).toBeDefined();
      expect(template.body).toBeDefined();
      expect(template.body.length).toBeGreaterThan(0);
      expect(Array.isArray(template.variables)).toBe(true);
      expect(template.category).toBeDefined();
    });
  });

  it("all templates pass validation schema", () => {
    DEFAULT_TEMPLATES.forEach((template) => {
      const result = createTemplateSchema.safeParse(template);
      expect(result.success).toBe(true);
    });
  });

  it("extracted variables match declared variables", () => {
    DEFAULT_TEMPLATES.forEach((template) => {
      const extractedVars = extractAllVariables(
        template.subject,
        template.body,
      );
      const declaredVars = [...template.variables].sort();

      expect(extractedVars).toEqual(declaredVars);
    });
  });

  it("Meeting Follow-up template has correct structure", () => {
    const template = DEFAULT_TEMPLATES.find(
      (t) => t.name === "Meeting Follow-up",
    );

    expect(template).toBeDefined();
    expect(template?.category).toBe("follow-up");
    expect(template?.variables).toContain("firstName");
    expect(template?.variables).toContain("today");
    expect(template?.variables).toContain("topic");
  });

  it("Introduction template has correct structure", () => {
    const template = DEFAULT_TEMPLATES.find((t) => t.name === "Introduction");

    expect(template).toBeDefined();
    expect(template?.category).toBe("introduction");
    expect(template?.variables).toContain("firstName");
    expect(template?.variables).toContain("myName");
    expect(template?.variables).toContain("company");
  });

  it("Meeting Request template has correct structure", () => {
    const template = DEFAULT_TEMPLATES.find(
      (t) => t.name === "Meeting Request",
    );

    expect(template).toBeDefined();
    expect(template?.category).toBe("scheduling");
    expect(template?.variables).toContain("firstName");
    expect(template?.variables).toContain("topic");
    expect(template?.variables).toContain("duration");
  });

  it("Thank You template has correct structure", () => {
    const template = DEFAULT_TEMPLATES.find((t) => t.name === "Thank You");

    expect(template).toBeDefined();
    expect(template?.category).toBe("follow-up");
    expect(template?.variables).toContain("firstName");
    expect(template?.variables).toContain("reason");
  });

  it("all template categories are valid", () => {
    const validCategories: TemplateCategory[] = [
      "sales",
      "support",
      "follow-up",
      "introduction",
      "scheduling",
      "custom",
    ];

    DEFAULT_TEMPLATES.forEach((template) => {
      if (template.category) {
        expect(validCategories).toContain(template.category);
      }
    });
  });
});

// =============================================================================
// TYPE EXPORTS TESTS
// =============================================================================

describe("Type exports", () => {
  it("EmailTemplate type has correct shape", () => {
    const template: EmailTemplate = {
      id: "123",
      userId: "user-1",
      name: "Test",
      subject: "Subject",
      body: "Body",
      variables: ["var1"],
      category: "sales",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    expect(template.id).toBe("123");
    expect(template.userId).toBe("user-1");
  });

  it("VariableValues type accepts string record", () => {
    const values: VariableValues = {
      key1: "value1",
      key2: "value2",
    };

    expect(values.key1).toBe("value1");
  });

  it("TemplateCategory type accepts valid categories", () => {
    const categories: TemplateCategory[] = [
      "sales",
      "support",
      "follow-up",
      "introduction",
      "scheduling",
      "custom",
    ];

    expect(categories.length).toBe(6);
  });
});

// =============================================================================
// INTEGRATION TESTS
// =============================================================================

describe("Integration: Full template workflow", () => {
  it("creates and applies template correctly", () => {
    // 1. Create template data
    const templateData = {
      name: "Welcome Email",
      subject: "Welcome to {company}, {firstName}!",
      body: `Hi {firstName},

Welcome to {company}! We're excited to have you on board.

Your account ({email}) has been set up successfully.

Best regards,
The {company} Team`,
      category: "introduction",
    };

    // 2. Validate with schema
    const validationResult = createTemplateSchema.safeParse(templateData);
    expect(validationResult.success).toBe(true);

    // 3. Extract variables
    const variables = extractAllVariables(
      templateData.subject,
      templateData.body,
    );
    expect(variables).toEqual(["company", "email", "firstName"]);

    // 4. Create full template object
    const template: EmailTemplate = {
      id: "tmpl-123",
      userId: "user-456",
      ...templateData,
      variables,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // 5. Check for missing variables
    const partialValues = { firstName: "John" };
    const missing = getMissingVariables(template, partialValues);
    expect(missing).toEqual(["company", "email"]);

    // 6. Apply with all values
    const fullValues = {
      firstName: "John",
      company: "Acme Inc",
      email: "john@example.com",
    };
    const applied = applyTemplate(template, fullValues);

    expect(applied.subject).toBe("Welcome to Acme Inc, John!");
    expect(applied.body).toContain("Hi John,");
    expect(applied.body).toContain("Welcome to Acme Inc!");
    expect(applied.body).toContain("Your account (john@example.com)");
    expect(applied.body).toContain("The Acme Inc Team");
  });

  it("handles template update workflow", () => {
    // Original template
    const original = {
      name: "Original",
      subject: "Hello {name}",
      body: "Welcome {name}",
    };

    // Validate original
    expect(createTemplateSchema.safeParse(original).success).toBe(true);

    // Partial update
    const update = {
      subject: "Hi {name}, welcome to {company}!",
    };

    // Validate update
    expect(updateTemplateSchema.safeParse(update).success).toBe(true);

    // Merge and extract new variables
    const merged = { ...original, ...update };
    const newVariables = extractAllVariables(merged.subject, merged.body);
    expect(newVariables).toEqual(["company", "name"]);
  });
});
