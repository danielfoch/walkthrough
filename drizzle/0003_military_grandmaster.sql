ALTER TABLE "report" ADD COLUMN "terms_version" text;--> statement-breakpoint
ALTER TABLE "report" ADD COLUMN "terms_accepted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "report" ADD COLUMN "model_improvement_consent" jsonb;