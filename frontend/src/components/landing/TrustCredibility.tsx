import Image from "next/image";
import Link from "next/link";
import ArrowForward from "@mui/icons-material/ArrowForward";
import PartnerStrip from "./PartnerStrip";

export default function TrustCredibility() {
  return (
    <section aria-labelledby="trust-heading" className="home-section border-y border-rule bg-paper-2">
      <div className="home-shell">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
          <div>
            <h2
              id="trust-heading"
              className="max-w-xl font-display text-section font-semibold leading-[1.05] tracking-tight text-ink-900"
            >
              MSME registered. Teaching in Kakinada.
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-ink-2 sm:text-base">
              Government registration, partner schools, working mentors, and open notes sit behind every course.
            </p>
            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
              <Link
                href="/partners"
                className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700 transition-colors hover:text-brand-800"
              >
                School partnerships
                <ArrowForward fontSize="inherit" aria-hidden />
              </Link>
              <Link
                href="/team"
                className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700 transition-colors hover:text-brand-800"
              >
                Meet the team
                <ArrowForward fontSize="inherit" aria-hidden />
              </Link>
            </div>
          </div>

          <dl className="home-proof__facts">
            <div className="home-proof__fact flex items-start gap-3">
              <Image
                src="/media/logos/msme-seeklogo.png"
                alt="Ministry of MSME, Government of India"
                width={40}
                height={40}
                className="h-10 w-10 shrink-0 object-contain"
                loading="lazy"
              />
              <div>
                <dt className="font-display text-base font-semibold text-ink-900">MSME registered</dt>
                <dd className="mt-1 text-xs leading-relaxed text-ink-2">Government of India</dd>
              </div>
            </div>
            <div className="home-proof__fact">
              <dt className="font-display text-base font-semibold text-ink-900">Partner classrooms</dt>
              <dd className="mt-1 text-xs leading-relaxed text-ink-2">Learning across Kakinada</dd>
            </div>
            <div className="home-proof__fact">
              <dt className="font-display text-base font-semibold text-ink-900">Live sessions</dt>
              <dd className="mt-1 text-xs leading-relaxed text-ink-2">Online and in person</dd>
            </div>
          </dl>
        </div>

        <div className="home-proof__partners">
          <PartnerStrip className="bg-transparent" divider={false} scroll={false} showAll={false} flush />
        </div>
      </div>
    </section>
  );
}
