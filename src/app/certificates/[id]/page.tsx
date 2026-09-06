import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { db, certificates } from "@/lib/db";
import { CERTIFICATE_TITLE, COURSE_STATS, EXAM } from "@/lib/course";
import { PrintButton } from "@/components/report/PrintButton";

export const metadata: Metadata = { title: "Certificate", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Public. Anyone with the code can confirm a certificate is real, who holds it, and when it was issued. */
export default async function CertificatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [cert] = await db.select().from(certificates).where(eq(certificates.id, id.toUpperCase()));
  if (!cert) notFound();
  const percent = Math.round((cert.score / cert.total) * 100);
  const issued = cert.issuedAt.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

  return (
    <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
      <div className="no-print flex items-center justify-between gap-4">
        <Link href="/learn" className="text-[13px] font-semibold tracking-[0.14em] uppercase">Walkthrough</Link>
        <PrintButton />
      </div>

      <article className="mt-8 rounded-2xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-8 sm:p-12 print:border-2 print:border-black">
        <p className="text-[11px] font-semibold tracking-[0.18em] text-[var(--color-ink-faint)] uppercase">Walkthrough Training</p>
        <h1 className="mt-6 text-[13px] font-semibold tracking-[0.12em] text-[var(--color-ink-soft)] uppercase">{CERTIFICATE_TITLE}</h1>

        <p className="mt-10 text-[14px] text-[var(--color-ink-soft)]">This certifies that</p>
        <p className="mt-2 text-[34px] leading-[1.1] font-semibold tracking-tight sm:text-[42px]">{cert.holderName}</p>
        <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-[var(--color-ink-soft)]">
          completed the {COURSE_STATS.modules}-module Home Inspection Fundamentals course and passed the final examination
          with a score of <b className="text-[var(--color-ink)]">{percent}%</b> ({cert.score} of {cert.total}; pass mark {EXAM.passPercent}%).
        </p>

        <dl className="mt-10 grid gap-6 text-[13px] sm:grid-cols-3">
          <div><dt className="text-[var(--color-ink-faint)]">Issued</dt><dd className="mt-0.5 font-medium">{issued}</dd></div>
          <div><dt className="text-[var(--color-ink-faint)]">Verification code</dt><dd className="mt-0.5 font-mono font-medium tracking-wider">{cert.id}</dd></div>
          <div><dt className="text-[var(--color-ink-faint)]">Verify at</dt><dd className="mt-0.5 font-medium break-all">walkthrough…/certificates/{cert.id}</dd></div>
        </dl>

        {cert.revokedAt && (
          <p className="mt-8 rounded-lg bg-[var(--color-sev-safety-bg)] px-4 py-3 text-[13px] font-medium text-[var(--color-sev-safety)]">
            This certificate was revoked on {cert.revokedAt.toLocaleDateString("en-US", { timeZone: "UTC" })}.
          </p>
        )}

        <p className="mt-10 border-t border-[var(--color-rule)] pt-5 text-[11.5px] leading-relaxed text-[var(--color-ink-faint)]">
          This certificate records completion of a free educational course. It is not a licence to perform home
          inspections and does not represent approval by any licensing body or professional association. Licensing
          requirements are set by each state or province.
        </p>
      </article>

      <p className="no-print mt-6 text-center text-[13px] text-[var(--color-ink-faint)]">
        Verified: this code is on record and matches the name and date shown. <Link href="/learn" className="underline underline-offset-2">About the course</Link>
      </p>
    </div>
  );
}
