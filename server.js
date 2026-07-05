/**
 * server.js — entry point.
 * All requires below are relative (./config/..., ./routes/..., ./middleware/...)
 * so this runs correctly from inside the extracted zip / cloned repo with
 * no path rewriting needed.
 *
 * Security stack order: Helmet -> CORS -> body parser (size-capped) ->
 * Redis-backed rate limit on order creation -> routes -> 404 -> error handler.
 */
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');
const rateLimit = require('express-rate-limit');
const { RedisStore } = require('rate-limit-redis');

const env = require('./config/env');
const redisClient = require('./config/redis');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Render always puts the app behind a proxy/load balancer, so trust the
// X-Forwarded-For header to get the real client IP for rate limiting.
if (env.TRUST_PROXY) app.set('trust proxy', 1);

if (!env.isProd) app.use(morgan('dev'));

/* ---------------- Helmet: real CSP header + frame-ancestors ---------------- */
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'"],
        workerSrc: ["'self'", 'blob:'],
        manifestSrc: ["'self'", 'data:'],
        baseUri: ["'none'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"], // only enforceable as a real HTTP header, not a <meta> tag
        objectSrc: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);
app.use(helmet.frameguard({ action: 'deny' }));
app.disable('x-powered-by');

/* ---------------- CORS ----------------
   The frontend is deployed as a SEPARATE Render static site (see
   render.yaml), so the browser calls this API cross-origin unless the
   static site's rewrite rule proxies /api/* to this service (recommended -
   see render.yaml). ALLOWED_ORIGINS defaults to "*" for the initial
   deploy; lock it down to your real frontend URL once you know it. */
app.use(
  cors({
    origin: (origin, callback) => {
      if (env.ALLOWED_ORIGINS.includes('*') || !origin || env.ALLOWED_ORIGINS.includes(origin)) {
        return callback(null, true);
      }
      callback(new Error('غير مسموح لهذا المصدر (CORS)'));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '100kb' }));

/* ---------------- Real per-IP rate limiting via Redis (10 orders / minute) ---------------- */
const orderCreationLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisStore({
    sendCommand: (...args) => redisClient.call(...args),
    prefix: 'rl:orders:',
  }),
  skip: (req) => req.method !== 'POST',
  handler: (req, res) => {
    res.status(429).json({ error: 'تجاوزت الحد المسموح: 10 طلبات في الدقيقة. حاول بعد قليل.' });
  },
});

const globalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisStore({
    sendCommand: (...args) => redisClient.call(...args),
    prefix: 'rl:global:',
  }),
  handler: (req, res) => {
    res.status(429).json({ error: 'عدد كبير جدًا من الطلبات، حاول بعد قليل.' });
  },
});
app.use('/api', globalLimiter);
app.use('/api/orders', orderCreationLimiter);

/* ---------------- Routes ---------------- */
app.use('/api/products', require('./routes/products'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/auth', require('./routes/auth'));        // Phase 2 - 501 until FEATURE_ACCOUNTS=true
app.use('/api/payment', require('./routes/payment'));   // Phase 2 - always 501 (see file header)
app.use('/api/wallet', require('./routes/wallet'));      // Phase 2 - 501 until FEATURE_WALLET=true
app.use('/api/admin', require('./routes/admin'));        // Phase 2 - 501 until FEATURE_ACCOUNTS=true + admin role

/* ---------------- Health check (used by Render / uptime monitors) ---------------- */
app.get('/health', (req, res) => res.json({ ok: true, env: env.NODE_ENV }));

/* ---------------- Optional: serve /frontend too if deployed as a single service ----------------
   Not used when frontend is its own Render static site (per render.yaml),
   but harmless to leave in for local dev / single-service deployments. */
app.use(express.static(path.join(__dirname, '..', 'frontend')));

/* ---------------- 404 + centralized error handler (must be last) ---------------- */
app.use('/api', notFoundHandler);
app.use(errorHandler);

app.listen(env.PORT, () => {
  console.log(`[SERVER] listening on port ${env.PORT} (${env.NODE_ENV})`);
  console.log(`[FLAGS] accounts=${env.FEATURE_ACCOUNTS} payments=${env.FEATURE_PAYMENTS} wallet=${env.FEATURE_WALLET}`);
});

module.exports = app;
