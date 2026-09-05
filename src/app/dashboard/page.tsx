import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, reports } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { formatAddress, STATUS_COPY } from "@/lib/domain";

export const metadata = { title: "Your reports" };
export const dynamic = "force-dynamic";

const DOT: Record<string, string> = {
  review: "bg-[var(--color-sev-major)]",
  ready: "bg-[var(--color-accent)]",
  failed: "bg-[var(--color-sev-safety)]",
};

export default async function Dashboard() {
  const user = await requireUser();
  const rows = user
    ? await db.select().from(reports).where(eq(reports.userId, user.id)).orderBy(desc(reports.createdAt))
    : [];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Your reports</h1>
        <Link
          href="/dashboard/new"
          className="rounded-lg bg-[var(--color-ink)] px-4 py-2 text-[13px] font-medium text-white transition hover:bg-black"
        >
          New report
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-[var(--color-rule)] p-12 text-center">
          <p className="text-[15px] font-medium">No reports yet</p>
          <p className="mx-auto mt-1.5 max-w-sm text-[14px] leading-relaxed text-[var(--color-ink-soft)]">
            Record a narrated walkthrough on your phone, then upload it here.
          </p>
          <Link
            href="/dashboard/new"
            className="mt-5 inline-block rounded-lg bg-[var(--color-ink)] px-4 py-2 text-[13px] font-medium text-white transition hover:bg-black"
          >
            Create your first report
          </Link>
        </div>
      ) : (
        <ul className="mt-7 divide-y divide-[var(--color-rule)] overflow-hidden rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)]">
          {rows.map((r) => {
            const copy = STATUS_COPY[r.status] ?? { label: r.status, detail: "", pct: 0 };
            return (
              <li key={r.id}>
                <Link
                  href={`/dashboard/reports/${r.id}`}
                  className="flex items-center gap-4 px-5 py-4 transition hover:bg-[var(--color-canvas)]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-medium">{formatAddress(r)}</p>
                    <p className="mt-0.5 truncate text-[12.5px] text-[var(--color-ink-faint)]">
                      {r.clientName ? `${r.clientName} · ` : ""}
                      {r.createdAt.toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  <span className="flex shrink-0 items-center gap-1.5 text-[12.5px] text-[var(--color-ink-soft)]">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${DOT[r.status] ?? "bg-[var(--color-ink-faint)]"}`}
                      aria-hidden
                    />
                    {copy.label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
