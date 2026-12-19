-- Row-level security for the planning tables.
CALL protect_table('recurring_rules');
--> statement-breakpoint
CALL protect_table('occurrences');
--> statement-breakpoint
CALL protect_table('budgets');
--> statement-breakpoint
CALL protect_table('budget_categories');
--> statement-breakpoint
CALL protect_table('budget_alerts');
--> statement-breakpoint
CALL protect_table('goals');
--> statement-breakpoint
CALL protect_table('goal_contributions');
