ALTER TABLE "user_settings" ADD COLUMN "onboarding_step" text DEFAULT 'welcome' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "tour_pending" boolean DEFAULT false NOT NULL;