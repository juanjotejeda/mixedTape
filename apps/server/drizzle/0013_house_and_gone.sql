ALTER TABLE "tapes" ADD COLUMN "why" varchar(140);--> statement-breakpoint
CREATE TABLE "gone_songs" (
	"track_id" varchar(64) PRIMARY KEY NOT NULL,
	"since" timestamp with time zone DEFAULT now() NOT NULL
);
