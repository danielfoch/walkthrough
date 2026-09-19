"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { issueAuthorizationCode, validateAuthorizationRequest } from "@/lib/harness/oauth";
import { TERMS_VERSION } from "@/lib/legal";

export async function authorizeConnection(form: FormData) {
  const raw = JSON.parse(String(form.get("request") ?? "{}"));
  const { request } = await validateAuthorizationRequest(raw);
  const user = await requireUser();
  if (!user) redirect(`/signin?next=${encodeURIComponent(`/oauth/authorize?${new URLSearchParams(request as Record<string, string>)}`)}`);
  if (form.get("decision") === "deny") {
    const destination = new URL(request.redirect_uri);
    destination.searchParams.set("error", "access_denied");
    if (request.state !== undefined) destination.searchParams.set("state", request.state);
    redirect(destination.toString());
  }
  if (form.get("termsAccepted") !== "on" || form.get("termsVersion") !== TERMS_VERSION) {
    throw new Error("Read and accept the current terms before connecting this app.");
  }
  const result = await issueAuthorizationCode(user.id, raw, { termsAccepted: true, termsVersion: TERMS_VERSION });
  redirect(result.redirectUrl);
}
