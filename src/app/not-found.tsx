import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-5 text-center">
      <div className="max-w-sm">
        <h1 className="text-lg font-semibold">Not found</h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-soft)]">
          That link doesn&apos;t point to anything. Check it and try again.
        </p>
        <Link href="/" className="mt-5 inline-block text-[13px] underline underline-offset-4">
          Go home
        </Link>
      </div>
    </main>
  );
}
