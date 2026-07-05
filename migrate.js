/**
 * config/migrate.js
 * Convenience one-off runner: `npm run db:migrate`
 * Reads ../../schema.sql (repo root) and executes it against DATABASE_URL.
 * node-postgres supports multi-statement scripts in a single query() call,
 * so this doesn't need to split the file into individual statements.
 */
const fs = require('fs');
const path = require('path');
const { pool } = require('./db');

async function runMigration() {
  const schemaPath = path.join(__dirname, '..', '..', 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  console.log(`[MIGRATE] running ${schemaPath} ...`);
  await pool.query(sql);
  console.log('[MIGRATE] done.');
  await pool.end();
}

runMigration().catch((err) => {
  console.error('[MIGRATE] failed:', err.message);
  process.exit(1);
});
