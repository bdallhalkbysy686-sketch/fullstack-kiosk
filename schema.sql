-- =========================================================
-- مطعم اليمن السعيد — schema.sql
-- Run with: psql "$DATABASE_URL" -f sql/schema.sql
-- Safe to re-run: uses IF NOT EXISTS / ON CONFLICT everywhere it can.
-- =========================================================

-- ---------- users (Phase 2 - accounts) ----------
CREATE TABLE IF NOT EXISTS users (
  id             SERIAL PRIMARY KEY,
  name           VARCHAR(80)  NOT NULL,
  phone          VARCHAR(20)  NOT NULL UNIQUE,
  email          VARCHAR(120) UNIQUE,
  password_hash  VARCHAR(200) NOT NULL,
  role           VARCHAR(20)  NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- ---------- categories (Phase 1 - live) ----------
CREATE TABLE IF NOT EXISTS categories (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(60) NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- ---------- products (Phase 1 - live) ----------
CREATE TABLE IF NOT EXISTS products (
  id          SERIAL PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  name        VARCHAR(120) NOT NULL,
  description TEXT,
  price       NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  image_url   TEXT,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);

-- ---------- orders (Phase 1 - live) ----------
CREATE TABLE IF NOT EXISTS orders (
  id            SERIAL PRIMARY KEY,
  user_id       INTEGER REFERENCES users(id) ON DELETE SET NULL, -- NULL = guest order (Phase 1 default)
  customer_name VARCHAR(80)  NOT NULL,
  order_type    VARCHAR(20)  NOT NULL CHECK (order_type IN ('محلي', 'سفري', 'توصيل')),
  table_number  VARCHAR(20),
  wait_number   VARCHAR(20),
  phone         VARCHAR(20),
  address       TEXT,
  notes         TEXT,
  items         JSONB NOT NULL,       -- snapshot: [{productId,name,price,qty,lineTotal}, ...]
  total         NUMERIC(10,2) NOT NULL CHECK (total >= 0),
  status        VARCHAR(20) NOT NULL DEFAULT 'جديد' CHECK (status IN ('جديد', 'جاري', 'تم', 'ملغي')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);

-- ---------- wallet (Phase 2 - transfers) ----------
CREATE TABLE IF NOT EXISTS wallet (
  user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  balance    NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (balance >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- transactions (Phase 2 - wallet ledger) ----------
CREATE TABLE IF NOT EXISTS transactions (
  id           SERIAL PRIMARY KEY,
  from_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  to_user_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  amount       NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  type         VARCHAR(20) NOT NULL CHECK (type IN ('transfer', 'deposit', 'withdraw', 'payment')),
  status       VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
  reference    VARCHAR(120), -- e.g. future payment-gateway transaction id
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_transactions_users ON transactions(from_user_id, to_user_id);

-- =========================================================
-- Seed data: 3 categories, 15 products (matches the original kiosk menu)
-- =========================================================
INSERT INTO categories (name, sort_order) VALUES
  ('شعبي', 0), ('بحري', 1), ('مشروبات', 2)
ON CONFLICT (name) DO NOTHING;

INSERT INTO products (category_id, name, description, price)
SELECT c.id, v.name, v.description, v.price
FROM (VALUES
  ('شعبي', 'مندي لحم',    'لحم غنم طري مطهو ببطء مع الأرز المندي والبهارات اليمنية', 3500),
  ('شعبي', 'مندي دجاج',   'دجاجة كاملة مع أرز مندي وصلصة حراق البصل', 2800),
  ('شعبي', 'فحسة',        'طبق شعبي دافئ من اللحم المفروم والبهارات اليمنية', 2200),
  ('شعبي', 'عصيد',        'عصيد يمني تقليدي يقدم مع السمن والعسل', 1800),
  ('شعبي', 'شفوت',        'خبز لحوح مع اللبن الرائب والنعناع والفلفل الأخضر', 1500),
  ('بحري', 'سمك مشوي',    'سمك طازج مشوي على الفحم مع الأرز والسلطة', 4000),
  ('بحري', 'سمك مقلي',    'سمك مقرمش مقلي يقدم مع الخبز والشطة', 3200),
  ('بحري', 'روبيان مشوي', 'روبيان طازج متبل ومشوي على الفحم', 4500),
  ('بحري', 'صيادية',      'أرز أصفر بالبهارات مع قطع السمك المقلي', 3800),
  ('بحري', 'شوربة سمك',   'شوربة سمك يمنية دافئة بالتوابل والخضار', 2000),
  ('مشروبات', 'شاي حليب',   'شاي يمني أصيل بالحليب والهيل', 600),
  ('مشروبات', 'قهوة عدنية', 'قهوة عدنية بالهيل والزنجبيل', 800),
  ('مشروبات', 'عصير مانجو', 'عصير مانجو طازج بارد', 900),
  ('مشروبات', 'كركديه',     'مشروب الكركديه البارد المنعش', 700),
  ('مشروبات', 'ديزاني ماء', 'مياه معدنية باردة', 300)
) AS v(cat_name, name, description, price)
JOIN categories c ON c.name = v.cat_name
WHERE NOT EXISTS (
  SELECT 1 FROM products p WHERE p.name = v.name
);
