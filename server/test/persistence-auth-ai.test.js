import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, listingForm } from './helpers.js';

test('الاستمرارية: بعد إعادة تشغيل الخادم تبقى البيانات والبذور لا تتكرر', async () => {
  const s = await startServer();
  const buyer = await s.login('org-3'), seller = await s.login('org-1');
  const pub = (await s.call(seller, 'POST', '/api/listings', null, listingForm())).body;
  const o = (await s.call(buyer, 'POST', '/api/orders', { listing_id: 'lst-1', requested_qty_kg: 300 })).body;
  await s.call(seller, 'PATCH', `/api/orders/${o.id}`, { status: 'accepted' });
  const c = (await s.call(buyer, 'POST', '/api/conversations', { listing_id: 'lst-1' })).body;
  await s.call(buyer, 'POST', `/api/conversations/${c.id}/messages`, { body: 'مرحبا' });
  const reg = await s.call(null, 'POST', '/api/auth/register', { name: 'منشأة جديدة', email: 'New@Example.com', phone: '٠٥٠٠٠٠٠٠٩٩', city: 'الخبر' });
  assert.equal(reg.status, 200);
  assert.equal(reg.body.organization.region, 'المنطقة الشرقية');
  assert.equal(reg.body.organization.phone, '0500000099');
  const dir = s.dir; await s.close();

  const s2 = await startServer(dir); // يعيد البذر على نفس القاعدة
  try {
    const tok = await s2.login('org-1'); const tb = await s2.login('org-3');
    assert.equal(s2.db.prepare('SELECT count(*) n FROM organizations').get().n, 4); // 3 بذور + المسجّلة، بدون تكرار
    assert.equal(s2.db.prepare("SELECT count(*) n FROM listings WHERE id LIKE 'lst-_'").get().n, 3);
    assert.equal((await s2.call(tok, 'GET', '/api/listings/lst-1')).body.listing.available_qty_kg, 200); // الخصم باقٍ ولم يُعد إلى ٥٠٠
    assert.ok((await s2.call(tok, 'GET', `/api/listings/${pub.id}`)).body.listing);
    assert.equal((await s2.call(tb, 'GET', '/api/orders?dir=out')).body[0].status, 'accepted');
    assert.equal((await s2.call(tb, 'GET', `/api/conversations/${c.id}`)).body.messages.length, 1);
    const login = await s2.call(null, 'POST', '/api/auth/login-email', { email: 'new@example.com' });
    assert.equal(login.body.organization.name, 'منشأة جديدة');
  } finally { await s2.close(); }
});

test('التسجيل: بريد مكرر 409، حقول ناقصة 400، بدون توكن 401، توكن مزوّر 401', async (t) => {
  const s = await startServer(); t.after(s.close);
  assert.equal((await s.call(null, 'POST', '/api/auth/register', { name: 'x', email: 'bad', phone: '1', city: 'القمر' })).status, 400);
  const dup = await s.call(null, 'POST', '/api/auth/register', { name: 'مصنع', email: 'contact@example.com', phone: '0500000000', city: 'الدمام' });
  assert.equal(dup.status, 409);
  assert.equal((await s.call(null, 'GET', '/api/me')).status, 401);
  const real = await s.login('org-1');
  const forged = real.split('.')[0] + '.' + 'A'.repeat(43);
  assert.equal((await s.call(forged, 'GET', '/api/me')).status, 401);
  assert.equal((await s.call(real, 'GET', '/api/me')).body.id, 'org-1');
});

test('الذكاء الاصطناعي (وضع تجريبي): يقترح من الوصف، ولا يخمّن عند الغموض، ويحتاج نصًا', async (t) => {
  const s = await startServer(); t.after(s.close);
  const tok = await s.login('org-1');
  assert.equal((await s.call(tok, 'GET', '/api/ai/status')).body.mode, 'demo');
  const a = (await s.call(tok, 'POST', '/api/ai/suggest', { title: 'رقائق PET شفافة', description: 'مغسولة وجاهزة للتدوير' })).body;
  assert.equal(a.mode, 'demo');
  assert.deepEqual(Object.fromEntries(Object.entries(a.suggestions).map(([k, v]) => [k, v.value])),
    { material_type: 'PET', shape: 'رقائق', color: 'شفاف', treatment: 'مغسول' });
  const b = (await s.call(tok, 'POST', '/api/ai/suggest', { title: 'فائض بلاستيك', description: 'أبيض وأزرق' })).body;
  assert.equal(b.suggestions.material_type.value, null); assert.equal(b.suggestions.material_type.needs_review, true);
  assert.equal(b.suggestions.color.value, null);        // لونان = غموض
  assert.equal(b.suggestions.treatment.needs_review, true);
  const c = (await s.call(tok, 'POST', '/api/ai/suggest', { title: 'حبيبات HDPE', description: 'غير مغسول' })).body;
  assert.equal(c.suggestions.treatment.value, 'غير مغسول');
  assert.equal(c.suggestions.material_type.value, 'HDPE');
  assert.equal((await s.call(tok, 'POST', '/api/ai/suggest', { title: '', description: '' })).status, 400);
});

test('الذكاء الاصطناعي (مزوّد مضبوط وفشل): رسالة واضحة 502 دون تسريب المفتاح', async (t) => {
  const s = await startServer(); t.after(s.close);
  const prev = { ...process.env };
  process.env.AI_PROVIDER = 'openai'; process.env.AI_API_KEY = 'sk-secret-test'; process.env.AI_MODEL = 'm'; process.env.AI_BASE_URL = 'http://127.0.0.1:9';
  t.after(() => { for (const k of ['AI_PROVIDER', 'AI_API_KEY', 'AI_MODEL', 'AI_BASE_URL']) { if (prev[k] === undefined) delete process.env[k]; else process.env[k] = prev[k]; } });
  const tok = await s.login('org-1');
  const r = await s.call(tok, 'POST', '/api/ai/suggest', { title: 'رقائق PET' });
  assert.equal(r.status, 502);
  assert.match(r.body.error, /يدويًا/);
  assert.ok(!JSON.stringify(r.body).includes('sk-secret-test'));
});
