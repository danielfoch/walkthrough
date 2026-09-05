export const metadata = { title: "Check your email" };

export default function CheckEmail() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-16 text-center">
      <div className="max-w-sm">
        <h1 className="text-xl font-semibold">Check your email</h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[var(--color-ink-soft)]">
          We sent you a sign-in link. It expires in 24 hours — open it on whichever device you want to
          work from.
        </p>
      </div>
    </main>
  );
}
