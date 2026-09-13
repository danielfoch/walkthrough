import { notFound } from "next/navigation";
import { NewReportForm } from "@/app/dashboard/new/NewReportForm";

export const metadata = { title: "Upload preview", robots: { index: false } };

/** The real upload/consent UI without authentication for local layout checks. */
export default function UploadPreview() {
  if (process.env.NODE_ENV === "production") notFound();
  return <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
    <h1 className="text-2xl font-semibold tracking-tight">New inspection report</h1>
    <NewReportForm />
  </main>;
}
