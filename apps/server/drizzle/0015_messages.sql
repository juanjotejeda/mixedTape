CREATE TABLE "messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(60) DEFAULT '' NOT NULL,
	"email" varchar(254) NOT NULL,
	"text" varchar(4000) NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"handled" boolean DEFAULT false NOT NULL
);
