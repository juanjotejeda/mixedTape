ALTER TABLE "tapes" ADD COLUMN "clear" integer;--> statement-breakpoint
ALTER TABLE "tapes" ADD COLUMN "sticker" boolean DEFAULT true NOT NULL;