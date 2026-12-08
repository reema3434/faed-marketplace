import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDb } from '../db.js';
import { seed } from '../seed.js';
import { createApp } from '../app.js';

// يشغّل خادمًا حقيقيًا على منفذ عشوائي بقاعدة مؤقتة. يمكن إعادة فتحه على نفس الملفات لاختبار الاستمرارية.
export async function startServer(dir = fs.mkdtempSync(path.join(os.tmpdir(), 'faed-test-'))) {
  const db = openDb(path.join(dir, 'test.db'));
  seed(db);
  const uploadDir = path.join(dir, 'uploads');
  const server = await new Promise((ok) => { const s = createApp({ db, uploadDir }).listen(0, () => ok(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const close = () => new Promise((ok) => server.close(() => { db.close(); ok(); }));
  const call = async (token, method, url, body, form) => {
    const headers = token ? { authorization: `Bearer ${token}` } : {};
    if (body) headers['content-type'] = 'application/json';
    const res = await fetch(base + url, { method, headers, body: form || (body ? JSON.stringify(body) : undefined) });
    const text = await res.text();
    let json; try { json = JSON.parse(text); } catch { json = text; }
    return { status: res.status, body: json, res };
  };
  const login = async (orgId) => (await call(null, 'POST', '/api/auth/demo-login', { org_id: orgId })).body.token;
  return { dir, db, base, close, call, login, uploadDir };
}
export const listingForm = (o = {}) => {
  const f = new FormData();
  const d = { title: 'رقائق PET شفافة مغسولة', description: 'اختبار', material_type: 'PET', shape: 'رقائق', color: 'شفاف', treatment: 'مغسول',
    available_qty_kg: '400', price_per_kg: '1.2', pickup_location: 'الدمام', allow_partial: 'true', min_order_qty_kg: '100', ...o };
  for (const [k, v] of Object.entries(d)) if (v !== undefined) f.append(k, v);
  return f;
};
// أصغر PNG صالح (1×1)
export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
