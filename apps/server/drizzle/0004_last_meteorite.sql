CREATE TABLE "voices" (
	"tape_id" varchar(32) PRIMARY KEY NOT NULL,
	"audio" "bytea" NOT NULL,
	"type" varchar(16) NOT NULL,
	"secs" real NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "voices" ADD CONSTRAINT "voices_tape_id_tapes_id_fk" FOREIGN KEY ("tape_id") REFERENCES "public"."tapes"("id") ON DELETE cascade ON UPDATE no action;