import "server-only";
import { Resend } from "resend";
import { env } from "./env";
import { parseRecipientEmails } from "./recipients";

function client() {
  return new Resend(env.resendKey);
}

const shell = (title: string, body: string) => `
<div style="font-family:ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;max-width:520px;margin:0 auto;padding:32px 24px;color:#1c1917">
  <div style="font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:#78716c;margin-bottom:24px">Walkthrough</div>
  <h1 style="font-size:22px;line-height:1.3;margin:0 0 16px;font-weight:600">${title}</h1>
  ${body}
  <hr style="border:none;border-top:1px solid #e7e5e4;margin:32px 0 16px"/>
  <p style="font-size:12px;color:#a8a29e;margin:0">Sent by Walkthrough on behalf of your home inspector.</p>
</div>`;

const button = (href: string, label: string) =>
  `<p style="margin:24px 0"><a href="${href}" style="background:#1c1917;color:#fafaf9;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:500;display:inline-block">${label}</a></p>`;

export async function sendReportReadyForReview(args: {
  to: string;
  address: string;
  reportId: string;
  findingCount: number;
}) {
  return client().emails.send({
    from: env.fromEmail,
    to: args.to,
    subject: `Ready for your review — ${args.address}`,
    html: shell(
      "Your report is ready to review",
      `<p style="line-height:1.6;margin:0 0 8px">We pulled <strong>${args.findingCount} findings</strong> out of your walkthrough of <strong>${args.address}</strong>, each with a photo and a plain-English explanation.</p>
       <p style="line-height:1.6;margin:0 0 8px;color:#57534e">Nothing has been sent to your client yet. Read it through, fix anything that needs fixing, and publish when you're happy.</p>
       ${button(`${env.appUrl}/dashboard/reports/${args.reportId}`, "Review and publish")}`,
    ),
  });
}

export async function sendReportReadyToInspector(args: {
  to: string;
  address: string;
  reportId: string;
  slug: string;
  password: string;
}) {
  const link = `${env.appUrl}/r/${args.slug}`;
  return client().emails.send({
    from: env.fromEmail,
    to: args.to,
    subject: `Published — ${args.address}`,
    html: shell(
      "Your report is live",
      `<p style="line-height:1.6;margin:0 0 8px">The inspection report for <strong>${args.address}</strong> is published. Keeping the link and password here so you can find them later.</p>
       ${button(`${env.appUrl}/dashboard/reports/${args.reportId}`, "Open in dashboard")}
       <p style="line-height:1.6;margin:0 0 4px;font-size:14px;color:#57534e">Client link</p>
       <p style="margin:0 0 16px;font-size:14px"><a href="${link}" style="color:#1c1917">${link}</a></p>
       <p style="line-height:1.6;margin:0 0 4px;font-size:14px;color:#57534e">Password</p>
       <p style="margin:0;font-family:ui-monospace,monospace;font-size:16px;background:#f5f5f4;padding:10px 14px;border-radius:6px;display:inline-block">${args.password}</p>`,
    ),
  });
}

export async function sendReportReadyToClient(args: {
  to: string;
  clientName: string | null;
  address: string;
  slug: string;
  password: string;
  inspectorName: string;
}) {
  const recipients = parseRecipientEmails(args.to);
  if (!recipients.ok) throw new Error(recipients.error);
  if (recipients.emails.length === 0) throw new Error("At least one recipient email address is required.");
  const link = `${env.appUrl}/r/${args.slug}`;
  return client().emails.send({
    from: env.fromEmail,
    to: recipients.emails,
    subject: `Your inspection report — ${args.address}`,
    html: shell(
      `Your inspection report is ready`,
      `<p style="line-height:1.6;margin:0 0 16px">${args.clientName ? `Hi ${args.clientName},` : "Hi,"} your inspection report for <strong>${args.address}</strong> is ready to read.</p>
       ${button(link, "Open your report")}
       <p style="line-height:1.6;margin:0 0 4px;font-size:14px;color:#57534e">You'll need this password</p>
       <p style="margin:0 0 20px;font-family:ui-monospace,monospace;font-size:16px;background:#f5f5f4;padding:10px 14px;border-radius:6px;display:inline-block">${args.password}</p>
       <p style="line-height:1.6;margin:0;font-size:14px;color:#57534e">Inspected by ${args.inspectorName}. Reply to this email with any questions and it will reach them directly.</p>`,
    ),
  });
}

export async function sendReportFailed(args: { to: string; address: string; reportId: string; reason: string }) {
  return client().emails.send({
    from: env.fromEmail,
    to: args.to,
    subject: `Report could not be generated — ${args.address}`,
    html: shell(
      "We couldn't finish this report",
      `<p style="line-height:1.6;margin:0 0 16px">Processing failed for <strong>${args.address}</strong>.</p>
       <p style="line-height:1.6;margin:0 0 16px;font-size:14px;color:#57534e;background:#f5f5f4;padding:12px 14px;border-radius:6px">${args.reason}</p>
       ${button(`${env.appUrl}/dashboard/reports/${args.reportId}`, "Retry processing")}
       <p style="line-height:1.6;margin:0;font-size:14px;color:#57534e">You will not be charged again for a retry.</p>`,
    ),
  });
}
