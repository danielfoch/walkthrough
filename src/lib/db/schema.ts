import {
  pgTable,
  text,
  timestamp,
  integer,
  jsonb,
  bigint,
  primaryKey,
  index,
  uniqueIndex,
  real,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import type { AdapterAccountType } from "next-auth/adapters";
import type { ModelImprovementConsent } from "../legal";

/* ------------------------------------------------------------------ */
/* Auth.js tables                                                      */
/* ------------------------------------------------------------------ */

export const users = pgTable("user", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("emailVerified", { mode: "date" }),
  image: text("image"),
  // Inspector profile — shown on every report this user publishes.
  companyName: text("company_name"),
  phone: text("phone"),
  licenseNumber: text("license_number"),
  logoUrl: text("logo_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const accounts = pgTable(
  "account",
  {
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })],
);

export const sessions = pgTable("session", {
  sessionToken: text("sessionToken").primaryKey(),
  userId: text("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

export const verificationTokens = pgTable(
  "verificationToken",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })],
);

/* ------------------------------------------------------------------ */
/* Reports                                                             */
/* ------------------------------------------------------------------ */

/**
 * Pipeline states. The job runner is a state machine over this column, so every
 * step is resumable: a crashed or timed-out invocation just re-enters at the
 * same state and picks up the work that has no row yet.
 */
export const REPORT_STATUSES = [
  "draft", // created, no video yet
  "uploaded", // video in blob, awaiting payment
  "awaiting_payment", // stripe checkout opened
  "queued", // paid, waiting for the runner
  "transcribing", // handed to AssemblyAI, waiting on webhook
  "analyzing", // transcript -> findings via Claude
  "capturing", // pulling + enhancing frames per finding
  "review", // generated; inspector edits and approves before the client sees it
  "ready", // published, client can view
  "failed",
] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const reports = pgTable(
  "report",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    // Public URL segment: /r/<slug>. Unguessable so the link itself is a factor.
    slug: text("slug").notNull().unique(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    // A null record is not consent, including reports created before these terms.
    termsVersion: text("terms_version"),
    termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }),
    modelImprovementConsent: jsonb("model_improvement_consent").$type<ModelImprovementConsent | null>(),

    // Property + client
    propertyAddress: text("property_address").notNull(),
    propertyCity: text("property_city"),
    propertyRegion: text("property_region"),
    propertyPostal: text("property_postal"),
    clientName: text("client_name"),
    clientEmail: text("client_email"),
    inspectionDate: timestamp("inspection_date", { mode: "date" }),

    /** Where the video came from: a browser upload or the phone app's guided walkthrough. */
    source: text("source").$type<"web" | "app" | "harness">().notNull().default("web"),
    status: text("status").$type<ReportStatus>().notNull().default("draft"),
    statusMessage: text("status_message"),
    error: text("error"),

    // Source video
    videoUrl: text("video_url"),
    videoPathname: text("video_pathname"),
    videoDurationSec: real("video_duration_sec"),
    /** bigint: a two-hour 4K phone recording is well past 2^31 bytes. */
    videoSizeBytes: bigint("video_size_bytes", { mode: "number" }),
    /**
     * Audio-only demux of the video. Transcription is fed this rather than
     * the video: AssemblyAI caps input at 5 GB, which a two-hour 1080p phone
     * recording exceeds, and pulling 6 GB of video to transcribe 115 MB of
     * audio is money spent on nothing.
     */
    audioUrl: text("audio_url"),
    audioPathname: text("audio_pathname"),

    // Pipeline artifacts
    transcriptProvider: text("transcript_provider").default("assemblyai"),
    transcriptExternalId: text("transcript_external_id"),
    transcript: jsonb("transcript").$type<TranscriptDoc | null>(),
    /** Narrative fields Claude produces alongside the findings list. */
    analysis: jsonb("analysis").$type<ReportAnalysis | null>(),
    coverImageUrl: text("cover_image_url"),

    // Client access
    passwordHash: text("password_hash"),
    /** Plaintext is shown to the inspector once so they can pass it on. */
    passwordHint: text("password_hint"),

    // Billing
    stripeSessionId: text("stripe_session_id"),
    stripePaymentIntentId: text("stripe_payment_intent_id"),
    amountCents: integer("amount_cents"),
    paidAt: timestamp("paid_at"),

    publishedAt: timestamp("published_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    index("report_user_idx").on(t.userId),
    index("report_status_idx").on(t.status),
  ],
);

