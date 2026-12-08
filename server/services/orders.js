import { HttpError } from '../errors.js';
import { newId } from '../auth.js';
import { toNumber, quantityAllowed, quantityRange, EPS } from '../matching.js';

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const SEL = `SELECT r.*, l.title AS listing_title, l.image_url AS listing_image_url, l.price_per_kg, l.status AS listing_status,
    l.available_qty_kg AS listing_available_qty_kg,
    b.name AS buyer_name, s.name AS seller_name
  FROM orders r JOIN listings l ON l.id=r.listing_id
  JOIN organizations b ON b.id=r.buyer_org_id JOIN organizations s ON s.id=r.seller_org_id`;
export const getOrder = (db, id) => db.prepare(`${SEL} WHERE r.id=?`).get(id);

export function createOrder(db, buyerOrgId, { listing_id, requested_qty_kg }) {
  const qty = toNumber(requested_qty_kg);
  const l = db.prepare('SELECT * FROM listings WHERE id=?').get(listing_id);
  if (!l) throw new HttpError(404, 'العرض غير موجود');
  l.allow_partial = !!l.allow_partial;
  if (l.organization_id === buyerOrgId) throw new HttpError(400, 'لا يمكنك إرسال طلب شراء على عرضك');
  if (l.status !== 'available' || l.available_qty_kg <= 0) throw new HttpError(409, 'هذا العرض لم يعد متاحًا');
  if (!quantityAllowed(l, qty)) {
    const { min, max } = quantityRange(l);
    throw new HttpError(400, l.allow_partial ? `الكمية يجب أن تكون بين ${min} و${max} كجم` : `هذا العرض يُباع كاملًا فقط (${max} كجم)`, { fields: { requested_qty_kg: 'كمية غير مطابقة' } });
  }
  const id = newId('ord');
  // الإجمالي يُحسب هنا فقط من الكمية × السعر المخزّن. أي subtotal قادم من العميل يُتجاهل.
  db.prepare(`INSERT INTO orders (id,listing_id,buyer_org_id,seller_org_id,requested_qty_kg,subtotal_price,estimated_shipping,net_seller_payout,status)
    VALUES (?,?,?,?,?,?,0,NULL,'pending')`).run(id, l.id, buyerOrgId, l.organization_id, qty, round2(qty * l.price_per_kg));
  return getOrder(db, id);
}

export function listOrders(db, orgId, dir) {
  const col = dir === 'in' ? 'r.seller_org_id' : 'r.buyer_org_id';
  return db.prepare(`${SEL} WHERE ${col}=? ORDER BY r.created_at DESC, r.rowid DESC`).all(orgId);
}

// قبول/رفض: معاملة واحدة (IMMEDIATE تأخذ قفل الكتابة من البداية) + شروط داخل UPDATE نفسها
export function decideOrder(db, sellerOrgId, orderId, status) {
  if (!['accepted', 'rejected'].includes(status)) throw new HttpError(400, 'الحالة يجب أن تكون accepted أو rejected');
  const tx = db.transaction(() => {
    const o = db.prepare('SELECT * FROM orders WHERE id=?').get(orderId);
    if (!o) throw new HttpError(404, 'الطلب غير موجود');
    if (o.seller_org_id !== sellerOrgId) throw new HttpError(403, 'فقط صاحبة العرض تقدر تقبل أو ترفض هذا الطلب');
    if (o.status !== 'pending') throw new HttpError(409, 'تم البت في هذا الطلب مسبقًا');
    if (status === 'accepted') {
      const l = db.prepare('SELECT * FROM listings WHERE id=?').get(o.listing_id);
      const remaining = l.available_qty_kg - o.requested_qty_kg;
      // خصم مشروط: لا ينفذ إلا إذا العرض متاح والكمية تكفي. changes=0 تعني أن أحدًا سبقنا.
      const r = db.prepare(`UPDATE listings SET
          available_qty_kg = MAX(0, available_qty_kg - @q),
          status = CASE WHEN available_qty_kg - @q <= @eps THEN 'sold' ELSE status END,
          min_order_qty_kg = CASE WHEN allow_partial = 1 AND available_qty_kg - @q > @eps AND available_qty_kg - @q < min_order_qty_kg
                                  THEN available_qty_kg - @q ELSE min_order_qty_kg END
        WHERE id=@id AND status='available' AND available_qty_kg >= @q - @eps`).run({ q: o.requested_qty_kg, id: o.listing_id, eps: EPS });
      if (r.changes !== 1) throw new HttpError(409, remaining < 0 ? 'الكمية المتاحة لا تكفي لهذا الطلب' : 'العرض لم يعد متاحًا');
    }
    const u = db.prepare("UPDATE orders SET status=?, decided_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'").run(status, orderId);
    if (u.changes !== 1) throw new HttpError(409, 'تم البت في هذا الطلب مسبقًا'); // يلغي الخصم أيضًا
  });
  tx.immediate();
  return getOrder(db, orderId);
}
