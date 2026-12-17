-- Immutable double-entry journal for the demo sweepstakes service.
-- GC and SC never share a row. There is no HOMO column and no conversion table.

CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  dob date,
  kyc_status text NOT NULL DEFAULT 'none' CHECK (kyc_status IN ('none', 'pending', 'approved', 'rejected')),
  country text,
  region text,
  self_excluded_until timestamptz,
  cooloff_until timestamptz
);

CREATE TABLE IF NOT EXISTS journal (
  id text PRIMARY KEY,
  idempotency_key text NOT NULL UNIQUE,
  user_id text NOT NULL REFERENCES users (id),
  currency text NOT NULL CHECK (currency IN ('GC', 'SC')),
  kind text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  lines jsonb NOT NULL,
  CHECK (kind !~* 'convert|exchange|buy_homo|withdraw_homo')
);

CREATE OR REPLACE FUNCTION forbid_journal_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'journal is immutable';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS journal_no_update ON journal;
CREATE TRIGGER journal_no_update BEFORE UPDATE ON journal
FOR EACH ROW EXECUTE FUNCTION forbid_journal_mutation();

DROP TRIGGER IF EXISTS journal_no_delete ON journal;
CREATE TRIGGER journal_no_delete BEFORE DELETE ON journal
FOR EACH ROW EXECUTE FUNCTION forbid_journal_mutation();

CREATE TABLE IF NOT EXISTS balances (
  user_id text PRIMARY KEY REFERENCES users (id),
  gc_balance bigint NOT NULL DEFAULT 0 CHECK (gc_balance >= 0),
  sc_unplayed_balance bigint NOT NULL DEFAULT 0 CHECK (sc_unplayed_balance >= 0),
  sc_redeemable_balance bigint NOT NULL DEFAULT 0 CHECK (sc_redeemable_balance >= 0)
);

CREATE TABLE IF NOT EXISTS playthrough_lots (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users (id),
  source text NOT NULL,
  principal bigint NOT NULL CHECK (principal > 0),
  locked bigint NOT NULL CHECK (locked >= 0),
  wager_left bigint NOT NULL CHECK (wager_left >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS seed_pairs (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users (id),
  server_seed_hash text NOT NULL,
  client_seed text NOT NULL,
  nonce bigint NOT NULL DEFAULT 0 CHECK (nonce >= 0),
  revealed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bets (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users (id),
  idempotency_key text NOT NULL UNIQUE,
  game text NOT NULL CHECK (game IN ('dice', 'mines', 'plinko', 'crash')),
  currency text NOT NULL CHECK (currency IN ('GC', 'SC')),
  stake bigint NOT NULL CHECK (stake > 0),
  payout bigint NOT NULL CHECK (payout >= 0),
  nonce bigint NOT NULL,
  detail text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS redemptions (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users (id),
  amount bigint NOT NULL CHECK (amount > 0),
  status text NOT NULL CHECK (status IN (
    'PENDING_REVIEW',
    'AML_COMPLIANCE_CHECK',
    'APPROVED',
    'PROCESSING_PAYOUT',
    'COMPLETED',
    'REJECTED'
  )),
  payout_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS amoe_codes (
  code text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users (id),
  package_id text NOT NULL,
  sc_amount bigint NOT NULL CHECK (sc_amount > 0),
  status text NOT NULL CHECK (status IN ('AWAITING_POST', 'QUEUED', 'APPROVED', 'REJECTED', 'EXPIRED')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS kyc_reviews (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users (id),
  vendor text NOT NULL DEFAULT 'mock',
  status text NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sar_queue (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users (id),
  reasons text[] NOT NULL,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS feature_flags (
  key text PRIMARY KEY,
  enabled boolean NOT NULL
);

INSERT INTO feature_flags (key, enabled)
VALUES ('staking_bonus', false)
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS responsible_limits (
  user_id text PRIMARY KEY REFERENCES users (id),
  cooloff_until timestamptz,
  self_excluded_until timestamptz
);
