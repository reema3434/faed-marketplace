// النشر والبحث والتفاصيل (العضوتان الثانية والثالثة)
import { api } from './api';

// عرض فقط في الواجهة. الخادم هو المرجع في قاعدة الكمية (server/matching.js).
export function quantityRange(l) {
  const max = Number(l.available_qty_kg);
  return l.allow_partial ? { min: Number(l.min_order_qty_kg), max } : { min: max, max };
}
export const canBuy = (l, qty) => { const { min, max } = quantityRange(l); return qty >= min && qty <= max; };

export function searchListings(f) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v !== '' && v != null) p.set(k, v);
  return api(`/listings?${p}`);
}
export const getListing = (id) => api(`/listings/${id}`);
// form: FormData بأسماء أعمدة مخطط الفريق + الملف في الحقل image
export const publishListing = (form) => api('/listings', { method: 'POST', form });
