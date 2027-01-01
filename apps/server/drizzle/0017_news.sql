ALTER TABLE "accounts" ADD COLUMN "news_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "accounts" ADD COLUMN "news_text" varchar(200);
