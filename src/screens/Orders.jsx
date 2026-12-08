import { useState } from 'react';
import { useApp } from '../store/AppContext';
import Header from '../components/Header';
import Async from '../components/Async';
import { listingImage } from '../components/OfferCard';
import { useAsync } from '../utils/useAsync';
import { listOrders, decideOrder, STATUS_LABEL } from '../services/ordersService';
import { fmtNum, fmtPrice } from '../utils/format';

export default function Orders({ tab: initial }) {
  const { go, notify } = useApp();
  const [tab, setTab] = useState(initial || 'out');
  const [busy, setBusy] = useState('');
  const state = useAsync(() => listOrders(tab), [tab]);

  const decide = async (id, status) => {
    setBusy(id);
    try { await decideOrder(id, status); notify(status === 'accepted' ? 'تم قبول الطلب وخصم الكمية' : 'تم رفض الطلب'); }
    catch (e) { notify(e.message); }
    setBusy(''); state.reload(true);
  };

  return (
    <>
      <Header title="الطلبات" />
      <main className="screen">
        <div className="seg">
          <button className={tab === 'in' ? 'on' : ''} onClick={() => setTab('in')}>الواردة</button>
          <button className={tab === 'out' ? 'on' : ''} onClick={() => setTab('out')}>الصادرة</button>
        </div>
        <Async state={state}>
          {(list) => list.length === 0 ? (
            <div className="empty"><strong>لا توجد طلبات {tab === 'in' ? 'واردة' : 'صادرة'}</strong><span>{tab === 'out' ? 'ابحث عن عرض وأرسل طلب شراء.' : 'ستظهر هنا طلبات المشترين على عروضك.'}</span></div>
          ) : (
            <div className="stack">
              {list.map((o) => (
                <article key={o.id} className="card order">
                  <button className="order-main" onClick={() => go('offerDetail', { listingId: o.listing_id })}>
                    <span className="thumb" style={{ backgroundImage: `url("${listingImage({ id: o.listing_id, image_url: o.listing_image_url })}")` }} />
                    <span className="grow">
                      <strong>{o.listing_title}</strong>
                      <span className="muted small block">{tab === 'out' ? 'من' : 'إلى'} {tab === 'out' ? o.seller_name : o.buyer_name}</span>
                      <span className="small block">{fmtNum(o.requested_qty_kg)} كجم · {fmtPrice(o.subtotal_price)}</span>
                    </span>
                    <span className={`status ${o.status}`}>{STATUS_LABEL[o.status]}</span>
                  </button>
                  {tab === 'in' && o.status === 'pending' && (
                    <div className="actions">
                      <button className="btn primary sm" disabled={busy === o.id} onClick={() => decide(o.id, 'accepted')}>قبول</button>
                      <button className="btn secondary sm" disabled={busy === o.id} onClick={() => decide(o.id, 'rejected')}>رفض</button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </Async>
      </main>
    </>
  );
}
