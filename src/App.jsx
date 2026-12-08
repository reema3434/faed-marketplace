import { useApp } from './store/AppContext';
import BottomNav from './components/BottomNav';
import { Loading } from './components/Async';
import Welcome from './screens/Welcome';
import Signup from './screens/Signup';
import Profile from './screens/Profile';
import Publish from './screens/Publish';
import Search from './screens/Search';
import OfferDetail from './screens/OfferDetail';
import Orders from './screens/Orders';
import Chats from './screens/Chats';
import ChatRoom from './screens/ChatRoom';

const SCREENS = {
  welcome: Welcome, signup: Signup, profile: Profile, publish: Publish, search: Search,
  offerDetail: OfferDetail, orders: Orders, chats: Chats, chatRoom: ChatRoom,
};
const NO_NAV = ['welcome', 'signup', 'publish'];

export default function App() {
  const { screen, stack, toast, booting, user } = useApp();
  if (booting) return <div className="app"><Loading text="جارٍ فتح حسابك…" /></div>;
  // لا نعرض شاشة داخلية بدون جلسة
  const name = !user && !['welcome', 'signup'].includes(screen.name) ? 'welcome' : screen.name;
  const Screen = SCREENS[name];
  return (
    <div className="app">
      <Screen key={`${stack.length}-${name}`} {...screen.params} />
      {!NO_NAV.includes(name) && <BottomNav />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
