CREATE TABLE "accounts" (
	"id" varchar(32) PRIMARY KEY NOT NULL,
	"email" varchar(254) NOT NULL,
	"nickname" varchar(30) NOT NULL,
	"tell_played" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "accounts_email_unique" UNIQUE("email")
);--> statement-breakpoint
CREATE TABLE "login_links" (
	"token_hash" varchar(64) PRIMARY KEY NOT NULL,
	"email" varchar(254) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"used_at" timestamp with time zone
);--> statement-breakpoint
CREATE TABLE "sessions" (
	"token_hash" varchar(64) PRIMARY KEY NOT NULL,
	"account_id" varchar(32) NOT NULL REFERENCES "accounts"("id") ON DELETE cascade,
	"expires_at" timestamp with time zone NOT NULL
);--> statement-breakpoint
CREATE TABLE "drafts" (
	"id" varchar(32) NOT NULL,
	"account_id" varchar(32) NOT NULL REFERENCES "accounts"("id") ON DELETE cascade,
	"data" jsonb NOT NULL,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "drafts_account_id_id_pk" PRIMARY KEY("account_id","id")
);--> statement-breakpoint
ALTER TABLE "tapes" ADD COLUMN "account_id" varchar(32) REFERENCES "accounts"("id") ON DELETE cascade;--> statement-breakpoint
CREATE INDEX "tapes_account_id_idx" ON "tapes" ("account_id");--> statement-breakpoint
ALTER TABLE "tapes" ADD COLUMN "pick" integer;--> statement-breakpoint
ALTER TABLE "voices" ADD COLUMN "keep" boolean DEFAULT false NOT NULL;
