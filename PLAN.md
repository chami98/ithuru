# Ithuru: build plan

*Ithuru* (ඉතුරු) means "what's left over". The app answers one question first: **how much can I safely spend today?**

Status: **approved**. All six phases are built.

---

## 1. Decisions to confirm

Each has a default. "Approved" accepts them all.

| # | Question | Default |
|---|---|---|
| 1 | Name | Ithuru |
| 2 | How far ahead does safe-to-spend look? | To the day before your next recurring income. Month end if there is none. |
| 3 | When does a budget month start? | A setting. Set it to your payday so budgets and safe-to-spend line up. Starts at 1. |
| 4 | Does a budget set money aside? | Yes, with a per-budget "Reserve this money" switch (see 4.3). |
| 5 | Are savings accounts spendable? | No. Each account has an "Include in safe-to-spend" switch, on for cash and bank. |
| 6 | Phase order | Recurring transactions move from phase 6 to phase 3, because safe-to-spend needs upcoming bills. |
| 7 | Hosting | Local with Docker Postgres. File storage sits behind an interface so S3 can be added later. |

Also useful, but not blocking:

- **Sample bank SMS messages** from your banks, with account numbers and names replaced. Without them I will write the parser against invented formats.
- **Google sign-in** needs an OAuth client ID and secret from you. Until they are in `.env`, the button is hidden and email sign-in works.

---

## 2. Architecture

- **Next.js App Router**, TypeScript strict. Server Components for reads, Server Actions for writes, route handlers for sync, upload and export.
- **PostgreSQL + Drizzle**. **Firebase Authentication** for email/password and Google. In development, verification and reset links print to the server log.
- **Zod** validates every input at the server boundary.
- **shadcn/ui + Tailwind**, **Recharts**, **Serwist** (service worker), **Dexie** (offline queue).

```
src/
  app/            routes
  components/     UI
  domain/         pure logic, no I/O: money, safe-to-spend, budgets, goals,
                  parsers, recurrence, duplicates
  server/repos/   the only code that touches the database
  db/             schema, migrations, seed
tests/            unit, integration (real Postgres), e2e
```

### Money

- `bigint` minor units plus an ISO currency code. In TypeScript, a `Money` type over `bigint`. JSON carries it as a string.
- Decimal places come from the currency (LKR 2, JPY 0, KWD 3). Input is parsed as text, never through `parseFloat`.
- Each account has one currency. A cross-currency transfer records both real amounts.
- Totals in your base currency use exchange rates you enter, stored as scaled integers. Converted totals are labelled, and a missing rate is shown rather than treated as zero.
- Splitting or prorating never loses a cent: the remainder is assigned explicitly.

### Keeping users apart

Three layers:

1. Repositories can only be created for a signed-in user, and every query filters on `user_id`.
2. Composite foreign keys `(user_id, id)`, so a row cannot reference another user's account or category.
3. Postgres row-level security, with the app connecting as a non-owner role.

Tests create two users and try every repository function, action and route across them, including receipt downloads and exports. A new table without a security policy fails a test.

---

## 3. Data model

Every table below has `user_id`. IDs are UUIDv7. Calendar dates are `date` in your timezone (default `Asia/Colombo`); audit times are `timestamptz`.

### Ledger

A transaction is a header. **Entries** say which accounts moved. **Splits** say what it was for.

| Table | Key columns |
|---|---|
| `accounts` | name, type (`cash`, `bank`, `credit_card`, `savings`, `loan`), currency, include_in_safe, aliases, credit_limit, statement_day, due_day, archived_at |
| `transactions` | kind (`expense`, `income`, `transfer`, `opening`, `adjustment`), date, payee_id, note, status (`pending`, `cleared`, `reconciled`), source, import_batch_id, occurrence_id, deleted_at |
| `entries` | transaction_id, account_id, amount_minor (signed), currency |
| `splits` | transaction_id, category_id, amount_minor, note |
| `categories` | parent_id, name, kind (`expense`, `income`), icon, archived_at |
| `payees` | name, normalized_name |
| `tags`, `transaction_tags` | name |
| `attachments` | transaction_id, storage_key, mime, size |

Rules, enforced in the database as well as in code:

