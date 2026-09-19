CREATE TABLE "oauth_client" (
	"client_id" text PRIMARY KEY NOT NULL,
	"client_name" text NOT NULL,
	"redirect_uris" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "oauth_code" (
	"code_hash" text PRIMARY KEY NOT NULL,
	"connection_id" text NOT NULL,
	"redirect_uri" text NOT NULL,
	"code_challenge" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "oauth_connection" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"client_id" text NOT NULL,
	"label" text NOT NULL,
	"scope" text NOT NULL,
	"resource" text NOT NULL,
	"terms_version" text NOT NULL,
	"terms_accepted_at" timestamp with time zone NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "oauth_refresh_token" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"connection_id" text NOT NULL,
	"access_key_id" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "oauth_registration_usage" (
	"bucket" text NOT NULL,
	"day" text NOT NULL,
	"count" integer NOT NULL,
	CONSTRAINT "oauth_registration_usage_bucket_day_pk" PRIMARY KEY("bucket","day")
);
--> statement-breakpoint
ALTER TABLE "harness_key" ADD COLUMN "oauth_connection_id" text;--> statement-breakpoint
ALTER TABLE "oauth_code" ADD CONSTRAINT "oauth_code_connection_id_oauth_connection_id_fk" FOREIGN KEY ("connection_id") REFERENCES "public"."oauth_connection"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oauth_connection" ADD CONSTRAINT "oauth_connection_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oauth_connection" ADD CONSTRAINT "oauth_connection_client_id_oauth_client_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."oauth_client"("client_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oauth_refresh_token" ADD CONSTRAINT "oauth_refresh_token_connection_id_oauth_connection_id_fk" FOREIGN KEY ("connection_id") REFERENCES "public"."oauth_connection"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oauth_refresh_token" ADD CONSTRAINT "oauth_refresh_token_access_key_id_harness_key_id_fk" FOREIGN KEY ("access_key_id") REFERENCES "public"."harness_key"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "oauth_code_connection_idx" ON "oauth_code" USING btree ("connection_id");--> statement-breakpoint
CREATE INDEX "oauth_connection_user_idx" ON "oauth_connection" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "oauth_connection_client_idx" ON "oauth_connection" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "oauth_refresh_connection_idx" ON "oauth_refresh_token" USING btree ("connection_id");--> statement-breakpoint
ALTER TABLE "harness_key" ADD CONSTRAINT "harness_key_oauth_connection_id_oauth_connection_id_fk" FOREIGN KEY ("oauth_connection_id") REFERENCES "public"."oauth_connection"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "harness_key_oauth_connection_idx" ON "harness_key" USING btree ("oauth_connection_id");