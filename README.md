# فائض (Faed) — النسخة المدمجة: واجهة React + خادم Express + SQLite

سوق بين المنشآت لبيع وشراء المواد الفائضة. هذه النسخة تدمج واجهة العضوة الخامسة مع شغل العضوات الأولى والثانية والثالثة والرابعة في مشروع واحد يعمل بأمر واحد.

---

## 1) التشغيل على macOS (من فك الضغط إلى فتح الموقع)

```bash
# 1. تأكدي من Node (المطلوب 20.12 أو أحدث، ويُفضّل 22 LTS)
node -v
#    إن لم يكن مثبتًا أو أقدم:   brew install node@22     (أو: nvm install 22)

# 2. فك الضغط والدخول للمجلد
cd ~/Downloads
unzip faed-merged.zip -d ~/Projects
cd ~/Projects/faed

# 3. تثبيت المكتبات (better-sqlite3 يُنزَّل جاهزًا لـ macOS Intel وApple Silicon)
npm install
#    لو فشل بناء better-sqlite3:  xcode-select --install   ثم  npm install

# 4. ملف الإعدادات (كل القيم فارغة وهذا طبيعي، فالتشغيل يعمل بالوضع التجريبي)
cp .env.example .env

# 5. تهيئة قاعدة البيانات وبذور الفريق (اختياري: الخادم يهيّئها تلقائيًا عند أول تشغيل)
npm run db:init

# 6. تشغيل الخادم والواجهة معًا
npm run dev

# 7. افتحي الموقع
open http://localhost:5173
```

- الواجهة: `http://localhost:5173`، والخادم: `http://localhost:3001` (الواجهة تمرّر `/api` و`/uploads` إليه تلقائيًا).
- **تجربة بحسابين**: افتحي الموقع في **تبويبين** (أو نافذة عادية ونافذة خاصة). كل تبويب له جلسة مستقلة (sessionStorage). في الأول ادخلي بـ «مصنع تعبئة الخبر» (مشترية) وفي الثاني بـ «مصنع التعبئة النموذجي» (بائعة): أرسلي طلبًا من الأولى، واقبليه من الثانية، وتراسلا.
- أوامر أخرى:

| الأمر | وظيفته |
|---|---|
| `npm test` | ١٧ اختبار خادم (بحث، نشر، طلبات، تزامن، محادثات، رفع، استمرارية) |
| `npm run build && npm start` | بناء الواجهة وتشغيل كل شيء من منفذ واحد `http://localhost:3001` |
| `npm run db:reset` | **يحذف** قاعدة التطوير وصور الرفع ويعيد البذور (استخدميه بعد أي تعديل على المخطط) |
| `npm run db:init` | تهيئة/بذر بدون حذف (آمن للتكرار، لا يضاعف البيانات) |

---

## 2) الذكاء الاصطناعي (زر «اقتراح المواصفات»)

حالتك الآن: **اسم المزوّد لم يُكتب**، لذلك يعمل **الوضع التجريبي**: الخادم يصنّف بكلمات مفتاحية من العنوان والوصف، وإذا ظهرت قيمتان للحقل نفسه أو لم تظهر أي قيمة يترك الحقل فارغًا ويعلّمه «يحتاج مراجعة» بدل التخمين. الواجهة تعرض شارة «وضع تجريبي» طوال الوقت. هذا ليس ذكاءً اصطناعيًا حقيقيًا.

لتوصيل التصنيف الحقيقي أحتاج منك ثلاثة أشياء، وتضعينها في `.env` (لا في الكود، و`.env` مستبعد من Git):

