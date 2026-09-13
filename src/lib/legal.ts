/** Keep published versions immutable; change these when asking for new consent. */
export const TERMS_VERSION = "2026-09-13";
export const IMPROVEMENT_VERSION = "2026-09-13";
export const LEGAL_EFFECTIVE_DATE = "September 13, 2026";

export type ModelImprovementConsent = {
  version: string;
  grantedAt: string;
  withdrawnAt: string | null;
};

export type ReportConsent = {
  termsVersion: string | null;
  termsAcceptedAt: Date | null;
  modelImprovementConsent: ModelImprovementConsent | null;
};

export function hasAcceptedTerms(report: Pick<ReportConsent, "termsVersion" | "termsAcceptedAt">) {
  return report.termsVersion === TERMS_VERSION && !!report.termsAcceptedAt;
}

export function improvementEnabled(consent: ModelImprovementConsent | null) {
  return !!consent && consent.version === IMPROVEMENT_VERSION && !!consent.grantedAt && !consent.withdrawnAt;
}

/** Explicit booleans only: "false", missing acceptance and stale forms fail closed. */
export function parseConsent(input: unknown, now = new Date()):
  | { ok: true; value: ReportConsent }
  | { ok: false; error: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Accept the Terms of Service and EULA before continuing." };
  }
  const body = input as Record<string, unknown>;
  if (body.termsAccepted !== true || body.termsVersion !== TERMS_VERSION) {
    return { ok: false, error: "Read and accept the current Terms of Service and EULA before continuing." };
  }
  if (body.modelImprovement !== undefined && typeof body.modelImprovement !== "boolean") {
    return { ok: false, error: "Choose whether to help improve home inspections." };
  }
  if (body.modelImprovement === true && body.improvementVersion !== IMPROVEMENT_VERSION) {
    return { ok: false, error: "Review the current model-improvement notice before opting in." };
  }
  return { ok: true, value: {
    termsVersion: TERMS_VERSION,
    termsAcceptedAt: now,
    modelImprovementConsent: body.modelImprovement === true
      ? { version: IMPROVEMENT_VERSION, grantedAt: now.toISOString(), withdrawnAt: null }
      : null,
  } };
}

export function consentFormPayload(form: FormData) {
  return {
    termsAccepted: form.get("termsAccepted") === "on",
    termsVersion: TERMS_VERSION,
    modelImprovement: form.get("modelImprovement") === "on",
    improvementVersion: IMPROVEMENT_VERSION,
  };
}
