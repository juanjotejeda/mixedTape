CREATE TABLE "tallies" (
	"day" varchar(10) NOT NULL,
	"what" varchar(8) NOT NULL,
	"id" varchar(32) NOT NULL,
	"n" integer NOT NULL,
	CONSTRAINT "tallies_what_day_id_pk" PRIMARY KEY("what","day","id")
);
