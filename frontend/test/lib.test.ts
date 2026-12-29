import { describe, expect, it } from "vitest";
import { safeNext, firstParam } from "@/lib/auth";
import { describeError, isApiError, isNetworkError, isAuthError } from "@/lib/errors";
import { formatPrice, formatMoney, formatCountdown } from "@/lib/format";
import { ApiError } from "@/lib/api";
import { sanitizeAnalyticsParams } from "@/lib/analytics";
import { sanitizeMarkdownUrl } from "@/components/ui/MarkdownArticleViewer";
import {
  BUILTIN_TEMPLATE_PRESETS,
  FEATURED_DURATION_WEEKS,
  findTemplateForWeeks,
  mergeCourseTemplates,
  templateToWizardModules,
  wizardModulesToBlueprintWeeks,
} from "@/lib/course-templates";

describe("safeNext (open-redirect guard)", () => {
  it("allows internal absolute paths", () => {
    expect(safeNext("/dashboard")).toBe("/dashboard");
    expect(safeNext("/courses/abc/roadmap")).toBe("/courses/abc/roadmap");
  });

  it("rejects protocol-relative and external URLs", () => {
    expect(safeNext("//evil.com")).toBe("/");
    expect(safeNext("/\\evil.com")).toBe("/");
    expect(safeNext("https://evil.com")).toBe("/");
    expect(safeNext("javascript:alert(1)")).toBe("/");
  });

  it("falls back for empty input and honours a custom fallback", () => {
    expect(safeNext(null)).toBe("/");
    expect(safeNext(undefined)).toBe("/");
    expect(safeNext("", "/login")).toBe("/login");
    expect(safeNext("//evil.com", "/login")).toBe("/login");
  });
});

describe("firstParam", () => {
  it("returns the first element of an array", () => {
    expect(firstParam("a")).toBe("a");
    expect(firstParam(["a", "b"])).toBe("a");
    expect(firstParam(undefined)).toBeUndefined();
  });
});

describe("describeError", () => {
  it("prefers documented copy for known codes", () => {
    expect(describeError(new ApiError(401, { code: "UNAUTHORIZED", message: "raw" }))).toMatch(/session expired/i);
  });

  it("falls back to the server message for unknown codes", () => {
    expect(describeError(new ApiError(400, { code: "WEIRD_CODE", message: "server says hi" }))).toBe("server says hi");
  });

  it("returns the provided fallback for unknown non-errors", () => {
    expect(describeError({}, "fallback text")).toBe("fallback text");
    expect(describeError(undefined)).toMatch(/something went wrong/i);
  });
});

describe("error predicates", () => {
  it("classifies ApiError instances", () => {
    const err = new ApiError(403, { code: "FORBIDDEN", message: "no" });
    expect(isApiError(err)).toBe(true);
    expect(isAuthError(err)).toBe(false);
    expect(isNetworkError(err)).toBe(false);
    expect(isAuthError(new ApiError(401, { code: "UNAUTHORIZED", message: "no" }))).toBe(true);
    expect(isNetworkError(new ApiError(0, { code: "NETWORK", message: "no" }))).toBe(true);
  });
});

describe("formatCountdown", () => {
  it("returns empty for past or invalid values", () => {
    expect(formatCountdown(0)).toBe("");
    expect(formatCountdown(-1000)).toBe("");
    expect(formatCountdown(NaN)).toBe("");
    expect(formatCountdown(Infinity)).toBe("");
  });

  it("formats seconds, minutes, hours and days", () => {
    expect(formatCountdown(45_000)).toBe("45s");
    expect(formatCountdown(90_000)).toBe("1m 30s");
    expect(formatCountdown(2 * 3600_000 + 5 * 60_000)).toBe("2h 5m");
    expect(formatCountdown(86400_000 + 3600_000)).toBe("1d 1h");
  });
});

describe("money formatting", () => {
  it("formatPrice shows Free only at zero", () => {
    expect(formatPrice(0)).toBe("Free");
    expect(formatPrice(50_000)).toContain("500");
  });

  it("formatMoney always renders a number, never Free", () => {
    expect(formatMoney(0)).not.toBe("Free");
    expect(formatMoney(0)).toContain("0");
  });
});

describe("analytics PII sanitizer", () => {
  it("strips email, phone, token, password, and undefined values", () => {
    expect(
      sanitizeAnalyticsParams({
        course_id: "c1",
        value: 499,
        email: "leak@example.com",
        token: "secret",
        password: "pw",
        mobile: "9999999999",
        optionalField: undefined,
      }),
    ).toEqual({
      course_id: "c1",
      value: 499,
    });
  });
});

describe("markdown URL sanitizer", () => {
  it("allows safe protocols and rejects javascript/data XSS URLs", () => {
    expect(sanitizeMarkdownUrl("https://www.edualttech.com/courses")).toBe("https://www.edualttech.com/courses");
    expect(sanitizeMarkdownUrl("/dashboard/courses/ai")).toBe("/dashboard/courses/ai");
    expect(sanitizeMarkdownUrl("mailto:hello@edualttech.com", true)).toBe("mailto:hello@edualttech.com");
    expect(sanitizeMarkdownUrl("javascript:alert(1)", true)).toBeNull();
    expect(sanitizeMarkdownUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
  });
});

describe("course duration presets and blueprint conversion", () => {
  it("provides presets for 2, 4, 6, and 8 weeks and merges DB templates cleanly", () => {
    for (const w of FEATURED_DURATION_WEEKS) {
      const tpl = findTemplateForWeeks(BUILTIN_TEMPLATE_PRESETS, w);
      expect(tpl).toBeDefined();
      expect(tpl!.durationWeeks).toBe(w);
      const modules = templateToWizardModules(tpl!);
      expect(modules).toHaveLength(w);
      const bpWeeks = wizardModulesToBlueprintWeeks(modules, ["Testing"]);
      expect(bpWeeks).toHaveLength(w);
      const lastWeekReqs = bpWeeks[bpWeeks.length - 1]!.modules.flatMap((m) => m.requirements);
      expect(lastWeekReqs.some((r) => r.requiredContentTypes.includes("PROJECT"))).toBe(true);
    }

    const dbEight = { ...findTemplateForWeeks(BUILTIN_TEMPLATE_PRESETS, 8)!, id: "db-id-8" };
    const merged = mergeCourseTemplates([dbEight]);
    expect(findTemplateForWeeks(merged, 8)?.id).toBe("db-id-8");
    expect(findTemplateForWeeks(merged, 6)?.id).toBe("preset-six-week-comprehensive");
  });
});
