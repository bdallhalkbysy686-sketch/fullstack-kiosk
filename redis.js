/**
 * config/redis.js
 * Single shared Redis connection. Used right now to back the real,
 * cross-process, per-IP rate limiter (see middleware usage in server.js).
 * A client-side counter (localStorage/memory) can always be reset by the
 * user; a counter stored in Redis on the server cannot be touched by the
 * client at all, which is what makes this an actual security control
 * instead of just a UX nicety.
 */
const Redis = require('ioredis');
const env = require('./env');

const redisClient = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: 3,
  enableOfflineQueue: true,
  lazyConnect: false,
});

redisClient.on('error', (err) => {
  console.error('[REDIS ERROR]', err.message);
});

redisClient.on('connect', () => {
  if (!env.isProd) console.log('[REDIS] connected');
});

module.exports = redisClient;