```
AI_PROVIDER=anthropic        # أو: openai  (يشمل أي مزوّد متوافق مع واجهة OpenAI عبر AI_BASE_URL)
AI_API_KEY=مفتاحك
AI_MODEL=اسم_المودل
AI_BASE_URL=                 # اختياري، لمزوّد متوافق مع OpenAI فقط
```
ثم أعيدي تشغيل `npm run dev`. الكود في `server/services/ai.js`. ملاحظات صريحة:
- المحوّلان `anthropic` و`openai` **مكتوبان لكن لم أجرّبهما بمفتاح حقيقي** (ما عندي مفتاح). اختبرت فقط مسار الفشل: خطأ اتصال ← رسالة واضحة 502 دون تسريب المفتاح، والإدخال اليدوي يبقى شغالًا.
- الناتج يُتحقق منه على الخادم: أي قيمة خارج القوائم المسموحة تتحول إلى `null` + «يحتاج مراجعة».
- المفتاح لا يصل للمتصفح أبدًا.

---

## 3) فحص المشروعين قبل التعديل (ما وجدته)

### أ) أسماء الحقول: الواجهة السابقة ↔ مخطط الفريق
قررت أن تستخدم الواجهة **أسماء مخطط الفريق مباشرة** (snake_case) من الخادم إلى الشاشة بدون طبقة ترجمة، حتى لا يختلف اسم الحقل بين الطبقات.

| المفهوم | الواجهة السابقة | مخطط الفريق (المعتمد الآن) |
|---|---|---|
| العرض | `id` (`o1`) | `listings.id` (`lst-1`) |
| صاحبة العرض | `orgId` | `organization_id` |
| الصورة | `image` (رابط/Data URI) | `image_url` (ملف مرفوع `/uploads/...`) |
| نوع المادة | `type` | `material_type` |
| الشكل | `form` | `shape` |
| اللون / المعالجة | `color` / `treatment` | `color` / `treatment` (نفسها) |
| الكمية | `qty` | `available_qty_kg` |
| السعر | `price` | `price_per_kg` |
| الموقع | `city` | `pickup_location` |
| بيع جزئي / حد أدنى | `partial` / `minPartial` | `allow_partial` (0/1) / `min_order_qty_kg` |
| الرطوبة / الشوائب | غير موجودة | `moisture_pct` / `impurities_pct` (أضفت حقلين اختياريين في شاشة النشر) |
| المنشأة | `about` | **لا عمود له** في المخطط ← حذفت «نبذة» من الواجهة |
| صورة المنشأة | `avatar` | `logo_url` |
| المنطقة | غير موجودة | `region` (إلزامي في المخطط) ← أضفت اختيار **المدينة** في التسجيل والمنطقة تُشتق منها |
| الطلب | `offerId, buyerId, sellerId, qty, total` | `listing_id, buyer_org_id, seller_org_id, requested_qty_kg, subtotal_price` |
| المحادثة | `offerId, orgId, ownerId` | `listing_id, buyer_org_id, seller_org_id` |
| الرسالة | `from: me/them`, `text` | `sender_org_id`, `body`, `sent_at` (أحدد «أنا/الآخر» بمقارنة `sender_org_id` مع حسابي) |
| المعرّفات | `o1, r1, c1` | `lst-…`, `org-…`, `ord-…`, `cnv-…`, `msg-…` |

حالات الطلب في الواجهة (`pending/accepted/rejected`) تطابق ما أرادته الفريق؛ في المخطط الأصلي كان العمود بلا قيد فأضفت CHECK (انظري «تغييرات المخطط»).

