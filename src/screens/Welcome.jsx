import { useState } from 'react';
import { useApp } from '../store/AppContext';
import Logo from '../components/Logo';
import Async from '../components/Async';
import { useAsync } from '../utils/useAsync';
import { listDemoOrganizations } from '../services/auth';

export default function Welcome() {
  const { go, demoLogin, emailLogin } = useApp();
  const [lang, setLang] = useState('ar');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const demos = useAsync(listDemoOrganizations, []);

  const run = (key, fn) => async () => {
    setBusy(key); setError('');
    try { await fn(); } catch (e) { setError(e.message); setBusy(''); }
  };
  return (
    <main className="screen welcome">
      <div className="welcome-hero">
        <Logo size={64} />
        <p className="tagline">سوق المنشآت لبيع وشراء المواد الفائضة</p>
        <p className="muted center">انشر فائضك بصورة وسعر، أو ابحث عن الكمية التي تحتاجها واطلب جزءًا من الدفعة.</p>
      </div>
      <div className="welcome-actions">
        <div className="field-label">اللغة</div>
        <div className="seg">
          <button className={lang === 'ar' ? 'on' : ''} onClick={() => setLang('ar')}>العربية</button>
          <button disabled title="قريبًا">English (قريبًا)</button>
        </div>
        <button className="btn primary" onClick={() => go('signup')}>إنشاء حساب منشأة</button>

        <div className="card demo-box">
          <strong>تجربة بحساب ديمو</strong>
          <span className="muted small">افتح الموقع في تبويبين بحسابين مختلفين لتجربة المشترية والبائعة.</span>
          <Async state={demos}>
            {(list) => list.map((o) => (
              <button key={o.id} className="btn soft" disabled={!!busy} onClick={run(o.id, () => demoLogin(o.id))}>
                {busy === o.id ? 'جارٍ الدخول…' : `${o.name} · ${o.city}`}
              </button>
            ))}
          </Async>
        </div>

        <div className="email-login">
          <input dir="ltr" className="ltr-input" type="email" placeholder="الدخول بالبريد (تجريبي)" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="البريد الإلكتروني" />
          <button className="btn secondary sm" disabled={!email || !!busy} onClick={run('email', () => emailLogin(email))}>دخول</button>
        </div>
        {error && <span className="field-error center" role="alert">{error}</span>}
      </div>
    </main>
  );
}
