import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startServer, listingForm, PNG } from './helpers.js';

const withImage = (buf, name, type, fields) => { const f = listingForm(fields); f.append('image', new Blob([buf], { type }), name); return f; };

test('رفع صورة صالحة: تُحفظ مع العرض وتُعرض بعد إعادة تشغيل الخادم', async (t) => {
  const s = await startServer(); const dir = s.dir;
  const tok = await s.login('org-1');
  const pub = await s.call(tok, 'POST', '/api/listings', null, withImage(PNG, 'a.png', 'image/png'));
  assert.equal(pub.status, 200);
  assert.match(pub.body.image_url, /^\/uploads\/[0-9a-f-]+\.png$/);
  const img = await fetch(s.base + pub.body.image_url);
  assert.equal(img.status, 200);
  assert.equal(img.headers.get('content-type'), 'image/png');
  await s.close();
  const s2 = await startServer(dir); t.after(s2.close); // نفس الملفات = "تحديث/إعادة تشغيل"
  const again = await fetch(s2.base + pub.body.image_url);
  assert.equal(again.status, 200);
  assert.deepEqual(Buffer.from(await again.arrayBuffer()), PNG);
  const tok2 = await s2.login('org-1');
  const got = await s2.call(tok2, 'GET', `/api/listings/${pub.body.id}`);
  assert.equal(got.body.listing.image_url, pub.body.image_url);
});

test('رفض: نص متنكر كصورة، نوع غير مدعوم، وحجم أكبر من ٣ ميجا (بدون ترك ملفات يتيمة)', async (t) => {
  const s = await startServer(); t.after(s.close);
  const tok = await s.login('org-1');
  const fake = await s.call(tok, 'POST', '/api/listings', null, withImage(Buffer.from('hello not an image'), 'x.png', 'image/png'));
  assert.equal(fake.status, 415);
  const gif = await s.call(tok, 'POST', '/api/listings', null, withImage(PNG, 'x.gif', 'image/gif'));
  assert.equal(gif.status, 415);
  const big = Buffer.concat([PNG, Buffer.alloc(3 * 1024 * 1024 + 10)]);
  const tooBig = await s.call(tok, 'POST', '/api/listings', null, withImage(big, 'big.png', 'image/png'));
  assert.equal(tooBig.status, 413);
  const invalid = await s.call(tok, 'POST', '/api/listings', null, withImage(PNG, 'a.png', 'image/png', { title: '' }));
  assert.equal(invalid.status, 400);
  const files = fs.existsSync(s.uploadDir) ? fs.readdirSync(s.uploadDir) : [];
  assert.equal(files.length, 0);
});