### ب) `auth.js` (العضوة الأولى): مبتور فعلًا
- الملف ٤٥ سطرًا يبدأ بالسطر `const current = getCurrentOrganization();` أي من **منتصف دالة** (ذيل `updateOrganization`)، ويحتوي `return` خارج أي دالة. فحصته بـ `node --check` فأعطى `SyntaxError: Illegal return statement`، فهو غير قابل للتشغيل ولا للاستيراد.
- **الموجود فيه**: ذيل دالة التحديث (تحديث `CURRENT_ORG_KEY` في localStorage ثم `return orgs[index]`)، و`getAllOrganizations` (البند ٦)، و`getPublicOrganizationProfile` (البند ٧) بشكل الإرجاع `{id,name,city,region,phone,email,logo_url,active_listings}` ورسالة «المنشأة غير موجودة» وتصفية العروض `status === "available"`.
- **الناقص** (يُفهم من ترقيم التعليقات أنه البنود ١–٥ وكلها غائبة): الـ imports والثوابت (`CURRENT_ORG_KEY`…)، `loadOrganizations`/`loadListings`، `getCurrentOrganization`، التسجيل، الحساب التجريبي، وبداية دالة التحديث.
- **ماذا أكملت**: لم أرقّع الملف على localStorage لأن المطلوب خادم SQLite. أعدت بناء **نفس الواجهة البرمجية بنفس الأسماء** فوق الخادم:
  `registerOrganization`، `loginDemo`، `loginByEmail`، `getCurrentOrganization`، `updateOrganization`، `getAllOrganizations`، `getPublicOrganizationProfile` (يرجع نفس الشكل الأصلي) في `src/services/auth.js` (جهة المتصفح) و`server/services/organizations.js` (جهة الخادم). حافظت على شكل الإرجاع الأصلي ورسالة الخطأ. الأصل محفوظ كما هو في `docs/team-originals/`.

### ج) `surplusPublish.js`: أخطاء وتصحيحها
- `import ... from "./mockData.js"` بينما الملف الفعلي `mockdata.js` ← يفشل على أنظمة حساسة للأحرف (Linux/الخوادم) وقد ينجح على macOS بالصدفة.
- `id: newListing.id || lst-${Date.now()}` بدون backticks ← `SyntaxError` (أكدته بـ `node --check`)، والمعرّف المبني على `Date.now()` يتكرر عند نشرين في نفس الميلي ثانية.
- `Boolean("false") === true` فيتحول البيع الجزئي لـ true عند إرساله كنص؛ و`min_order_qty_kg` يصبح 0 إذا ترك فارغًا (يكسر قاعدة الحد الأدنى).
- يكتب في localStorage، فلا يشاركه مستخدمون آخرون ولا تراه المشترية.
- **التصحيح**: نقلت المنطق إلى `server/services/listings.js` (تحقق كامل، معرّف `lst-` + ١٠ خانات عشوائية، `allow_partial` يُقرأ صحيحًا، الدفعة الكاملة تأخذ `min_order_qty_kg = الكمية`). لم يبقَ استيراد بالاسم الخاطئ: ملف البذور يُستورد من `server/seed/mockdata.js` (الملف الأصلي بدون أي تعديل).

### د) هل كان هناك خادم؟
لا. المشروعان واجهة فقط وlocalStorage. أضفت خادم Express محليًا (`server/`) يستخدم `better-sqlite3` ومخطط الفريق.

### هـ) تغييرات المخطط (`server/schema.sql` الإصدار ٢)
كل الجداول والأعمدة الأصلية كما هي، والتغييرات إضافية فقط (موثّقة في رأس الملف):
1. `orders.status` أصبح عليه `CHECK (pending|accepted|rejected)`.
2. عمود جديد `orders.decided_at`.
3. فهارس: `listings(status, material_type)`، `orders(seller_org_id)`، `messages(conversation_id, sent_at)`.
4. فهرس فريد على `conversations(listing_id, buyer_org_id, seller_org_id)` لمنع تكرار المحادثة.

لأن `CREATE TABLE IF NOT EXISTS` لا يعدّل جدولًا قديمًا، رقم الإصدار محفوظ في `PRAGMA user_version = 2`، ولو فتح الخادم قاعدة بإصدار مختلف يتوقف برسالة عربية تطلب `npm run db:reset`.

---

## 4) تقسيم الميزات (أين ملفات كل عضوة وأين تُربط بالواجهة)

