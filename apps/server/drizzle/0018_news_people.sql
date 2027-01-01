CREATE TABLE "news_people" (
	"email" varchar(254) PRIMARY KEY NOT NULL,
	"token_hash" varchar(64) NOT NULL UNIQUE,
	"asked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"news_at" timestamp with time zone,
	"news_text" varchar(200) NOT NULL
);
