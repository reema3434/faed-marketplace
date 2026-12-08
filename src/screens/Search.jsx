import { useEffect, useState } from 'react';
import { useApp } from '../store/AppContext';
import Header from '../components/Header';
import Icon from '../components/Icon';
import Async from '../components/Async';
import OfferCard from '../components/OfferCard';
import { useAsync } from '../utils/useAsync';
import { getMeta } from '../services/metaService';
import { searchListings } from '../services/listingsService';
import { fmtNum } from '../utils/format';
import { normalizeDigits } from '../utils/format';

const Select = ({ value, onChange, options, label }) => (
  <select aria-label={label} value={value} onChange={onChange}>
    <option value="">{label}</option>
    {options.map((o) => <option key={o}>{o}</option>)}
  </select>
);

export default function Search() {
  const { user, filters: f, setFilters, resetFilters, go } = useApp();
  const meta = useAsync(getMeta, []);
  const [applied, setApplied] = useState(f); // الفلاتر بعد تأخير بسيط لتخفيف الطلبات
  useEffect(() => { const t = setTimeout(() => setApplied(f), 300); return () => clearTimeout(t); }, [f]);
  const results = useAsync(() => searchListings(applied), [JSON.stringify(applied)]);
  const set = (k) => (e) => setFilters((p) => ({ ...p, [k]: e.target.value }));
  const need = parseFloat(normalizeDigits(f.qty)) || 0;
  const m = meta.data;

  return (
    <>
      <Header title="البحث" />
      <main className="screen">
        <div className="searchbar">
          <Icon name="search" size={20} />
          <input value={f.q} onChange={set('q')} placeholder="ابحث عن مادة، مثل: رقائق PET" />
        </div>
        <div className="filters">
          <div className="qty-filter">
            <input inputMode="decimal" aria-label="الكمية المطلوبة" value={f.qty} onChange={set('qty')} placeholder="الكمية المطلوبة" />
            <span>كجم</span>
          </div>
          <Select label="الموقع" value={f.pickup_location} onChange={set('pickup_location')} options={m?.cities || []} />
          <Select label="نوع المادة" value={f.material_type} onChange={set('material_type')} options={m?.material_types || []} />
          <Select label="الشكل" value={f.shape} onChange={set('shape')} options={m?.shapes || []} />
          <Select label="اللون" value={f.color} onChange={set('color')} options={m?.colors || []} />
          <button className="btn soft sm" onClick={resetFilters}>مسح الفلاتر</button>
        </div>
        <Async state={results}>
          {(list) => (
            <>
              <div className="result-count">
                <strong>{fmtNum(list.length)} {list.length === 1 ? 'عرض مطابق' : 'عروض مطابقة'}</strong>
                {need > 0 && <span className="muted small">تغطي {fmtNum(need)} كجم</span>}
              </div>
              {list.length === 0 ? (
                <div className="empty"><strong>لا توجد عروض مطابقة</strong><span>جرّب تعديل الكمية المطلوبة أو مسح بعض الفلاتر.</span></div>
              ) : (
                <div className="stack">
                  {list.map((l) => <OfferCard key={l.id} listing={l} own={l.organization_id === user.id} onClick={() => go('offerDetail', { listingId: l.id })} />)}
                </div>
              )}
            </>
          )}
        </Async>
      </main>
    </>
  );
}
