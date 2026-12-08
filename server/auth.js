// جلسات تجريبية بدون كلمة مرور: توكن موقّع (HMAC) يحمل معرّف المنشأة. استبدله بتسجيل دخول حقيقي قبل الإنتاج.
import crypto from 'node:crypto';
import { HttpError } from './errors.js';

const DAY = 24 * 3600 * 1000;
let warned = false;
const secret = () => {
  const s = process.env.SESSION_SECRET;
  if (s) return s;
  if (!warned) { warned = true; console.warn('تنبيه: SESSION_SECRET فارغ، يُستخدم مفتاح تطوير ثابت. اضبطه في .env.'); }
  return 'faed-dev-only-secret';
};
const sig = (p) => crypto.createHmac('sha256', secret()).update(p).digest('base64url');

export function signToken(orgId, ttl = 7 * DAY) {
  const payload = Buffer.from(JSON.stringify({ o: orgId, e: Date.now() + ttl })).toString('base64url');
  return `${payload}.${sig(payload)}`;
}
export function verifyToken(token) {
  const [payload, s] = String(token || '').split('.');
  if (!payload || !s) return null;
  const good = Buffer.from(sig(payload));
  const got = Buffer.from(s);
  if (good.length !== got.length || !crypto.timingSafeEqual(good, got)) return null;
  try {
    const { o, e } = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return e > Date.now() ? o : null;
  } catch { return null; }
}
// يضع req.org من التوكن. الهوية دائمًا من التوكن، لا من جسم الطلب.
export const requireAuth = (db) => (req, _res, next) => {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  const orgId = m && verifyToken(m[1]);
  const org = orgId && db.prepare('SELECT * FROM organizations WHERE id=?').get(orgId);
  if (!org) return next(new HttpError(401, 'انتهت الجلسة، سجّل الدخول من جديد'));
  req.org = org;
  next();
};
export const newId = (prefix) => `${prefix}-${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`;
