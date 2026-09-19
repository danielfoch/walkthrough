import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/lib/auth";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/signin");

  return (
    <div className="min-h-dvh">
      <header className="border-b border-[var(--color-rule)] bg-[var(--color-paper)]">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-5 py-3.5 sm:px-8">
          <Link href="/dashboard" className="text-[13px] font-semibold tracking-[0.14em] uppercase">
            Walkthrough
          </Link>
          <div className="ml-auto flex items-center gap-4">
            <Link href="/dashboard/connections" className="text-[12.5px] text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]">AI connections</Link>
            <Link
              href="/dashboard/app"
              className="text-[12.5px] text-[var(--color-ink-soft)] transition hover:text-[var(--color-ink)]"
            >
              Phone app
            </Link>
            <Link
              href="/dashboard/system"
              className="text-[12.5px] text-[var(--color-ink-soft)] transition hover:text-[var(--color-ink)]"
            >
              System
            </Link>
            <span className="hidden text-[12.5px] text-[var(--color-ink-faint)] sm:inline">
              {session.user.email}
            </span>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/" });
              }}
            >
              <button className="text-[12.5px] text-[var(--color-ink-soft)] transition hover:text-[var(--color-ink)]">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8">{children}</main>
      <footer className="mx-auto flex max-w-5xl gap-5 px-5 pb-8 text-[12.5px] text-[var(--color-ink-soft)] sm:px-8">
        <Link href="/terms" className="underline">Terms &amp; EULA</Link>
        <Link href="/privacy" className="underline">Privacy Notice</Link>
      </footer>
    </div>
  );
}
