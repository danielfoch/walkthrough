import { and, desc, eq, gt, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { apiTokens, deviceCodes } from "@/lib/db/schema";
import { PAIR_CODE_MINUTES } from "@/lib/mobile-auth";
import { createPairCode, revokeToken } from "./actions";

export const metadata: Metadata = { title: "Phone app · Walkthrough" };
export const dynamic = "force-dynamic";

/**
 * Pair a phone with this account. The code is short-lived and single-use; the
 * phone keeps a token until it is revoked here.
 */
export default async function PhoneAppPage() {
  const user = await requireUser();
  if (!user) redirect("/signin?next=/dashboard/app");
  const now = new Date();
  const [code] = await db
    .select()
    .from(deviceCodes)
    .where(and(eq(deviceCodes.userId, user.id), isNull(deviceCodes.redeemedAt), gt(deviceCodes.expiresAt, now)))
    .orderBy(desc(deviceCodes.createdAt))
    .limit(1);
  const devices = await db
    .select()
    .from(apiTokens)
    .where(and(eq(apiTokens.userId, user.id), isNull(apiTokens.revokedAt)))
    .orderBy(desc(apiTokens.createdAt));

  const minutesLeft = code ? Math.max(1, Math.round((code.expiresAt.getTime() - now.getTime()) / 60_000)) : 0;

  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">The phone app</h1>
        <p className="mt-2 max-w-xl text-[15px] leading-6 text-[var(--color-ink-soft)]">
          Walkthrough for iPhone, iPad and Android walks you through the house stop by stop, tells you what to look at and what to say, records as you go, and uploads straight from the phone. Pay and publish here on the web, same as a browser upload.
        </p>
      </header>

      <section className="rounded-2xl border border-[var(--color-line)] bg-white p-6">
        <h2 className="text-base font-semibold">Connect a phone</h2>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-[14px] leading-6 text-[var(--color-ink-soft)]">
          <li>Open the Walkthrough app and tap <strong>Connect to your dashboard</strong>.</li>
          <li>Type the code below. It works once and expires in {PAIR_CODE_MINUTES} minutes.</li>
        </ol>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          {code ? (
            <div className="rounded-xl border border-dashed border-[var(--color-line)] bg-[var(--color-paper)] px-6 py-4 font-mono text-[34px] font-semibold tracking-[0.35em]">{code.code}</div>
          ) : (
            <p className="text-[14px] text-[var(--color-ink-soft)]">No active code.</p>
          )}
          <form action={createPairCode}>
            <button className="rounded-lg bg-[var(--color-ink)] px-4 py-2.5 text-[14px] font-medium text-white">{code ? "New code" : "Generate a code"}</button>
          </form>
          {code ? <span className="text-[13px] text-[var(--color-ink-faint)]">expires in about {minutesLeft} min</span> : null}
        </div>
      </section>

      <section className="rounded-2xl border border-[var(--color-line)] bg-white p-6">
        <h2 className="text-base font-semibold">Connected phones</h2>
        {devices.length === 0 ? (
          <p className="mt-2 text-[14px] text-[var(--color-ink-soft)]">None yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-[var(--color-line)]">
            {devices.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-4 py-3 text-[14px]">
                <div>
                  <div className="font-medium">{d.label || "Phone"}</div>
                  <div className="text-[12px] text-[var(--color-ink-faint)]">
                    connected {d.createdAt.toLocaleDateString()}{d.lastUsedAt ? ` · last used ${d.lastUsedAt.toLocaleDateString()}` : ""}
                  </div>
                </div>
                <form action={revokeToken}>
                  <input type="hidden" name="id" value={d.id} />
                  <button className="rounded-lg border border-[var(--color-line)] px-3 py-1.5 text-[13px] hover:bg-[var(--color-paper)]">Disconnect</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="text-[13px] leading-6 text-[var(--color-ink-faint)]">
        <p>Getting the app: it isn't in the App Store or Google Play yet. It runs today as an Expo development build from the <code>mobile/</code> folder of the project.</p>
      </section>
    </div>
  );
}
