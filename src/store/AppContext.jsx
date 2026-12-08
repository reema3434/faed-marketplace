import { createContext, useContext, useEffect, useState } from 'react';
import { getCurrentOrganization, registerOrganization, loginDemo, loginByEmail, logout as endSession } from '../services/auth';
import { getToken, clearToken, setUnauthorizedHandler } from '../services/api';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const DEFAULT_FILTERS = { q: 'رقائق PET', qty: '300', material_type: '', shape: '', color: '', pickup_location: '' };
const EMPTY_FILTERS = { q: '', qty: '', material_type: '', shape: '', color: '', pickup_location: '' };

// الحالة هنا للجلسة والتنقل والفلاتر فقط. البيانات (عروض، طلبات، محادثات) تُجلب من الخادم داخل الشاشات.
export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(!!getToken());
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [stack, setStack] = useState([{ name: 'welcome', params: {} }]);
  const [toast, setToast] = useState('');

  const screen = stack[stack.length - 1];
  const go = (name, params = {}) => setStack((s) => [...s, { name, params }]);
  const back = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  const reset = (name, params = {}) => setStack([{ name, params }]);
  const notify = (msg) => { setToast(msg); setTimeout(() => setToast(''), 2800); };

  const logout = () => { endSession(); setUser(null); setFilters(DEFAULT_FILTERS); reset('welcome'); };

  useEffect(() => {
    setUnauthorizedHandler(() => { clearToken(); setUser(null); reset('welcome'); notify('انتهت الجلسة، سجّل الدخول من جديد'); });
    if (!getToken()) return;
    getCurrentOrganization()
      .then((org) => { if (org) { setUser(org); reset('profile'); } })
      .catch(() => clearToken())
      .finally(() => setBooting(false));
  }, []);

  const enter = (org) => { setUser(org); reset('profile'); return org; };
  const value = {
    user, booting, filters, setFilters, resetFilters: () => setFilters(EMPTY_FILTERS),
    stack, screen, toast, go, back, reset, notify, logout,
    setUser,
    signUp: async (data) => enter(await registerOrganization(data)),
    demoLogin: async (orgId) => enter(await loginDemo(orgId)),
    emailLogin: async (email) => enter(await loginByEmail(email)),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
