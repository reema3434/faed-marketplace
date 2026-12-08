import { HttpError } from '../errors.js';
import { newId } from '../auth.js';
import { MATERIAL_TYPES, SHAPES, COLORS, TREATMENTS, CITIES } from '../vocab.js';
import { toNumber, quantityAllowed, matchesText } from '../matching.js';

export const toListing = (r) => ({ ...r, allow_partial: !!r.allow_partial });
const BASE = `SELECT l.*, o.name AS org_name, o.city AS org_city, o.logo_url AS org_logo_url
  FROM listings l JOIN organizations o ON o.id = l.organization_id`;

// يتحقق من حقول النشر ويرجع قيمًا نظيفة بأسماء أعمدة مخطط الفريق
export function validateListingInput(b) {
  const e = {};
  const title = String(b.title ?? '').trim();
  if (!title || title.length > 120) e.title = 'أدخل عنوان العرض (حتى ١٢٠ حرفًا)';
  const description = String(b.description ?? '').trim();
  if (description.length > 1000) e.description = 'الوصف طويل (الحد ١٠٠٠ حرف)';
  const pick = (k, list, msg) => { if (!list.includes(b[k])) e[k] = msg; return b[k]; };
  const material_type = pick('material_type', MATERIAL_TYPES, 'اختر نوع المادة');
  const shape = pick('shape', SHAPES, 'اختر الشكل');
  const color = pick('color', COLORS, 'اختر اللون');
  const treatment = pick('treatment', TREATMENTS, 'اختر المعالجة');
  const qty = toNumber(b.available_qty_kg);
  if (!(qty > 0 && qty <= 10_000_000)) e.available_qty_kg = 'أدخل كمية صحيحة بالكيلوجرام';
  const price = toNumber(b.price_per_kg);
  if (!(price > 0 && price <= 100000)) e.price_per_kg = 'أدخل سعرًا صحيحًا لكل كجم';
  const pickup_location = String(b.pickup_location ?? '');
  if (!CITIES[pickup_location]) e.pickup_location = 'اختر موقع الاستلام';
  const allow_partial = ['true', '1', 'on', true, 1].includes(b.allow_partial);
  let min = qty;
  if (allow_partial) {
    min = toNumber(b.min_order_qty_kg);
    if (!(min > 0 && min <= qty)) e.min_order_qty_kg = 'الحد الأدنى يجب أن يكون أكبر من صفر وأقل من أو يساوي الكمية';
  }
  const pct = (k) => {
    if (b[k] === undefined || b[k] === '' || b[k] === null) return null;
    const n = toNumber(b[k]);
    if (!(n >= 0 && n <= 100)) { e[k] = 'النسبة بين ٠ و١٠٠'; return null; }
    return n;
  };
  const moisture_pct = pct('moisture_pct'), impurities_pct = pct('impurities_pct');
  if (Object.keys(e).length) throw new HttpError(400, 'تحقق من الحقول المدخلة', { fields: e });
  return { title, description, material_type, shape, color, treatment, moisture_pct, impurities_pct,
    available_qty_kg: qty, price_per_kg: price, allow_partial: allow_partial ? 1 : 0, min_order_qty_kg: min, pickup_location };
}

export function createListing(db, orgId, v, imageUrl) {
  const id = newId('lst'); // كان في surplusPublish.js: lst-${Date.now()} بدون backticks وقابل للتكرار
  db.prepare(`INSERT INTO listings (id,organization_id,title,description,image_url,material_type,shape,color,treatment,moisture_pct,impurities_pct,
      available_qty_kg,price_per_kg,allow_partial,min_order_qty_kg,pickup_location,status)
    VALUES (@id,@organization_id,@title,@description,@image_url,@material_type,@shape,@color,@treatment,@moisture_pct,@impurities_pct,
      @available_qty_kg,@price_per_kg,@allow_partial,@min_order_qty_kg,@pickup_location,'available')`)
    .run({ ...v, id, organization_id: orgId, image_url: imageUrl || '' });
  return getListing(db, id);
}
export const getListing = (db, id) => {
  const r = db.prepare(`${BASE} WHERE l.id = ?`).get(id);
  return r ? toListing(r) : null;
};

// البحث: فقط العروض المتاحة وكميتها > 0. قاعدة الكمية نفسها المستخدمة في إنشاء الطلب.
export function searchListings(db, f = {}) {
  const where = ["l.status = 'available'", 'l.available_qty_kg > 0'];
  const params = {};
  for (const k of ['material_type', 'shape', 'color', 'treatment', 'pickup_location']) {
    if (f[k]) { where.push(`l.${k} = @${k}`); params[k] = f[k]; }
  }
  const qty = f.qty === undefined || f.qty === '' ? null : toNumber(f.qty);
  if (qty !== null && !(qty > 0)) throw new HttpError(400, 'الكمية المطلوبة غير صحيحة');
  return db.prepare(`${BASE} WHERE ${where.join(' AND ')} ORDER BY l.created_at DESC, l.rowid DESC`).all(params)
    .map(toListing)
    .filter((l) => matchesText(l, l.org_name, f.q))
    .filter((l) => qty === null || quantityAllowed(l, qty));
}
export const otherListingsOf = (db, orgId, exceptId) =>
  db.prepare(`${BASE} WHERE l.organization_id=? AND l.id<>? AND l.status='available' AND l.available_qty_kg>0 ORDER BY l.created_at DESC, l.rowid DESC`).all(orgId, exceptId).map(toListing);
