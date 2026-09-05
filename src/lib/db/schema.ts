import {
  pgTable,
  text,
  timestamp,
  integer,
  jsonb,
  primaryKey,
  index,
  real,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import type { AdapterAccountType } from "next-auth/adapters";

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

    // Property + client
    propertyAddress: text("property_address").notNull(),
    propertyCity: text("property_city"),
    propertyRegion: text("property_region"),
    propertyPostal: text("property_postal"),
    clientName: text("client_name"),
    clientEmail: text("client_email"),
    inspectionDate: timestamp("inspection_date", { mode: "date" }),

    status: text("status").$type<ReportStatus>().notNull().default("draft"),
    statusMessage: text("status_message"),
    error: text("error"),

    // Source video
    videoUrl: text("video_url"),
    videoPathname: text("video_pathname"),
    videoDurationSec: real("video_duration_sec"),
    videoSizeBytes: integer("video_size_bytes"),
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
    source: text("source").$type<"frame" | "upload">().notNull().default("frame"),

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
