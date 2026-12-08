import { useState } from 'react';
import { useApp } from '../store/AppContext';
import Header from '../components/Header';
import Field from '../components/Field';
import Async from '../components/Async';
import { useAsync } from '../utils/useAsync';
import { getMeta } from '../services/metaService';

export default function Signup() {
  const { back, signUp } = useApp();
  const meta = useAsync(getMeta, []);
  const [f, setF] = useState({ name: '', email: '', phone: '', city: '' });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr({});
    try { await signUp(f); }
    catch (ex) { setErr(ex.fields && Object.keys(ex.fields).length ? ex.fields : { form: ex.message }); setBusy(false); }
  };
  return (
    <>
      <Header title="إنشاء حساب منشأة" onBack={back} />
      <main className="screen">
        <Async state={meta}>
          {(m) => (
            <form className="stack" onSubmit={submit} noValidate>
              <Field label="اسم المنشأة" error={err.name}><input value={f.name} onChange={set('name')} placeholder="مثال: مصنع الخليج للتعبئة" /></Field>
              <Field label="البريد الإلكتروني" error={err.email}><input dir="ltr" className="ltr-input" type="email" value={f.email} onChange={set('email')} placeholder="name@company.com" /></Field>
              <Field label="رقم التواصل" error={err.phone}><input dir="ltr" className="ltr-input" inputMode="tel" value={f.phone} onChange={set('phone')} placeholder="05xxxxxxxx" /></Field>
              <Field label="المدينة" error={err.city}>
                <select value={f.city} onChange={set('city')}><option value="">اختر المدينة</option>{m.cities.map((c) => <option key={c}>{c}</option>)}</select>
              </Field>
              <div className="notice">
                <strong>بيانات التواصل تظهر في ملفك العام</strong>
                <span>يراها المشترون الذين يفتحون ملف منشأتك. يُفضّل استخدام بريد ورقم المنشأة بدل البيانات الشخصية.</span>
              </div>
              {err.form && <span className="field-error" role="alert">{err.form}</span>}
              <button className="btn primary" type="submit" disabled={busy}>{busy ? 'جارٍ الإنشاء…' : 'إنشاء الحساب'}</button>
            </form>
          )}
        </Async>
      </main>
    </>
  );
}
