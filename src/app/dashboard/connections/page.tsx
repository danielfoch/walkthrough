import Link from "next/link";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { harnessKeys, oauthConnections } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { env } from "@/lib/env";
import { KeyForm } from "./KeyForm";
import { revokeConnectionKey, revokeOAuthConnection } from "./actions";

export const dynamic = "force-dynamic";
export default async function ConnectionsPage() {
  const user = await requireUser();
  if (!user) return null;
  const [keys, connections] = await Promise.all([
    db.select({ id: harnessKeys.id, label: harnessKeys.label, createdAt: harnessKeys.createdAt, expiresAt: harnessKeys.expiresAt, revokedAt: harnessKeys.revokedAt, lastUsedAt: harnessKeys.lastUsedAt })
      .from(harnessKeys).where(and(eq(harnessKeys.userId, user.id), isNull(harnessKeys.oauthConnectionId))).orderBy(desc(harnessKeys.createdAt)).limit(50),
    db.select({ id: oauthConnections.id, label: oauthConnections.label, createdAt: oauthConnections.createdAt, revokedAt: oauthConnections.revokedAt })
      .from(oauthConnections).where(eq(oauthConnections.userId, user.id)).orderBy(desc(oauthConnections.createdAt)).limit(50),
  ]);
  return <>
    <p className="text-xs font-semibold uppercase tracking-widest text-[var(--color-accent)]">Your video. Your AI. Your report.</p>
    <h1 className="mt-3 text-3xl font-semibold tracking-tight">Connect your inspection workflow</h1>
    <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--color-ink-soft)]">Drop your walkthrough into a connected agent that can work with video. It transcribes, captures the evidence, and prepares your report. Walkthrough gives it a home you can review and share.</p>
    <section className="mt-8 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-6"><h2 className="text-lg font-semibold">Connect from ChatGPT, Claude or another MCP app</h2><p className="mt-3 text-sm leading-relaxed text-[var(--color-ink-soft)]">Add the URL below as a custom MCP connector in your app, sign into Walkthrough, and approve access. Install the processing skill in a workspace that can read and process your video.</p><code className="mt-4 block break-all text-sm">{env.appUrl}/mcp</code><p className="mt-3 text-xs text-[var(--color-ink-faint)]">Video and tool support varies by app and plan. API keys below are an alternative for code agents and direct API clients.</p></section>
    <div className="mt-8 grid gap-8 lg:grid-cols-2">
      <section className="rounded-2xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-6">
        <h2 className="mb-5 text-lg font-semibold">1. Create a connection</h2><KeyForm />
      </section>
      <section className="rounded-2xl border border-[var(--color-rule)] p-6">
        <h2 className="text-lg font-semibold">2. Add Walkthrough to your agent</h2>
        <p className="mt-3 text-sm leading-relaxed text-[var(--color-ink-soft)]">Install the processing skill and save the API key as <code>WALKTHROUGH_API_KEY</code> and the site URL as <code>WALKTHROUGH_API_URL</code>. Use the included Python helper or your agent’s authenticated tools.</p>
        <dl className="mt-5 space-y-4 text-sm">
          <div><dt className="font-medium">Site URL</dt><dd className="mt-1 break-all font-mono text-xs">{env.appUrl}</dd></div>
          <div><dt className="font-medium">MCP endpoint</dt><dd className="mt-1 break-all font-mono text-xs">{env.appUrl}/mcp</dd></div>
        </dl>
        <div className="mt-5 flex flex-wrap gap-4 text-sm underline"><a href="/harness/walkthrough-harness.zip" download>Download skill + helper</a><Link href="/developers">Setup guide</Link><a href="/api/v1/openapi">OpenAPI schema</a></div>
        <h2 className="mt-8 text-lg font-semibold">3. Drop in your video</h2>
        <p className="mt-3 rounded-lg bg-[var(--color-paper)] p-4 text-sm leading-relaxed">“Turn this inspection video into a Walkthrough report. Process it here, keep the original video here, and send me the review link.”</p>
        <p className="mt-4 text-xs leading-relaxed text-[var(--color-ink-faint)]">Your agent checks video access, transcription, image extraction and upload capability first. Ordinary chat upload support varies. Connectors alone don’t add video-processing tools.</p>
      </section>
    </div>
    <section className="mt-10"><h2 className="text-lg font-semibold">Your connections</h2>
      {connections.length > 0 && <ul className="mt-4 divide-y divide-[var(--color-rule)]">{connections.map(connection => <li key={connection.id} className="flex items-center justify-between gap-4 py-4"><div><p className="text-sm font-medium">{connection.label}</p><p className="mt-1 text-xs text-[var(--color-ink-faint)]">{connection.revokedAt ? "Revoked" : "Connected app"}</p></div>{!connection.revokedAt && <form action={revokeOAuthConnection}><input name="id" type="hidden" value={connection.id} /><button className="rounded-lg border border-[var(--color-rule)] px-3 py-2 text-xs">Disconnect</button></form>}</li>)}</ul>}
      {!keys.length && !connections.length ? <p className="mt-3 text-sm text-[var(--color-ink-soft)]">No connections yet.</p> : <ul className="mt-4 divide-y divide-[var(--color-rule)]">
        {keys.map(key => <li key={key.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
          <div><p className="text-sm font-medium">{key.label}</p><p className="mt-1 text-xs text-[var(--color-ink-faint)]">{key.revokedAt ? "Revoked" : key.expiresAt.getTime() <= Date.now() ? "Expired" : `Expires ${key.expiresAt.toLocaleDateString("en-CA", { timeZone: "UTC" })}`} · {key.lastUsedAt ? `Last used ${key.lastUsedAt.toLocaleDateString("en-CA", { timeZone: "UTC" })}` : "Never used"}</p></div>
          {!key.revokedAt && <form action={revokeConnectionKey}><input name="id" type="hidden" value={key.id} /><button className="rounded-lg border border-[var(--color-rule)] px-3 py-2 text-xs">Revoke key</button></form>}
        </li>)}
      </ul>}
    </section>
  </>;
}
