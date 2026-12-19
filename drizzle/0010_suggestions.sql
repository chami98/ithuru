CREATE TABLE "dismissed_suggestions" (
	"user_id" uuid NOT NULL,
	"key" text NOT NULL,
	CONSTRAINT "dismissed_suggestions_user_id_key_pk" PRIMARY KEY("user_id","key")
);
--> statement-breakpoint
ALTER TABLE "dismissed_suggestions" ADD CONSTRAINT "dismissed_suggestions_user_id_auth_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_user"("id") ON DELETE cascade ON UPDATE no action;