import { useEffect, useState } from 'react';
import { useApp } from '../store/AppContext';
import Header from '../components/Header';
import Field from '../components/Field';
import Icon from '../components/Icon';
import Async from '../components/Async';
import { useAsync } from '../utils/useAsync';
import { getMeta } from '../services/metaService';
import { publishListing } from '../services/listingsService';
import { suggestSpecs, getAiMode } from '../services/aiService';

const EMPTY = { title: '', description: '', material_type: '', shape: '', color: '', treatment: '', available_qty_kg: '', price_per_kg: '',
  pickup_location: '', allow_partial: false, min_order_qty_kg: '', moisture_pct: '', impurities_pct: '' };
const SPEC_FIELDS = ['material_type', 'shape', 'color', 'treatment'];
const SPEC_LABELS = { material_type: 'نوع المادة', shape: 'الشكل', color: 'اللون', treatment: 'المعالجة' };

export default function Publish() {
  const meta = useAsync(getMeta, []);
  return (
    <>
      <PublishHeader />
      <main className="screen"><Async state={meta}>{(m) => <Form meta={m} />}</Async></main>
    </>
  );
}
const PublishHeader = () => { const { back } = useApp(); return <Header title="نشر فائض" onBack={back} />; };

function Form({ meta }) {
  const { user, notify, reset } = useApp();
  const [d, setD] = useState({ ...EMPTY, pickup_location: meta.cities.includes(user.city) ? user.city : '' });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const [ai, setAi] = useState({ loading: false, error: '', mode: null, done: false });
  const [pending, setPending] = useState({}); // حقول مقترحة لم تُراجع بعد
  const [aiMode, setAiMode] = useState(null);

  useEffect(() => { getAiMode().then((r) => setAiMode(r.mode)).catch(() => {}); }, []);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const set = (k, v) => { setD((p) => ({ ...p, [k]: v })); setErr((p) => ({ ...p, [k]: undefined })); };
  const on = (k) => (e) => { set(k, e.target.value); if (pending[k]) setPending((p) => ({ ...p, [k]: false })); }; // التعديل = مراجعة

  const onFile = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!meta.image.types.includes(f.type)) return setErr((p) => ({ ...p, image: 'نوع الصورة غير مدعوم. المسموح: JPG أو PNG أو WebP' }));
    if (f.size > meta.image.maxBytes) return setErr((p) => ({ ...p, image: 'حجم الصورة أكبر من ٣ ميجابايت' }));
    setErr((p) => ({ ...p, image: undefined }));
    setFile(f); setPreview(URL.createObjectURL(f));
  };

  const suggest = async () => {
    setAi({ loading: true, error: '', mode: null, done: false });
    try {
      const r = await suggestSpecs(d.title, d.description);
      const next = {}, pend = {};
      for (const k of SPEC_FIELDS) { const s = r.suggestions[k]; if (s.value) next[k] = s.value; pend[k] = true; }
      setD((p) => ({ ...p, ...next }));
      setPending(pend);
      setAi({ loading: false, error: '', mode: r.mode, done: true });
    } catch (e) { setAi({ loading: false, error: e.message, mode: null, done: false }); }
  };

  const pendingList = SPEC_FIELDS.filter((k) => pending[k]);
  const submit = async (e) => {
    e.preventDefault();
    if (pendingList.length) return setErr({ form: `راجعي اقتراحات: ${pendingList.map((k) => SPEC_LABELS[k]).join('، ')} (عدّلي القيمة أو اضغطي «تأكيد»)` });
    const form = new FormData();
    for (const [k, v] of Object.entries(d)) form.append(k, String(v));
    if (file) form.append('image', file);
    setBusy(true); setErr({});
    try { await publishListing(form); notify('تم نشر العرض'); reset('profile'); } // العرض محفوظ في الخادم فيظهر في حسابي وفي البحث
    catch (ex) { setErr(ex.fields && Object.keys(ex.fields).length ? { ...ex.fields, form: ex.message } : { form: ex.message }); setBusy(false); }
  };

  const Review = ({ k }) => {
    if (!pending[k]) return null;
    return (
      <span className={d[k] ? 'review-tag' : 'review-tag needs'}>
        {d[k] ? 'اقتراح تلقائي، راجعيه' : 'يحتاج مراجعة: لم يتضح من الوصف'}
        {d[k] && <button type="button" onClick={() => setPending((p) => ({ ...p, [k]: false }))}>تأكيد</button>}
      </span>
    );
  };
  const Select = ({ k, list, placeholder = 'اختر' }) => (
    <select value={d[k]} onChange={on(k)}><option value="">{placeholder}</option>{list.map((o) => <option key={o}>{o}</option>)}</select>
  );

  return (
    <form className="stack" onSubmit={submit} noValidate>
      <label className={preview ? 'upload has' : 'upload'}>
        <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onFile} />
        {preview ? <img src={preview} alt="معاينة الصورة" /> : <><Icon name="image" size={34} /><strong>ارفع صورة للمادة</strong><span className="muted small">JPG أو PNG أو WebP، حتى ٣ ميجابايت</span></>}
      </label>
      {preview && <span className="muted small center">اضغط على الصورة لتغييرها</span>}
      {err.image && <span className="field-error">{err.image}</span>}

      <Field label="عنوان العرض" error={err.title}><input value={d.title} onChange={on('title')} placeholder="مثال: رقائق PET شفافة" maxLength={120} /></Field>
      <Field label="الوصف" error={err.description}><textarea rows={3} value={d.description} onChange={on('description')} placeholder="الحالة، مصدر المادة، شروط الاستلام" /></Field>

      <div className="ai-box">
        <button type="button" className="btn soft" onClick={suggest} disabled={ai.loading || (!d.title.trim() && !d.description.trim())}>
          <Icon name="sparkle" size={18} />{ai.loading ? 'جارٍ اقتراح المواصفات…' : 'اقتراح المواصفات'}
        </button>
        {aiMode === 'demo' && <span className="demo-chip">وضع تجريبي: تصنيف بالكلمات المفتاحية وليس بالذكاء الاصطناعي</span>}
        {ai.error && <span className="field-error" role="alert">{ai.error}</span>}
        <span className="muted small">{ai.done ? 'راجعي كل اقتراح قبل النشر. الحقل غير الواضح يُترك فارغًا لتعبئته.' : 'يقترح نوع المادة وشكلها ولونها ومعالجتها من العنوان والوصف، أو عبّئيها يدويًا.'}</span>
      </div>

      <div className="grid2">
        <Field label="نوع المادة" error={err.material_type}><Select k="material_type" list={meta.material_types} /><Review k="material_type" /></Field>
        <Field label="الشكل" error={err.shape}><Select k="shape" list={meta.shapes} /><Review k="shape" /></Field>
        <Field label="اللون" error={err.color}><Select k="color" list={meta.colors} /><Review k="color" /></Field>
        <Field label="المعالجة" error={err.treatment}><Select k="treatment" list={meta.treatments} /><Review k="treatment" /></Field>
        <Field label="الكمية (كجم)" error={err.available_qty_kg}><input inputMode="decimal" value={d.available_qty_kg} onChange={on('available_qty_kg')} placeholder="٥٠٠" /></Field>
        <Field label="السعر (ر.س / كجم)" error={err.price_per_kg}><input inputMode="decimal" value={d.price_per_kg} onChange={on('price_per_kg')} placeholder="١٫٤٠" /></Field>
        <Field label="الرطوبة % (اختياري)" error={err.moisture_pct}><input inputMode="decimal" value={d.moisture_pct} onChange={on('moisture_pct')} /></Field>
        <Field label="الشوائب % (اختياري)" error={err.impurities_pct}><input inputMode="decimal" value={d.impurities_pct} onChange={on('impurities_pct')} /></Field>
      </div>
      <Field label="موقع الاستلام" error={err.pickup_location}><Select k="pickup_location" list={meta.cities} placeholder="اختر المدينة" /></Field>

      <div className="card partial-box">
        <div className="row-between">
          <div><strong>السماح بالبيع الجزئي</strong><div className="muted small">يقدر المشتري يطلب جزءًا من الدفعة</div></div>
          <button type="button" role="switch" aria-checked={d.allow_partial} className={d.allow_partial ? 'switch on' : 'switch'} onClick={() => set('allow_partial', !d.allow_partial)}><span /></button>
        </div>
        {d.allow_partial && (
          <Field label="الحد الأدنى للطلب (كجم)" error={err.min_order_qty_kg}>
            <input inputMode="decimal" value={d.min_order_qty_kg} onChange={on('min_order_qty_kg')} placeholder="١٠٠" />
          </Field>
        )}
      </div>
      {err.form && <span className="field-error" role="alert">{err.form}</span>}
      <button className="btn primary" type="submit" disabled={busy}>{busy ? 'جارٍ النشر…' : 'نشر العرض'}</button>
    </form>
  );
}

