const nf = new Intl.NumberFormat('ar-EG');
const pf = new Intl.NumberFormat('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmtNum = (n) => nf.format(n);
export const fmtPrice = (n) => `${pf.format(n)} ر.س`;
// يحوّل الأرقام العربية/الفارسية إلى لاتينية ليعمل الإدخال بالنوعين
export const normalizeDigits = (s) =>
  String(s ?? '')
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/٫/g, '.');
export const toNum = (s) => {
  const n = parseFloat(normalizeDigits(s));
  return Number.isFinite(n) ? n : 0;
};
