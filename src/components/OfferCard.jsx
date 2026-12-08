import Icon from './Icon';
import { fmtNum, fmtPrice } from '../utils/format';
import { makeThumb } from '../data/images';

export const listingImage = (l) => l.image_url || makeThumb(l.id); // بدون صورة: رسم بديل
const STATUS_TEXT = { sold: 'نفدت الكمية', reserved: 'محجوز' };

export function PartialBadge() {
  return <span className="badge-partial">بيع جزئي مسموح</span>;
}
const Status = ({ l }) => (l.status !== 'available' || l.available_qty_kg <= 0) ? <span className="badge-sold">{STATUS_TEXT[l.status] || 'نفدت الكمية'}</span> : null;

// البطاقة الكاملة (نتائج البحث)
export default function OfferCard({ listing: l, own, onClick }) {
  return (
    <button className="offer-card" onClick={onClick}>
      <div className="offer-img" style={{ backgroundImage: `url("${listingImage(l)}")` }}>
        {l.allow_partial && <PartialBadge />}
        {own && <span className="badge-own">عرضك</span>}
      </div>
      <div className="offer-body">
        <h3>{l.title}</h3>
        {l.description && <p className="clamp2">{l.description}</p>}
        <div className="offer-org"><Icon name="pin" size={15} />{l.org_name} · {l.pickup_location}</div>
        <div className="offer-row">
          <strong>{fmtNum(l.available_qty_kg)} كجم متاحة</strong>
          <span className="muted">{fmtPrice(l.price_per_kg)} / كجم</span>
        </div>
        <div className={l.allow_partial ? 'terms partial' : 'terms'}>
          {l.allow_partial ? `بيع جزئي · الحد الأدنى ${fmtNum(l.min_order_qty_kg)} كجم` : 'تُباع الدفعة كاملة فقط'}
        </div>
      </div>
    </button>
  );
}

// بطاقة مصغّرة (شبكة العروض في الملف)
export function OfferMini({ listing: l, onClick }) {
  return (
    <button className="mini" onClick={onClick}>
      <div className="mini-img" style={{ backgroundImage: `url("${listingImage(l)}")` }}>
        {l.allow_partial && l.status === 'available' && <PartialBadge />}
        <Status l={l} />
      </div>
      <h4>{l.title}</h4>
      <span className="muted">{fmtNum(l.available_qty_kg)} كجم · {fmtPrice(l.price_per_kg)}</span>
    </button>
  );
}
