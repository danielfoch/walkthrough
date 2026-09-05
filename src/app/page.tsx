import Link from "next/link";

const STEPS = [
  {
    n: "01",
    title: "Record and narrate",
    body: "Walk the property with your phone the way you already do, describing what you see out loud. No app to learn, no forms on a ladder.",
  },
  {
    n: "02",
    title: "Upload the video",
    body: "Drop the file in. We transcribe your narration, time every word, and pull out each thing you called out as a separate finding.",
  },
  {
    n: "03",
    title: "Send the report",
    body: "Your client gets a password-protected report with a photo of every issue, what it means in plain English, and what to do next.",
  },
];

export default function Home() {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-6 sm:px-8">
        <span className="text-[13px] font-semibold tracking-[0.14em] uppercase">Walkthrough</span>
        <Link
          href="/dashboard"
          className="rounded-lg bg-[var(--color-ink)] px-3.5 py-2 text-[13px] font-medium text-white transition hover:bg-black"
        >
          Sign in
        </Link>
      </header>

      <main className="mx-auto max-w-5xl px-5 sm:px-8">
        <section className="pt-16 pb-20 sm:pt-24">
          <h1 className="max-w-3xl text-[34px] leading-[1.1] font-semibold tracking-tight text-balance sm:text-[56px]">
            Talk through the house. Get the report.
          </h1>
          <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-pretty text-[var(--color-ink-soft)]">
            Record a narrated video walkthrough on your phone. Upload it. Get back a polished,
            interactive inspection report your client can actually understand — with photos pulled
            straight from the footage.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard/new"
              className="rounded-lg bg-[var(--color-ink)] px-5 py-3 text-[14px] font-medium text-white transition hover:bg-black"
            >
              Create a report
            </Link>
            <span className="text-[13px] text-[var(--color-ink-faint)]">
              Pay per report. No subscription.
            </span>
          </div>
        </section>

        <section className="grid gap-10 border-t border-[var(--color-rule)] py-16 sm:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n}>
              <span className="font-mono text-[12px] text-[var(--color-ink-faint)]">{s.n}</span>
              <h2 className="mt-2.5 text-[16px] font-semibold">{s.title}</h2>
              <p className="mt-2 text-[14.5px] leading-relaxed text-pretty text-[var(--color-ink-soft)]">
                {s.body}
              </p>
            </div>
          ))}
        </section>

        <section className="border-t border-[var(--color-rule)] py-16">
          <h2 className="text-2xl font-semibold tracking-tight">What your client receives</h2>
          <ul className="mt-6 grid max-w-3xl gap-x-10 gap-y-4 sm:grid-cols-2">
            {[
              "Every finding sorted by how urgent it actually is",
              "A photo of each issue, pulled from your footage and cleaned up",
              "Plain-English explanation of what each problem means",
              "A recommended next step and which trade to call",
              "Trade jargon decoded inline, so nothing needs Googling",
              "Password protected, and printable to PDF in one click",
            ].map((item) => (
              <li key={item} className="flex gap-2.5 text-[14.5px] leading-relaxed text-[var(--color-ink-soft)]">
                <svg
                  width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                  className="mt-1 shrink-0 text-[var(--color-accent)]" aria-hidden
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
                <span className="text-pretty">{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="mx-auto max-w-5xl border-t border-[var(--color-rule)] px-5 py-8 text-[12.5px] text-[var(--color-ink-faint)] sm:px-8">
        Walkthrough — inspection reports from narrated video.
      </footer>
    </div>
  );
}