/* ------------------------------------------------------------------ */
/* Findings                                                            */
/* ------------------------------------------------------------------ */

export const SEVERITIES = [
  "safety",
  "major",
  "minor",
  "maintenance",
  "note",
] as const;
export type Severity = (typeof SEVERITIES)[number];

export const findings = pgTable(
  "finding",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    reportId: text("report_id")
      .notNull()
      .references(() => reports.id, { onDelete: "cascade" }),
    orderIndex: integer("order_index").notNull().default(0),

    section: text("section").notNull(),
    title: text("title").notNull(),
    severity: text("severity").$type<Severity>().notNull().default("note"),

    /** The three-part structure every finding card renders. */
    whatWeFound: text("what_we_found").notNull(),
    whatItMeans: text("what_it_means").notNull(),
    whatToDo: text("what_to_do").notNull(),

    /** Optional plain-language decoder for jargon used in this finding. */
    glossary: jsonb("glossary").$type<GlossaryTerm[] | null>(),

    location: text("location"),
    costBand: text("cost_band").$type<CostBand | null>(),
    /** Seconds into the walkthrough where the inspector called this out. */
    timestampSec: real("timestamp_sec"),
    timestampEndSec: real("timestamp_end_sec"),
    transcriptQuote: text("transcript_quote"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("finding_report_idx").on(t.reportId, t.orderIndex)],
);

export const COST_BANDS = ["under_500", "500_2500", "2500_10000", "over_10000", "unknown"] as const;
export type CostBand = (typeof COST_BANDS)[number];

/* ------------------------------------------------------------------ */
/* Media                                                               */
/* ------------------------------------------------------------------ */

/**
 * One row per visual attached to a finding. `type` is the seam for video: the
 * capture step writes `image` rows today, and a clip encoder can write
 * `video_clip` rows against the same finding with no schema change. The report
 * UI already branches on this field.
 */
export const media = pgTable(
  "media",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    reportId: text("report_id")
      .notNull()
      .references(() => reports.id, { onDelete: "cascade" }),
    findingId: text("finding_id").references(() => findings.id, {
      onDelete: "cascade",
    }),
    type: text("type").$type<"image" | "video_clip">().notNull().default("image"),
    orderIndex: integer("order_index").notNull().default(0),

    url: text("url").notNull(),
    pathname: text("pathname"),
    posterUrl: text("poster_url"),
    width: integer("width"),
    height: integer("height"),
    /** Populated for video_clip; null for stills. */
    durationSec: real("duration_sec"),

    /** Where in the source walkthrough this came from. */
    timestampSec: real("timestamp_sec"),
    caption: text("caption"),
    source: text("source").$type<"frame" | "upload" | "harness">().notNull().default("frame"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("media_report_idx").on(t.reportId),
    index("media_finding_idx").on(t.findingId, t.orderIndex),
  ],
);

/* ------------------------------------------------------------------ */
/* Client view tracking                                                */
/* ------------------------------------------------------------------ */

export const reportViews = pgTable(
  "report_view",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    reportId: text("report_id")
      .notNull()
      .references(() => reports.id, { onDelete: "cascade" }),
    viewedAt: timestamp("viewed_at").defaultNow().notNull(),
    userAgent: text("user_agent"),
  },
  (t) => [index("report_view_idx").on(t.reportId, t.viewedAt)],
);

/* ------------------------------------------------------------------ */
/* Training: progress, exams, certificates                             */
/* ------------------------------------------------------------------ */

/** One row per lesson a signed-in learner has marked complete. */
export const lessonProgress = pgTable(
  "lesson_progress",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonSlug: text("lesson_slug").notNull(),
    completedAt: timestamp("completed_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonSlug] })],
);

/**
 * A graded attempt. The question ids and the learner's answers are kept so a
 * result can be reviewed and so the same paper can be shown back.
 */
export const examAttempts = pgTable(
  "exam_attempt",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** "final" or a module slug for module quizzes. */
    exam: text("exam").notNull(),
    questionIds: jsonb("question_ids").$type<string[]>().notNull(),
    answers: jsonb("answers").$type<Record<string, number>>().notNull(),
    score: integer("score").notNull(),
    total: integer("total").notNull(),
    passed: integer("passed").notNull().default(0),
    startedAt: timestamp("started_at").defaultNow().notNull(),
    submittedAt: timestamp("submitted_at").defaultNow().notNull(),
  },
  (t) => [index("exam_attempt_user_idx").on(t.userId, t.exam)],
);

