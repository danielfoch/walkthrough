import { notFound } from "next/navigation";
import { makeFixture } from "@/lib/dev/fixtures";
import { ReportView } from "@/components/report/ReportView";

export const metadata = { title: "Report preview", robots: { index: false } };

/**
 * Design harness for the client-facing report. Renders the real component
 * against fixtures so layout and typography can be worked on without
 * generating (and paying for) a report. Not reachable in production.
 */
export default function PreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  const { report, inspector, findingRows, mediaRows } = makeFixture();
  return (
    <ReportView
      report={report}
      inspector={{
        name: inspector.name,
        email: inspector.email,
        companyName: inspector.companyName,
        phone: inspector.phone,
        licenseNumber: inspector.licenseNumber,
      }}
      findingRows={findingRows}
      mediaRows={mediaRows}
    />
  );
}
