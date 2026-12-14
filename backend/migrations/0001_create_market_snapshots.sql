-- Market snapshots (ADR-001, ADR-002).
-- Naming: snake_case, singular table names; constraints and indexes are named
-- <table>_<columns>_<pk|fk|uq|ck|ix>. Instants are timestamptz in UTC.

CREATE TABLE snapshot_run (
  id              bigint      GENERATED ALWAYS AS IDENTITY,
  slot_start      timestamptz NOT NULL,
  quote_currency  text        NOT NULL,
  status          text        NOT NULL,
  coin_count      integer     NOT NULL DEFAULT 0,
  error_code      text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT snapshot_run_pk PRIMARY KEY (id),
  CONSTRAINT snapshot_run_slot_start_quote_currency_uq UNIQUE (slot_start, quote_currency),
  CONSTRAINT snapshot_run_quote_currency_ck CHECK (quote_currency ~ '^[A-Z]{3}$'),
  CONSTRAINT snapshot_run_status_ck CHECK (status IN ('succeeded', 'failed')),
  CONSTRAINT snapshot_run_coin_count_ck CHECK (coin_count >= 0),
  CONSTRAINT snapshot_run_error_code_ck CHECK ((status = 'failed') = (error_code IS NOT NULL))
);

COMMENT ON TABLE snapshot_run IS
  'One row per scheduled capture (slot), succeeded or failed. Failed runs stay visible until a later attempt for the same slot succeeds.';

CREATE TABLE market_snapshot (
  id               bigint         GENERATED ALWAYS AS IDENTITY,
  run_id           bigint         NOT NULL,
  coin_id          text           NOT NULL,
  captured_at      timestamptz    NOT NULL,
  quote_currency   text           NOT NULL,
  -- Exact decimals: CoinGecko prices go below 1e-10; caps and volumes are kept to the cent.
  price            numeric(38, 18) NOT NULL,
  market_cap       numeric(30, 2),
  total_volume     numeric(30, 2),
  market_cap_rank  integer,
  created_at       timestamptz    NOT NULL DEFAULT now(),
  updated_at       timestamptz    NOT NULL DEFAULT now(),
  CONSTRAINT market_snapshot_pk PRIMARY KEY (id),
  CONSTRAINT market_snapshot_run_id_fk FOREIGN KEY (run_id) REFERENCES snapshot_run (id) ON DELETE CASCADE,
  -- Also serves the per-coin history query (coin_id, quote_currency, captured_at range).
  CONSTRAINT market_snapshot_coin_id_quote_currency_captured_at_uq UNIQUE (coin_id, quote_currency, captured_at),
  CONSTRAINT market_snapshot_coin_id_ck CHECK (coin_id ~ '^[a-z0-9]+([-_.][a-z0-9]+)*$' AND length(coin_id) <= 100),
  CONSTRAINT market_snapshot_quote_currency_ck CHECK (quote_currency ~ '^[A-Z]{3}$'),
  CONSTRAINT market_snapshot_price_ck CHECK (price >= 0),
  CONSTRAINT market_snapshot_market_cap_ck CHECK (market_cap >= 0),
  CONSTRAINT market_snapshot_total_volume_ck CHECK (total_volume >= 0),
  CONSTRAINT market_snapshot_market_cap_rank_ck CHECK (market_cap_rank > 0)
);

CREATE INDEX market_snapshot_run_id_ix ON market_snapshot (run_id);

COMMENT ON TABLE market_snapshot IS
  'Price, market cap and 24 h volume of one coin at one slot, in quote_currency (ISO 4217).';
