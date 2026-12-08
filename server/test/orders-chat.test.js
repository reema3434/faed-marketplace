import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './helpers.js';

const order = (s, tok, listing_id, qty, extra = {}) => s.call(tok, 'POST', '/api/orders', { listing_id, requested_qty_kg: qty, ...extra });
const listing = (s, tok, id) => s.call(tok, 'GET', `/api/listings/${id}`).then((r) => r.body.listing);

test('الإجمالي يُحسب في الخادم ويتجاهل أي إجمالي من العميل، ويظهر في الصادرة والواردة', async (t) => {
  const s = await startServer(); t.after(s.close);
  const buyer = await s.login('org-3'), seller = await s.login('org-1');
  const r = await order(s, buyer, 'lst-1', 300, { subtotal_price: 1, buyer_org_id: 'org-2', seller_org_id: 'org-2' });
  assert.equal(r.status, 200);
  assert.equal(r.body.subtotal_price, 420);        // 300 × 1.4
  assert.equal(r.body.buyer_org_id, 'org-3');      // من التوكن
  assert.equal(r.body.seller_org_id, 'org-1');     // من العرض
  assert.equal(r.body.status, 'pending');
  const out = (await s.call(buyer, 'GET', '/api/orders?dir=out')).body;
  const inc = (await s.call(seller, 'GET', '/api/orders?dir=in')).body;
  assert.ok(out.some((o) => o.id === r.body.id));
  assert.ok(inc.some((o) => o.id === r.body.id));
  assert.ok(!(await s.call(seller, 'GET', '/api/orders?dir=out')).body.some((o) => o.id === r.body.id));
});

test('الطلب يطبّق قاعدة الكمية نفسها، ولا طلب على عرضك', async (t) => {
  const s = await startServer(); t.after(s.close);
  const buyer = await s.login('org-3');
  assert.equal((await order(s, buyer, 'lst-1', 249)).status, 400);  // أقل من الحد الأدنى ٢٥٠
  assert.equal((await order(s, buyer, 'lst-1', 501)).status, 400);  // أكثر من المتاح
  assert.equal((await order(s, buyer, 'lst-1', 250)).status, 200);  // الحد الأدنى شاملًا
  assert.equal((await order(s, buyer, 'lst-1', 500)).status, 200);  // كامل المتاح شاملًا
  const s2 = await s.login('org-1');
  assert.equal((await order(s, s2, 'lst-3', 299)).status, 400);     // دفعة كاملة لا تقبل أقل
  assert.equal((await order(s, s2, 'lst-3', 300)).status, 200);
  assert.equal((await order(s, s2, 'lst-1', 300)).status, 400);     // عرضها
  assert.equal((await order(s, null, 'lst-1', 300)).status, 401);
});

test('فقط صاحبة العرض تقبل أو ترفض؛ القبول يخصم مرة واحدة ويتكرر بلا أثر', async (t) => {
  const s = await startServer(); t.after(s.close);
  const buyer = await s.login('org-3'), seller = await s.login('org-1'), other = await s.login('org-2');
  const o = (await order(s, buyer, 'lst-1', 300)).body;
  assert.equal((await s.call(buyer, 'PATCH', `/api/orders/${o.id}`, { status: 'accepted' })).status, 403); // المشترية
  assert.equal((await s.call(other, 'PATCH', `/api/orders/${o.id}`, { status: 'accepted' })).status, 403); // طرف ثالث
  assert.equal((await listing(s, seller, 'lst-1')).available_qty_kg, 500);
  const ok = await s.call(seller, 'PATCH', `/api/orders/${o.id}`, { status: 'accepted' });
  assert.equal(ok.status, 200); assert.equal(ok.body.status, 'accepted');
  assert.equal((await listing(s, seller, 'lst-1')).available_qty_kg, 200);
  const again = await s.call(seller, 'PATCH', `/api/orders/${o.id}`, { status: 'accepted' });
  assert.equal(again.status, 409);
  assert.equal((await listing(s, seller, 'lst-1')).available_qty_kg, 200); // لم يُخصم مرة ثانية
  assert.equal((await s.call(seller, 'PATCH', `/api/orders/${o.id}`, { status: 'rejected' })).status, 409); // لا يتحول بعد القبول
});

test('الرفض لا يغيّر المخزون', async (t) => {
  const s = await startServer(); t.after(s.close);
  const buyer = await s.login('org-3'), seller = await s.login('org-1');
  const o = (await order(s, buyer, 'lst-1', 300)).body;
  const r = await s.call(seller, 'PATCH', `/api/orders/${o.id}`, { status: 'rejected' });
  assert.equal(r.body.status, 'rejected');
  const l = await listing(s, seller, 'lst-1');
  assert.equal(l.available_qty_kg, 500); assert.equal(l.status, 'available');
});

