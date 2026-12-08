import { useApp } from '../store/AppContext';
import Header from '../components/Header';
import Async from '../components/Async';
import { useAsync } from '../utils/useAsync';
import { listConversations } from '../services/chatService';

export default function Chats() {
  const { go } = useApp();
  const state = useAsync(listConversations, []);
  return (
    <>
      <Header title="المحادثات" />
      <main className="screen">
        <Async state={state}>
          {(list) => list.length === 0 ? (
            <div className="empty"><strong>لا توجد محادثات</strong><span>افتح أي عرض واضغط «مراسلة المنشأة» لبدء محادثة.</span></div>
          ) : (
            <div className="stack">
              {list.map((c) => (
                <button key={c.id} className="card chat-row" onClick={() => go('chatRoom', { conversationId: c.id })}>
                  <span className="avatar sm">{c.other_org_name.slice(0, 1)}</span>
                  <span className="grow">
                    <strong>{c.other_org_name}</strong>
                    <span className="muted small block">بخصوص: {c.listing_title}</span>
                    <span className="small block clamp1">{c.last_body || 'ابدأ المحادثة'}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </Async>
      </main>
    </>
  );
}
