import { readFileSync } from 'node:fs';
import pg from 'pg';
import { defaultConfig } from '../../sweepstakes-core/src/config.ts';

const url = process.env.DATABASE_URL;
if (!url) {
  console.log('DATABASE_URL is not set. Seed skipped. See packages/sweepstakes-api/.env.example');
  process.exit(0);
}

const config = defaultConfig();
const sql = readFileSync(new URL('../migrations/001_init.sql', import.meta.url), 'utf8');
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await client.query('BEGIN');
  await client.query(sql);
  await client.query(
    `INSERT INTO users (id, country, region) VALUES ('demo', 'US', 'CA') ON CONFLICT (id) DO NOTHING`,
  );
  const inserted = await client.query(
    `INSERT INTO journal (id, idempotency_key, user_id, currency, kind, lines)
     VALUES ($1, $1, 'demo', 'GC', 'signup', $2::jsonb)
     ON CONFLICT (idempotency_key) DO NOTHING`,
    [
      'signup:demo',
      JSON.stringify([
        { account: 'house_gc', owner: 'house', side: 'debit', amount: config.gcSignup },
        { account: 'gc_balance', owner: 'demo', side: 'credit', amount: config.gcSignup },
      ]),
    ],
  );
  if (inserted.rowCount) {
    await client.query(
      `INSERT INTO balances (user_id, gc_balance, sc_unplayed_balance, sc_redeemable_balance)
       VALUES ('demo', $1, 0, 0)
       ON CONFLICT (user_id) DO NOTHING`,
      [config.gcSignup],
    );
  }
  await client.query('COMMIT');
  console.log('Seed applied. Demo user id is demo. Staking bonus flag stays off.');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  await client.end();
}
