ALTER TABLE "tapes" ADD COLUMN "for_artist" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE TABLE "promo_songs" (
	"track_id" varchar(64) PRIMARY KEY NOT NULL,
	"why" varchar(300) DEFAULT '' NOT NULL,
	"free" boolean DEFAULT false NOT NULL,
	"checked_at" timestamp with time zone DEFAULT now(),
	"state" varchar(8) DEFAULT 'picked' NOT NULL,
	"tape_id" varchar(32) REFERENCES "tapes"("id") ON DELETE set null,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "promo_permissions" (
	"track_id" varchar(64) PRIMARY KEY NOT NULL REFERENCES "promo_songs"("track_id") ON DELETE cascade,
	"reply" varchar(4000) DEFAULT '' NOT NULL,
	"channel" varchar(40) DEFAULT '' NOT NULL,
	"day" varchar(10) DEFAULT '' NOT NULL,
	"owns" boolean DEFAULT false NOT NULL,
	"nobody_else" boolean DEFAULT false NOT NULL,
	"claim" boolean DEFAULT false NOT NULL,
	"file" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
