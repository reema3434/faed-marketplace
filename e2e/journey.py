import sys, time
from playwright.sync_api import sync_playwright, expect
BASE='http://localhost:3055'; TITLE='رقائق PET اختبار الرحلة'
R=[]
def ok(name, cond, extra=''):
    R.append((name, bool(cond), extra)); print(('PASS' if cond else 'FAIL'), name, extra, flush=True)
def field(page, label): return page.locator('label.field', has_text=label)
def nav(page, name): page.locator('.bottomnav button', has_text=name).click()

with sync_playwright() as p:
    b=p.chromium.launch()
    mk=lambda: b.new_context(viewport={'width':390,'height':844}, locale='ar-SA')
    ca, cb = mk(), mk()
    A, B = ca.new_page(), cb.new_page()   # A = مشترية (org-3) ، B = بائعة (org-1)
    errs=[]
    for pg,n in ((A,'A'),(B,'B')):
        pg.on('pageerror', lambda e,n=n: errs.append(f'{n}: {e}'))
        pg.on('console', lambda m,n=n: errs.append(f'{n}: {m.text}') if m.type=='error' and 'ERR_NAME_NOT_RESOLVED' not in m.text else None)
    for pg in (A,B): pg.goto(BASE)
    B.get_by_role('button', name='مصنع التعبئة النموذجي').click()
    A.get_by_role('button', name='مصنع تعبئة الخبر').click()
    expect(B.locator('h2.section-title')).to_contain_text('عروضي'); expect(A.locator('h2.section-title')).to_contain_text('عروضي')
    ok('1 دخول حسابين ديمو منفصلين في تبويبين', True)
    B.screenshot(path='e2e/out_b_profile.png')

    # --- نشر (البائعة) ---
    B.locator('.fab').click()
    B.locator('input[type=file]').first.set_input_files('e2e/test.png')
    expect(B.locator('.upload img')).to_be_visible(); ok('2a معاينة الصورة المرفوعة', True)
    B.get_by_role('button', name='ارفع صورة').count()
    field(B,'عنوان العرض').locator('input').fill(TITLE)
    field(B,'الوصف').locator('textarea').fill('رقائق شفافة ومغسولة من خط التعبئة')
    expect(B.locator('.demo-chip')).to_be_visible(); ok('2b شارة الوضع التجريبي ظاهرة', True)
    B.get_by_role('button', name='اقتراح المواصفات').click()
    expect(B.locator('.review-tag').first).to_be_visible()
    vals=[field(B,l).locator('select').input_value() for l in ('نوع المادة','الشكل','اللون','المعالجة')]
    ok('2c الاقتراح عبّأ الحقول الأربعة', vals==['PET','رقائق','شفاف','مغسول'], str(vals))
    B.get_by_role('button', name='نشر العرض').click()
    ok('2d النشر ممنوع قبل مراجعة الاقتراحات', B.locator('.field-error[role=alert]').is_visible())
    while B.locator('.review-tag button').count(): B.locator('.review-tag button').first.click()
    field(B,'الكمية (كجم)').locator('input').fill('400')
    field(B,'السعر').locator('input').fill('1.2')
    field(B,'موقع الاستلام').locator('select').select_option('الدمام')
    B.locator('button[role=switch]').click()
    field(B,'الحد الأدنى للطلب').locator('input').fill('100')
    B.get_by_role('button', name='نشر العرض').click()
    expect(B.locator('.mini h4', has_text=TITLE)).to_be_visible(); ok('3 العرض يظهر في حساب البائعة بعد النشر', True)

    # --- بحث (المشترية) ---
    nav(A,'البحث'); A.locator('.offer-card').first.wait_for()
    n300=A.locator('.offer-card').count(); ok('4a بحث PET ٣٠٠ كجم يرجع ٣ بذور + العرض الجديد = ٤', n300==4, f'{n300}')
    ok('4b العرض الجديد ظاهر في البحث', A.locator('.offer-card h3', has_text=TITLE).count()==1)
    A.locator('input[aria-label="الكمية المطلوبة"]').fill('200'); time.sleep(0.9)
    n200=A.locator('.offer-card').count(); ok('4c ٢٠٠ كجم يرجع عرضين (lst-2 + الجديد)', n200==2, f'{n200}')
    A.locator('input[aria-label="الكمية المطلوبة"]').fill('300'); time.sleep(0.9)
    A.screenshot(path='e2e/out_a_search.png')

    # --- طلب ---
    A.locator('.offer-card', has_text=TITLE).click()
    expect(A.locator('.stepper input')).to_have_value('300')
    A.get_by_role('button', name='إرسال طلب شراء').click()
    expect(A.locator('.order', has_text=TITLE)).to_be_visible()
    t=A.locator('.order', has_text=TITLE).inner_text()
    ok('5 الطلب في «الصادرة» بحالة بانتظار الرد والإجمالي ٣٦٠ (محسوب بالخادم)', 'بانتظار الرد' in t and '٣٦٠' in t, t.replace('\n',' | '))

    # --- محادثة (المشترية تبدأ) ---
    A.locator('.order-main').first.click()
    A.get_by_role('button', name='مراسلة المنشأة').click()
    A.locator('.composer input').fill('السلام عليكم، هل الاستلام متاح غدًا؟'); A.locator('.send').click()
    expect(A.locator('.bubble.me')).to_contain_text('هل الاستلام'); ok('6a المشترية أرسلت رسالة', True)

    # --- قبول (البائعة) ---
    nav(B,'الطلبات'); B.get_by_role('button', name='الواردة').click()
    B.locator('.order', has_text=TITLE).get_by_role('button', name='قبول').click()
    expect(B.locator('.order', has_text=TITLE).locator('.status')).to_have_text('مقبول'); ok('7a البائعة قبلت الطلب', True)
    nav(B,'الحساب' if False else 'حسابي')
    expect(B.locator('.mini', has_text=TITLE)).to_contain_text('١٠٠'); ok('7b المخزون نزل من ٤٠٠ إلى ١٠٠ مرة واحدة', True)

    # --- الطرف الآخر يرى الرسالة ويرد ---
    nav(B,'المحادثات'); B.locator('.chat-row', has_text='الخبر').click()
    expect(B.locator('.bubble.them')).to_contain_text('هل الاستلام'); ok('8a البائعة ترى رسالة المشترية (منسوبة للطرف الآخر)', True)
    B.locator('.composer input').fill('نعم، الاستلام متاح من العاشرة صباحًا'); B.locator('.send').click()
    expect(B.locator('.bubble.me')).to_contain_text('من العاشرة')
    expect(A.locator('.bubble.them')).to_contain_text('من العاشرة', timeout=9000); ok('8b المشترية ترى الرد تلقائيًا (استطلاع ٤ث)', True)

    # --- تحديث الصفحة ---
    A.reload(); expect(A.locator('h2.section-title')).to_contain_text('عروضي'); ok('9a التحديث يُبقي الجلسة (sessionStorage)', True)
    nav(A,'الطلبات'); expect(A.locator('.order', has_text=TITLE).locator('.status')).to_have_text('مقبول'); ok('9b الطلب باقٍ ومقبول بعد التحديث', True)
    nav(A,'المحادثات'); A.locator('.chat-row').first.click()
    expect(A.locator('.bubble')).to_have_count(2); ok('9c الرسائل (٢) باقية بعد التحديث', True)
    B.reload(); B.locator('.mini', has_text=TITLE).wait_for()
    url=B.locator('.mini', has_text=TITLE).locator('.mini-img').evaluate("e=>getComputedStyle(e).backgroundImage")
    ok('9d صورة العرض المرفوعة تُعرض بعد التحديث', '/uploads/' in url, url[:60])
    rel=url.split('"')[1] if '"' in url else ''
    ok('9e ملف الصورة يُخدم من الخادم', B.request.get(BASE+rel[rel.index('/uploads'):]).status==200 if '/uploads/' in rel else False)
    # البائعة ما تقدر تقبل طلبها كمشترية؛ المشترية ما ترى زر القبول
    nav(A,'الطلبات'); A.get_by_role('button', name='الواردة').click()
    A.locator('.empty, .order').first.wait_for()
    ok('10 المشترية لا ترى أزرار قبول/رفض على طلبها ولا تظهر قائمة التبويب السابق', A.get_by_role('button', name='قبول', exact=True).count()==0 and A.locator('.order').count()==0)
    ok('11 لا أخطاء JS/Console أثناء الرحلة', not errs, '; '.join(errs)[:300])
    A.screenshot(path='e2e/out_a_orders.png')
    b.close()
fails=[n for n,c,_ in R if not c]
print('\nRESULT', len(R)-len(fails), '/', len(R), 'FAILED:', fails)
sys.exit(1 if fails else 0)
