-- Online payments (Razorpay). One row per checkout attempt.
-- A payment becomes 'paid' only after its signature is verified, or a verified webhook arrives.
CREATE TABLE payments (
  id                  uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  plan                text        NOT NULL CHECK (plan IN ('plus', 'pro', 'family')),
  provider            text        NOT NULL DEFAULT 'razorpay' CHECK (provider = 'razorpay'),
  provider_order_id   text        NOT NULL UNIQUE,
  provider_payment_id text        UNIQUE,
  amount_minor        bigint      NOT NULL CHECK (amount_minor > 0),
  currency            char(3)     NOT NULL DEFAULT 'INR',
  status              text        NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'paid', 'failed')),
  created_at          timestamptz NOT NULL DEFAULT now(),
  paid_at             timestamptz
);
CREATE INDEX payments_user_idx ON payments (user_id, created_at DESC);
