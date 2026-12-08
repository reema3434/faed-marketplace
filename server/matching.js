// قواعد المطابقة. تُستخدم نفسها في البحث وفي إنشاء الطلب (مصدر واحد للحقيقة).
export const EPS = 1e-9;

export function normalizeDigits(s) {
  return String(s ?? '')
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/[٫]/g, '.').replace(/[٬،,]/g, '');
}
export function toNumber(v) {
  const n = parseFloat(normalizeDigits(v));
  return Number.isFinite(n) ? n : NaN;
}
// تطبيع عربي خفيف: يحذف التشكيل والتطويل ويوحّد الألف والياء
export function normalizeArabic(s) {
  return String(s ?? '').toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي');
}

// المدى المسموح: بيع جزئي = [الحد الأدنى .. المتاح] شاملًا الحدين، وإلا الكمية المتاحة بالضبط
export function quantityRange(l) {
  const max = Number(l.available_qty_kg);
  return l.allow_partial ? { min: Number(l.min_order_qty_kg), max } : { min: max, max };
}
export function quantityAllowed(l, qty) {
  if (!Number.isFinite(qty) || qty <= 0) return false;
  const { min, max } = quantityRange(l);
  return qty >= min - EPS && qty <= max + EPS;
}
export function matchesText(l, orgName, q) {
  const tokens = normalizeArabic(normalizeDigits(q)).split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const hay = normalizeArabic([l.title, l.description, l.material_type, l.shape, l.color, l.treatment, orgName].join(' '));
  return tokens.every((t) => hay.includes(t));
}
