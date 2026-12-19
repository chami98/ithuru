-- Row-level security and the ownership link for imported rows.
CALL protect_table('import_batches');
--> statement-breakpoint
CALL protect_table('import_profiles');
--> statement-breakpoint
CALL protect_table('rules');
--> statement-breakpoint
ALTER TABLE transactions ADD CONSTRAINT transactions_import_batch_fk
  FOREIGN KEY (user_id, import_batch_id) REFERENCES import_batches (user_id, id);
