// بذور الديمو من ملف الفريق server/seed/mockdata.js (نفس الملف الأصلي بدون تعديل).
// INSERT OR IGNORE بالمعرّف: إعادة تشغيل الخادم لا تكرر ولا تستبدل أي سجل (مثل الكميات بعد البيع).
import { organizations, listings, orders, conversations, messages } from './seed/mockdata.js';

export const DEMO_ORG_IDS = organizations.map((o) => o.id);

export function seed(db) {
  const insOrg = db.prepare(`INSERT OR IGNORE INTO organizations (id,name,email,phone,city,region,logo_url,language)
    VALUES (@id,@name,@email,@phone,@city,@region,@logo_url,@language)`);
  const insListing = db.prepare(`INSERT OR IGNORE INTO listings
    (id,organization_id,title,description,image_url,material_type,shape,color,treatment,moisture_pct,impurities_pct,
     available_qty_kg,price_per_kg,allow_partial,min_order_qty_kg,pickup_location,status)
    VALUES (@id,@organization_id,@title,@description,@image_url,@material_type,@shape,@color,@treatment,@moisture_pct,@impurities_pct,
     @available_qty_kg,@price_per_kg,@allow_partial,@min_order_qty_kg,@pickup_location,@status)`);
  const insOrder = db.prepare(`INSERT OR IGNORE INTO orders (id,listing_id,buyer_org_id,seller_org_id,requested_qty_kg,subtotal_price,estimated_shipping,net_seller_payout,status)
    VALUES (@id,@listing_id,@buyer_org_id,@seller_org_id,@requested_qty_kg,@subtotal_price,@estimated_shipping,@net_seller_payout,@status)`);
  const insConv = db.prepare(`INSERT OR IGNORE INTO conversations (id,buyer_org_id,seller_org_id,listing_id) VALUES (@id,@buyer_org_id,@seller_org_id,@listing_id)`);
  const insMsg = db.prepare(`INSERT OR IGNORE INTO messages (id,conversation_id,sender_org_id,body) VALUES (@id,@conversation_id,@sender_org_id,@body)`);
  db.transaction(() => {
    organizations.forEach((o) => insOrg.run(o));
    // better-sqlite3 لا يقبل boolean: allow_partial (true/false في ملف الفريق) ← 1/0
    listings.forEach((l) => insListing.run({ ...l, allow_partial: l.allow_partial ? 1 : 0 }));
    orders.forEach((o) => insOrder.run({ estimated_shipping: 0, net_seller_payout: null, status: 'pending', ...o }));
    conversations.forEach((c) => insConv.run(c));
    messages.forEach((m) => insMsg.run(m));
  })();
}
