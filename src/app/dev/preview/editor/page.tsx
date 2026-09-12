import { notFound } from "next/navigation";
import { makeFixture } from "@/lib/dev/fixtures";
import { ReportEditor } from "@/app/dashboard/reports/[id]/ReportEditor";
import { ReportEditingState } from "@/app/dashboard/reports/[id]/ReportEditingState";

export const metadata = { title: "Editor preview", robots: { index: false } };

/** Renders the inspector's editor against fixtures. Saves will fail (no database) — layout only. */
export default function EditorPreview() {
  if (process.env.NODE_ENV === "production") notFound();
  const { report, findingRows, mediaRows } = makeFixture();
  return (
    <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
      <ReportEditingState>
        <ReportEditor reportId={report.id} analysis={report.analysis} findings={findingRows} media={mediaRows} />
      </ReportEditingState>
    </main>
  );
}
