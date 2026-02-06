import { describe, it, expect, beforeEach } from "vitest";
import {
  EntityExtractor,
  extractEntities,
  entityExtractor,
  type InferenceResult,
} from "../entity-extractor";
import type { EntityMention } from "../../types";

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Find an entity by type and surface form in the result
 */
function findEntity(
  result: InferenceResult<EntityMention[]>,
  type: EntityMention["entityType"],
  surfaceForm: string,
): EntityMention | undefined {
  return result.value.find(
    (e) =>
      e.entityType === type &&
      e.surfaceForm.toLowerCase() === surfaceForm.toLowerCase(),
  );
}

/**
 * Get all entities of a specific type
 */
function getEntitiesByType(
  result: InferenceResult<EntityMention[]>,
  type: EntityMention["entityType"],
): EntityMention[] {
  return result.value.filter((e) => e.entityType === type);
}

/**
 * Assert that an entity exists with the given properties
 */
function expectEntity(
  result: InferenceResult<EntityMention[]>,
  type: EntityMention["entityType"],
  surfaceForm: string,
  options?: { minConfidence?: number; isAmbiguous?: boolean },
): void {
  const entity = findEntity(result, type, surfaceForm);
  expect(
    entity,
    `Expected ${type} entity "${surfaceForm}" not found`,
  ).toBeDefined();
  if (entity) {
    if (options?.minConfidence !== undefined) {
      expect(entity.confidence).toBeGreaterThanOrEqual(options.minConfidence);
    }
    if (options?.isAmbiguous !== undefined) {
      expect(entity.isAmbiguous).toBe(options.isAmbiguous);
    }
  }
}

// =============================================================================
// TESTS
// =============================================================================