| العضوة | الخادم | الخدمة في الواجهة | الشاشة |
|---|---|---|---|
| **١ — الحساب** (auth, mockdata, schema) | `server/auth.js` (توكن موقّع)، `server/services/organizations.js`، `server/schema.sql`، `server/seed.js` + `server/seed/mockdata.js` | `src/services/auth.js` | `Welcome`، `Signup`، `Profile` |
| **٢ — النشر والـAI** | `server/services/listings.js` (تحقق + حفظ)، `server/uploads.js`، `server/services/ai.js` | `listingsService.publishListing`، `aiService.js` | `Publish` |
| **٣ — البحث والمطابقة** | `server/matching.js` (قاعدة الكمية)، `listings.searchListings` | `listingsService.searchListings` | `Search`، `OfferDetail`، `OfferCard` |
| **٤ — الطلبات والمحادثات** | `server/services/orders.js`، `server/services/chat.js` | `ordersService.js`، `chatService.js` | `OfferDetail` (إرسال الطلب/المراسلة)، `Orders`، `Chats`، `ChatRoom` |
| **٥ — الواجهة والدمج** | `server/routes.js`، `server/app.js` | `src/services/api.js`، `src/store/AppContext.jsx`، `useAsync`، `Async.jsx` | كل الشاشات والتنقل |

الدخول من الواجهة: كل الاستدعاءات تمرّ من `src/services/api.js` (يضيف التوكن ويحوّل الأخطاء لرسائل عربية).

---

## 5) كيف تمشي البيانات (مثال: النشر ثم الطلب ثم القبول)

**نشر عرض**
`Publish.jsx` (FormData + ملف الصورة) ← `listingsService.publishListing` ← `api()` يضيف `Authorization: Bearer` ← `POST /api/listings` في `routes.js` ← `uploads.js` (multer: حجم ≤ ٣MB، نوع JPG/PNG/WebP، ثم فحص البايتات) ← `validateListingInput` (قوائم مسموحة، أرقام، حد أدنى) ← حفظ الصورة في `server/uploads/` ← `createListing` يكتب صفًا في جدول `listings` بـ `organization_id` من **التوكن** ← يرجع العرض ← الواجهة تنتقل لـ«حسابي» فتجلب `GET /api/organizations/:id` فيظهر، ويظهر في البحث لأنه نفس الجدول.

**بحث**: `Search.jsx` (فلاتر + تأخير ٣٠٠ms) ← `GET /api/listings?q&qty&material_type&shape&color&pickup_location` ← `searchListings`: فلتر SQL للحقول المتطابقة والمتاح فقط، ثم `matchesText` (تطبيع عربي) و`quantityAllowed` (القاعدة المشتركة).

**طلب**: `OfferDetail.jsx` ← `POST /api/orders {listing_id, requested_qty_kg}` ← `createOrder` يتحقق بـ **نفس** `quantityAllowed`، ويحسب `subtotal_price = الكمية × price_per_kg` من السعر المخزّن (أي إجمالي يرسله المتصفح يُتجاهل) ويكتب `orders` بحالة `pending`.

**قبول**: `Orders.jsx` ← `PATCH /api/orders/:id {status}` ← `decideOrder` داخل معاملة `IMMEDIATE`: يتأكد أنها صاحبة العرض (403 غير ذلك) ← أن الطلب `pending` (409 إن سبق البتّ) ← `UPDATE listings SET available_qty_kg = available_qty_kg - ? ... WHERE status='available' AND available_qty_kg >= ?` (لو `changes=0` ← 409 ولا خصم) ← ثم تحديث حالة الطلب بشرط `status='pending'` (لو فشل تُلغى المعاملة كلها). عند الوصول لصفر يصبح العرض `sold` فيخرج من البحث. **الرفض لا يلمس المخزون.**

**محادثة**: `POST /api/conversations {listing_id}` (إنشاء أو إرجاع الموجودة) ← `GET /api/conversations/:id` يتحقق أن حسابك أحد الطرفين (وإلا 403) ← `POST .../messages` يسجّل `sender_org_id` من التوكن لا من الجسم. غرفة المحادثة تستطلع الخادم كل ٤ ثوانٍ (لا WebSocket في هذه النسخة).

---

## 6) نقل التغييرات إلى نسخة موقعك الحالية

