// الحساب والجلسة (العضوة الأولى). نفس أسماء دوال auth.js الأصلي لكن عبر الخادم بدل localStorage.
import { api, setToken, clearToken, getToken } from './api';

async function startSession(path, body) {
  const { token, organization } = await api(path, { method: 'POST', body });
  setToken(token);
  return organization;
}
export const registerOrganization = (data) => startSession('/auth/register', data);
export const loginDemo = (orgId) => startSession('/auth/demo-login', { org_id: orgId });
export const loginByEmail = (email) => startSession('/auth/login-email', { email });
export const listDemoOrganizations = () => api('/auth/demo-orgs');
export const getCurrentOrganization = () => (getToken() ? api('/me') : Promise.resolve(null));
export const updateOrganization = (patch) => api('/organizations/me', { method: 'PATCH', body: patch });
export const uploadLogo = (file) => { const f = new FormData(); f.append('image', file); return api('/organizations/me/logo', { method: 'POST', form: f }); };
export const getPublicOrganizationProfile = (orgId) => api(`/organizations/${orgId}`);
export const logout = () => clearToken();
