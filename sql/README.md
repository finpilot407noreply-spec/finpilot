# FinPilot database

The schema lives in `sql/`. Files run in order at startup (`001_init.sql`, then `002_...`).
Each file runs once and is recorded in `schema_migrations`. To add a change, create a new file
such as `002_add_something.sql`. Never edit a file that has already run.

## Tables

| Table | What it holds | Endpoints |
|---|---|---|
| `users` | Name, email, password hash, currency, plan | `/api/signup`, `/api/login`, `/api/me`, `/api/profile` |
| `sessions` | Login sessions, stored as SHA-256 hashes | `/api/login`, `/api/logout` |
| `subscriptions` | Plan history (every change of plan) | `/api/subscription/test-activate` |
| `categories` | Reference list of income and expense categories | Fixed list, used by the other tables |
| `transactions` | Monthly income and expense entries | `GET/POST /api/transactions`, `PUT/DELETE /api/transactions/:id` |
| `budgets` | Monthly budget total for each user | `GET/PUT /api/budget` |
| `budget_lines` | Category plan lines: limit and note | `GET/PUT /api/budget` |
| `goals` | Financial goals (name, target, target date) | `GET/POST /api/goals`, `DELETE /api/goals/:id` |
| `goal_contributions` | Savings details: each amount set aside for a goal | `POST /api/goals/:id/add`, `GET/DELETE /api/goals/:id/contributions...` |
| `weekly_summaries` | Saved AI weekly summary (one per week per user) | `GET /api/summary`, `POST /api/summary/refresh` |
| `report_emails` | Log of emailed reports, used for the hourly limit | `POST /api/reports/:kind/email` |

## Design choices
- **Money** is stored as whole minor units (`bigint`), so there are no rounding errors.
- **Dates** are `date` columns for transactions and goals, and `timestamptz` for audit times.
- **Categories** are a reference table. Composite foreign keys on `(category, kind)` stop an
  expense from being filed under an income category, and the other way round.
- **Cascades**: deleting a user removes their data. Deleting a goal removes its savings entries.
- **Savings** are not stored as a running total. A goal's saved amount is the sum of its
  contributions, so the figure always matches the entries.
- **Sessions** store only a hash of the login token, so a database leak does not expose live logins.
- **Indexes** cover the common queries: a user's entries by date, a user's entries by kind and date,
  and a user's goals by status.

## Running it
- Local: `docker run --name finpilot-db -e POSTGRES_PASSWORD=choose-a-password -e POSTGRES_DB=finpilot -p 5432:5432 -d postgres:16-alpine`
  then set `DATABASE_URL=postgres://postgres:choose-a-password@localhost:5432/finpilot` in `.env`.
- Apply the schema without starting the server: `npm run db:migrate`.
- The server also applies pending migrations when it starts.
