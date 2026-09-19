import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata = { title: "Connect your AI" };
export default function DevelopersPage() {
  return <main className="mx-auto max-w-5xl px-5 py-8 sm:px-8">
    <SiteHeader current="/developers" />
    <section className="max-w-3xl py-20">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--color-accent)]">Walkthrough for your AI</p>
      <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">One video.<br />A report worth sharing.</h1>
      <p className="mt-6 max-w-xl text-lg leading-relaxed text-[var(--color-ink-soft)]">Let your agent do the inspection paperwork. Keep video processing in your AI workspace, then bring the finished result to Walkthrough.</p>
      <div className="mt-8 flex flex-wrap gap-4"><Link href="/dashboard/connections" className="rounded-lg bg-[var(--color-ink)] px-5 py-3 text-sm font-medium text-white">Connect your AI</Link><a href="/harness/walkthrough-harness.zip" className="rounded-lg border border-[var(--color-rule)] px-5 py-3 text-sm" download>Get the processing skill</a></div>
      <p className="mt-5 text-sm text-[var(--color-ink-soft)]"><Link href="/developers/example" className="underline">View a synthetic example report</Link> — see the finished layout and locally prepared PDF without signing in.</p>
    </section>
    <ol className="grid gap-8 border-y border-[var(--color-rule)] py-10 md:grid-cols-3">
      {[
        ["01", "Drop it in", "Give your connected agent the inspection video and property details. It checks that its workspace can process the file."],
        ["02", "Let your AI prepare it", "Transcription, timestamps, findings, real screenshots, and an optional PDF are produced inside your agent’s workspace."],
        ["03", "Review and share", "Open your report on Walkthrough. Edit the findings, then publish a password-protected link when it’s ready."],
      ].map(([n,title,body]) => <li key={n}><p className="font-mono text-xs text-[var(--color-accent)]">{n}</p><h2 className="mt-3 text-lg font-semibold">{title}</h2><p className="mt-3 text-sm leading-relaxed text-[var(--color-ink-soft)]">{body}</p></li>)}
    </ol>
    <div className="grid gap-12 py-14 md:grid-cols-2">
      <section><h2 className="text-xl font-semibold">Works with capable agents</h2><p className="mt-4 text-sm leading-relaxed text-[var(--color-ink-soft)]">Use a code-capable workspace such as Codex, Claude Code, Grok Bot or Muse when it provides video tools and outbound requests. The included skill checks the actual session before starting.</p><p className="mt-4 text-sm leading-relaxed text-[var(--color-ink-soft)]">For chat clients, add this site’s <code>/mcp</code> endpoint as a custom connector and approve access in Walkthrough. A connection by itself cannot grant video access or install codecs. Your session must also be able to prepare and send the completed artifacts.</p></section>
      <section><h2 className="text-xl font-semibold">A small, portable API</h2><p className="mt-4 text-sm leading-relaxed text-[var(--color-ink-soft)]">Create an inspection, upload the completed images and PDF, submit the report, and get its review link. Retries reuse the same inspection. Source video and audio stay in the agent’s workspace.</p><div className="mt-5 flex flex-wrap gap-5 text-sm underline"><a href="/api/v1/openapi">OpenAPI</a><a href="/api/v1/capabilities">Capabilities &amp; limits</a><a href="/harness/SKILL.md">Read the skill</a></div></section>
    </div>
    <section className="mb-12 rounded-2xl bg-[var(--color-paper)] p-6 sm:p-8"><h2 className="text-lg font-semibold">Quick setup for code agents</h2><ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-[var(--color-ink-soft)]"><li>Create an API key under Dashboard → AI connections.</li><li>Install the skill and helper in your agent’s workspace. Save your key in its secret settings.</li><li>Set <code>WALKTHROUGH_API_URL</code> to this site and <code>WALKTHROUGH_API_KEY</code> to your connection key.</li><li>Attach your video and ask for a Walkthrough report. Your agent returns the review link after upload.</li></ol><p className="mt-5 text-xs text-[var(--color-ink-faint)]">If the workspace cannot send files to the API, download the completed bundle and publish it with the helper from a computer that can. No server video-processing fallback is used.</p></section>
  </main>;
}
