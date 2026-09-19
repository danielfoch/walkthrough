import Link from "next/link";

const LINKS = [
  { href: "/checklist", label: "Checklist" },
  { href: "/learn", label: "Training" },
  { href: "/guides", label: "Guides" },
  { href: "/developers", label: "Connect AI" },
];

/** Header for the free, public pages: checklist, training, guides, certificates. */
export function SiteHeader({ current }: { current?: string }) {
  return (
    <header className="no-print flex flex-wrap items-center justify-between gap-4">
      <Link href="/" className="text-[13px] font-semibold tracking-[0.14em] uppercase">Walkthrough</Link>
      <nav className="flex items-center gap-4 text-[13px]" aria-label="Free resources">
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={current === l.href ? "page" : undefined}
            className={current === l.href ? "font-medium text-[var(--color-ink)]" : "text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]"}
          >
            {l.label}
          </Link>
        ))}
        <Link href="/dashboard/new" className="rounded-lg bg-[var(--color-ink)] px-3.5 py-2 font-medium text-white">Create a report</Link>
      </nav>
    </header>
  );
}