**ملفات جديدة بالكامل (انسخيها كما هي):** المجلد `server/` كله، `.env.example`، `.gitignore`، `docs/`، `e2e/`.
**ملفات استُبدلت:**

| المسار | ما تغيّر |
|---|---|
| `package.json` | أضفت `express`, `multer`, `better-sqlite3`, `concurrently` والسكربتات (`dev`, `start`, `test`, `db:*`) |
| `vite.config.js` | proxy لـ `/api` و`/uploads` |
| `src/services/*.js` | حُذفت الخدمات التجريبية القديمة (`offersService`, `ordersService`, `chatService`, `aiService`) وحلّت محلها خدمات تتصل بالخادم + `api.js`, `auth.js`, `metaService.js`, `listingsService.js` |
| `src/store/AppContext.jsx` | صار للجلسة والتنقل والفلاتر فقط، وبيانات العروض/الطلبات/المحادثات تُجلب من الخادم داخل الشاشات؛ أضفت تسجيل الدخول/الخروج وفتح الجلسة عند التحديث |
| `src/App.jsx` | شاشة تحميل أثناء فتح الجلسة، وحماية الشاشات الداخلية |
| `src/screens/*.jsx` | كلها: أسماء حقول المخطط، حالات تحميل/خطأ، أزرار معطّلة أثناء الإرسال. `Publish` فيه رفع حقيقي + مراجعة الاقتراحات. `Welcome` فيه حسابات الديمو. `Signup` فيه المدينة |
| `src/components/OfferCard.jsx` | يقرأ `listing` بأسماء المخطط ويعرض «نفدت الكمية» |
| `src/utils/useAsync.js`, `src/components/Async.jsx` | **جديدان**: التحميل/الخطأ/إعادة المحاولة |
| `src/styles/app.css` | أضفت في النهاية قسم «حالات التحميل والخطأ…» فقط |
| `src/data/mockData.js` | **حُذف** (البذور الآن من الخادم)، و`images.js` باقٍ كصورة بديلة |

إن كان موقعك الحالي مختلفًا عن نسختي، أسهل طريق: انسخي `server/` و`src/services/` كما هي، ثم عدّلي الشاشات لتستدعي الدوال بنفس الأسماء (جدول §4)، وأبقي أسماء الحقول بحسب جدول §3.

---

## 7) هل المعاينة المنشورة تشغّل الخادم؟

**لا.** المعاينة المنشورة سابقًا صفحة HTML ثابتة تعمل داخل المتصفح فقط، ولا تستطيع تشغيل Node ولا SQLite ولا استدعاء خادم آخر (سياسة الأمان للصفحات المنشورة تمنع الطلبات الخارجية). هي **النسخة القديمة ببيانات تجريبية داخل الذاكرة** ولا تعكس هذه النسخة. لتشغيل النسخة المدمجة أونلاين تحتاجين استضافة تدعم Node وتحتفظ بالملفات (Render أو Railway أو Fly.io أو VPS) مع:
`npm install && npm run build` ثم `npm start` (يخدم الواجهة والـAPI من منفذ واحد)، ومتغيّرات `PORT`, `SESSION_SECRET` (قيمة عشوائية طويلة), `DB_PATH` و`UPLOAD_DIR` على **قرص دائم** (وإلا تضيع القاعدة والصور مع كل نشر)، و`DEMO_AUTH=off` لإيقاف الدخول التجريبي.

---

## 8) نتائج الاختبارات (ما شغّلته فعليًا)

| الفحص | النتيجة |
|---|---|
| `npm install` على Node 22 (Linux) | نجح، `better-sqlite3` حُمّل جاهزًا |
| `npm run build` (Vite) | نجح، ٥٩ وحدة |
| `npm test` (١٧ اختبار خادم) | **١٧ / ١٧ نجحت** |
| رحلة المتصفح بحسابين (`e2e/journey.py`، Chromium حقيقي + خادم حقيقي) | **٢٢ / ٢٢ نجحت** |

