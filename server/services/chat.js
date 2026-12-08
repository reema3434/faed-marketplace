import { HttpError } from '../errors.js';
import { newId } from '../auth.js';

const CONV = `SELECT c.*, l.title AS listing_title, l.image_url AS listing_image_url, l.price_per_kg, l.status AS listing_status,
    b.name AS buyer_name, s.name AS seller_name,
    (SELECT body FROM messages m WHERE m.conversation_id=c.id ORDER BY m.sent_at DESC, m.rowid DESC LIMIT 1) AS last_body
  FROM conversations c LEFT JOIN listings l ON l.id=c.listing_id
  JOIN organizations b ON b.id=c.buyer_org_id JOIN organizations s ON s.id=c.seller_org_id`;
const withOther = (c, me) => ({ ...c, other_org_id: c.buyer_org_id === me ? c.seller_org_id : c.buyer_org_id, other_org_name: c.buyer_org_id === me ? c.seller_name : c.buyer_name });

export function openConversation(db, buyerOrgId, listingId) {
  const l = db.prepare('SELECT id, organization_id FROM listings WHERE id=?').get(listingId);
  if (!l) throw new HttpError(404, 'العرض غير موجود');
  if (l.organization_id === buyerOrgId) throw new HttpError(400, 'لا يمكنك مراسلة نفسك على عرضك');
  const ex = db.prepare('SELECT id FROM conversations WHERE listing_id=? AND buyer_org_id=? AND seller_org_id=?').get(l.id, buyerOrgId, l.organization_id);
  const id = ex?.id || newId('cnv');
  if (!ex) db.prepare('INSERT INTO conversations (id,buyer_org_id,seller_org_id,listing_id) VALUES (?,?,?,?)').run(id, buyerOrgId, l.organization_id, l.id);
  return withOther(db.prepare(`${CONV} WHERE c.id=?`).get(id), buyerOrgId);
}
export const listConversations = (db, me) =>
  db.prepare(`${CONV} WHERE c.buyer_org_id=@me OR c.seller_org_id=@me ORDER BY c.last_message_at DESC, c.rowid DESC`).all({ me }).map((c) => withOther(c, me));

// يتأكد أن الحساب الحالي أحد الطرفين، وإلا 403 (لا نكشف وجود المحادثة لغير أطرافها)
function mine(db, me, id) {
  const c = db.prepare(`${CONV} WHERE c.id=?`).get(id);
  if (!c || (c.buyer_org_id !== me && c.seller_org_id !== me)) throw new HttpError(403, 'لا تملك صلاحية الوصول لهذه المحادثة');
  return withOther(c, me);
}
export function getConversation(db, me, id) {
  const c = mine(db, me, id);
  const messages = db.prepare('SELECT id, conversation_id, sender_org_id, body, sent_at FROM messages WHERE conversation_id=? ORDER BY sent_at, rowid').all(id);
  return { conversation: c, messages };
}
export function sendMessage(db, me, id, body) {
  mine(db, me, id);
  const text = String(body ?? '').trim();
  if (!text) throw new HttpError(400, 'اكتب رسالة أولًا');
  if (text.length > 2000) throw new HttpError(400, 'الرسالة طويلة (الحد ٢٠٠٠ حرف)');
  const mid = newId('msg');
  db.transaction(() => {
    db.prepare('INSERT INTO messages (id,conversation_id,sender_org_id,body) VALUES (?,?,?,?)').run(mid, id, me, text); // sender = الحساب الحالي من التوكن
    db.prepare('UPDATE conversations SET last_message_at=CURRENT_TIMESTAMP WHERE id=?').run(id);
  })();
  return db.prepare('SELECT id, conversation_id, sender_org_id, body, sent_at FROM messages WHERE id=?').get(mid);
}
