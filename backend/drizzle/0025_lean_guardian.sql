ALTER TABLE "users" ADD COLUMN "google_sub" text;--> statement-breakpoint
CREATE UNIQUE INDEX "users_google_sub_active_idx" ON "users" USING btree ("google_sub") WHERE "users"."is_deleted" = false;