/**
 * utils/validator.js
 * Server-side re-validation. The frontend also validates (for instant
 * feedback / UX), but that check runs in a browser the client fully
 * controls and can bypass — so nothing here trusts it. Every rule the
 * client enforces is re-enforced here against the raw request body.
 */
const { cleanText, cleanPhone } = require('./sanitize');

const ORDER_TYPES = ['محلي', 'سفري', 'توصيل'];

/**
 * Validates + sanitizes an incoming order payload.
 * Returns { valid, errors, data } — `data` is the cleaned payload to use
 * downstream; never use the raw req.body past this point.
 */
function validateOrderPayload(body) {
  const errors = [];
  const data = {};

  data.customerName = cleanText(body.customerName, 80);
  if (!data.customerName) errors.push('اسم الزبون مطلوب');

  data.orderType = ORDER_TYPES.includes(body.orderType) ? body.orderType : null;
  if (!data.orderType) errors.push('نوع الطلب غير صالح');

  data.tableNumber = cleanText(body.tableNumber, 20);
  data.waitNumber = cleanText(body.waitNumber, 20);
  data.phone = cleanPhone(body.phone);
  data.address = cleanText(body.address, 300);
  data.notes = cleanText(body.notes, 300);

  if (data.orderType === 'محلي' && !data.tableNumber) {
    errors.push('رقم الطاولة مطلوب لطلبات الاستلام داخل المطعم');
  }
  if (data.orderType === 'سفري' && !data.waitNumber) {
    errors.push('رقم الانتظار مطلوب لطلبات السفري');
  }
  if (data.orderType === 'توصيل') {
    if (!data.phone) errors.push('رقم الجوال مطلوب للتوصيل');
    if (!data.address) errors.push('العنوان مطلوب للتوصيل');
    if (data.phone && data.phone.replace(/\D/g, '').length < 8) {
      errors.push('رقم الجوال غير صالح');
    }
  }

  // Items: must be a non-empty array of {productId, qty}. Prices are
  // NEVER trusted from the client - the route re-prices from the DB.
  if (!Array.isArray(body.items) || body.items.length === 0) {
    errors.push('السلة فارغة');
    data.items = [];
  } else {
    data.items = body.items
      .filter(i => i && Number.isInteger(Number(i.productId)) && Number(i.qty) > 0)
      .map(i => ({ productId: Number(i.productId), qty: Math.min(Math.floor(Number(i.qty)), 50) }))
      .slice(0, 50); // hard cap on distinct line items per order
    if (data.items.length === 0) errors.push('عناصر السلة غير صالحة');
  }

  return { valid: errors.length === 0, errors, data };
}

function validateRegisterPayload(body) {
  const errors = [];
  const data = {};
  data.name = cleanText(body.name, 80);
  data.phone = cleanPhone(body.phone);
  data.email = cleanText(body.email, 120).toLowerCase();
  data.password = typeof body.password === 'string' ? body.password : '';

  if (!data.name) errors.push('الاسم مطلوب');
  if (!data.phone || data.phone.replace(/\D/g, '').length < 8) errors.push('رقم جوال غير صالح');
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) errors.push('بريد إلكتروني غير صالح');
  if (!data.password || data.password.length < 8) errors.push('كلمة السر يجب أن تكون 8 أحرف على الأقل');

  return { valid: errors.length === 0, errors, data };
}

function validateLoginPayload(body) {
  const errors = [];
  const data = {};
  data.phone = cleanPhone(body.phone);
  data.password = typeof body.password === 'string' ? body.password : '';
  if (!data.phone) errors.push('رقم الجوال مطلوب');
  if (!data.password) errors.push('كلمة السر مطلوبة');
  return { valid: errors.length === 0, errors, data };
}

module.exports = { validateOrderPayload, validateRegisterPayload, validateLoginPayload, ORDER_TYPES };
