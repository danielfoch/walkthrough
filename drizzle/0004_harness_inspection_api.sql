CREATE TABLE "harness_artifact" (
	"id" text PRIMARY KEY NOT NULL,
	"inspection_id" text NOT NULL,
	"report_id" text NOT NULL,
	"key" text NOT NULL,
	"kind" text NOT NULL,
	"content_type" text NOT NULL,
	"byte_length" integer NOT NULL,
	"sha256" text NOT NULL,
	"pathname" text NOT NULL,
	"uploaded_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "harness_inspection" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"key_id" text NOT NULL,
	"report_id" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"request_hash" text NOT NULL,
	"result_hash" text,
	"harness" jsonb NOT NULL,
	"processing" jsonb,
	"rendered_artifact_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "harness_inspection_report_id_unique" UNIQUE("report_id")
);
--> statement-breakpoint
CREATE TABLE "harness_key" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"token_hash" text NOT NULL,
	"label" text NOT NULL,
	"terms_version" text NOT NULL,
	"terms_accepted_at" timestamp with time zone NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	"revoked_at" timestamp,
	"last_used_at" timestamp,
	CONSTRAINT "harness_key_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "harness_usage" (
	"user_id" text NOT NULL,
	"day" text NOT NULL,
	"count" integer NOT NULL,
	CONSTRAINT "harness_usage_user_id_day_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
ALTER TABLE "harness_artifact" ADD CONSTRAINT "harness_artifact_inspection_id_harness_inspection_id_fk" FOREIGN KEY ("inspection_id") REFERENCES "public"."harness_inspection"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "harness_artifact" ADD CONSTRAINT "harness_artifact_report_id_report_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."report"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "harness_inspection" ADD CONSTRAINT "harness_inspection_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "harness_inspection" ADD CONSTRAINT "harness_inspection_report_id_report_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."report"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "harness_key" ADD CONSTRAINT "harness_key_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "harness_usage" ADD CONSTRAINT "harness_usage_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "harness_artifact_key_idx" ON "harness_artifact" USING btree ("inspection_id","key");--> statement-breakpoint
CREATE INDEX "harness_artifact_report_idx" ON "harness_artifact" USING btree ("report_id");--> statement-breakpoint
CREATE UNIQUE INDEX "harness_inspection_idempotency_idx" ON "harness_inspection" USING btree ("user_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "harness_key_user_idx" ON "harness_key" USING btree ("user_id");