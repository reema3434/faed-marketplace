import { HttpError } from '../errors.js';
import { newId } from '../auth.js';
import { CITIES } from '../vocab.js';
import { normalizeDigits } from '../matching.js';
import { toListing } from './listings.js';

const publicOrg = (o) => ({ id: o.id, name: o.name, city: o.city, region: o.region, phone: o.phone, email: o.email, logo_url: o.logo_url, language: o.language });

function cleanOrgFields({ name, email, phone, city }, { partial = false } = {}) {
  const f = {}, errs = {};
  if (!partial || name !== undefined) { const v = String(name ?? '').trim(); if (v.length < 2 || v.length > 100) errs.name = 'أدخل اسم المنشأة (حرفان على الأقل)'; else f.name = v; }
  if (!partial || email !== undefined) { const v = String(email ?? '').trim().toLowerCase(); if (!/^\S+@\S+\.\S+$/.test(v)) errs.email = 'أدخل بريدًا إلكترونيًا صحيحًا'; else f.email = v; }
  if (!partial || phone !== undefined) { const v = normalizeDigits(phone).replace(/[\s-]/g, ''); if (!/^\+?\d{9,15}$/.test(v)) errs.phone = 'أدخل رقم جوال أو هاتف صحيحًا'; else f.phone = v; }
  if (!partial || city !== undefined) { if (!CITIES[city]) errs.city = 'اختر مدينة من القائمة'; else { f.city = city; f.region = CITIES[city]; } }
  if (Object.keys(errs).length) throw new HttpError(400, 'تحقق من الحقول المدخلة', { fields: errs });
  return f;
}

// يطابق register في خطوة العضوة الأولى: ينشئ المنشأة (نفس أعمدة organizations)
export function registerOrganization(db, input) {
  const f = cleanOrgFields(input);
  if (db.prepare('SELECT 1 FROM organizations WHERE email=?').get(f.email)) throw new HttpError(409, 'هذا البريد مسجّل مسبقًا', { fields: { email: 'هذا البريد مسجّل مسبقًا' } });
  const id = newId('org');
  db.prepare('INSERT INTO organizations (id,name,email,phone,city,region) VALUES (?,?,?,?,?,?)').run(id, f.name, f.email, f.phone, f.city, f.region);
  return getOrganization(db, id);
}
export const getOrganization = (db, id) => {
  const o = db.prepare('SELECT * FROM organizations WHERE id=?').get(id);
  return o ? publicOrg(o) : null;
};
export const findOrganizationByEmail = (db, email) => {
  const o = db.prepare('SELECT * FROM organizations WHERE email=?').get(String(email ?? '').trim().toLowerCase());
  return o ? publicOrg(o) : null;
};
export function updateOrganization(db, id, patch) {
  const f = cleanOrgFields(patch, { partial: true });
  const keys = Object.keys(f);
  if (keys.length) db.prepare(`UPDATE organizations SET ${keys.map((k) => `${k}=@${k}`).join(',')} WHERE id=@id`).run({ ...f, id });
  return getOrganization(db, id);
}
export const setLogo = (db, id, url) => db.prepare('UPDATE organizations SET logo_url=? WHERE id=?').run(url, id);
export const getAllOrganizations = (db) => db.prepare('SELECT * FROM organizations ORDER BY created_at, rowid').all().map(publicOrg);

// نفس شكل الإرجاع في getPublicOrganizationProfile من auth.js الأصلي (+ all_listings لصاحبة الحساب فقط)
export function getPublicOrganizationProfile(db, orgId, { includeAll = false } = {}) {
  const org = getOrganization(db, orgId);
  if (!org) throw new HttpError(404, 'المنشأة غير موجودة');
  const rows = db.prepare('SELECT l.*, ? AS org_name FROM listings l WHERE organization_id=? ORDER BY l.created_at DESC, l.rowid DESC').all(org.name, orgId).map(toListing);
  const out = { ...org, active_listings: rows.filter((l) => l.status === 'available' && l.available_qty_kg > 0) };
  if (includeAll) out.all_listings = rows;
  return out;
}
