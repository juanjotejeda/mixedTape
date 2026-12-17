CREATE TABLE "wishes" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(30) DEFAULT '' NOT NULL,
	"wish" varchar(1000) NOT NULL,
	"why" varchar(1000) DEFAULT '' NOT NULL,
	"device" varchar(8) DEFAULT '' NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
