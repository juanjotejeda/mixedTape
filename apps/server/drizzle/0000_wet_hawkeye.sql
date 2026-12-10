CREATE TYPE "public"."event_type" AS ENUM('delivered', 'opened', 'played', 'replied');--> statement-breakpoint
CREATE TYPE "public"."tape_status" AS ENUM('finished', 'disabled');--> statement-breakpoint
CREATE TABLE "confirm_tokens" (
	"token_hash" varchar(64) PRIMARY KEY NOT NULL,
	"tape_id" varchar(32) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" serial PRIMARY KEY NOT NULL,
	"tape_id" varchar(32) NOT NULL,
	"reason" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"handled" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tape_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"tape_id" varchar(32) NOT NULL,
	"type" "event_type" NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tapes" (
	"id" varchar(32) PRIMARY KEY NOT NULL,
	"status" "tape_status" DEFAULT 'finished' NOT NULL,
	"track_id" varchar(64) NOT NULL,
	"sleeve" varchar(16) NOT NULL,
	"shell" varchar(16) NOT NULL,
	"words" varchar(40) DEFAULT '' NOT NULL,
	"note" varchar(500) DEFAULT '' NOT NULL,
	"from_name" varchar(30) NOT NULL,
	"to_name" varchar(30) NOT NULL,
	"from_email" varchar(254),
	"to_email" varchar(254),
	"emailed" boolean DEFAULT false NOT NULL,
	"reply_to" varchar(32),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"confirmed_at" timestamp with time zone,
	"first_played_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "confirm_tokens" ADD CONSTRAINT "confirm_tokens_tape_id_tapes_id_fk" FOREIGN KEY ("tape_id") REFERENCES "public"."tapes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_tape_id_tapes_id_fk" FOREIGN KEY ("tape_id") REFERENCES "public"."tapes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tape_events" ADD CONSTRAINT "tape_events_tape_id_tapes_id_fk" FOREIGN KEY ("tape_id") REFERENCES "public"."tapes"("id") ON DELETE cascade ON UPDATE no action;