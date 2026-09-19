import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { validateAuthorizationRequest } from "@/lib/harness/oauth";
import { TERMS_VERSION } from "@/lib/legal";
import { authorizeConnection } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Connect your AI", robots: { index: false, follow: false } };

export default async function AuthorizePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  let validated;
  try { validated = await validateAuthorizationRequest(raw); }
  catch {
    return <main className="mx-auto max-w-lg px-5 py-20"><Link href="/" className="text-xs font-semibold tracking-widest">WALKTHROUGH</Link><h1 className="mt-8 text-2xl font-semibold">This connection request isn’t valid</h1><p className="mt-4 text-sm leading-relaxed text-[var(--color-ink-soft)]">Return to your AI app and start the connection again.</p></main>;
  }
  const { client, request } = validated;
  const user = await requireUser();
  const query = new URLSearchParams(Object.entries(request).filter((pair): pair is [string, string] => typeof pair[1] === "string"));
  if (!user) redirect(`/signin?next=${encodeURIComponent(`/oauth/authorize?${query}`)}`);
  return <main className="mx-auto max-w-lg px-5 py-14">
    <Link href="/" className="text-xs font-semibold tracking-widest">WALKTHROUGH</Link>
    <h1 className="mt-10 text-3xl font-semibold tracking-tight">Connect {client.clientName}</h1>
    <p className="mt-4 text-sm leading-relaxed text-[var(--color-ink-soft)]">This app is asking to access the AI-prepared inspection reports in your Walkthrough account.</p>
    <div className="mt-6 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-5 text-sm">
      <p className="font-medium">{user.email ?? "Your signed-in account"}</p>
      <ul className="mt-4 list-disc space-y-2 pl-5 text-[var(--color-ink-soft)]"><li>Create reports and upload finished evidence.</li><li>Read your imported reports and their sharing credentials.</li><li>Publish reports when you approve the result.</li></ul>
      <p className="mt-5 break-all border-t border-[var(--color-rule)] pt-4 text-xs text-[var(--color-ink-faint)]">App name supplied by the client. You’ll return to {new URL(request.redirect_uri).origin}.</p>
    </div>
    <form action={authorizeConnection} className="mt-6">
      <input type="hidden" name="request" value={JSON.stringify(request)} />
      <input type="hidden" name="termsVersion" value={TERMS_VERSION} />
      <label className="flex items-start gap-3 text-sm leading-relaxed text-[var(--color-ink-soft)]"><input name="termsAccepted" type="checkbox" required className="mt-1" /><span>I accept the <Link href="/terms" target="_blank" className="underline">Terms &amp; EULA</Link> and acknowledge the <Link href="/privacy" target="_blank" className="underline">Privacy Notice</Link> for reports this connection submits. I have permission to upload the inspection evidence.</span></label>
      <p className="mt-4 text-xs leading-relaxed text-[var(--color-ink-faint)]">Model improvement stays off. You can revoke this connection from your dashboard at any time. Your original video is processed inside your AI workspace.</p>
      <div className="mt-7 flex gap-3"><button name="decision" value="allow" className="rounded-lg bg-[var(--color-ink)] px-5 py-3 text-sm font-medium text-white">Connect app</button><button name="decision" value="deny" formNoValidate className="rounded-lg border border-[var(--color-rule)] px-5 py-3 text-sm">Cancel</button></div>
    </form>
  </main>;
}
