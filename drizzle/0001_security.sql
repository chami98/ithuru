-- Row-level security: every user-owned table is visible only to app.user_id.
CREATE FUNCTION app_user_id() RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;
--> statement-breakpoint
CREATE PROCEDURE protect_table(t regclass) LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', t);
  EXECUTE format('ALTER TABLE %s FORCE ROW LEVEL SECURITY', t);
  EXECUTE format('CREATE POLICY owner_only ON %s USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id())', t);
END $$;
--> statement-breakpoint
CALL protect_table('user_settings');
--> statement-breakpoint
CALL protect_table('accounts');
--> statement-breakpoint
CALL protect_table('categories');
--> statement-breakpoint
CALL protect_table('payees');
--> statement-breakpoint
CALL protect_table('transactions');
--> statement-breakpoint
CALL protect_table('entries');
--> statement-breakpoint
CALL protect_table('splits');
--> statement-breakpoint
-- Ledger shape, checked at commit time.
CREATE FUNCTION check_transaction_shape() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  tx_id uuid;
  tx_kind_value tx_kind;
  e record;
  s record;
BEGIN
  IF TG_TABLE_NAME = 'transactions' THEN
    tx_id := NEW.id;
  ELSIF TG_OP = 'DELETE' THEN
    tx_id := OLD.transaction_id;
  ELSE
    tx_id := NEW.transaction_id;
  END IF;

  SELECT kind INTO tx_kind_value FROM transactions WHERE id = tx_id;
  IF NOT FOUND THEN RETURN NULL; END IF;

  SELECT count(*) AS n, count(DISTINCT account_id) AS accts, count(DISTINCT currency) AS currencies,
         coalesce(sum(amount_minor), 0) AS total, min(amount_minor) AS low, max(amount_minor) AS high
    INTO e FROM entries WHERE transaction_id = tx_id;
  SELECT count(*) AS n, coalesce(sum(amount_minor), 0) AS total INTO s FROM splits WHERE transaction_id = tx_id;

  IF tx_kind_value = 'transfer' THEN
    IF e.n <> 2 OR e.accts <> 2 OR e.low >= 0 OR e.high <= 0 OR s.n <> 0
       OR (e.currencies = 1 AND e.total <> 0) THEN
      RAISE EXCEPTION 'invalid transfer %', tx_id;
    END IF;
  ELSIF tx_kind_value IN ('expense', 'income') THEN
    IF e.n <> 1 OR s.n < 1 OR s.total <> e.total
       OR (tx_kind_value = 'expense' AND e.total >= 0)
       OR (tx_kind_value = 'income' AND e.total <= 0) THEN
      RAISE EXCEPTION 'invalid % %', tx_kind_value, tx_id;
    END IF;
  ELSIF e.n <> 1 OR s.n <> 0 THEN
    RAISE EXCEPTION 'invalid % %', tx_kind_value, tx_id;
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER transactions_shape AFTER INSERT OR UPDATE ON transactions
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_transaction_shape();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER entries_shape AFTER INSERT OR UPDATE OR DELETE ON entries
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_transaction_shape();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER splits_shape AFTER INSERT OR UPDATE OR DELETE ON splits
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_transaction_shape();
