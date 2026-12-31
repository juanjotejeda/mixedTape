ALTER TABLE "voices" DROP CONSTRAINT "voices_pkey";--> statement-breakpoint
ALTER TABLE "voices" ADD COLUMN "id" varchar(32);--> statement-breakpoint
UPDATE "voices" SET "id" = "tape_id";--> statement-breakpoint
ALTER TABLE "voices" ADD PRIMARY KEY ("id");--> statement-breakpoint
ALTER TABLE "voices" ALTER COLUMN "tape_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "voices" ADD COLUMN "account_id" varchar(32) REFERENCES "accounts"("id") ON DELETE cascade;--> statement-breakpoint
ALTER TABLE "voices" ADD COLUMN "after" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "voices" ADD COLUMN "seq" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX "voices_tape_id_idx" ON "voices" ("tape_id");--> statement-breakpoint
CREATE INDEX "voices_account_id_idx" ON "voices" ("account_id");
