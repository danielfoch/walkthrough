import { z } from "zod";

const emailAddress = z.email();

export function parseRecipientEmails(value: unknown):
  | { ok: true; emails: string[]; normalized: string | null }
  | { ok: false; error: string } {
  if (value === null || value === undefined) {
    return { ok: true, emails: [], normalized: null };
  }
  if (typeof value !== "string") {
    return { ok: false, error: "Enter email addresses separated by commas." };
  }
  if (!value.trim()) {
    return { ok: true, emails: [], normalized: null };
  }

  const emails: string[] = [];
  const seen = new Set<string>();
  for (const [index, entry] of value.split(",").entries()) {
    const email = entry.trim();
    if (!emailAddress.safeParse(email).success) {
      return { ok: false, error: `Enter a valid email address for recipient ${index + 1}. Separate addresses with commas.` };
    }
    const key = email.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      emails.push(email);
    }
    if (emails.length > 50) {
      return { ok: false, error: "Enter no more than 50 recipient email addresses." };
    }
  }
  return { ok: true, emails, normalized: emails.join(", ") };
}
