/**
 * middleware/auth.js
 * Phase 2 (accounts/JWT) — fully implemented, but inert until
 * FEATURE_ACCOUNTS=true. Routes that use this middleware also check the
 * flag themselves (see routes/auth.js, routes/admin.js), so even if this
 * middleware were mistakenly attached somewhere, the flag is checked at
 * more than one layer.
 */
const jwt = require('jsonwebtoken');
const env = require('../config/env');

function requireAuth(req, res, next) {
  if (!env.FEATURE_ACCOUNTS) {
    return res.status(501).json({ error: 'نظام الحسابات غير مفعّل حاليًا' });
  }
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'يجب تسجيل الدخول' });

  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    req.user = payload; // { id, phone, role }
    next();
  } catch (err) {
    return res.status(401).json({ error: 'جلسة غير صالحة أو منتهية' });
  }
}

function requireRole(role) {
  return (req, res, next) => {
    if (!env.FEATURE_ACCOUNTS) {
      return res.status(501).json({ error: 'نظام الحسابات غير مفعّل حاليًا' });
    }
    if (!req.user || req.user.role !== role) {
      return res.status(403).json({ error: 'لا تملك صلاحية الوصول' });
    }
    next();
  };
}

function signToken(payload) {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
}

module.exports = { requireAuth, requireRole, signToken };
