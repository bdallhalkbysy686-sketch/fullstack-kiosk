/**
 * config/env.js
 * The ONLY module that reads process.env directly. Everything else
 * imports the parsed `env` object from here — so there's exactly one
 * place to check if you're ever unsure where a secret comes from.
 */
require('dotenv').config();

function bool(val, fallback = false) {
  if (val == null) return fallback;
  return String(val).toLowerCase() === 'true';
}

function required(name) {
  const val = process.env[name];
  if (!val) {
    console.error(`[FATAL] Missing required environment variable: ${name}`);
    console.error('Copy backend/.env.example to backend/.env and fill it in.');
    process.exit(1);
  }
  return val;
}

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProd = NODE_ENV === 'production';

const env = {
  NODE_ENV,
  isProd,

  // Render sets/needs this — server.js MUST read from here, never hardcode a port.
  PORT: Number(process.env.PORT || 10000),

  // Required now (Phase 1)
  DATABASE_URL: required('DATABASE_URL'),
  REDIS_URL: required('REDIS_URL'),
  WA_NUMBER: process.env.WA_NUMBER || '',

  // Optional extras with safe defaults (not in the minimal .env.example,
  // but the code below depends on them, so they default sanely instead
  // of crashing at boot if omitted).
  ALLOWED_ORIGINS: (process.env.ALLOWED_ORIGINS || '*')
    .split(',').map(s => s.trim()).filter(Boolean),
  TRUST_PROXY: bool(process.env.TRUST_PROXY, true), // Render always sits behind a proxy
  // Supabase's pooler requires SSL; default to true in production so this
  // works out of the box against Supabase without an extra env var.
  PGSSL: bool(process.env.PGSSL, isProd),
  RESTAURANT_NAME: process.env.RESTAURANT_NAME || 'مطعم اليمن السعيد',
  DEFAULT_DELIVERY_FEE: Number(process.env.DEFAULT_DELIVERY_FEE || 0),

  // Phase 2 - reserved, off by default
  JWT_SECRET: process.env.JWT_SECRET || '',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  BCRYPT_SALT_ROUNDS: Number(process.env.BCRYPT_SALT_ROUNDS || 12),
  FEATURE_ACCOUNTS: bool(process.env.FEATURE_ACCOUNTS, false),

  PAYMENT_PROVIDER: process.env.PAYMENT_PROVIDER || 'none',
  FEATURE_PAYMENTS: bool(process.env.FEATURE_PAYMENTS, false),

  FEATURE_WALLET: bool(process.env.FEATURE_WALLET, false),
  WALLET_MAX_TRANSFER_PER_DAY: Number(process.env.WALLET_MAX_TRANSFER_PER_DAY || 500000),
};

if (env.FEATURE_ACCOUNTS && !env.JWT_SECRET) {
  console.error('[FATAL] FEATURE_ACCOUNTS=true requires JWT_SECRET to be set.');
  process.exit(1);
}

module.exports = env;
