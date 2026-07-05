/**
 * middleware/errorHandler.js
 * OWASP: "improper error handling" — never send stack traces, SQL text,
 * file paths, or library error messages to the client. Log the real
 * error server-side (where an ops team can see it) and return a generic,
 * safe message. In development we add a bit more detail to speed up
 * debugging, but even then never the raw stack in the JSON body.
 */
const env = require('../config/env');

function notFoundHandler(req, res) {
  res.status(404).json({ error: 'المسار غير موجود' });
}

function errorHandler(err, req, res, _next) {
  // Full detail goes to server logs only.
  console.error('[UNHANDLED ERROR]', {
    method: req.method,
    path: req.originalUrl,
    message: err.message,
    stack: err.stack,
  });

  const status = err.status && Number.isInteger(err.status) ? err.status : 500;
  const body = { error: 'حدث خطأ في السيرفر، حاول لاحقًا' };
  if (!env.isProd) {
    // Extra context only in non-production, still no stack trace.
    body.devMessage = err.message;
  }
  res.status(status).json(body);
}

module.exports = { notFoundHandler, errorHandler };