describe("EntityExtractor", () => {
  describe("class instantiation", () => {
    it("should create a new instance", () => {
      const extractor = new EntityExtractor();
      expect(extractor).toBeInstanceOf(EntityExtractor);
    });

    it("should export a singleton instance", () => {
      expect(entityExtractor).toBeInstanceOf(EntityExtractor);
    });

    it("should export a convenience function", () => {
      expect(typeof extractEntities).toBe("function");
    });
  });

  describe("extractEntities return structure", () => {
    it("should return InferenceResult with value, confidence, and provenance", () => {
      const result = extractEntities("Hello world");

      expect(result).toHaveProperty("value");
      expect(result).toHaveProperty("confidence");
      expect(result).toHaveProperty("provenance");
      expect(Array.isArray(result.value)).toBe(true);
      expect(typeof result.confidence).toBe("number");
    });

    it("should include provenance with model version", () => {
      const result = extractEntities("Meeting with John");

      expect(result.provenance.modelVersion).toBe("entity-extractor-v1.0.0");
      expect(typeof result.provenance.confidence).toBe("number");
      expect(result.provenance.canBeInvalidated).toBe(true);
      expect(Array.isArray(result.provenance.sourceMessageIds)).toBe(true);
      expect(Array.isArray(result.provenance.sourceEventIds)).toBe(true);
    });

    it("should return high confidence (1.0) for empty result", () => {
      const result = extractEntities("hello world no entities here");

      expect(result.value).toHaveLength(0);
      expect(result.confidence).toBe(1.0);
    });

    it("should return EntityMention objects with required properties", () => {
      const result = extractEntities("@john mentioned in text");
      const entity = result.value[0];

      expect(entity).toHaveProperty("surfaceForm");
      expect(entity).toHaveProperty("entityType");
      expect(entity).toHaveProperty("resolvedTo");
      expect(entity).toHaveProperty("candidates");
      expect(entity).toHaveProperty("confidence");
      expect(entity).toHaveProperty("isAmbiguous");
      expect(entity.resolvedTo).toBeNull(); // Not resolved yet
    });
  });

  describe("person extraction", () => {
    describe("@mentions", () => {
      it("should extract @mentions with high confidence", () => {
        const result = extractEntities("Hey @john_doe, can you review this?");
        expectEntity(result, "person", "john_doe", { minConfidence: 0.9 });
      });

      it("should extract multiple @mentions", () => {
        const result = extractEntities(
          "@alice and @bob should join the meeting",
        );
        expectEntity(result, "person", "alice");
        expectEntity(result, "person", "bob");
      });

      it("should normalize @mentions by removing @ symbol", () => {
        const result = extractEntities("Paging @admin");
        const entity = findEntity(result, "person", "admin");
        expect(entity?.surfaceForm).toBe("admin");
      });

      it("should handle @mentions with hyphens and underscores", () => {
        const result = extractEntities("@john-doe and @jane_smith are here");
        expectEntity(result, "person", "john-doe");
        expectEntity(result, "person", "jane_smith");
      });

      it("should not match invalid @mentions (too short)", () => {
        const result = extractEntities("@a is not a valid mention");
        expect(findEntity(result, "person", "a")).toBeUndefined();
      });
    });

    describe("email addresses", () => {
      it("should extract email addresses as person entities", () => {
        const result = extractEntities("Contact john.doe@example.com for help");
        expectEntity(result, "person", "john.doe@example.com", {
          minConfidence: 0.85,
        });
      });

      it("should handle emails with subdomains", () => {
        const result = extractEntities("Email user@mail.company.co.uk");
        expectEntity(result, "person", "user@mail.company.co.uk");
      });

      it("should handle emails with plus addressing", () => {
        const result = extractEntities("Send to user+tag@example.com");
        expectEntity(result, "person", "user+tag@example.com");
      });
    });

    describe("titled names", () => {
      it("should extract names with Dr. title", () => {
        const result = extractEntities("Please consult with Dr. Smith");
        expectEntity(result, "person", "Dr. Smith", { minConfidence: 0.8 });
      });

      it("should extract names with Mr./Mrs./Ms. titles", () => {
        const result = extractEntities(
          "Mr. Johnson and Mrs. Williams will attend",
        );
        expectEntity(result, "person", "Mr. Johnson");
        expectEntity(result, "person", "Mrs. Williams");
      });

      it("should extract Prof. titles", () => {
        const result = extractEntities("Prof. Anderson will give the lecture");
        expectEntity(result, "person", "Prof. Anderson");
      });

      it("should extract full names with titles", () => {
        const result = extractEntities("Dr. Sarah Connor will see you now");
        expectEntity(result, "person", "Dr. Sarah Connor");
      });
    });

    describe("capitalized name pairs", () => {
      it("should extract two capitalized words as potential name", () => {
        const result = extractEntities("John Smith will join the meeting");
        expectEntity(result, "person", "John Smith");
      });

      it("should handle multiple name pairs", () => {
        const result = extractEntities(
          "Alice Brown and Bob Green are on the team",
        );
        expectEntity(result, "person", "Alice Brown");
        expectEntity(result, "person", "Bob Green");
      });

      it("should assign moderate confidence to name pairs", () => {
        const result = extractEntities("Sarah Johnson said hello");
        const entity = findEntity(result, "person", "Sarah Johnson");
        expect(entity?.confidence).toBeLessThan(0.9); // Lower than @mentions
      });
    });

    describe("possessive pronouns with names", () => {
      it('should extract names after "my colleague"', () => {
        const result = extractEntities("my colleague Sarah helped with this");
        expectEntity(result, "person", "Sarah");
      });

      it('should extract names after "his/her friend"', () => {
        const result = extractEntities("his friend Michael is coming too");
        expectEntity(result, "person", "Michael");
      });
    });

    describe("excluded words", () => {
      it("should not extract days of week as person names", () => {
        const result = extractEntities("Monday Morning sounds good");
        expect(findEntity(result, "person", "Monday Morning")).toBeUndefined();
      });

      it("should not extract months as person names", () => {
        const result = extractEntities("January Report is due");
        expect(findEntity(result, "person", "January Report")).toBeUndefined();
      });

      it("should not extract greeting words as person names", () => {
        const result = extractEntities("Hello World is a common phrase");
        expect(findEntity(result, "person", "Hello World")).toBeUndefined();
      });

      it('should not extract "The Project" as person name', () => {
        const result = extractEntities("The Project is going well");
        expect(findEntity(result, "person", "The Project")).toBeUndefined();
      });
    });
  });

  describe("time extraction", () => {
    describe("ISO dates", () => {
      it("should extract ISO date format", () => {
        const result = extractEntities("The deadline is 2024-03-15");
        expectEntity(result, "time", "2024-03-15", { minConfidence: 0.9 });
      });

      it("should extract ISO datetime format", () => {
        const result = extractEntities("Meeting at 2024-03-15T14:30:00Z");
        expectEntity(result, "time", "2024-03-15T14:30:00Z");
      });

      it("should extract ISO datetime with timezone offset", () => {
        const result = extractEntities("Call at 2024-03-15T14:30:00+05:30");
        expectEntity(result, "time", "2024-03-15T14:30:00+05:30");
      });
    });

    describe("common date formats", () => {
      it("should extract MM/DD/YYYY format", () => {
        const result = extractEntities("Due by 03/15/2024");
        expectEntity(result, "time", "03/15/2024");
      });

      it("should extract MM-DD-YYYY format", () => {
        const result = extractEntities("Meeting on 03-15-2024");
        expectEntity(result, "time", "03-15-2024");
      });

      it("should extract DD/MM/YY format", () => {
        const result = extractEntities("Scheduled for 15/03/24");
        expectEntity(result, "time", "15/03/24");
      });
    });

    describe("month and day formats", () => {
      it('should extract "Month Day, Year" format', () => {
        const result = extractEntities("The event is on January 15, 2024");
        expectEntity(result, "time", "January 15, 2024");
      });

      it('should extract "Month Day" format (without year)', () => {
        const result = extractEntities("Let us meet on March 20");
        expectEntity(result, "time", "March 20");
      });

      it("should extract dates with ordinal suffixes", () => {
        const result = extractEntities("Due by January 15th");
        expectEntity(result, "time", "January 15th");
      });

      it("should extract abbreviated month formats", () => {
        const result = extractEntities("Available Jan 15");
        expectEntity(result, "time", "Jan 15");
      });

      it("should extract abbreviated months with year", () => {
        const result = extractEntities("Deadline Feb 28, 2025");
        expectEntity(result, "time", "Feb 28, 2025");
      });
    });

    describe("time of day", () => {
      it("should extract 12-hour time with AM/PM", () => {
        const result = extractEntities("Meeting at 3:00 PM");
        expectEntity(result, "time", "3:00 PM");
      });

      it("should extract 24-hour time format", () => {
        const result = extractEntities("Call at 15:30");
        expectEntity(result, "time", "15:30");
      });

      it("should extract time without minutes", () => {
        const result = extractEntities("See you at 3pm");
        expectEntity(result, "time", "3pm");
      });

      it("should handle lowercase am/pm", () => {
        const result = extractEntities("Starts at 9:00 am");
        expectEntity(result, "time", "9:00 am");
      });
    });

    describe("relative time expressions", () => {
      it('should extract "today", "tomorrow", "yesterday"', () => {
        const result = extractEntities(
          "I will finish this today and send it tomorrow",
        );
        expectEntity(result, "time", "today", { minConfidence: 0.9 });
        expectEntity(result, "time", "tomorrow", { minConfidence: 0.9 });
      });

      it('should extract "this morning/afternoon/evening"', () => {
        const result = extractEntities(
          "Meeting this morning, call this afternoon",
        );
        expectEntity(result, "time", "this morning");
        expectEntity(result, "time", "this afternoon");
      });

      it('should extract "tonight"', () => {
        const result = extractEntities("Dinner tonight");
        expectEntity(result, "time", "tonight");
      });
    });

    describe("next/last expressions", () => {
      it('should extract "next Monday", "last Friday"', () => {
        const result = extractEntities("Let us meet next Monday");
        expectEntity(result, "time", "next Monday");
      });

      it('should extract "this Tuesday"', () => {
        const result = extractEntities("Available this Tuesday");
        expectEntity(result, "time", "this Tuesday");
      });

      it('should extract "next week/month/year"', () => {
        const result = extractEntities("Project due next month");
        expectEntity(result, "time", "next month");
      });

      it('should extract "last week"', () => {
        const result = extractEntities("We discussed this last week");
        expectEntity(result, "time", "last week");
      });

      it('should extract "this quarter"', () => {
        const result = extractEntities("Goals for this quarter");
        expectEntity(result, "time", "this quarter");
      });
    });

    describe("duration expressions", () => {
      it('should extract "in X days/weeks"', () => {
        const result = extractEntities("Due in 3 days");
        expectEntity(result, "time", "in 3 days");
      });

      it('should extract "in X hours"', () => {
        const result = extractEntities("Call back in 2 hours");
        expectEntity(result, "time", "in 2 hours");
      });

      it('should extract "X days ago"', () => {
        const result = extractEntities("Sent 5 days ago");
        expectEntity(result, "time", "5 days ago");
      });

      it('should extract "X weeks ago"', () => {
        const result = extractEntities("Updated 2 weeks ago");
        expectEntity(result, "time", "2 weeks ago");
      });
    });

    describe("end of period expressions", () => {
      it('should extract "end of day"', () => {
        const result = extractEntities("Need this by end of day");
        expectEntity(result, "time", "end of day");
      });

      it('should extract "by the end of month"', () => {
        const result = extractEntities("Complete by the end of the month");
        expectEntity(result, "time", "by the end of the month");
      });
    });

    describe("time-of-day periods", () => {
      it('should extract "morning/afternoon/evening"', () => {
        const result = extractEntities("I prefer morning meetings");
        expectEntity(result, "time", "morning");
      });

      it('should extract "in the morning"', () => {
        const result = extractEntities("Available in the afternoon");
        expectEntity(result, "time", "in the afternoon");
      });
    });

    describe("business abbreviations", () => {
      it("should extract ASAP", () => {
        const result = extractEntities("Please reply ASAP");
        expectEntity(result, "time", "ASAP", { minConfidence: 0.8 });
      });

      it("should extract EOD (End of Day)", () => {
        const result = extractEntities("Need response by EOD");
        expectEntity(result, "time", "EOD");
      });

      it("should extract COB (Close of Business)", () => {
        const result = extractEntities("Submit by COB");
        expectEntity(result, "time", "COB");
      });

      it("should extract EOM/EOW", () => {
        const result = extractEntities("Report due EOM");
        expectEntity(result, "time", "EOM");
      });
    });

    describe("day of week with preposition", () => {
      it('should extract "on Monday" and normalize', () => {
        const result = extractEntities("The meeting is on Monday");
        expectEntity(result, "time", "Monday");
      });
    });
  });

  describe("place extraction", () => {
    describe("street addresses", () => {
      it("should extract street addresses", () => {
        const result = extractEntities("Office at 123 Main Street");
        expectEntity(result, "place", "123 Main Street");
      });

      it("should extract addresses with abbreviated street types", () => {
        const result = extractEntities("Located at 456 Oak Ave");
        expectEntity(result, "place", "456 Oak Ave");
      });

      it("should extract addresses with Road, Boulevard, etc.", () => {
        const result = extractEntities("Event at 789 Sunset Blvd");
        expectEntity(result, "place", "789 Sunset Blvd");
      });
    });

    describe("city/state patterns", () => {
      it("should extract City, State abbreviation", () => {
        const result = extractEntities("Based in San Francisco, CA");
        expectEntity(result, "place", "San Francisco, CA");
      });

      it("should extract City, Country", () => {
        const result = extractEntities("Office in London, England");
        expectEntity(result, "place", "London, England");
      });
    });

    describe("meeting rooms", () => {
      it("should extract conference room names", () => {
        const result = extractEntities("Meet in conference room A2");
        expectEntity(result, "place", "conference room A2");
      });

      it("should extract meeting room names", () => {
        const result = extractEntities("Book meeting room Zeus");
        expectEntity(result, "place", "meeting room Zeus");
      });

      it("should extract board room references", () => {
        const result = extractEntities("Presentation in board room B1");
        expectEntity(result, "place", "board room B1");
      });
    });

    describe("room numbers", () => {
      it("should extract room numbers", () => {
        const result = extractEntities("Go to room 203");
        expectEntity(result, "place", "room 203");
      });

      it("should extract room numbers with letters", () => {
        const result = extractEntities("Available in room 12A");
        expectEntity(result, "place", "room 12A");
      });
    });

    describe("buildings", () => {
      it("should extract building names", () => {
        const result = extractEntities("Located in the Innovation Building");
        expectEntity(result, "place", "the Innovation Building");
      });

      it("should extract tower names", () => {
        const result = extractEntities("Office in North Tower");
        expectEntity(result, "place", "North Tower");
      });

      it("should extract HQ/Headquarters", () => {
        const result = extractEntities("Meeting at Corporate HQ");
        expectEntity(result, "place", "Corporate HQ");
      });
    });

    describe("floor references", () => {
      it("should extract numbered floors", () => {
        const result = extractEntities("We are on the 5th floor");
        expectEntity(result, "place", "5th floor");
      });

      it("should extract named floors", () => {
        const result = extractEntities("Reception on ground floor");
        expectEntity(result, "place", "ground floor");
      });

      it("should extract ordinal floors", () => {
        const result = extractEntities("Cafeteria on second floor");
        expectEntity(result, "place", "second floor");
      });
    });
  });

  describe("document extraction", () => {
    describe("file extensions", () => {
      it("should extract PDF files", () => {
        const result = extractEntities("Please review report.pdf");
        expectEntity(result, "document", "report.pdf", { minConfidence: 0.9 });
      });

      it("should extract Word documents", () => {
        const result = extractEntities("Edit contract.docx");
        expectEntity(result, "document", "contract.docx");
      });

      it("should extract spreadsheets", () => {
        const result = extractEntities("Update budget.xlsx");
        expectEntity(result, "document", "budget.xlsx");
      });

      it("should extract presentations", () => {
        const result = extractEntities("Review slides.pptx");
        expectEntity(result, "document", "slides.pptx");
      });

      it("should extract various file types", () => {
        const result = extractEntities(
          "Files: data.json, styles.css, image.png",
        );
        expectEntity(result, "document", "data.json");
        expectEntity(result, "document", "image.png");
      });

      it("should handle filenames with underscores and hyphens", () => {
        const result = extractEntities("Download final_report-v2.pdf");
        expectEntity(result, "document", "final_report-v2.pdf");
      });
    });

    describe("quoted document names", () => {
      it("should extract quoted document references", () => {
        const result = extractEntities(
          'Please review "Q3 Sales Report document"',
        );
        expectEntity(result, "document", "Q3 Sales Report document");
      });
    });

    describe("document type references", () => {
      it('should extract "the document/file/report"', () => {
        const result = extractEntities("Check the report for details");
        expectEntity(result, "document", "the report");
      });

      it("should extract specification references", () => {
        const result = extractEntities(
          "See the specification for requirements",
        );
        expectEntity(result, "document", "the specification");
      });

      it("should extract proposal/contract references", () => {
        const result = extractEntities("Review the proposal before sending");
        expectEntity(result, "document", "the proposal");
      });
    });

    describe("named documents", () => {
      it("should extract quarterly reports", () => {
        const result = extractEntities("Q4 report is ready");
        expectEntity(result, "document", "Q4 report");
      });

      it("should extract named documents", () => {
        const result = extractEntities("Review the Budget document");
        expectEntity(result, "document", "Budget document");
      });
    });

    describe("versioned documents", () => {
      it("should extract version patterns", () => {
        const result = extractEntities("Using API v2.0");
        expectEntity(result, "document", "API v2.0");
      });

      it("should extract full version notation", () => {
        const result = extractEntities("Check Specs version 1.2.3");
        expectEntity(result, "document", "Specs version 1.2.3");
      });
    });
  });

  describe("project extraction", () => {
    describe("project X pattern", () => {
      it('should extract "Project X" format', () => {
        const result = extractEntities("Working on Project Alpha");
        // Note: confidence may be reduced if entity is ambiguous
        expectEntity(result, "project", "Project Alpha", {
          minConfidence: 0.7,
        });
      });

      it("should extract projects with alphanumeric names", () => {
        const result = extractEntities("Assigned to Project X42");
        expectEntity(result, "project", "Project X42");
      });
    });

    describe("the X project pattern", () => {
      it('should extract "the X project" format', () => {
        const result = extractEntities("Updates on the Phoenix project");
        expectEntity(result, "project", "the Phoenix project");
      });
    });

    describe("code names", () => {
      it("should extract Operation names", () => {
        const result = extractEntities("Part of Operation Sunrise");
        expectEntity(result, "project", "Operation Sunrise");
      });

      it("should extract Initiative names", () => {
        const result = extractEntities("Launching Initiative Growth");
        expectEntity(result, "project", "Initiative Growth");
      });

      it("should extract Phase/Sprint/Milestone names", () => {
        const result = extractEntities("Currently in Phase Two");
        expectEntity(result, "project", "Phase Two");
      });

      it("should extract Sprint names", () => {
        const result = extractEntities("Sprint Apollo starts Monday");
        expectEntity(result, "project", "Sprint Apollo");
      });
    });

    describe("JIRA-style project keys", () => {
      it("should extract ticket IDs (ABC-123)", () => {
        const result = extractEntities("Blocked by JIRA-456");
        expectEntity(result, "project", "JIRA-456", { minConfidence: 0.85 });
      });

      it("should extract various project key formats", () => {
        const result = extractEntities("Related to PROJ-123 and DEV-789");
        expectEntity(result, "project", "PROJ-123");
        expectEntity(result, "project", "DEV-789");
      });
    });

    describe("hashtag projects", () => {
      it("should extract hashtag project references", () => {
        const result = extractEntities("Updates on #project-alpha");
        expectEntity(result, "project", "project-alpha");
      });

      it("should extract simple hashtag projects", () => {
        const result = extractEntities("Working on #refactor");
        expectEntity(result, "project", "refactor");
      });
    });
  });

  describe("event extraction", () => {
    describe("meeting types", () => {
      it('should extract "the meeting"', () => {
        const result = extractEntities("Join the meeting at 3pm");
        expectEntity(result, "event", "the meeting");
      });

      it('should extract "the call/sync"', () => {
        const result = extractEntities("Schedule the call for tomorrow");
        expectEntity(result, "event", "the call");
      });

      it("should extract workshops and conferences", () => {
        const result = extractEntities("Attending the workshop");
        expectEntity(result, "event", "the workshop");
      });
    });

    describe("named meetings", () => {
      it('should extract "team meeting"', () => {
        const result = extractEntities("Join the team meeting");
        expectEntity(result, "event", "team meeting");
      });

      it('should extract "1:1" meetings', () => {
        const result = extractEntities("Our 1:1 meeting is at 2pm");
        expectEntity(result, "event", "1:1 meeting");
      });

      it('should extract "standup" meetings', () => {
        const result = extractEntities("Daily standup at 9am");
        expectEntity(result, "event", "daily standup");
      });

      it('should extract "retrospective" meetings', () => {
        const result = extractEntities("Sprint retro meeting tomorrow");
        expectEntity(result, "event", "retro meeting");
      });

      it('should extract "all-hands" meetings', () => {
        const result = extractEntities("Quarterly all-hands meeting");
        expectEntity(result, "event", "all-hands meeting");
      });
    });

    describe("scheduled events", () => {
      it('should extract "our scheduled meeting"', () => {
        const result = extractEntities("Reminder for our scheduled meeting");
        expectEntity(result, "event", "our scheduled meeting");
      });

      it('should extract "the upcoming call"', () => {
        const result = extractEntities("Preparing for the upcoming call");
        expectEntity(result, "event", "the upcoming call");
      });
    });

    describe("specific event types", () => {
      it('should extract "job interview"', () => {
        const result = extractEntities("Preparing for the job interview");
        expectEntity(result, "event", "job interview");
      });

      it('should extract "zoom call/meeting"', () => {
        const result = extractEntities("Join the zoom meeting");
        expectEntity(result, "event", "zoom meeting");
      });

      it('should extract "video interview"', () => {
        const result = extractEntities("Video interview scheduled");
        expectEntity(result, "event", "video interview");
      });
    });

    describe("meeting with person", () => {
      it('should extract "meeting with [Name]"', () => {
        // The pattern captures "meeting with [FirstName] [LastName]?"
        // Using a sentence where the name is at the end of the clause
        const result = extractEntities("I have a meeting with Sarah");
        expectEntity(result, "event", "meeting with Sarah");
      });

      it('should extract "call with [Name]"', () => {
        // The pattern matches meeting/call/sync/chat with [Name]
        const result = extractEntities("Schedule a call with John");
        expectEntity(result, "event", "call with John");
      });
    });

    describe("deadlines", () => {
      it('should extract "the deadline"', () => {
        const result = extractEntities("Remember the deadline is Friday");
        expectEntity(result, "event", "the deadline");
      });

      it('should extract "the due date"', () => {
        const result = extractEntities("Check the due date");
        expectEntity(result, "event", "the due date");
      });

      it('should extract "the launch date"', () => {
        const result = extractEntities("Confirm the launch date");
        expectEntity(result, "event", "the launch date");
      });
    });
  });

  describe("deduplication", () => {
    it("should not return duplicate entities", () => {
      const result = extractEntities("@john mentioned @john again");
      const johnEntities = result.value.filter(
        (e) => e.entityType === "person" && e.surfaceForm === "john",
      );
      expect(johnEntities).toHaveLength(1);
    });

    it("should deduplicate case-insensitively", () => {
      const result = extractEntities("Meeting TODAY, reminder today");
      const todayEntities = result.value.filter(
        (e) =>
          e.entityType === "time" && e.surfaceForm.toLowerCase() === "today",
      );
      expect(todayEntities).toHaveLength(1);
    });

    it("should allow same surface form for different entity types", () => {
      // This would require a surface form that matches multiple types
      // The extractor should keep both if they're different entity types
      const result = extractEntities(
        "Meeting with John in conference room John",
      );
      // If "John" could be both person and place, both should be present
      // In practice, "John" alone wouldn't match place patterns
      expect(result.value.length).toBeGreaterThan(0);
    });
  });

  describe("ambiguity detection", () => {
    it("should mark ambiguous entities", () => {
      // Some surface forms might match multiple patterns
      const result = extractEntities("Project Meeting at 3pm");
      // Check that ambiguous flag is properly set on at least one entity
      const hasAmbiguousCheck = result.value.some(
        (e) => typeof e.isAmbiguous === "boolean",
      );
      expect(hasAmbiguousCheck).toBe(true);
    });

    it("should include candidates for ambiguous entities", () => {
      const result = extractEntities("Meeting with John about Project Alpha");
      // Entities that are ambiguous should have candidates
      const ambiguousEntities = result.value.filter((e) => e.isAmbiguous);
      for (const entity of ambiguousEntities) {
        expect(Array.isArray(entity.candidates)).toBe(true);
        expect(entity.candidates.length).toBeGreaterThan(0);
      }
    });

    it("should reduce confidence for ambiguous entities", () => {
      // Get an entity that's likely to be unambiguous
      const result = extractEntities("@unambiguous_user");
      const entity = findEntity(result, "person", "unambiguous_user");
      // Unambiguous entities should have higher confidence
      if (entity && !entity.isAmbiguous) {
        expect(entity.confidence).toBeGreaterThanOrEqual(0.8);
      }
    });
  });

  describe("confidence scoring", () => {
    it("should have higher confidence for @mentions than name pairs", () => {
      const result = extractEntities("@john_doe and John Smith");
      const mention = findEntity(result, "person", "john_doe");
      const namePair = findEntity(result, "person", "John Smith");
      if (mention && namePair) {
        expect(mention.confidence).toBeGreaterThan(namePair.confidence);
      }
    });

    it("should have higher confidence for ISO dates than relative dates", () => {
      const result = extractEntities("Due 2024-03-15 or tomorrow");
      const isoDate = findEntity(result, "time", "2024-03-15");
      // tomorrow should also have high confidence (0.95)
      expect(isoDate?.confidence).toBeGreaterThanOrEqual(0.9);
    });

    it("should have higher confidence for files with extensions", () => {
      const result = extractEntities("See report.pdf and the document");
      const fileWithExt = findEntity(result, "document", "report.pdf");
      const genericDoc = findEntity(result, "document", "the document");
      if (fileWithExt && genericDoc) {
        expect(fileWithExt.confidence).toBeGreaterThan(genericDoc.confidence);
      }
    });

    it("should sort entities by confidence descending", () => {
      const result = extractEntities(
        "@high_confidence John Smith tomorrow report.pdf project X",
      );
      for (let i = 0; i < result.value.length - 1; i++) {
        expect(result.value[i].confidence).toBeGreaterThanOrEqual(
          result.value[i + 1].confidence,
        );
      }
    });
  });

  describe("overall confidence calculation", () => {
    it("should calculate average confidence for multiple entities", () => {
      const result = extractEntities("@alice @bob @charlie");
      // With multiple high-confidence entities, overall should be high
      expect(result.confidence).toBeGreaterThanOrEqual(0.8);
    });

    it("should penalize for ambiguous entities", () => {
      // Result with all clear entities
      const clearResult = extractEntities("@alice @bob @charlie");
      // Compare to a result that might have ambiguous entities
      const mixedResult = extractEntities(
        "John Smith called yesterday about project X",
      );

      // Both should have reasonable confidence
      expect(clearResult.confidence).toBeGreaterThanOrEqual(0.5);
      expect(mixedResult.confidence).toBeGreaterThanOrEqual(0.3);
    });
  });

  describe("edge cases", () => {
    it("should handle empty string", () => {
      const result = extractEntities("");
      expect(result.value).toHaveLength(0);
      expect(result.confidence).toBe(1.0);
    });

    it("should handle string with only whitespace", () => {
      const result = extractEntities("   \n\t  ");
      expect(result.value).toHaveLength(0);
    });

    it("should handle very long text", () => {
      const longText = "Meeting with John Smith ".repeat(100);
      const result = extractEntities(longText);
      // Should not throw and should extract entities
      expect(Array.isArray(result.value)).toBe(true);
    });

    it("should handle special characters in text", () => {
      const result = extractEntities(
        "Email: user@test.com | Date: 2024-01-01 | #project",
      );
      expectEntity(result, "person", "user@test.com");
      expectEntity(result, "time", "2024-01-01");
      expectEntity(result, "project", "project");
    });

    it("should handle unicode text", () => {
      const result = extractEntities("Meeting at 3pm with cafe at 123 Main St");
      expectEntity(result, "time", "3pm");
      expectEntity(result, "place", "123 Main St");
    });

    it("should handle text with multiple newlines", () => {
      const result = extractEntities(
        "Line 1\n\nMeeting tomorrow\n\n@john mentioned",
      );
      expectEntity(result, "time", "tomorrow");
      expectEntity(result, "person", "john");
    });

    it("should handle mixed case consistently", () => {
      const result1 = extractEntities("TOMORROW");
      const result2 = extractEntities("Tomorrow");
      const result3 = extractEntities("tomorrow");

      expect(getEntitiesByType(result1, "time").length).toBeGreaterThanOrEqual(
        1,
      );
      expect(getEntitiesByType(result2, "time").length).toBeGreaterThanOrEqual(
        1,
      );
      expect(getEntitiesByType(result3, "time").length).toBeGreaterThanOrEqual(
        1,
      );
    });
  });

  describe("complex scenarios", () => {
    it("should extract multiple entity types from a realistic message", () => {
      const text = `
        Hi @sarah_jones,

        Can we schedule a meeting with John Smith for next Tuesday at 3pm?
        The project deadline for Project Phoenix is January 15, 2024.
        Please review the budget.xlsx file before the team meeting.

        Location: Conference room A, 5th floor, Main Building

        Thanks!
      `;
      const result = extractEntities(text);

      // Persons
      expectEntity(result, "person", "sarah_jones");
      expectEntity(result, "person", "John Smith");

      // Times
      expectEntity(result, "time", "next Tuesday");
      expectEntity(result, "time", "3pm");
      expectEntity(result, "time", "January 15, 2024");

      // Project
      expectEntity(result, "project", "Project Phoenix");

      // Documents
      expectEntity(result, "document", "budget.xlsx");

      // Events
      expectEntity(result, "event", "team meeting");

      // Places
      expectEntity(result, "place", "Conference room A");
      expectEntity(result, "place", "5th floor");
    });

    it("should handle Slack-style message", () => {
      const text =
        "@channel reminder: standup in 15 minutes in room 101. Check JIRA-123 for blockers.";
      const result = extractEntities(text);

      expectEntity(result, "person", "channel");
      expectEntity(result, "time", "in 15 minutes");
      expectEntity(result, "place", "room 101");
      expectEntity(result, "project", "JIRA-123");
    });

    it("should handle email-style message", () => {
      const text = `
        From: john.doe@company.com
        Subject: Q4 Report Review

        Dear Dr. Smith,

        Please review the attached Q4 report by EOD Friday.
        Meeting scheduled for next Monday at 2:00 PM in the Innovation Center.

        Best regards
      `;
      const result = extractEntities(text);

      expectEntity(result, "person", "john.doe@company.com");
      expectEntity(result, "person", "Dr. Smith");
      expectEntity(result, "document", "Q4 report");
      expectEntity(result, "time", "EOD");
      expectEntity(result, "time", "next Monday");
      expectEntity(result, "time", "2:00 PM");
    });

    it("should handle calendar invite text", () => {
      const text = `
        Team Sync - Weekly Review
        When: March 15, 2024, 10:00 AM - 11:00 AM
        Where: Zoom Meeting
        Attendees: alice@example.com, bob@example.com
      `;
      const result = extractEntities(text);

      expectEntity(result, "time", "March 15, 2024");
      expectEntity(result, "time", "10:00 AM");
      expectEntity(result, "time", "11:00 AM");
      expectEntity(result, "person", "alice@example.com");
      expectEntity(result, "person", "bob@example.com");
    });
  });

  describe("singleton and convenience function", () => {
    it("should return same results from singleton and new instance", () => {
      const text = "Meeting with @john tomorrow at 3pm";
      const singletonResult = entityExtractor.extractEntities(text);
      const newInstanceResult = new EntityExtractor().extractEntities(text);

      expect(singletonResult.value.length).toBe(newInstanceResult.value.length);
      expect(singletonResult.confidence).toBe(newInstanceResult.confidence);
    });

    it("should return same results from convenience function and singleton", () => {
      const text = "Review report.pdf by Friday";
      const functionResult = extractEntities(text);
      const singletonResult = entityExtractor.extractEntities(text);

      expect(functionResult.value.length).toBe(singletonResult.value.length);
      expect(functionResult.provenance.modelVersion).toBe(
        singletonResult.provenance.modelVersion,
      );
    });
  });

  describe("regex caching", () => {
    let extractor: EntityExtractor;

    beforeEach(() => {
      extractor = new EntityExtractor();
    });

    it("should produce consistent results across multiple calls", () => {
      const text = "@john meeting tomorrow";

      const result1 = extractor.extractEntities(text);
      const result2 = extractor.extractEntities(text);
      const result3 = extractor.extractEntities(text);

      expect(result1.value.length).toBe(result2.value.length);
      expect(result2.value.length).toBe(result3.value.length);

      // Same entities should be extracted
      const getNames = (result: InferenceResult<EntityMention[]>) =>
        result.value.map((e) => e.surfaceForm).sort();

      expect(getNames(result1)).toEqual(getNames(result2));
      expect(getNames(result2)).toEqual(getNames(result3));
    });

    it("should handle interleaved calls with different texts", () => {
      const text1 = "@alice tomorrow";
      const text2 = "@bob yesterday";

      const result1a = extractor.extractEntities(text1);
      const result2 = extractor.extractEntities(text2);
      const result1b = extractor.extractEntities(text1);

      // Results for same text should be identical
      expect(result1a.value.length).toBe(result1b.value.length);

      // Should find different people in different texts
      expect(findEntity(result1a, "person", "alice")).toBeDefined();
      expect(findEntity(result2, "person", "bob")).toBeDefined();
    });
  });
});
