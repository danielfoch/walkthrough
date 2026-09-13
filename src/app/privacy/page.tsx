import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";

export const metadata = { title: "Privacy Notice" };

export default function PrivacyPage() {
  return <LegalPage title="Privacy Notice">
    <p>This notice explains the information used to provide Walkthrough and the separate, optional choice to help improve inspection models. It accompanies our <Link href="/terms">Terms of Service &amp; EULA</Link>.</p>
    <section><h2>Information used to deliver your report</h2>
      <p>We process your account email and profile, property and client details you enter, uploaded videos and audio, extracted images, transcripts, generated findings, report edits, recipient addresses and sharing settings. We also keep payment references and status, service records, and the terms version, acceptance time and model-improvement choice associated with each report. Payment details submitted in checkout are handled by Stripe; Walkthrough stores payment references rather than full card details.</p>
      <p>We use this information to authenticate you, store and process inspections, generate and display reports, deliver messages you request, administer payment, support the Service and address security or legal issues. Provide only information necessary for the inspection. Avoid recording people, personal papers, access codes or unrelated private details.</p>
    </section>
    <section><h2>Service providers and sharing</h2>
      <p>The Service uses Vercel for hosting and media storage, Neon for database storage, AssemblyAI for transcription, Anthropic for AI report generation, Stripe for payment and Resend for email. Relevant Content is sent to those providers to perform their functions, which may involve processing outside your country and is subject to their applicable service terms and privacy practices. These operational transfers are necessary to generate and deliver reports even when optional model improvement is off.</p>
      <p>You choose report recipients and control publishing. Anyone you give a report link and password to can access and further share the report. Report pages are password protected; stored media uses direct file URLs, and anyone who obtains a media URL may access that file without the report password. Treat media URLs as confidential. We may also disclose information when legally required or reasonably necessary to protect the Service and its users.</p>
    </section>
    <section><h2>Optional improvement of inspection models</h2>
      <p>The “Help make home inspections better” checkbox starts unchecked. If you select it, we may prepare anonymized examples from that report’s findings, corrections and feedback for the inspection-specific training, fine-tuning and evaluation described in <Link href="/terms#model-improvement">Section 5 of the Terms</Link>. Identifying or private information and original recordings are excluded from improvement datasets. Permission alone does not make Content anonymous: anonymization and verification must occur before any training or evaluation use.</p>
      <p>The choice is per report. Existing reports and reports created without this choice are not opted in. It is separate from AI inference used to produce the report you requested and does not authorize selling your Content, advertising use, reidentification or unrelated third-party model training.</p>
    </section>
    <section><h2>Your choices and withdrawal</h2>
      <p>On any report where you opted in, open your dashboard, select the report, and use “Withdraw model-improvement permission” under “Terms &amp; data choices.” Withdrawal stops new preparation and use linked to that report. Already irreversibly anonymized examples cannot reliably be traced back for deletion, and completed model updates cannot be undone through this control. You can continue using the reporting service.</p>
      <p>For access, correction, deletion or other privacy requests, contact the Walkthrough provider using the details in your order or service correspondence. We may need to verify your authority over the account or report. Your rights depend on applicable law; the inspector who collected information may also have separate obligations to the people concerned.</p>
    </section>
    <section><h2>Retention, security and updates</h2>
      <p>Report material is stored to make the report available and support the Service. Retention also depends on account needs, legal obligations and service-provider retention practices; we do not promise automatic deletion immediately after report generation. Deletion requests may be subject to legitimate legal, security, payment-record and backup-retention requirements. Consent and withdrawal records may be retained to document your choices.</p>
      <p>Account sessions and report-access cookies support sign-in and password-protected report access. No storage or transmission method can guarantee absolute security. Keep access credentials and report links secure. We will publish material changes to this notice and obtain a new choice where required before expanding optional improvement purposes.</p>
    </section>
  </LegalPage>;
}
