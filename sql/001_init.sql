-- FinPilot schema, version 1.
-- Applied automatically at startup by server/db/migrate.js and recorded in schema_migrations.
-- Money is stored as whole minor units (paise, pence, cents) in bigint columns. Never as floats.

-- ---------------------------------------------------------------------------
-- Users and sessions
-- ---------------------------------------------------------------------------
CREATE TABLE users (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text        NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 60),
  email           text        NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash   text        NOT NULL,
  currency        char(3)     NOT NULL CHECK (currency IN ('GBP', 'INR', 'USD', 'EUR')),
  plan            text        NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'plus', 'pro', 'family')),
  plan_expires_at timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CHECK (plan = 'free' OR plan_expires_at IS NOT NULL)
);

-- A login session. Only a SHA-256 hash of the token is stored, never the token itself.
CREATE TABLE sessions (
  token_hash  text        PRIMARY KEY,
  user_id     uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL DEFAULT (now() + interval '30 days')
);
CREATE INDEX sessions_user_id_idx ON sessions (user_id);

-- Plan history: every plan change, including the test switch and future payments.
CREATE TABLE subscriptions (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  plan        text        NOT NULL CHECK (plan IN ('free', 'plus', 'pro', 'family')),
  source      text        NOT NULL CHECK (source IN ('test', 'payment')),
  starts_at   timestamptz NOT NULL DEFAULT now(),
  ends_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX subscriptions_user_id_idx ON subscriptions (user_id, starts_at DESC);

-- ---------------------------------------------------------------------------
-- Categories (reference data). The code is the display name, for example 'Food'.
-- kind ties each category to income or expense, which the foreign keys below enforce.
-- ---------------------------------------------------------------------------
CREATE TABLE categories (
  code        text    PRIMARY KEY,
  kind        text    NOT NULL CHECK (kind IN ('income', 'expense')),
  sort_order  integer NOT NULL,
  UNIQUE (code, kind)
);

INSERT INTO categories (code, kind, sort_order) VALUES
  ('Food', 'expense', 1),
  ('Transport', 'expense', 2),
  ('Bills', 'expense', 3),
  ('Shopping', 'expense', 4),
  ('Health', 'expense', 5),
  ('Entertainment', 'expense', 6),
  ('Other', 'expense', 7),
  ('Earned Income', 'income', 101),
  ('Profit Income', 'income', 102),
  ('Dividend Income', 'income', 103),
  ('Interest Income', 'income', 104),
  ('Rental Income', 'income', 105),
  ('Capital Gains', 'income', 106),
  ('Royalty Income', 'income', 107);

-- ---------------------------------------------------------------------------
-- Monthly income and expense entries
-- ---------------------------------------------------------------------------
CREATE TABLE transactions (
  id                 uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  kind               text        NOT NULL CHECK (kind IN ('income', 'expense')),
  amount_minor       bigint      NOT NULL CHECK (amount_minor > 0),
  currency           char(3)     NOT NULL,
  txn_date           date        NOT NULL,
  category_code      text        NOT NULL,
  merchant           text        CHECK (char_length(merchant) <= 100),
  note               text        CHECK (char_length(note) <= 500),
  receipt_thumbnail  text        CHECK (char_length(receipt_thumbnail) <= 200000),
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  -- An expense must use an expense category, and an income must use an income category.
  FOREIGN KEY (category_code, kind) REFERENCES categories (code, kind)
);
CREATE INDEX transactions_user_date_idx ON transactions (user_id, txn_date DESC, created_at DESC);
CREATE INDEX transactions_user_kind_date_idx ON transactions (user_id, kind, txn_date);

-- ---------------------------------------------------------------------------
-- Budget: one monthly total per user, plus a plan line per expense category
-- ---------------------------------------------------------------------------
CREATE TABLE budgets (
  user_id              uuid        PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  monthly_total_minor  bigint      CHECK (monthly_total_minor > 0),
  updated_at           timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE budget_lines (
  id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  kind           text        NOT NULL DEFAULT 'expense' CHECK (kind = 'expense'),
  category_code  text        NOT NULL,
  limit_minor    bigint      NOT NULL CHECK (limit_minor > 0),
  note           text        CHECK (char_length(note) <= 120),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, category_code),
  FOREIGN KEY (category_code, kind) REFERENCES categories (code, kind)
);

-- ---------------------------------------------------------------------------
-- Financial goals and savings
-- ---------------------------------------------------------------------------
CREATE TABLE goals (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  name         text        NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 60),
  target_minor bigint      NOT NULL CHECK (target_minor > 0),
  currency     char(3)     NOT NULL,
  target_date  date        NOT NULL,
  status       text        NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX goals_user_status_idx ON goals (user_id, status);

-- Each amount set aside toward a goal. A goal's saved total is the sum of its contributions.
CREATE TABLE goal_contributions (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id         uuid        NOT NULL REFERENCES goals (id) ON DELETE CASCADE,
  user_id         uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  amount_minor    bigint      NOT NULL CHECK (amount_minor > 0),
  contributed_on  date        NOT NULL DEFAULT current_date,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX goal_contributions_goal_idx ON goal_contributions (goal_id, contributed_on);
CREATE INDEX goal_contributions_user_idx ON goal_contributions (user_id, contributed_on);

-- ---------------------------------------------------------------------------
-- Weekly AI summaries (one per user per week, regenerated on request)
-- ---------------------------------------------------------------------------
CREATE TABLE weekly_summaries (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  week_start    date        NOT NULL,
  week_end      date        NOT NULL,
  summary_text  text        NOT NULL CHECK (char_length(summary_text) <= 1200),
  generated_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (week_end >= week_start),
  UNIQUE (user_id, week_end)
);
CREATE INDEX weekly_summaries_user_idx ON weekly_summaries (user_id, generated_at DESC);

-- ---------------------------------------------------------------------------
-- Emailed reports, kept for the hourly sending limit and for support
-- ---------------------------------------------------------------------------
CREATE TABLE report_emails (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  report_kind   text        NOT NULL CHECK (report_kind IN ('savings', 'weekly')),
  recipient     text        NOT NULL,
  status        text        NOT NULL CHECK (status IN ('sent', 'dry_run')),
  sent_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX report_emails_user_sent_idx ON report_emails (user_id, sent_at DESC);
