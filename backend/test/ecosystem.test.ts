import { describe, it, expect } from "vitest";
import { processRichTextDoc, sanitizeUrl } from "../src/lib/rich-text.js";
import { validateRubricCriteria, calculateWeightedEvaluation } from "../src/services/rubric.service.js";
import { BUILT_IN_TEMPLATES } from "../src/services/templates.service.js";

describe("Course Ecosystem Core Engines", () => {
  it("sanitizes unsafe URLs and builds XSS-safe HTML + TOC + reading minutes", () => {
    expect(sanitizeUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeUrl("https://edualttech.com/docs")).toBe("https://edualttech.com/docs");
    expect(sanitizeUrl("/dashboard")).toBe("/dashboard");

    const res = processRichTextDoc({
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Week 1 Architecture" }] },
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Read docs <script>evil()</script> carefully " },
            {
              type: "text",
              text: "here",
              marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }],
            },
          ],
        },
        {
          type: "heading",
          attrs: { level: 3 },
          content: [{ type: "text", text: "Data Flow" }],
        },
      ],
    });

    expect(res.sanitizedHtml).not.toContain("<script>");
    expect(res.sanitizedHtml).not.toContain("javascript:");
    expect(res.sanitizedHtml).toContain("&lt;script&gt;");
    expect(res.toc).toHaveLength(2);
    expect(res.toc[0]!.text).toBe("Week 1 Architecture");
    expect(res.wordCount).toBeGreaterThan(5);
    expect(res.readingMinutes).toBeGreaterThanOrEqual(1);
  });

  it("enforces normalized weighted rubric sums and computes exact weighted evaluations", () => {
    expect(() =>
      validateRubricCriteria([
        { name: "Quality", weightPct: 40, maxScore: 10 },
        { name: "Docs", weightPct: 40, maxScore: 10 },
      ]),
    ).toThrow(/sum to 100%/);

    expect(() =>
      validateRubricCriteria([
        { name: "Quality", weightPct: 60, maxScore: 10 },
        { name: "Docs", weightPct: 40, maxScore: 10 },
      ]),
    ).not.toThrow();

    const evalRes = calculateWeightedEvaluation({
      criteria: [
        { id: "c1", name: "Quality", weightPct: 60, maxScore: 10 },
        { id: "c2", name: "Docs", weightPct: 40, maxScore: 20 },
      ],
      scores: [
        { criterionId: "c1", scoreAwarded: 8 },
        { criterionId: "c2", scoreAwarded: 15 },
      ],
      rubricMaxScore: 50,
    });

    // (8/10)*60 + (15/20)*40 = 48 + 30 = 78% => 39 / 50
    expect(evalRes.weightedPct).toBe(78);
    expect(evalRes.scaledScore).toBe(39);
  });

  it("provides valid 1-through-8 week built-in templates with 100%-normalized capstone dimensions", () => {
    expect(BUILT_IN_TEMPLATES.map((t) => t.durationWeeks)).toEqual([1, 2, 3, 4, 5, 6, 8]);
    for (const tpl of BUILT_IN_TEMPLATES) {
      expect(tpl.structureJson.weeks).toHaveLength(tpl.durationWeeks);
      const units = tpl.structureJson.weeks.flatMap((w) => w.modules.flatMap((m) => m.units));
      const projects = units.filter((u) => u.requiredContentTypes.includes("PROJECT"));
      expect(projects.length).toBeGreaterThanOrEqual(1);
      for (const proj of projects) {
        expect(proj.projectSpec).toBeDefined();
        const weightSum = proj.projectSpec!.evaluationDimensions.reduce((s, d) => s + d.weightPct, 0);
        expect(weightSum).toBe(100);
      }
    }
  });
});
