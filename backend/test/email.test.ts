import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { EmailService, escapeHtml, escapeSubject, layout } from "../src/lib/email.js";
import { runWithRuntimeContext } from "../src/config/runtime.js";

const originalFetch = globalThis.fetch;

beforeEach(() => {
  vi.restoreAllMocks();
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("email escaping", () => {
  it("escapes HTML metacharacters including quotes and apostrophes", () => {
    expect(escapeHtml(`<img src=x onerror="alert('x')">&`)).toBe(
      "&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;&amp;",
    );
  });

  it("escapes the layout title, CTA and footer", () => {
    const html = layout("<script>alert(1)</script>", "body", "<b>Go</b>", "https://x.test/?a=1&b=2", "<footer>");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&lt;b&gt;Go&lt;/b&gt;");
    expect(html).toContain("https://x.test/?a=1&amp;b=2");
    expect(html).toContain("&lt;footer&gt;");
  });

  it("leaves deliberately formatted intro markup intact", () => {
    const html = layout("Title", "Hello <strong>learner</strong>");
    expect(html).toContain("Hello <strong>learner</strong>");
  });

  it("strips control characters from subjects to prevent header injection", () => {
    expect(escapeSubject("Reset\r\nBcc: evil@example.test")).toBe("Reset Bcc: evil@example.test");
    expect(escapeSubject("  spaced\t\tsubject  ")).toBe("spaced subject");
    expect(escapeSubject("x".repeat(300))).toHaveLength(200);
  });
});

describe("EmailService provider abstraction", () => {
  it("reports SKIPPED_UNCONFIGURED safely when no email provider is configured", async () => {
    const svc = new EmailService();
    const result = await runWithRuntimeContext({ env: {} }, () =>
      svc.send({ to: "learner@example.com", subject: "Test", html: "<p>Hi</p>" }),
    );
    expect(result.ok).toBe(false);
    expect(result.status).toBe("SKIPPED_UNCONFIGURED");
  });

  it("dispatches JSON payload cleanly via configured webhook provider without Resend", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 202 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const svc = new EmailService();
    const result = await runWithRuntimeContext(
      {
        env: {
          EMAIL_PROVIDER: "webhook",
          EMAIL_API_ENDPOINT: "https://mailer.example.test/send",
          EMAIL_API_KEY: "tok_123",
          EMAIL_FROM: "EduAltTech <no-reply@edualttech.com>",
        },
      },
      () =>
        svc.sendTemplate({
          to: "user@example.com",
          subject: "Welcome\r\nto cohort",
          title: "Welcome",
          introHtml: "Ready to start",
          ctaLabel: "Open",
          ctaUrl: "https://www.edualttech.com/dashboard",
        }),
    );

    expect(result).toEqual({ ok: true, status: "SENT", provider: "webhook" });
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://mailer.example.test/send");
    expect(JSON.parse(String(init.body)).subject).toBe("Welcome to cohort");
  });

  it("supports Brevo REST provider format cleanly", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 201 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const svc = new EmailService();
    const result = await runWithRuntimeContext(
      {
        env: {
          EMAIL_PROVIDER: "brevo",
          EMAIL_API_KEY: "xkeysib-test",
          EMAIL_FROM: "EduAltTech <no-reply@edualttech.com>",
        },
      },
      () => svc.send({ to: "learner@example.com", subject: "Hello", html: "<p>Body</p>" }),
    );

    expect(result).toEqual({ ok: true, status: "SENT", provider: "brevo" });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect((init.headers as Record<string, string>)["api-key"]).toBe("xkeysib-test");
  });
});
