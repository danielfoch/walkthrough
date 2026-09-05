CREATE TABLE "account" (
	"userId" text NOT NULL,
	"type" text NOT NULL,
	"provider" text NOT NULL,
	"providerAccountId" text NOT NULL,
	"refresh_token" text,
	"access_token" text,
	"expires_at" integer,
	"token_type" text,
	"scope" text,
	"id_token" text,
	"session_state" text,
	CONSTRAINT "account_provider_providerAccountId_pk" PRIMARY KEY("provider","providerAccountId")
);
--> statement-breakpoint
CREATE TABLE "finding" (
	"id" text PRIMARY KEY NOT NULL,
	"report_id" text NOT NULL,
	"order_index" integer DEFAULT 0 NOT NULL,
	"section" text NOT NULL,
	"title" text NOT NULL,
	"severity" text DEFAULT 'note' NOT NULL,
	"what_we_found" text NOT NULL,
	"what_it_means" text NOT NULL,
	"what_to_do" text NOT NULL,
	"glossary" jsonb,
	"location" text,
	"cost_band" text,
	"timestamp_sec" real,
	"timestamp_end_sec" real,
	"transcript_quote" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "media" (
	"id" text PRIMARY KEY NOT NULL,
	"report_id" text NOT NULL,
	"finding_id" text,
	"type" text DEFAULT 'image' NOT NULL,
	"order_index" integer DEFAULT 0 NOT NULL,
	"url" text NOT NULL,
	"pathname" text,
	"poster_url" text,
	"width" integer,
	"height" integer,
	"duration_sec" real,
	"timestamp_sec" real,
	"caption" text,
	"source" text DEFAULT 'frame' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "report_view" (
	"id" text PRIMARY KEY NOT NULL,
	"report_id" text NOT NULL,
	"viewed_at" timestamp DEFAULT now() NOT NULL,
	"user_agent" text
);
--> statement-breakpoint
CREATE TABLE "report" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"user_id" text NOT NULL,
	"property_address" text NOT NULL,
	"property_city" text,
	"property_region" text,
	"property_postal" text,
	"client_name" text,
	"client_email" text,
	"inspection_date" timestamp,
	"status" text DEFAULT 'draft' NOT NULL,
	"status_message" text,
	"error" text,
	"video_url" text,
	"video_pathname" text,
	"video_duration_sec" real,
	"video_size_bytes" integer,
	"audio_url" text,
	"audio_pathname" text,
	"transcript_provider" text DEFAULT 'assemblyai',
	"transcript_external_id" text,
	"transcript" jsonb,
	"analysis" jsonb,
	"cover_image_url" text,
	"password_hash" text,
	"password_hint" text,
	"stripe_session_id" text,
	"stripe_payment_intent_id" text,
	"amount_cents" integer,
	"paid_at" timestamp,
	"published_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "report_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "session" (
	"sessionToken" text PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"expires" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text,
	"email" text,
	"emailVerified" timestamp,
	"image" text,
	"company_name" text,
	"phone" text,
	"license_number" text,
	"logo_url" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verificationToken" (
	"identifier" text NOT NULL,
	"token" text NOT NULL,
	"expires" timestamp NOT NULL,
	CONSTRAINT "verificationToken_identifier_token_pk" PRIMARY KEY("identifier","token")
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finding" ADD CONSTRAINT "finding_report_id_report_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."report"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media" ADD CONSTRAINT "media_report_id_report_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."report"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media" ADD CONSTRAINT "media_finding_id_finding_id_fk" FOREIGN KEY ("finding_id") REFERENCES "public"."finding"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_view" ADD CONSTRAINT "report_view_report_id_report_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."report"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report" ADD CONSTRAINT "report_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "finding_report_idx" ON "finding" USING btree ("report_id","order_index");--> statement-breakpoint
CREATE INDEX "media_report_idx" ON "media" USING btree ("report_id");--> statement-breakpoint
CREATE INDEX "media_finding_idx" ON "media" USING btree ("finding_id","order_index");--> statement-breakpoint
CREATE INDEX "report_view_idx" ON "report_view" USING btree ("report_id","viewed_at");--> statement-breakpoint
CREATE INDEX "report_user_idx" ON "report" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "report_status_idx" ON "report" USING btree ("status");