CREATE TABLE "attachment_files" (
	"user_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"data" "bytea" NOT NULL,
	CONSTRAINT "attachment_files_user_id_id_pk" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
ALTER TABLE "attachment_files" ADD CONSTRAINT "attachment_files_user_id_auth_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_user"("id") ON DELETE cascade ON UPDATE no action;