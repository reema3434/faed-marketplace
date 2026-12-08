import { useRef, useState } from 'react';
import { useApp } from '../store/AppContext';
import Header from '../components/Header';
import Icon from '../components/Icon';
import Async from '../components/Async';
import { OfferMini } from '../components/OfferCard';
import { useAsync } from '../utils/useAsync';
import { getPublicOrganizationProfile, uploadLogo } from '../services/auth';

// يعرض «حسابي» (بدون orgId) أو ملف منشأة أخرى (مع orgId)
export default function Profile({ orgId }) {
  const { user, setUser, go, back, notify, logout } = useApp();
  const own = !orgId || orgId === user.id;
  const id = own ? user.id : orgId;
  const state = useAsync(() => getPublicOrganizationProfile(id), [id]);
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const pickAvatar = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try { setUser(await uploadLogo(file)); state.reload(true); }
    catch (ex) { notify(ex.message); }
    setBusy(false);
  };

  return (
    <>
      <Header title={own ? 'حسابي' : 'ملف المنشأة'} onBack={own ? undefined : back}>
        {own && <button className="btn ghost sm" onClick={logout}>تبديل الحساب</button>}
      </Header>
      <main className="screen">
        <Async state={state}>
          {(org) => {
            const list = own ? org.all_listings : org.active_listings;
            return (
              <>
                <section className="card profile-head">
                  <button className="avatar" disabled={!own || busy} onClick={() => fileRef.current?.click()} aria-label="تغيير الصورة"
                    style={org.logo_url ? { backgroundImage: `url("${org.logo_url}")` } : undefined}>
                    {!org.logo_url && org.name.slice(0, 1)}
                  </button>
                  <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pickAvatar} />
                  <h2>{org.name}</h2>
                  {own && <span className="muted small">{busy ? 'جارٍ رفع الصورة…' : 'اضغط على الصورة لتغييرها'}</span>}
                  <div className="contact">
                    <span><Icon name="pin" size={16} />{org.city} · {org.region}</span>
                    <span dir="ltr"><Icon name="phone" size={16} />{org.phone}</span>
                    <span dir="ltr"><Icon name="mail" size={16} />{org.email}</span>
                  </div>
                  {own && <span className="small muted">هذه البيانات تظهر في ملفك العام.</span>}
                </section>

                <h2 className="section-title">{own ? 'عروضي' : 'عروض المنشأة'} ({list.length.toLocaleString('ar-EG')})</h2>
                {list.length === 0 ? (
                  <div className="empty">
                    <strong>لا توجد عروض بعد</strong>
                    <span>{own ? 'اضغط على زر + لنشر أول فائض لمنشأتك.' : 'لا توجد عروض متاحة لهذه المنشأة حاليًا.'}</span>
                  </div>
                ) : (
                  <div className="mini-grid">
                    {list.map((l) => <OfferMini key={l.id} listing={l} onClick={() => go('offerDetail', { listingId: l.id })} />)}
                  </div>
                )}
              </>
            );
          }}
        </Async>
      </main>
      {own && <button className="fab" onClick={() => go('publish')} aria-label="نشر فائض"><Icon name="plus" size={28} /></button>}
    </>
  );
}
