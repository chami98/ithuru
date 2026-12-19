ALTER TABLE "auth_account" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "auth_session" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "auth_verification" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "auth_account" CASCADE;--> statement-breakpoint
DROP TABLE "auth_session" CASCADE;--> statement-breakpoint
DROP TABLE "auth_verification" CASCADE;--> statement-breakpoint
ALTER TABLE "auth_user" DROP CONSTRAINT "auth_user_email_unique";--> statement-breakpoint
ALTER TABLE "auth_user" ADD COLUMN "firebase_uid" text;--> statement-breakpoint
ALTER TABLE "auth_user" ADD CONSTRAINT "auth_user_firebase_uid_unique" UNIQUE("firebase_uid");