- **Balance** = sum of entries of non-deleted transactions. It is never stored.
- A **transfer** is one header with two entries and no splits, written in one database transaction. Income and expense reports read splits, so a transfer cannot appear in them. A transfer fee is a separate linked expense.
- An **expense or income** has one entry and one or more splits that add up to it. A single category is one split.
- **Opening balances** and **reconciliation adjustments** are their own kinds and never count as income or expense.
- **Delete** sets `deleted_at`, so undo is exact.

### Planning and helpers

| Table | Key columns |
|---|---|
| `budgets` | name, period (`weekly`, `monthly`, `yearly`, `once`), amount_minor, currency, start, end, rollover, reserves_money |
| `budget_categories` | budget_id, category_id (includes subcategories) |
| `budget_alerts` | budget_id, period_start, threshold (80, 100); unique, so each fires once |
| `goals` | name, target_minor, currency, target_date, linked_account_id, archived_at |
| `goal_contributions` | goal_id, amount_minor, date, transaction_id (null for money set aside in place) |
| `recurring_rules` | template, frequency, interval, anchor_date, end_date, auto_post |
| `occurrences` | rule_id, due_date, amount_minor, state (`due`, `posted`, `skipped`); unique (rule_id, due_date) |
| `templates`, `saved_views` | name, payload |
| `rules` | match conditions, then set category, payee or tags; priority |
| `category_memory` | token, category_id, account_id, count, last_used |
| `import_batches`, `import_profiles` | file hash, row counts, column mapping, undone_at |
| `exchange_rates` | from, to, rate_e8, date |
| `user_settings` | base_currency (LKR), timezone, month_start_day, theme |

Balances, budget spend and rollover are all computed from the ledger. If that gets slow, add indexes first and caching only after measuring.

---

## 4. Safe-to-spend

### 4.1 Formula

The **window** runs from today to the day before your next income. `D` is the number of days in it, including today.

```
free  =  L  −  C  −  B  −  G  −  E  −  R

today =  floor( (free + T) / D )  −  T
```

| Term | Meaning |
|---|---|
| `L` | Balance of accounts included in safe-to-spend. Future-dated entries are left out. |
| `C` | Total owed on credit cards. |
| `B` | Unpaid bills due by the end of the window, **including overdue ones**. |
| `G` | Goal contributions still needed this month. |
| `E` | Goal money already set aside inside an included account. |
| `R` | What is left in budgets that reserve money. |
| `T` | What you have already spent today from free money (not from a reserved budget or a listed bill). |

`T` keeps the number steady: today's allowance is fixed in the morning, and spending reduces it rupee for rupee instead of being spread over the remaining days.

Expected income is **not** counted until it arrives. If `free` is negative, the app shows "Short by LKR X" and lists the causes.

### 4.2 Worked example (fake data, 19 Dec, salary on 25 Dec, D = 6)

| Line | LKR |
|---|---:|
| Bank 142,500.00 + Cash 8,300.00 | 150,800.00 |
| − Credit card owed | 23,400.00 |
| − Electricity 6,800.00 + Internet 4,990.00 | 11,790.00 |
| − Goal contribution still needed | 15,000.00 |
| − Emergency fund held in the bank account | 40,000.00 |
| − Groceries 12,000.00 + Transport 4,500.00 left | 16,500.00 |
| **Free until 25 Dec** | **44,110.00** |
| Spent today from free money | 1,200.00 |
| **Safe to spend today**: (44,110 + 1,200) ÷ 6 − 1,200 | **6,351.66** |

The home screen shows these lines, and each opens the items behind it.

### 4.3 No double counting

- **Paying a bill, paying a card, or saving toward a goal** leaves `free` unchanged: money and obligation fall together.
- **Spending inside a reserved budget** also leaves it unchanged. Overspending that budget comes out of free money.
- **A bill inside a reserved budget's category** counts once: it is taken out of `R`.
- **Parent and child budgets** reserve the larger of the parent's remainder and the children's total, not both. Two unrelated reserving budgets cannot cover the same category.
- **An all-spending budget** is only a limit and never reserves.
- **Card payments** are not listed in `B`, since `C` already holds the debt. **Loans** count only the installment due, not the whole balance.
- **Weekly budgets** also reserve the share of later weeks that falls in the window. **Yearly budgets** reserve only the share accrued by the end of the window.

These become tests, starting with the worked example.

---