test('قبول طلبين متزامنين على المتبقي نفسه: واحد فقط ينجح ولا مخزون سالب', async (t) => {
  const s = await startServer(); t.after(s.close);
  const b1 = await s.login('org-2'), b2 = await s.login('org-3'), seller = await s.login('org-1');
  const o1 = (await order(s, b1, 'lst-1', 300)).body;
  const o2 = (await order(s, b2, 'lst-1', 300)).body; // مجموعهما ٦٠٠ > ٥٠٠
  const res = await Promise.all([o1, o2].map((o) => s.call(seller, 'PATCH', `/api/orders/${o.id}`, { status: 'accepted' })));
  assert.deepEqual(res.map((r) => r.status).sort(), [200, 409]);
  const l = await listing(s, seller, 'lst-1');
  assert.equal(l.available_qty_kg, 200);
  assert.ok(l.available_qty_kg >= 0);
  // نفس الطلب مرتين بالتوازي
  const o3 = (await order(s, b2, 'lst-2', 200)).body; // b2=org-3 تشتري من org-2
  const sellerB = await s.login('org-2');
  const dup = await Promise.all([1, 2, 3].map(() => s.call(sellerB, 'PATCH', `/api/orders/${o3.id}`, { status: 'accepted' })));
  assert.deepEqual(dup.map((r) => r.status).sort(), [200, 409, 409]);
  assert.equal((await listing(s, sellerB, 'lst-2')).available_qty_kg, 250);
});

test('نفاد الكمية: العرض يصير sold ويخرج من البحث ولا يقبل طلبات جديدة؛ والمتبقي دون الحد الأدنى يُباع كاملًا', async (t) => {
  const s = await startServer(); t.after(s.close);
  const buyer = await s.login('org-1'), seller = await s.login('org-3');
  const o = (await order(s, buyer, 'lst-3', 300)).body; // دفعة كاملة
  await s.call(seller, 'PATCH', `/api/orders/${o.id}`, { status: 'accepted' });
  const l = await listing(s, seller, 'lst-3');
  assert.equal(l.available_qty_kg, 0); assert.equal(l.status, 'sold');
  const ids = (await s.call(buyer, 'GET', '/api/listings?q=PET')).body.map((x) => x.id);
  assert.ok(!ids.includes('lst-3'));
  assert.equal((await order(s, buyer, 'lst-3', 300)).status, 409);
  const profile = (await s.call(buyer, 'GET', '/api/organizations/org-3')).body;
  assert.equal(profile.active_listings.length, 0);
  // lst-1: بعد بيع ٣٠٠ يتبقى ٢٠٠ < الحد الأدنى ٢٥٠ ← يصبح الحد الأدنى = ٢٠٠ حتى يمكن بيع المتبقي
  const b2 = await s.login('org-2'), s1 = await s.login('org-1');
  const o1 = (await order(s, b2, 'lst-1', 300)).body;
  await s.call(s1, 'PATCH', `/api/orders/${o1.id}`, { status: 'accepted' });
  const l1 = await listing(s, s1, 'lst-1');
  assert.equal(l1.available_qty_kg, 200); assert.equal(l1.min_order_qty_kg, 200);
  assert.equal((await s.call(b2, 'GET', '/api/listings?q=PET&qty=200')).body.some((x) => x.id === 'lst-1'), true);
});

test('المحادثات: أطرافها فقط، والمرسل يُنسب من التوكن، والطرفان يريان الرسائل', async (t) => {
  const s = await startServer(); t.after(s.close);
  const buyer = await s.login('org-3'), seller = await s.login('org-1'), other = await s.login('org-2');
  const c = await s.call(buyer, 'POST', '/api/conversations', { listing_id: 'lst-1' });
  assert.equal(c.status, 200);
  assert.equal(c.body.seller_org_id, 'org-1'); assert.equal(c.body.buyer_org_id, 'org-3');
  const c2 = await s.call(buyer, 'POST', '/api/conversations', { listing_id: 'lst-1' });
  assert.equal(c2.body.id, c.body.id); // لا تتكرر لنفس العرض
  assert.equal((await s.call(seller, 'POST', '/api/conversations', { listing_id: 'lst-1' })).status, 400); // عرضها
  const m = await s.call(buyer, 'POST', `/api/conversations/${c.body.id}/messages`, { body: 'السلام عليكم', sender_org_id: 'org-1' });
  assert.equal(m.status, 200);
  assert.equal(m.body.sender_org_id, 'org-3'); // تجاهل sender_org_id المرسل في الجسم
  await s.call(seller, 'POST', `/api/conversations/${c.body.id}/messages`, { body: 'وعليكم السلام' });
  for (const tok of [buyer, seller]) {
    const g = await s.call(tok, 'GET', `/api/conversations/${c.body.id}`);
    assert.deepEqual(g.body.messages.map((x) => [x.sender_org_id, x.body]), [['org-3', 'السلام عليكم'], ['org-1', 'وعليكم السلام']]);
    assert.ok((await s.call(tok, 'GET', '/api/conversations')).body.some((x) => x.id === c.body.id));
  }
  assert.equal((await s.call(other, 'GET', `/api/conversations/${c.body.id}`)).status, 403);
  assert.equal((await s.call(other, 'POST', `/api/conversations/${c.body.id}/messages`, { body: 'تسلل' })).status, 403);
  assert.ok(!(await s.call(other, 'GET', '/api/conversations')).body.some((x) => x.id === c.body.id));
  assert.equal((await s.call(buyer, 'POST', `/api/conversations/${c.body.id}/messages`, { body: '   ' })).status, 400);
});
