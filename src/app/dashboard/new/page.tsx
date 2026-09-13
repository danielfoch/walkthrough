import { NewReportForm } from "./NewReportForm";

export const metadata = { title: "New report" };

export default function NewReportPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">New report</h1>
      <p className="mt-2 max-w-lg text-[14.5px] leading-relaxed text-[var(--color-ink-soft)]">
        Tell us about the property, then upload your walkthrough videos. Narrate as you walk — every
        issue you call out becomes a finding with its own photo.
      </p>
      <NewReportForm />
    </>
  );
}
