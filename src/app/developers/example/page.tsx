import Link from "next/link";
import { ReportView } from "@/components/report/ReportView";
import type { Finding, MediaItem, Report } from "@/lib/db/schema";
import example from "../../../../integrations/walkthrough/examples/result.json";

export const dynamic = "force-static";
export const metadata = { title: "Synthetic report example", robots: { index: false, follow: false } };

const reportId = "synthetic-harness-example";
const createdAt = new Date("2026-09-19T00:00:00Z");
const imageUrl = "/harness/example/frame_001.jpg";

// Static, explicitly synthetic data. This route performs no database/API reads
// and serves only the image/PDF already prepared by the local harness helper.
const report = {
  id: reportId, slug: reportId, userId: "synthetic-example",
  propertyAddress: "Synthetic example — no property inspected",
  propertyCity: null, propertyRegion: null, propertyPostal: null,
  clientName: null, clientEmail: null, inspectionDate: null,
  termsVersion: null, termsAcceptedAt: null, modelImprovementConsent: null,
  status: "ready", source: "harness", statusMessage: null, error: null,
  videoUrl: null, videoPathname: null, videoDurationSec: example.transcript.durationSec, videoSizeBytes: null,
  audioUrl: null, audioPathname: null, transcriptProvider: "harness", transcriptExternalId: null,
  transcript: example.transcript, analysis: example.analysis, coverImageUrl: imageUrl,
  passwordHash: null, passwordHint: null, stripeSessionId: null, stripePaymentIntentId: null,
  amountCents: null, paidAt: null, publishedAt: createdAt, createdAt, updatedAt: createdAt,
} satisfies Report;

const findingRows: Finding[] = example.findings.map((finding, index) => ({
  id: finding.key, reportId, orderIndex: index, section: finding.section,
  title: finding.title, severity: finding.severity as Finding["severity"],
  whatWeFound: finding.whatWeFound, whatItMeans: finding.whatItMeans, whatToDo: finding.whatToDo,
  timestampSec: finding.timestampSec, timestampEndSec: null, transcriptQuote: null,
  glossary: null, location: null, costBand: null, createdAt,
}));

const mediaRows: MediaItem[] = [{
  id: "synthetic-source-frame", reportId, findingId: example.findings[0].key,
  type: "image", orderIndex: 0, url: imageUrl, pathname: null, posterUrl: null,
  width: 640, height: 360, durationSec: null, timestampSec: 1,
  caption: "Synthetic video test pattern at 00:01. This is not property inspection evidence.",
  source: "harness", createdAt,
}];

export default function HarnessExamplePage() {
  return <>
    <section aria-label="Synthetic demonstration notice" className="border-b border-amber-200 bg-amber-50 px-5 py-5 text-amber-950">
      <div className="mx-auto max-w-6xl">
        <Link href="/developers" className="text-xs underline">Back to AI setup</Link>
        <p className="mt-3 text-base font-semibold">Synthetic demonstration — not a real property inspection</p>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed">This example shows the actual report viewer with a screenshot and PDF prepared locally from a four-second test video. No property was inspected. It demonstrates the output format; a live ChatGPT or Claude attachment-to-report workflow has not been verified.</p>
      </div>
    </section>
    <ReportView
      report={report}
      inspector={{ name: "Synthetic demonstration", companyName: null, email: null, phone: null, licenseNumber: null }}
      findingRows={findingRows}
      mediaRows={mediaRows}
      renderedPdfUrl="/harness/example/inspection-report.pdf"
    />
  </>;
}
