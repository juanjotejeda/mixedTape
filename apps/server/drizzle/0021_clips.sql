CREATE TABLE "clips" (
	"id" varchar(32) PRIMARY KEY NOT NULL,
	"track_id" varchar(64) NOT NULL,
	"artist_id" varchar(32) NOT NULL,
	"code" varchar(16) NOT NULL,
	"state" varchar(10) DEFAULT 'code' NOT NULL,
	"email" varchar(254) NOT NULL,
	"artist" varchar(80) NOT NULL,
	"title" varchar(120) NOT NULL,
	"city" varchar(60) DEFAULT '' NOT NULL,
	"agreed" varchar(1000) NOT NULL,
	"video" "bytea",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX "clips_track_id_idx" ON "clips" USING btree ("track_id");--> statement-breakpoint
CREATE TABLE "switches" (
	"name" varchar(20) PRIMARY KEY NOT NULL,
	"on" boolean DEFAULT false NOT NULL
);
