// حالات التحميل والخطأ الموحّدة
export function Loading({ text = 'جارٍ التحميل…' }) {
  return <div className="state" role="status"><span className="spinner" />{text}</div>;
}
export function ErrorBox({ error, onRetry }) {
  return (
    <div className="state error" role="alert">
      <strong>{error?.message || 'حدث خطأ'}</strong>
      {onRetry && <button className="btn soft sm" onClick={() => onRetry()}>إعادة المحاولة</button>}
    </div>
  );
}
export default function Async({ state, children }) {
  if (state.loading && !state.data) return <Loading />;
  if (state.error && !state.data) return <ErrorBox error={state.error} onRetry={state.reload} />;
  return children(state.data);
}
