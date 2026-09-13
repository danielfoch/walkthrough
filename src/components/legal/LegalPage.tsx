import Link from "next/link";
import { LEGAL_EFFECTIVE_DATE, TERMS_VERSION } from "@/lib/legal";

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-16">
      <Link href="/" className="text-[13px] font-semibold uppercase tracking-[0.14em]">Walkthrough</Link>
      <nav aria-label="Legal" className="mt-6 flex flex-wrap gap-5 text-sm underline underline-offset-4">
        <Link href="/terms">Terms &amp; EULA</Link><Link href="/privacy">Privacy Notice</Link><Link href="/dashboard">Your dashboard</Link>
      </nav>
      <h1 className="mt-10 text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
      <p className="mt-3 text-[13px] text-[var(--color-ink-soft)]">Effective {LEGAL_EFFECTIVE_DATE} · Version {TERMS_VERSION}</p>
      <article className="mt-8 space-y-8 text-[15px] leading-7 text-[var(--color-ink-soft)] [&_h2]:mb-3 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-[var(--color-ink)] [&_p+p]:mt-3 [&_a]:underline [&_a]:underline-offset-2 [&_li]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">{children}</article>
    </main>
  );
}