## 5. Other calculations

- **Budget pace**: spent compared with the share of the period that has passed.
- **Forecast**: spent + bills still due + (day-to-day daily average × days left). In the first week it leans on previous periods.
- **Rollover**: unused money carries forward, computed from history.
- **Goals**: required monthly = remaining ÷ months left, rounded up. Projected finish uses the average of up to the last three months of contributions (at least one month).
- **Category learning**: your rules win; otherwise the most frequent and recent choice for that payee or words. No external service.
- **Subscriptions**: the same payee at least three times, at a regular interval, with amounts within 10%. You confirm before it becomes recurring.
- **Duplicates**: same account and amount, dates within two days, similar payee. Flagged, never removed automatically.
- **Month-end review**: sentences built from the numbers, such as "Dining rose LKR 4,200 (31%), mostly from 3 more visits." No AI.

---

## 6. Screens

Mobile has a bottom bar (Home, Transactions, **Add**, Plan, More). Desktop has a sidebar. `N` opens quick add anywhere.

| Route | Contents |
|---|---|
| `/sign-in`, `/sign-up`, `/reset` | Email and Google |
| `/welcome` | Currency, first account, payday |
| `/` | Safe-to-spend and its breakdown, upcoming bills, budget alerts, recent activity |
| `/accounts`, `/accounts/[id]` | Balances, register, reconcile, archive |
| `/transactions` | Search, filters, saved views, bulk edit, undo, duplicates, CSV export |
| `/transactions/[id]` | Full editor: splits, tags, receipt |
| `/budgets`, `/budgets/[id]` | Progress, pace, forecast, history |
| `/goals`, `/goals/[id]` | Progress, contributions, projection |
| `/bills` | Calendar and list, recurring rules, detected subscriptions |
| `/reports` | Income vs expense, categories, balance trend, cash flow, comparison |
| `/review/[month]` | Month-end review |
| `/import` | Upload, map columns, preview, duplicates, confirm, undo |
| `/inbox` | Paste an SMS, edit drafts |
| `/settings/*` | Currencies, categories, tags, rules, templates, export, delete account |

**Quick add** is one field. `450 lunch cash` previews as *Expense · LKR 450.00 · Food › Lunch · Cash · Today*; Enter saves. It also reads `1,250.50`, `2k`, `yesterday`, `#tag`, `salary +85000` and `5000 bank to cash`. Anything it is unsure of is highlighted as a field to pick.

### Look and accessibility

- A quiet "ledger" style: warm paper and deep ink, one teal accent, aligned tabular figures, one large number on Home. Light and dark themes.
- WCAG AA. Status always has an icon and words ("Over by LKR 500"), not only color. Full keyboard use and visible focus.
- Every chart has a table view, and both drill down to the transactions.
- Every empty state has a button for the next step.

---

## 7. Offline

- The app shell is cached. New entries made offline are queued on the device with their final ID.
- Sync inserts by that ID, so retrying never creates a duplicate.
- The queue syncs on reconnect and on app open, because not all browsers support background sync.
- The queue shows what is waiting and what failed. It is tied to the signed-in user, and signing out warns before discarding it.
- **Version 1 limit:** only *adding* works offline. Editing and deleting need a connection.

---

## 8. Phases

Each phase ends with type check, lint, tests, a browser check at 390 px and 1440 px in both themes, then a commit.

| Phase | Delivers |
|---|---|
| 1. Foundation | Project setup, Docker Postgres, auth, settings basics, accounts, ledger schema, isolation tests |
| 2. Transactions | Editor, transfers, categories, tags, splits, receipts, templates, list tools, export, reconcile, quick add, category learning |
| 3. Planning | Recurring and bills calendar, budgets, alerts, goals |
| 4. Insight | Safe-to-spend home, reports, drill-downs, month-end review |
| 5. Capture | CSV and XLSX import, SMS parsing, user rules |
| 6. Everywhere | PWA install, offline queue, subscription detection, data export and account deletion, accessibility pass |

Seed data (fake) and the README start in phase 1 and grow with each phase.

**Testing:** Vitest for domain logic and for integration against real Postgres; Playwright for main flows, offline sync and automated accessibility checks.

**Not in this version:** bank sync, investments, shared accounts, AI chat, push notifications (alerts appear in the app), old `.xls` files.
