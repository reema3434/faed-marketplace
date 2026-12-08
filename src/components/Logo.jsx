// رمز «الدفعة المقتطعة»: ثلاث قطع كحلية وقطعة برتقالية منفصلة
export function Mark({ size = 44 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <rect x="5" y="17" width="17" height="13" rx="4" fill="#12355B" />
      <rect x="5" y="33" width="17" height="13" rx="4" fill="#12355B" />
      <rect x="26" y="33" width="17" height="13" rx="4" fill="#12355B" />
      <rect x="29" y="4" width="14" height="14" rx="4" fill="#FF7A1A" />
    </svg>
  );
}
export function AppIcon({ size = 96 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" rx="26" fill="#12355B" />
      <rect x="22" y="44" width="22" height="22" rx="6" fill="#fff" />
      <rect x="22" y="70" width="22" height="22" rx="6" fill="#fff" />
      <rect x="48" y="70" width="22" height="22" rx="6" fill="#fff" />
      <rect x="52" y="22" width="22" height="22" rx="6" fill="#FF7A1A" />
    </svg>
  );
}
export default function Logo({ size = 44 }) {
  return (
    <div className="logo" style={{ fontSize: size * 1.25 }}>
      <Mark size={size} />
      <span className="wordmark">فائض</span>
    </div>
  );
}
