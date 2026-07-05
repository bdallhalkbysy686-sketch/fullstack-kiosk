/**
 * routes/orders.js
 * Core order flow. Security-relevant decisions made here on purpose:
 *  - Prices are ALWAYS re-read from the products table, never taken from
 *    the client payload — a modified frontend or a raw curl request
 *    cannot set its own price.
 *  - All text fields are re-validated + re-sanitized server-side
 *    (utils/validator.js -> utils/sanitize.js), independent of whatever
 *    the browser already checked.
 *  - Every write uses parameterized queries via config/db.js.
 *  - The heavy per-IP rate limit (10/min) is attached to this router's
 *    POST / route from server.js, backed by Redis (survives restarts,
 *    shared across server instances — unlike an in-memory counter).
 */
const express = require('express');
const router = express.Router();
const { query, withTransaction } = require('../config/db');
const { validateOrderPayload } = require('../utils/validator');
const env = require('../config/env');

function buildWhatsAppLink(order, lineItems) {
  const phoneDigits = (env.WA_NUMBER || '').replace(/\D/g, '');
  if (!phoneDigits) return null;

  const itemsTxt = lineItems.map(i => `- ${i.name} × ${i.qty} = ${i.lineTotal} ريال`).join('%0A');
  let text = `*طلب جديد رقم ${order.id}*%0Aالزبون: ${order.customer_name}%0Aنوع الطلب: ${order.order_type}%0A`;
  if (order.order_type === 'محلي') text += `رقم الطاولة: ${order.table_number}%0A`;
  if (order.order_type === 'سفري') text += `رقم الانتظار: ${order.wait_number}%0A`;
  if (order.order_type === 'توصيل') text += `الجوال: ${order.phone}%0Aالعنوان: ${order.address}%0A`;
  if (order.notes) text += `ملاحظات: ${order.notes}%0A`;
  text += `%0A${itemsTxt}%0A%0Aالإجمالي: *${order.total} ريال*`;

  return `https://wa.me/${phoneDigits}?text=${text}`;
}

router.post('/', async (req, res, next) => {
  try {
    const { valid, errors, data } = validateOrderPayload(req.body || {});
    if (!valid) {
      return res.status(400).json({ error: 'بيانات الطلب غير صالحة', details: errors });
    }

    // Re-price every line item from the DB. Silently drop unknown/inactive product IDs.
    const productIds = data.items.map(i => i.productId);
    const priceRows = await query(
      `SELECT id, name, price FROM products WHERE id = ANY($1::int[]) AND is_active = true`,
      [productIds]
    );
    const priceMap = new Map(priceRows.rows.map(r => [r.id, r]));

    const lineItems = data.items
      .filter(i => priceMap.has(i.productId))
      .map(i => {
        const p = priceMap.get(i.productId);
        return { productId: i.productId, name: p.name, price: Number(p.price), qty: i.qty, lineTotal: Number(p.price) * i.qty };
      });

    if (lineItems.length === 0) {
      return res.status(400).json({ error: 'عناصر السلة غير صالحة أو غير متوفرة حاليًا' });
    }

    let total = lineItems.reduce((sum, i) => sum + i.lineTotal, 0);
    if (data.orderType === 'توصيل') total += env.DEFAULT_DELIVERY_FEE;

    const order = await withTransaction(async (client) => {
      // Queue lock: only one order may be "جاري" (in progress) at a time.
      const activeRes = await client.query(`SELECT COUNT(*) FROM orders WHERE status = 'جاري'`);
      const isBusy = Number(activeRes.rows[0].count) > 0;
      const status = isBusy ? 'جديد' : 'جاري';

      const insertRes = await client.query(
        `INSERT INTO orders
          (customer_name, order_type, table_number, wait_number, phone, address, notes, items, total, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         RETURNING id, customer_name, order_type, table_number, wait_number, phone, address, notes, total, status, created_at`,
        [
          data.customerName, data.orderType, data.tableNumber || null, data.waitNumber || null,
          data.phone || null, data.address || null, data.notes || null,
          JSON.stringify(lineItems), total, status
        ]
      );
      return { row: insertRes.rows[0], isBusy };
    });

    const whatsappLink = buildWhatsAppLink(order.row, lineItems);

    res.status(201).json({
      orderId: order.row.id,
      status: order.row.status,
      total: order.row.total,
      isBusy: order.isBusy,
      message: order.isBusy
        ? `المطعم مشغول. دورك رقم ${order.row.id}`
        : `تم استلام طلبك رقم ${order.row.id}`,
      whatsappLink, // frontend opens this — a server process cannot open a
                    // WhatsApp chat window on the customer's device; that
                    // last step is inherently client-side.
    });
  } catch (err) {
    next(err);
  }
});

/** Lightweight status check for a customer polling their own order (no PII beyond what they already know). */
router.get('/:id/status', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'رقم طلب غير صالح' });
    }
    const result = await query('SELECT id, status, total, created_at FROM orders WHERE id = $1', [id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'الطلب غير موجود' });
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
