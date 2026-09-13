import Link from "next/link";

/** Unchecked by default. The surrounding form/fieldset controls submission and disabling. */
export function ConsentFields() {
  return (
    <div className="space-y-4 rounded-xl border border-[var(--color-rule)] bg-white p-5 text-[13px] leading-relaxed">
      <div className="flex items-start gap-3">
        <input id="termsAccepted" name="termsAccepted" type="checkbox" required className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-ink)]" />
        <label htmlFor="termsAccepted">
          I agree to the <Link href="/terms" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Terms of Service &amp; EULA</Link> and
          acknowledge the <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Privacy Notice</Link>.
          I have permission to upload this inspection and share it with the recipients I select.
        </label>
      </div>
      <div className="border-t border-[var(--color-rule-soft)] pt-4">
        <div className="flex items-start gap-3">
          <input id="modelImprovement" name="modelImprovement" type="checkbox" aria-describedby="model-improvement-details" className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-ink)]" />
          <label htmlFor="modelImprovement" className="font-medium">Help make home inspections better <span className="font-normal">(optional)</span></label>
        </div>
        <p id="model-improvement-details" className="mt-2 pl-7 text-[var(--color-ink-soft)]">
          Allow Walkthrough to use anonymized inspection findings, report corrections and feedback from this report to train, evaluate and improve its inspection AI models.
          No names, contact details, property addresses, identifiable images or voices, or other private information may be used for this purpose.
          Your choice does not affect your report or price. Withdraw anytime from this report in your dashboard.
          {" "}<Link href="/terms#model-improvement" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Read the full model-improvement terms</Link>.
        </p>
      </div>
    </div>
  );
}
