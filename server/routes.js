import express from 'express';
import { HttpError } from './errors.js';
import { signToken, requireAuth } from './auth.js';
import { DEMO_ORG_IDS } from './seed.js';
import { MATERIAL_TYPES, SHAPES, COLORS, TREATMENTS, CITIES, IMAGE_RULES } from './vocab.js';
import { imageUpload, saveImage, removeImage } from './uploads.js';
import * as orgs from './services/organizations.js';
import * as listings from './services/listings.js';
import * as orders from './services/orders.js';
import * as chat from './services/chat.js';
import { suggestSpecs, aiMode } from './services/ai.js';

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).then((r) => r !== undefined && res.json(r)).catch(next);
const demoAuthOn = () => (process.env.DEMO_AUTH || 'on').toLowerCase() !== 'off';
const upload = (req, res) => new Promise((ok, fail) => imageUpload(req, res, (e) => (e ? fail(e) : ok())));

export function createRouter({ db, uploadDir }) {
  const r = express.Router();
  const auth = requireAuth(db);

  r.get('/health', (_q, res) => res.json({ ok: true }));
  r.get('/meta', (_q, res) => res.json({ material_types: MATERIAL_TYPES, shapes: SHAPES, colors: COLORS, treatments: TREATMENTS, cities: Object.keys(CITIES), image: IMAGE_RULES, demo_auth: demoAuthOn() }));

  // ----- الحساب (العضوة الأولى) -----
  r.post('/auth/register', wrap((req) => {
    const org = orgs.registerOrganization(db, req.body || {});
    return { token: signToken(org.id), organization: org };
  }));
  r.get('/auth/demo-orgs', wrap(() => {
    if (!demoAuthOn()) throw new HttpError(404, 'الدخول التجريبي متوقف');
    return orgs.getAllOrganizations(db).filter((o) => DEMO_ORG_IDS.includes(o.id));
  }));
  r.post('/auth/demo-login', wrap((req) => {
    if (!demoAuthOn()) throw new HttpError(404, 'الدخول التجريبي متوقف');
    const org = DEMO_ORG_IDS.includes(req.body?.org_id) && orgs.getOrganization(db, req.body.org_id);
    if (!org) throw new HttpError(404, 'حساب الديمو غير موجود');
    return { token: signToken(org.id), organization: org };
  }));
  r.post('/auth/login-email', wrap((req) => { // تجريبي بدون كلمة مرور
    if (!demoAuthOn()) throw new HttpError(404, 'الدخول التجريبي متوقف');
    const org = orgs.findOrganizationByEmail(db, req.body?.email);
    if (!org) throw new HttpError(404, 'لا يوجد حساب بهذا البريد');
    return { token: signToken(org.id), organization: org };
  }));
  r.get('/me', auth, wrap((req) => orgs.getOrganization(db, req.org.id)));
  r.patch('/organizations/me', auth, wrap((req) => orgs.updateOrganization(db, req.org.id, req.body || {})));
  r.post('/organizations/me/logo', auth, wrap(async (req, res) => {
    await upload(req, res);
    if (!req.file) throw new HttpError(400, 'اختر صورة');
    const url = saveImage(uploadDir, req.file);
    removeImage(uploadDir, req.org.logo_url);
    orgs.setLogo(db, req.org.id, url);
    return orgs.getOrganization(db, req.org.id);
  }));
  r.get('/organizations/:id', auth, wrap((req) => orgs.getPublicOrganizationProfile(db, req.params.id, { includeAll: req.params.id === req.org.id })));

  // ----- النشر والذكاء الاصطناعي (العضوة الثانية) -----
  r.get('/ai/status', auth, (_q, res) => res.json({ mode: aiMode() }));
  r.post('/ai/suggest', auth, wrap((req) => suggestSpecs(req.body || {})));
  r.post('/listings', auth, wrap(async (req, res) => {
    await upload(req, res);
    const v = listings.validateListingInput(req.body || {}); // نتحقق من النصوص قبل حفظ أي ملف
    const url = req.file ? saveImage(uploadDir, req.file) : '';
    try { return listings.createListing(db, req.org.id, v, url); }
    catch (e) { removeImage(uploadDir, url); throw e; }
  }));

  // ----- البحث والتفاصيل (العضوة الثالثة) -----
  r.get('/listings', auth, wrap((req) => listings.searchListings(db, req.query)));
  r.get('/listings/:id', auth, wrap((req) => {
    const listing = listings.getListing(db, req.params.id);
    if (!listing) throw new HttpError(404, 'العرض غير موجود');
    return { listing, organization: orgs.getOrganization(db, listing.organization_id), other_listings: listings.otherListingsOf(db, listing.organization_id, listing.id) };
  }));

  // ----- الطلبات (العضوة الرابعة) -----
  r.post('/orders', auth, wrap((req) => orders.createOrder(db, req.org.id, req.body || {})));
  r.get('/orders', auth, wrap((req) => orders.listOrders(db, req.org.id, req.query.dir === 'in' ? 'in' : 'out')));
  r.patch('/orders/:id', auth, wrap((req) => orders.decideOrder(db, req.org.id, req.params.id, req.body?.status)));

  // ----- المحادثات (العضوة الرابعة) -----
  r.post('/conversations', auth, wrap((req) => chat.openConversation(db, req.org.id, req.body?.listing_id)));
  r.get('/conversations', auth, wrap((req) => chat.listConversations(db, req.org.id)));
  r.get('/conversations/:id', auth, wrap((req) => chat.getConversation(db, req.org.id, req.params.id)));
  r.post('/conversations/:id/messages', auth, wrap((req) => chat.sendMessage(db, req.org.id, req.params.id, req.body?.body)));

  return r;
}
