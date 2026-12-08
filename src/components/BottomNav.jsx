import { useApp } from '../store/AppContext';
import Icon from './Icon';

const ITEMS = [
  { id: 'profile', label: 'حسابي', icon: 'user' },
  { id: 'search', label: 'البحث', icon: 'search' },
  { id: 'orders', label: 'الطلبات', icon: 'orders' },
  { id: 'chats', label: 'المحادثات', icon: 'chat' },
];
export default function BottomNav() {
  const { stack, reset } = useApp();
  const root = stack[0].name;
  return (
    <nav className="bottomnav" aria-label="التنقل الرئيسي">
      {ITEMS.map((it) => (
        <button key={it.id} className={root === it.id ? 'active' : ''} onClick={() => reset(it.id)}>
          <Icon name={it.icon} />
          <span>{it.label}</span>
        </button>
      ))}
    </nav>
  );
}
