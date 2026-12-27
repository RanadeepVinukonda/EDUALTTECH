import { config } from "../config/env.js";
import { logger } from "../utils/logger.js";

export interface EmailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
}

export interface EmailTemplateInput {
  to: string;
  subject: string;
  title: string;
  introHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footer?: string;
  replyTo?: string;
}

export type EmailSendStatus = "SENT" | "SKIPPED_UNCONFIGURED" | "FAILED";

export interface EmailSendResult {
  ok: boolean;
  status: EmailSendStatus;
  provider: string;
  error?: string;
}

export interface EmailConfigurationStatus {
  configured: boolean;
  provider: string;
  from: string;
  reason?: string;
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function escapeSubject(s: string): string {
  // Strip control characters and collapse whitespace to prevent header injection.
  return s.replace(/[\r\n\t]/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
}

const escape = escapeHtml;

export function layout(title: string, intro: string, ctaLabel?: string, ctaUrl?: string, footer?: string): string {
  const safeCtaUrl = ctaUrl && /^(https?:\/\/|mailto:|\/)/i.test(ctaUrl) ? ctaUrl : undefined;
  const button = ctaLabel && safeCtaUrl
    ? `<p style="margin:24px 0"><a href="${escape(safeCtaUrl)}" style="background:#038c3e;color:#fff;text-decoration:none;padding:12px 24px;border-radius:12px;font-weight:600;display:inline-block">${escape(ctaLabel)}</a></p>`
    : "";
  return `<!doctype html><html><body style="font-family:Inter,Arial,sans-serif;background:#f8fafc;padding:24px;color:#0f172a">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:20px;padding:32px">
    <p style="font-weight:700;color:#038c3e;font-size:18px;margin:0 0 4px">EduAltTech</p>
    <h1 style="font-size:20px;margin:8px 0 12px">${escape(title)}</h1>
    <p style="line-height:1.6;color:#334155;margin:0">${intro}</p>
    ${button}
    <p style="font-size:12px;color:#94a3b8;margin-top:24px">${escape(footer ?? "EduAltTech - a product by Setsuzoku")}</p>
  </div></body></html>`;
}

function parseAddress(raw: string): { email: string; name?: string } {
  const match = raw.match(/^(.+?)\s*<([^>]+)>$/);
  const name = match?.[1]?.trim().replace(/^["']|["']$/g, "");
  const email = match?.[2]?.trim();
  if (email) {
    return name ? { name, email } : { email };
  }
  return { email: raw.trim() };
}

interface HttpDispatchRequest {
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

function buildProviderRequest(
  provider: string,
  input: EmailInput & { subject: string; from: string; replyTo?: string },
  opts: { apiKey: string; apiEndpoint: string },
): HttpDispatchRequest | null {
  const sender = parseAddress(input.from);
  const recipient = parseAddress(input.to);
  const replyTo = input.replyTo || config.email.replyTo || undefined;

  switch (provider) {
    case "webhook":
    case "generic":
    case "smtp-relay": {
      if (!opts.apiEndpoint) return null;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (opts.apiKey) headers.Authorization = `Bearer ${opts.apiKey}`;
      return {
        url: opts.apiEndpoint,
        headers,
        body: {
          from: input.from,
          replyTo,
          to: input.to,
          subject: input.subject,
          html: input.html,
          ...(input.text ? { text: input.text } : {}),
        },
      };
    }
    case "brevo": {
      if (!opts.apiKey) return null;
      return {
        url: opts.apiEndpoint || "https://api.brevo.com/v3/smtp/email",
        headers: {
          "api-key": opts.apiKey,
          "Content-Type": "application/json",
        },
        body: {
          sender: sender.name ? { name: sender.name, email: sender.email } : { email: sender.email },
          to: [{ email: recipient.email }],
          ...(replyTo ? { replyTo: { email: parseAddress(replyTo).email } } : {}),
          subject: input.subject,
          htmlContent: input.html,
          ...(input.text ? { textContent: input.text } : {}),
        },
      };
    }
    case "postmark": {
      if (!opts.apiKey) return null;
      return {
        url: opts.apiEndpoint || "https://api.postmarkapp.com/email",
        headers: {
          "X-Postmark-Server-Token": opts.apiKey,
          "Content-Type": "application/json",
        },
        body: {
          From: input.from,
          To: input.to,
          ...(replyTo ? { ReplyTo: replyTo } : {}),
          Subject: input.subject,
          HtmlBody: input.html,
          ...(input.text ? { TextBody: input.text } : {}),
        },
      };
    }
    case "sendgrid": {
      if (!opts.apiKey) return null;
      return {
        url: opts.apiEndpoint || "https://api.sendgrid.com/v3/mail/send",
        headers: {
          Authorization: `Bearer ${opts.apiKey}`,
          "Content-Type": "application/json",
        },
        body: {
          personalizations: [{ to: [{ email: recipient.email }] }],
          from: sender.name ? { email: sender.email, name: sender.name } : { email: sender.email },
          ...(replyTo ? { reply_to: { email: parseAddress(replyTo).email } } : {}),
          subject: input.subject,
          content: [
            ...(input.text ? [{ type: "text/plain", value: input.text }] : []),
            { type: "text/html", value: input.html },
          ],
        },
      };
    }
    default:
      return null;
  }
}

/**
 * Provider-agnostic transactional EmailService designed for Workers & Node fetch().
 * Supports EMAIL_PROVIDER=webhook|brevo|postmark|sendgrid without any Resend lock-in.
 */
export class EmailService {
  validateConfiguration(): EmailConfigurationStatus {
    const provider = config.email.provider || (config.email.apiEndpoint ? "webhook" : "unconfigured");
    const from = config.email.from;
    const apiKey = config.email.apiKey;
    const apiEndpoint = config.email.apiEndpoint;

    if (provider === "none" || provider === "disabled" || provider === "unconfigured") {
      return {
        configured: false,
        provider,
        from,
        reason: "EMAIL_PROVIDER is not configured; emails will be logged as skipped without faking delivery.",
      };
    }

    if ((provider === "webhook" || provider === "generic" || provider === "smtp-relay") && !apiEndpoint) {
      return {
        configured: false,
        provider,
        from,
        reason: "EMAIL_API_ENDPOINT is required when EMAIL_PROVIDER=webhook.",
      };
    }

    if ((provider === "brevo" || provider === "postmark" || provider === "sendgrid") && !apiKey) {
      return {
        configured: false,
        provider,
        from,
        reason: `EMAIL_API_KEY is required when EMAIL_PROVIDER=${provider}.`,
      };
    }

    if (!["webhook", "generic", "smtp-relay", "brevo", "postmark", "sendgrid"].includes(provider)) {
      return {
        configured: false,
        provider,
        from,
        reason: `Unsupported EMAIL_PROVIDER "${provider}".`,
      };
    }

    return { configured: true, provider, from };
  }

  async send(input: EmailInput): Promise<EmailSendResult> {
    const subject = escapeSubject(input.subject);
    const status = this.validateConfiguration();

    if (!status.configured) {
      logger.warn("email skipped - provider unconfigured", {
        provider: status.provider,
        reason: status.reason,
        to: input.to,
        subject,
      });
      return {
        ok: false,
        status: "SKIPPED_UNCONFIGURED",
        provider: status.provider,
        error: status.reason,
      };
    }

    const request = buildProviderRequest(
      status.provider,
      { ...input, subject, from: status.from, replyTo: input.replyTo },
      { apiKey: config.email.apiKey, apiEndpoint: config.email.apiEndpoint },
    );

    if (!request) {
      return {
        ok: false,
        status: "SKIPPED_UNCONFIGURED",
        provider: status.provider,
        error: "Could not build provider payload.",
      };
    }

    try {
      const res = await fetch(request.url, {
        method: "POST",
        headers: request.headers,
        body: JSON.stringify(request.body),
      });
      if (!res.ok) {
        const detail = await res.text().catch(() => "");
        const error = `HTTP ${res.status}: ${detail.slice(0, 300)}`;
        logger.error("email send failed", {
          provider: status.provider,
          httpStatus: res.status,
          subject,
          to: input.to,
          detail: detail.slice(0, 300),
        });
        return { ok: false, status: "FAILED", provider: status.provider, error };
      }
      return { ok: true, status: "SENT", provider: status.provider };
    } catch (err) {
      const error = String(err);
      logger.error("email send error", { provider: status.provider, subject, err: error });
      return { ok: false, status: "FAILED", provider: status.provider, error };
    }
  }

  async sendTemplate(input: EmailTemplateInput): Promise<EmailSendResult> {
    const html = layout(input.title, input.introHtml, input.ctaLabel, input.ctaUrl, input.footer);
    return this.send({
      to: input.to,
      subject: input.subject,
      html,
      replyTo: input.replyTo,
    });
  }

  async sendBatch(inputs: EmailInput[], concurrency = 5): Promise<number> {
    if (inputs.length === 0) return 0;
    const workers = Math.min(Math.max(1, concurrency), inputs.length);
    let next = 0;
    let sent = 0;

    await Promise.all(
      Array.from({ length: workers }, async () => {
        for (;;) {
          const index = next++;
          const input = inputs[index];
          if (!input) return;
          const result = await this.send(input);
          if (result.ok) sent += 1;
        }
      }),
    );

    return sent;
  }
}

export const emailService = new EmailService();

export async function sendEmail(input: EmailInput): Promise<boolean> {
  const result = await emailService.send(input);
  return result.ok;
}

export async function sendEmailBatch(inputs: EmailInput[], concurrency = 5): Promise<number> {
  return emailService.sendBatch(inputs, concurrency);
}
