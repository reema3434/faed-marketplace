import { useState } from 'react';
import { useApp } from '../store/AppContext';
import Header from '../components/Header';
import Icon from '../components/Icon';
import Async from '../components/Async';
import { PartialBadge, OfferMini, listingImage } from '../components/OfferCard';
import { useAsync } from '../utils/useAsync';
import { getListing, quantityRange, canBuy } from '../services/listingsService';
import { createOrder } from '../services/ordersService';
import { openConversation } from '../services/chatService';
import { fmtNum, fmtPrice, toNum } from '../utils/format';

export default function OfferDetail({ listingId }) {
  const { back } = useApp();
  const state = useAsync(() => getListing(listingId), [listingId]);
  return (
    <>
      <Header title="تفاصيل العرض" onBack={back} />
      <main className="screen"><Async state={state}>{(data) => <Body data={data} reload={state.reload} />}</Async></main>
    </>
  );
}

function Body({ data: { listing: l, organization: org, other_listings: others }, reload }) {
  const { user, filters, go, reset, notify } = useApp();
  const { min, max } = quantityRange(l);
  const wanted = toNum(filters.qty);
  const [qty, setQty] = useState(String(wanted >= min && wanted <= max ? wanted : min));
  const [busy, setBusy] = useState('');
  const n = toNum(qty);
  const available = l.status === 'available' && l.available_qty_kg > 0;
  const valid = available && canBuy(l, n);
  const own = l.organization_id === user.id;
  const step = (d) => setQty(String(Math.min(max, Math.max(min, (n || min) + d * 10))));
  const specs = [l.material_type, l.shape, l.color, l.treatment].filter(Boolean);

  const send = async () => {
    setBusy('order');
    try { await createOrder(l.id, n); notify('تم إرسال طلب الشراء'); reset('orders', { tab: 'out' }); }
    catch (e) { notify(e.message); setBusy(''); reload(true); } // الخادم هو المرجع: نحدّث العرض لو تغيّرت الكمية
  };
  const message = async () => {
    setBusy('chat');
    try { const c = await openConversation(l.id); go('chatRoom', { conversationId: c.id }); }
    catch (e) { notify(e.message); setBusy(''); }
  };

  return (
    <>
      <div className="detail-img" style={{ backgroundImage: `url("${listingImage(l)}")` }}>
        {l.allow_partial && available && <PartialBadge />}
        {!available && <span className="badge-sold">نفدت الكمية</span>}
      </div>
      <div className="card detail">
        <h2>{l.title}</h2>
        <div className="chips">
          {specs.map((s) => <span key={s} className="chip">{s}</span>)}
          <span className="chip"><Icon name="pin" size={13} />{l.pickup_location}</span>
          {l.moisture_pct != null && <span className="chip">رطوبة {fmtNum(l.moisture_pct)}٪</span>}
          {l.impurities_pct != null && <span className="chip">شوائب {fmtNum(l.impurities_pct)}٪</span>}
        </div>
        {l.description && <p>{l.description}</p>}
        <div className="row-between price-row">
          <strong>{fmtNum(l.available_qty_kg)} كجم متاحة</strong>
          <span className="muted">{fmtPrice(l.price_per_kg)} / كجم</span>
        </div>
        <div className={l.allow_partial ? 'terms partial' : 'terms'}>
          {l.allow_partial ? `بيع جزئي مسموح · الحد الأدنى ${fmtNum(min)} كجم` : 'تُباع الدفعة كاملة فقط'}
        </div>
      </div>

      <button className="card org-link" onClick={() => go('profile', { orgId: org.id })}>
        <span className="avatar sm" style={org.logo_url ? { backgroundImage: `url("${org.logo_url}")` } : undefined}>{!org.logo_url && org.name.slice(0, 1)}</span>
        <span className="grow"><strong>{org.name}</strong><span className="muted small block">{org.city} · فتح ملف المنشأة وعروضها</span></span>
        <Icon name="forward" size={18} />
      </button>

      {own ? (
        <div className="notice"><strong>هذا عرضك</strong><span>يظهر للمشترين في البحث وفي ملف منشأتك. تصلك الطلبات في «الطلبات ← الواردة».</span></div>
      ) : !available ? (
        <div className="notice"><strong>نفدت كمية هذا العرض</strong><span>لم يعد متاحًا للطلب. ابحث عن عروض مشابهة.</span></div>
      ) : (
        <section className="card order-box">
          <div className="row-between"><strong>الكمية المطلوبة</strong><span className="muted small">{fmtNum(n || 0)} من {fmtNum(l.available_qty_kg)} كجم</span></div>
          <div className="stepper">
            <button disabled={!l.allow_partial} onClick={() => step(-1)} aria-label="إنقاص"><Icon name="minus" /></button>
            <input inputMode="decimal" value={qty} readOnly={!l.allow_partial} onChange={(e) => setQty(e.target.value)} aria-label="الكمية" />
            <span>كجم</span>
            <button disabled={!l.allow_partial} onClick={() => step(1)} aria-label="زيادة"><Icon name="plus" /></button>
          </div>
          <div className="bar"><i style={{ width: `${Math.min(100, (n / l.available_qty_kg) * 100)}%` }} /></div>
          {!valid && <span className="field-error">{l.allow_partial ? `الكمية بين ${fmtNum(min)} و${fmtNum(max)} كجم` : `تُباع الدفعة كاملة (${fmtNum(max)} كجم)`}</span>}
          <div className="row-between total"><span>الإجمالي التقديري</span><strong>{valid ? fmtPrice(n * l.price_per_kg) : '—'}</strong></div>
          <span className="muted small">الإجمالي النهائي يحسبه الخادم عند إرسال الطلب.</span>
          <button className="btn primary" disabled={!valid || !!busy} onClick={send}>{busy === 'order' ? 'جارٍ الإرسال…' : 'إرسال طلب شراء'}<Icon name="forward" size={20} /></button>
          <button className="btn secondary" disabled={!!busy} onClick={message}>{busy === 'chat' ? 'جارٍ الفتح…' : 'مراسلة المنشأة'}</button>
        </section>
      )}

      {others.length > 0 && (
        <>
          <h2 className="section-title">عروض أخرى لـ {org.name}</h2>
          <div className="hscroll">{others.map((o) => <OfferMini key={o.id} listing={o} onClick={() => go('offerDetail', { listingId: o.id })} />)}</div>
        </>
      )}
    </>
  );
}
