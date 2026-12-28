"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { buttonClass } from "@/components/ui/Button";
import Spinner from "@/components/ui/Spinner";
import ErrorState from "@/components/ui/ErrorState";
import WorkspacePremiumOutlined from "@mui/icons-material/WorkspacePremiumOutlined";
import VerifiedOutlined from "@mui/icons-material/VerifiedOutlined";

interface VerifiedCertificate {
  id: string;
  certificateNumber: string;
  learnerName: string;
  courseTitle: string;
  mentorNames: string;
  issuedAt: string;
  revokedAt?: string | null;
  course: { slug: string; category: string; level?: string | null; durationHours?: number | null; skillsGained: string[] };
}

export default function CertificateVerificationPage() {
  const { code } = useParams<{ code: string }>();
  const [cert, setCert] = useState<VerifiedCertificate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<{ certificate: VerifiedCertificate }>(`/learn/certificates/verify/${encodeURIComponent(code)}`)
      .then((d) => setCert(d.certificate))
      .catch((e) => setError(e instanceof Error ? e.message : "Certificate not found."))
      .finally(() => setLoading(false));
  }, [code]);

  if (loading) return <div className="grid min-h-[70vh] place-items-center"><Spinner label="Verifying certificate…" /></div>;
  if (error || !cert) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <ErrorState message={error ?? "Invalid certificate verification ID."} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:py-16 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
          <VerifiedOutlined fontSize="inherit" />
          {cert.revokedAt ? "Revoked Certificate" : "Verified Authentic Achievement"}
        </span>
        <div className="flex gap-2">
          <button type="button" onClick={() => window.print()} className={buttonClass("secondary", "sm")}>
            Print / Save PDF
          </button>
          <Link href={`/courses/${cert.course.slug}`} className={buttonClass("primary", "sm")}>
            View Course
          </Link>
        </div>
      </div>

      <article className="relative overflow-hidden rounded-2xl border-2 border-brand-600/30 bg-white p-8 shadow-sm sm:p-12">
        <div className="flex items-center justify-between border-b border-slate-200 pb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand-700">EduAltTech · Setsuzoku</p>
            <p className="mt-1 font-mono text-xs text-slate-500">Certificate ID: {cert.certificateNumber}</p>
          </div>
          <WorkspacePremiumOutlined className="text-brand-600" sx={{ fontSize: 44 }} />
        </div>

        <div className="py-10 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">This certifies that</p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl">{cert.learnerName}</h1>
          <p className="text-sm text-slate-600">has successfully completed all curriculum, project, and assessment requirements for</p>
          <h2 className="font-display text-2xl font-semibold text-brand-800">{cert.courseTitle}</h2>

          {cert.course.skillsGained.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-2">
              {cert.course.skillsGained.map((s) => (
                <span key={s} className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-ink-700">
                  {s}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-4 border-t border-slate-200 pt-6 text-xs text-slate-600 sm:grid-cols-2">
          <div>
            <p className="uppercase tracking-wider text-slate-400">Mentor(s)</p>
            <p className="mt-1 font-semibold text-ink-900">{cert.mentorNames}</p>
          </div>
          <div className="sm:text-right">
            <p className="uppercase tracking-wider text-slate-400">Issued On</p>
            <p className="mt-1 font-semibold text-ink-900">{formatDate(cert.issuedAt)}</p>
          </div>
        </div>
      </article>
    </div>
  );
}
