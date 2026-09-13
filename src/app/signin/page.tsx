import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signIn } from "@/lib/auth";

export const metadata = { title: "Sign in" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next } = await searchParams;
  // Only same-site paths may be used as a return destination.
  const redirectTo = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  const session = await auth();
  if (session?.user) redirect(redirectTo);

  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-16">
      <div className="w-full max-w-sm">
        <p className="text-[13px] font-semibold tracking-[0.14em] uppercase">Walkthrough</p>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-soft)]">
          We&apos;ll email you a link. No password to remember on a job site.
        </p>

        <form
          action={async (formData: FormData) => {
            "use server";
            await signIn("resend", {
              email: String(formData.get("email") ?? ""),
              redirectTo,
            });
          }}
          className="mt-7"
        >
          <label htmlFor="email" className="sr-only">
            Email address
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@inspectionco.com"
            className="w-full rounded-lg border border-[var(--color-rule)] bg-white px-3.5 py-2.5 text-sm outline-none placeholder:text-[var(--color-ink-faint)] focus:border-[var(--color-ink)] focus:ring-2 focus:ring-[var(--color-ink)]/10"
          />
          <button
            type="submit"
            className="mt-3 w-full rounded-lg bg-[var(--color-ink)] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-black"
          >
            Email me a sign-in link
          </button>
        </form>

        <p className="mt-5 text-[12.5px] text-[var(--color-ink-soft)]">
          <Link href="/terms" className="underline">Terms &amp; EULA</Link> · <Link href="/privacy" className="underline">Privacy Notice</Link>
        </p>

        {error && (
          <p role="alert" className="mt-3 text-[13px] text-[var(--color-sev-safety)]">
            Something went wrong sending that link. Try again.
          </p>
        )}
      </div>
    </main>
  );
}
