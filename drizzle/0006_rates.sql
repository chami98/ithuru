CREATE TABLE "exchange_rates" (
	"user_id" uuid NOT NULL,
	"currency" text NOT NULL,
	"rate_e8" bigint NOT NULL,
	CONSTRAINT "exchange_rates_user_id_currency_pk" PRIMARY KEY("user_id","currency")
);
--> statement-breakpoint
ALTER TABLE "exchange_rates" ADD CONSTRAINT "exchange_rates_user_id_auth_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_user"("id") ON DELETE cascade ON UPDATE no action;