/** Issued on a passed final exam. The id is the public verification code. */
export const certificates = pgTable(
  "certificate",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    attemptId: text("attempt_id").references(() => examAttempts.id, { onDelete: "set null" }),
    /** Name as it should appear on the certificate. */
    holderName: text("holder_name").notNull(),
    score: integer("score").notNull(),
    total: integer("total").notNull(),
    issuedAt: timestamp("issued_at").defaultNow().notNull(),
    revokedAt: timestamp("revoked_at"),
  },
  (t) => [index("certificate_user_idx").on(t.userId)],
);

export type ExamAttempt = typeof examAttempts.$inferSelect;
export type Certificate = typeof certificates.$inferSelect;

/* ------------------------------------------------------------------ */
/* Phone app: pairing, bearer tokens, per-stop clips                   */
/* ------------------------------------------------------------------ */

/** A short code shown on the dashboard; the app redeems it once for a token. */
export const deviceCodes = pgTable("device_code", {
  code: text("code").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
  redeemedAt: timestamp("redeemed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Long-lived bearer token for one paired phone. Only the hash is stored. */
export const apiTokens = pgTable(
  "api_token",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    label: text("label"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    lastUsedAt: timestamp("last_used_at"),
    revokedAt: timestamp("revoked_at"),
  },
  (t) => [index("api_token_user_idx").on(t.userId)],
);

/**
 * One recording per route stop from the app. The pipeline treats the ordered
 * clips as a single walkthrough: audio is concatenated for transcription and
 * a global timestamp maps back to (clip, offset) for frame capture.
 */
export const clips = pgTable(
  "clip",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    reportId: text("report_id")
      .notNull()
      .references(() => reports.id, { onDelete: "cascade" }),
    orderIndex: integer("order_index").notNull().default(0),
    stepKey: text("step_key"),
    stepLabel: text("step_label"),
    pathname: text("pathname").notNull(),
    /** Null until the phone confirms the upload landed. */
    url: text("url"),
    contentType: text("content_type"),
    sizeBytes: bigint("size_bytes", { mode: "number" }),
    durationSec: real("duration_sec"),
    /** Audio demux of this clip, written by the pipeline so a timed-out run resumes per clip. */
    audioUrl: text("audio_url"),
    uploadedAt: timestamp("uploaded_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("clip_report_idx").on(t.reportId, t.orderIndex)],
);

export type Clip = typeof clips.$inferSelect;

/* ------------------------------------------------------------------ */
/* Relations                                                           */
/* ------------------------------------------------------------------ */

export const reportsRelations = relations(reports, ({ one, many }) => ({
  inspector: one(users, { fields: [reports.userId], references: [users.id] }),
  findings: many(findings),
  media: many(media),
}));

export const findingsRelations = relations(findings, ({ one, many }) => ({
  report: one(reports, { fields: [findings.reportId], references: [reports.id] }),
  media: many(media),
}));

export const mediaRelations = relations(media, ({ one }) => ({
  report: one(reports, { fields: [media.reportId], references: [reports.id] }),
  finding: one(findings, { fields: [media.findingId], references: [findings.id] }),
}));

/* ------------------------------------------------------------------ */
/* JSON column shapes                                                  */
/* ------------------------------------------------------------------ */

export type TranscriptWord = { text: string; start: number; end: number };
export type TranscriptUtterance = {
  start: number;
  end: number;
  text: string;
  speaker?: string | null;
};
export type TranscriptDoc = {
  text: string;
  durationSec: number | null;
  utterances: TranscriptUtterance[];
  words?: TranscriptWord[];
};

export type GlossaryTerm = { term: string; plainEnglish: string };

export type ReportAnalysis = {
  headline: string;
  overview: string;
  conditionSummary: string;
  topPriorities: string[];
  positives: string[];
  scopeNotes: string | null;
};

export type Report = typeof reports.$inferSelect;
export type Finding = typeof findings.$inferSelect;
export type MediaItem = typeof media.$inferSelect;
export type User = typeof users.$inferSelect;

/* Harness imports: derived artifacts only; never enter the hosted pipeline. */
export const oauthClients = pgTable("oauth_client", {
  clientId: text("client_id").primaryKey(),
  clientName: text("client_name").notNull(),
  redirectUris: jsonb("redirect_uris").$type<string[]>().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const oauthConnections = pgTable("oauth_connection", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  clientId: text("client_id").notNull().references(() => oauthClients.clientId, { onDelete: "cascade" }),
  label: text("label").notNull(),
  scope: text("scope").notNull(),
  resource: text("resource").notNull(),
  termsVersion: text("terms_version").notNull(),
  termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
}, t => [index("oauth_connection_user_idx").on(t.userId), index("oauth_connection_client_idx").on(t.clientId)]);

export const oauthCodes = pgTable("oauth_code", {
  codeHash: text("code_hash").primaryKey(),
  connectionId: text("connection_id").notNull().references(() => oauthConnections.id, { onDelete: "cascade" }),
  redirectUri: text("redirect_uri").notNull(),
  codeChallenge: text("code_challenge").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
}, t => [index("oauth_code_connection_idx").on(t.connectionId)]);

export const oauthRegistrationUsage = pgTable("oauth_registration_usage", {
  bucket: text("bucket").notNull(),
  day: text("day").notNull(),
  count: integer("count").notNull(),
}, t => [primaryKey({ columns: [t.bucket, t.day] })]);

export const harnessKeys = pgTable("harness_key", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  oauthConnectionId: text("oauth_connection_id").references(() => oauthConnections.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  termsVersion: text("terms_version").notNull(),
  termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  revokedAt: timestamp("revoked_at"),
  lastUsedAt: timestamp("last_used_at"),
}, t => [index("harness_key_user_idx").on(t.userId), index("harness_key_oauth_connection_idx").on(t.oauthConnectionId)]);

export const oauthRefreshTokens = pgTable("oauth_refresh_token", {
  tokenHash: text("token_hash").primaryKey(),
  connectionId: text("connection_id").notNull().references(() => oauthConnections.id, { onDelete: "cascade" }),
  accessKeyId: text("access_key_id").notNull().references(() => harnessKeys.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
}, t => [index("oauth_refresh_connection_idx").on(t.connectionId)]);

export const harnessInspections = pgTable("harness_inspection", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  keyId: text("key_id").notNull(),
  reportId: text("report_id").notNull().unique().references(() => reports.id, { onDelete: "cascade" }),
  idempotencyKey: text("idempotency_key").notNull(),
  requestHash: text("request_hash").notNull(),
  resultHash: text("result_hash"),
  harness: jsonb("harness").$type<{ name: string; model?: string; version?: string; sourceSha256: string; durationSec: number }>().notNull(),
  processing: jsonb("processing").$type<{ transcription: "harness"; analysis: "harness"; screenshots: "harness"; rendering: "harness" }>(),
  renderedArtifactId: text("rendered_artifact_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, t => [uniqueIndex("harness_inspection_idempotency_idx").on(t.userId, t.idempotencyKey)]);

export const harnessArtifacts = pgTable("harness_artifact", {
  id: text("id").primaryKey(),
  inspectionId: text("inspection_id").notNull().references(() => harnessInspections.id, { onDelete: "cascade" }),
  reportId: text("report_id").notNull().references(() => reports.id, { onDelete: "cascade" }),
  key: text("key").notNull(),
  kind: text("kind").$type<"image" | "pdf">().notNull(),
  contentType: text("content_type").notNull(),
  byteLength: integer("byte_length").notNull(),
  sha256: text("sha256").notNull(),
  pathname: text("pathname").notNull(),
  uploadedAt: timestamp("uploaded_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, t => [uniqueIndex("harness_artifact_key_idx").on(t.inspectionId, t.key), index("harness_artifact_report_idx").on(t.reportId)]);

export const harnessUsage = pgTable("harness_usage", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  day: text("day").notNull(),
  count: integer("count").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.day] })]);
