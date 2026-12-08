import { useEffect, useRef, useState } from 'react';
import { useApp } from '../store/AppContext';
import Header from '../components/Header';
import Icon from '../components/Icon';
import Async from '../components/Async';
import { listingImage } from '../components/OfferCard';
import { useAsync } from '../utils/useAsync';
import { getConversation, sendMessage } from '../services/chatService';
import { fmtPrice } from '../utils/format';

export default function ChatRoom({ conversationId }) {
  const { back } = useApp();
  const state = useAsync(() => getConversation(conversationId), [conversationId]);
  // استطلاع كل ٤ ثوانٍ ليرى الطرفان الرسائل الجديدة (بدون WebSocket في هذه النسخة)
  useEffect(() => { const t = setInterval(() => state.reload(true), 4000); return () => clearInterval(t); }, [state.reload]);
  const title = state.data?.conversation.other_org_name || 'محادثة';
  return (
    <>
      <Header title={title} onBack={back} />
      <Async state={state}>{(data) => <Room data={data} reload={state.reload} />}</Async>
    </>
  );
}

function Room({ data: { conversation: c, messages }, reload }) {
  const { user, go, notify } = useApp();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [messages.length]);

  const submit = async (e) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    try { await sendMessage(c.id, text.trim()); setText(''); reload(true); }
    catch (ex) { notify(ex.message); }
    setBusy(false);
  };
  return (
    <>
      {c.listing_id && (
        <button className="offer-strip" onClick={() => go('offerDetail', { listingId: c.listing_id })}>
          <span className="thumb" style={{ backgroundImage: `url("${listingImage({ id: c.listing_id, image_url: c.listing_image_url })}")` }} />
          <span className="grow"><strong>{c.listing_title}</strong><span className="muted small block">{fmtPrice(c.price_per_kg)} / كجم</span></span>
          <Icon name="forward" size={18} />
        </button>
      )}
      <main className="screen chat-screen">
        {messages.length === 0 && <div className="empty"><strong>ابدأ المحادثة</strong><span>اسأل عن الكمية أو موعد الاستلام.</span></div>}
        {/* النسبة (لي / للطرف الآخر) تُحسب من sender_org_id الذي أثبته الخادم */}
        {messages.map((m) => <div key={m.id} className={`bubble ${m.sender_org_id === user.id ? 'me' : 'them'}`}>{m.body}</div>)}
        <div ref={end} />
      </main>
      <form className="composer" onSubmit={submit}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="اكتب رسالتك" maxLength={2000} />
        <button className="send" type="submit" disabled={busy} aria-label="إرسال"><Icon name="send" size={20} /></button>
      </form>
    </>
  );
}