الاختبارات تغطي: بذور الفريق (PET ٣٠٠ ← ٣ عروض، ٢٠٠ ← عرض واحد) • حدود الكمية شاملة الطرفين وبالأرقام العربية • ظهور عرض جديد في البحث وحساب البائعة بعد النشر • إجمالي الخادم وتجاهل إجمالي العميل • الصلاحيات (غير صاحبة العرض 403) • القبول مرة واحدة (المتكرر 409) وقبول ٣ طلبات متزامنة وطلبين متنافسين على نفس المتبقي بلا مخزون سالب • الرفض بلا أثر على المخزون • خروج العرض المنتهي من البحث • المحادثات (غير الطرفين 403، المرسل من التوكن) • رفع صورة صحيحة وبقاؤها بعد إعادة تشغيل الخادم، ورفض النص المتنكر كصورة ونوع GIF وحجم >٣MB • عدم تكرار البذور وبقاء البيانات بعد إعادة التشغيل • الذكاء التجريبي (غموض ← يحتاج مراجعة) وفشل المزوّد.
رحلة المتصفح: دخول حسابين في تبويبين ← رفع صورة ومعاينتها ← اقتراح المواصفات ومنع النشر قبل المراجعة ← النشر ← الظهور في الحساب والبحث (٤ عروض لـ٣٠٠، عرضان لـ٢٠٠) ← طلب بإجمالي ٣٦٠ ← رسالة ← القبول وخصم المخزون من ٤٠٠ إلى ١٠٠ ← رد البائعة يظهر للمشترية تلقائيًا ← **تحديث الصفحة** وبقاء الجلسة والطلب المقبول والرسائل والصورة.

**ما لم أشغّله / لم أتحقق منه:**
- لم أجرّب على macOS فعليًا (بيئتي Linux). أوامر macOS أعلاه قياسية، لكن لم تُنفَّذ على جهازك.
- لم أجرّب Node 20 (جرّبت 22 فقط)، رغم أن الحد الأدنى المعلن 20.12.
- لم أجرّب مزوّد AI حقيقيًا (لا مفتاح).
- لم أجرّب Safari/Firefox؛ الرحلة على Chromium فقط، ولا اختبرت شاشات الجوال الحقيقية (محاكاة عرض ٣٩٠px فقط).
- رحلة المتصفح سكربت Python/Playwright اختياري (`e2e/journey.py`) وليس ضمن `npm test`.

---

## 9) قرارات وحدود معروفة (مهم قبل الإنتاج)

- **الدخول تجريبي بلا كلمة مرور**: التسجيل والدخول بالبريد/الديمو يمنحان توكنًا موقّعًا. مناسب للتجربة فقط. لإيقافه: `DEMO_AUTH=off`، ويلزم استبداله بكلمة مرور أو رمز تحقق (نطاق العضوة الأولى).
- `net_seller_payout` يبقى `NULL` و`estimated_shipping = 0`: لم تُحدَّد عمولة ولا شحن.
- بعد قبول بيع جزئي إذا صار المتبقي **أقل من الحد الأدنى**، يُخفَّض الحد الأدنى للمتبقي ليمكن بيعه (وإلا يصير عرضًا لا يُباع أبدًا). قرار تصميمي يمكن تغييره في `server/services/orders.js`.
- عند نفاد الكمية أو القبول الذي يستهلك المتبقي، الطلبات المعلّقة الأخرى على نفس العرض **لا تُرفض تلقائيًا**؛ يرفض القبول عليها بـ409 «الكمية لا تكفي» وتقدر البائعة ترفضها.
- لا حذف/تعديل للعروض بعد النشر، ولا إلغاء طلب من المشترية.
- المحادثات تستطلع كل ٤ ثوانٍ (ليست لحظية).
- قيم المواصفات المسموحة في `server/vocab.js` فقط (والواجهة تقرؤها من `/api/meta`). أضيفي قيمة جديدة هناك.
- اللغة الإنجليزية معروضة لكنها معطّلة («قريبًا»).
