// طبقة الاتصال الوحيدة بالخادم. كل الخدمات تمرّ من هنا.
const TOKEN_KEY = 'faed_token';
// sessionStorage: كل تبويب له جلسته (تبويبان = حسابان منفصلان للتجربة) وتبقى بعد التحديث
export const getToken = () => sessionStorage.getItem(TOKEN_KEY);
export const setToken = (t) => sessionStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => sessionStorage.removeItem(TOKEN_KEY);

export class ApiError extends Error {
  constructor(message, status = 0, details) { super(message); this.status = status; this.details = details; }
  get fields() { return this.details?.fields || {}; }
}

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: form || (body ? JSON.stringify(body) : undefined) });
  } catch {
    throw new ApiError('تعذّر الاتصال بالخادم. تأكد أنه يعمل (npm run dev) ثم أعد المحاولة.');
  }
  let data = null;
  try { data = await res.json(); } catch { /* رد بدون JSON */ }
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized();
    throw new ApiError(data?.error || `خطأ غير متوقع (${res.status})`, res.status, data?.details);
  }
  return data;
}
