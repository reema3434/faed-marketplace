-- مخطط فائض — الإصدار 2 (PRAGMA user_version = 2)
-- الأصل: schema.sql من مجلد الفريق (محفوظ في docs/team-originals). كل الجداول والأعمدة الأصلية كما هي.
-- التغييرات على الأصل (وليس عليها حذف أو إعادة تسمية):
--   1) orders.status صار له CHECK: pending | accepted | rejected
--   2) orders.decided_at عمود جديد: وقت قبول/رفض الطلب
--   3) فهارس جديدة: listings(status, material_type) و orders(seller_org_id) و messages(conversation_id, sent_at)
--   4) فهرس فريد على conversations(listing_id, buyer_org_id, seller_org_id) حتى لا تتكرر المحادثة لنفس العرض
-- بما أن CREATE TABLE IF NOT EXISTS لا يعدّل جدولًا موجودًا، أي قاعدة بيانات قديمة لازم تُعاد تهيئتها: npm run db:reset

PRAGMA foreign_keys = ON;

-- 1. Organizations
CREATE TABLE IF NOT EXISTS organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT NOT NULL,
  city TEXT NOT NULL,
  region TEXT NOT NULL,
  logo_url TEXT DEFAULT '',
  language TEXT DEFAULT 'ar'
    CHECK (language IN ('ar', 'en')),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Listings
CREATE TABLE IF NOT EXISTS listings (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  image_url TEXT DEFAULT '',
  material_type TEXT NOT NULL,
  shape TEXT NOT NULL,
  color TEXT NOT NULL,
  treatment TEXT NOT NULL,
  moisture_pct REAL,
  impurities_pct REAL,
  available_qty_kg REAL NOT NULL
    CHECK (available_qty_kg >= 0),
  price_per_kg REAL NOT NULL
    CHECK (price_per_kg >= 0),
  allow_partial INTEGER DEFAULT 0
    CHECK (allow_partial IN (0, 1)),
  min_order_qty_kg REAL,
  pickup_location TEXT NOT NULL,
  status TEXT DEFAULT 'available'
    CHECK (status IN ('available', 'reserved', 'sold')),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (organization_id)
    REFERENCES organizations(id)
    ON DELETE CASCADE
);

-- 3. Orders
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL,
  buyer_org_id TEXT NOT NULL,
  seller_org_id TEXT NOT NULL,
  requested_qty_kg REAL NOT NULL
    CHECK (requested_qty_kg > 0),
  subtotal_price REAL NOT NULL
    CHECK (subtotal_price >= 0),
  estimated_shipping REAL DEFAULT 0,
  net_seller_payout REAL,
  status TEXT DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  decided_at TIMESTAMP,

  FOREIGN KEY (listing_id)
    REFERENCES listings(id),

  FOREIGN KEY (buyer_org_id)
    REFERENCES organizations(id),

  FOREIGN KEY (seller_org_id)
    REFERENCES organizations(id)
);

-- 4. Conversations
CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  buyer_org_id TEXT NOT NULL,
  seller_org_id TEXT NOT NULL,
  listing_id TEXT,
  last_message_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (buyer_org_id)
    REFERENCES organizations(id),

  FOREIGN KEY (seller_org_id)
    REFERENCES organizations(id),

  FOREIGN KEY (listing_id)
    REFERENCES listings(id)
);

-- 5. Messages
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  sender_org_id TEXT NOT NULL,
  body TEXT NOT NULL,
  sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (conversation_id)
    REFERENCES conversations(id)
    ON DELETE CASCADE,

  FOREIGN KEY (sender_org_id)
    REFERENCES organizations(id)
);

-- Indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_listings_organization
ON listings(organization_id);

CREATE INDEX IF NOT EXISTS idx_listings_status_material
ON listings(status, material_type);

CREATE INDEX IF NOT EXISTS idx_orders_buyer
ON orders(buyer_org_id);

CREATE INDEX IF NOT EXISTS idx_orders_seller
ON orders(seller_org_id);

CREATE INDEX IF NOT EXISTS idx_messages_conversation
ON messages(conversation_id, sent_at);

CREATE UNIQUE INDEX IF NOT EXISTS uq_conversation_listing_parties
ON conversations(listing_id, buyer_org_id, seller_org_id);
