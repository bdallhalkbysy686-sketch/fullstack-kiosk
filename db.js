/**
 * config/db.js
 * PostgreSQL connection pool. Every query in this codebase MUST go through
 * `query()` below using parameterized placeholders ($1, $2, ...). Never
 * build SQL by concatenating/interpolating user input into a string -
 * that is exactly what causes SQL injection, and `pg` with placeholders
 * sends parameters separately from the query text (prepared-statement
 * style), so the database never treats user data as SQL.
 */
const { Pool } = require('pg');
const env = require('./env');

const pool = new Pool({
  connectionString: env.DATABASE_URL,
  ssl: env.PGSSL ? { rejectUnauthorized: false } : false,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  // Never crash the whole process on a stray idle-client error; log and move on.
  console.error('[DB POOL ERROR]', err.message);
});

/**
 * Safe parameterized query helper.
 * @param {string} text - SQL with $1, $2... placeholders
 * @param {Array} params - values bound to the placeholders
 */
async function query(text, params = []) {
  const start = Date.now();
  const res = await pool.query(text, params);
  if (!env.isProd) {
    const ms = Date.now() - start;
    console.log(`[SQL] ${ms}ms | ${text.split('\n')[0].slice(0, 90)}`);
  }
  return res;
}

/** Run a callback inside a transaction (BEGIN/COMMIT/ROLLBACK). */
async function withTransaction(callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, withTransaction };
