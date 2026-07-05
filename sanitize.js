/**
 * utils/sanitize.js
 * Server-side sanitization — this is the sanitizer that actually matters,
 * because a client-side DOMPurify call can be bypassed entirely by anyone
 * calling the API directly (curl, Postman, a modified frontend). Every
 * piece of user text that gets stored in the DB or reflected in any
 * response/WhatsApp message MUST pass through here first.
 */
const DOMPurify = require('isomorphic-dompurify');

/**
 * Strip all HTML/markup from a string, hard-cap its length, and trim.
 * @param {*} value - raw input (forced to string)
 * @param {number} maxLen
 */
function cleanText(value, maxLen = 500) {
  if (value == null) return '';
  let s = String(value).slice(0, maxLen);
  s = DOMPurify.sanitize(s, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
  // Defense-in-depth against residual URI-scheme payloads in plain text.
  s = s.replace(/javascript:/gi, '').replace(/data:text\/html/gi, '');
  return s.trim();
}

/** Digits-only phone normalization (keeps a leading + if present). */
function cleanPhone(value) {
  if (value == null) return '';
  const raw = String(value).trim();
  const plus = raw.startsWith('+') ? '+' : '';
  return plus + raw.replace(/\D/g, '').slice(0, 15);
}

module.exports = { cleanText, cleanPhone };
