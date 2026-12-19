-- Row-level security for the tables added in 0002.
CALL protect_table('tags');
--> statement-breakpoint
CALL protect_table('transaction_tags');
--> statement-breakpoint
CALL protect_table('attachments');
--> statement-breakpoint
CALL protect_table('templates');
--> statement-breakpoint
CALL protect_table('saved_views');
--> statement-breakpoint
CALL protect_table('category_memory');
--> statement-breakpoint
CALL protect_table('duplicate_dismissals');
