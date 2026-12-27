"use client";

import { useState } from "react";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import CheckCircle from "@mui/icons-material/CheckCircle";
import ArrowForward from "@mui/icons-material/ArrowForward";
import { api, ApiError } from "@/lib/api";

const PILLARS = [
  "Dedicated school & college curriculum integration",
  "Project-based AI, coding & alternate education modules",
  "Trained mentors running classrooms online or on-campus",
];

/**
 * Home section 4: Dedicated curriculum showcase for schools & institutions
 * with inline School / Email / Details inquiry form routed directly to Admin.
 */
export default function SchoolCurriculumSection() {
  const [schoolName, setSchoolName] = useState("");
  const [email, setEmail] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);

    if (schoolName.trim().length < 2) {
      setError("Enter your school or institution name.");
      return;
    }
    if (!email.trim().includes("@")) {
      setError("Enter a valid official email address.");
      return;
    }
    if (details.trim().length < 5) {
      setError("Share a few details about grades, batch size, or curriculum needs.");
      return;
    }

    setBusy(true);
    try {
      await api("/contact", {
        method: "POST",
        body: {
          name: schoolName.trim(),
          email: email.trim(),
          subject: `School Curriculum Request — ${schoolName.trim()}`,
          body: details.trim(),
        },
      });
      setSent(true);
      setSchoolName("");
      setEmail("");
      setDetails("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not send request. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      id="school-curriculum"
      aria-labelledby="school-curriculum-heading"
      className="border-y border-rule bg-paper-2 py-14 sm:py-16"
    >
      <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8">
        <div className="lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-mono font-semibold uppercase tracking-[0.12em] text-brand-700">
            <SchoolOutlined sx={{ fontSize: 15 }} aria-hidden />
            <span>For Schools &amp; Institutions</span>
          </div>
          <h2
            id="school-curriculum-heading"
            className="mt-4 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
          >
            A dedicated curriculum built into your school timetable.
          </h2>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-ink-2">
            Beyond individual batches, we partner directly with schools to run structured AI, engineering, and practical craft programs with trained practitioners.
          </p>

          <ul className="mt-6 space-y-2.5 text-sm text-ink-2">
            {PILLARS.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle className="mt-0.5 shrink-0 text-brand-700" sx={{ fontSize: 18 }} aria-hidden />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-3xl border border-rule bg-[#ffffff] p-6 shadow-elev1 sm:p-8">
            <h3 className="font-display text-xl font-semibold text-ink">
              Request a school curriculum
            </h3>
            <p className="mt-1 text-sm text-ink-2">
              Leave your school and email details — it goes straight to our academic admin team.
            </p>

            {sent ? (
              <div
                role="status"
                className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-950"
              >
                <p className="font-semibold">Curriculum inquiry received.</p>
                <p className="mt-1 text-emerald-900">
                  Our team has received your school details in Admin Inquiries and will reach out on your email soon.
                </p>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="mt-3 text-xs font-semibold text-brand-800 underline underline-offset-4 hover:text-brand-900"
                >
                  Send another request
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void submit(e)} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="school-name-input" className="block text-xs font-semibold uppercase tracking-wide text-ink-2">
                    School / Institution Name
                  </label>
                  <input
                    id="school-name-input"
                    type="text"
                    required
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="e.g. Sharada Vidhyalaya"
                    className="mt-1.5 h-11 w-full rounded-xl border border-rule bg-paper px-3.5 text-sm text-ink placeholder:text-muted focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>

                <div>
                  <label htmlFor="school-email-input" className="block text-xs font-semibold uppercase tracking-wide text-ink-2">
                    School / Contact Email
                  </label>
                  <input
                    id="school-email-input"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="principal@school.edu"
                    className="mt-1.5 h-11 w-full rounded-xl border border-rule bg-paper px-3.5 text-sm text-ink placeholder:text-muted focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>

                <div>
                  <label htmlFor="school-details-input" className="block text-xs font-semibold uppercase tracking-wide text-ink-2">
                    Curriculum Needs &amp; Grades
                  </label>
                  <textarea
                    id="school-details-input"
                    required
                    rows={3}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="Grades, topics (AI, Robotics, Alternate Skills), or preferred schedule..."
                    className="mt-1.5 w-full rounded-xl border border-rule bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>

                {error && (
                  <p role="alert" className="text-xs font-medium text-red-600">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 disabled:opacity-60"
                >
                  <span>{busy ? "Sending request…" : "Send curriculum request"}</span>
                  <ArrowForward sx={{ fontSize: 16 }} aria-hidden />
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
