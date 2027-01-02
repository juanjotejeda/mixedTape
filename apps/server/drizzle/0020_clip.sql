ALTER TABLE "promo_songs" ADD COLUMN "start_at" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "promo_songs" ADD COLUMN "clip_at" timestamp with time zone;
