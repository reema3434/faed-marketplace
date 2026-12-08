import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, listingForm } from './helpers.js';

test('بيانات الفريق الأصلية: رقائق PET بكمية ٣٠٠ ترجع ٣ عروض و٢٠٠ ترجع عرضًا واحدًا', async (t) => {
  const s = await startServer(); t.after(s.close);
  const tok = await s.login('org-1');
  const q300 = await s.call(tok, 'GET', '/api/listings?q=' + encodeURIComponent('رقائق PET') + '&qty=300');
  assert.deepEqual(q300.body.map((l) => l.id).sort(), ['lst-1', 'lst-2', 'lst-3']);
  const q200 = await s.call(tok, 'GET', '/api/listings?q=' + encodeURIComponent('رقائق PET') + '&qty=200');
  assert.deepEqual(q200.body.map((l) => l.id), ['lst-2']);
});

test('قاعدة الكمية: الحدان شاملان في البيع الجزئي، والدفعة الكاملة تساوي المتاح فقط', async (t) => {
  const s = await startServer(); t.after(s.close);
  const tok = await s.login('org-1');
  const ids = async (qty) => (await s.call(tok, 'GET', `/api/listings?qty=${qty}`)).body.map((l) => l.id).sort();
  assert.deepEqual(await ids(150), ['lst-2']);            // = الحد الأدنى لـ lst-2
  assert.deepEqual(await ids(149), []);                    // أقل من كل الحدود الدنيا
  assert.deepEqual(await ids(250), ['lst-1', 'lst-2']);    // = الحد الأدنى لـ lst-1
  assert.deepEqual(await ids(450), ['lst-1', 'lst-2']);    // = كامل المتاح لـ lst-2
  assert.deepEqual(await ids(451), ['lst-1']);
  assert.deepEqual(await ids(500), ['lst-1']);             // = كامل المتاح لـ lst-1
  assert.deepEqual(await ids(501), []);
  assert.deepEqual(await ids(300), ['lst-1', 'lst-2', 'lst-3']); // lst-3 دفعة كاملة ٣٠٠ بالضبط
  assert.deepEqual(await ids('٣٠٠'), ['lst-1', 'lst-2', 'lst-3']); // أرقام عربية
});

test('عرض جديد مطابق يظهر في البحث وفي حساب البائعة بعد النشر (بدون نتائج مثبّتة)', async (t) => {
  const s = await startServer(); t.after(s.close);
  const seller = await s.login('org-2');
  const buyer = await s.login('org-3');
  const before = (await s.call(buyer, 'GET', '/api/listings?q=PET&qty=300')).body.map((l) => l.id);
  const pub = await s.call(seller, 'POST', '/api/listings', null, listingForm({ available_qty_kg: '350', min_order_qty_kg: '300' }));
  assert.equal(pub.status, 200);
  const id = pub.body.id;
  assert.match(id, /^lst-[0-9a-f]{10}$/);
  assert.equal(pub.body.organization_id, 'org-2');
  const after = (await s.call(buyer, 'GET', '/api/listings?q=PET&qty=300')).body.map((l) => l.id);
  assert.equal(after.length, before.length + 1);
  assert.ok(after.includes(id));
  const profile = (await s.call(seller, 'GET', '/api/organizations/org-2')).body;
  assert.ok(profile.all_listings.some((l) => l.id === id));
  const pubProfile = (await s.call(buyer, 'GET', '/api/organizations/org-2')).body;
  assert.ok(pubProfile.active_listings.some((l) => l.id === id));
  assert.equal(pubProfile.all_listings, undefined); // الزائرة ترى المتاح فقط
  // لا يطابق عندما الكمية أقل من حدّه الأدنى
  const q = (await s.call(buyer, 'GET', '/api/listings?q=PET&qty=200')).body.map((l) => l.id);
  assert.ok(!q.includes(id));
});

test('تحقق النشر: قيم خارج القائمة، حد أدنى أكبر من الكمية، سعر صفري', async (t) => {
  const s = await startServer(); t.after(s.close);
  const tok = await s.login('org-1');
  const bad = await s.call(tok, 'POST', '/api/listings', null, listingForm({ shape: 'شكل-وهمي', min_order_qty_kg: '999', price_per_kg: '0' }));
  assert.equal(bad.status, 400);
  assert.ok(bad.body.details.fields.shape && bad.body.details.fields.min_order_qty_kg && bad.body.details.fields.price_per_kg);
  const full = await s.call(tok, 'POST', '/api/listings', null, listingForm({ allow_partial: 'false', min_order_qty_kg: undefined }));
  assert.equal(full.body.allow_partial, false);
  assert.equal(full.body.min_order_qty_kg, full.body.available_qty_kg); // الدفعة الكاملة: الحد الأدنى = الكمية
});
