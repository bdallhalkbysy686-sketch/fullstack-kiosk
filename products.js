/**
 * routes/products.js
 * Public, read-only. Powers the frontend menu. All queries are
 * parameterized even though these particular ones take no user input yet -
 * kept consistent so future filtered/search variants don't accidentally
 * regress into string concatenation.
 */
const express = require('express');
const router = express.Router();
const { query } = require('../config/db');

router.get('/categories', async (req, res, next) => {
  try {
    const result = await query(
      'SELECT id, name, sort_order FROM categories ORDER BY sort_order ASC'
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

router.get('/products', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT id, category_id, name, description, price, image_url
       FROM products
       WHERE is_active = true
       ORDER BY category_id ASC, id ASC`
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
