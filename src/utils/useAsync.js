import { useCallback, useEffect, useRef, useState } from 'react';

// يشغّل دالة غير متزامنة ويعطي { loading, error, data, reload }.
// reload(true) = تحديث صامت (بدون شاشة تحميل) مناسب للاستطلاع الدوري.
export function useAsync(fn, deps) {
  const [state, setState] = useState({ loading: true, error: null, data: null });
  const [tick, setTick] = useState(0);
  const silent = useRef(false);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    let live = true;
    // تغيّر المدخلات أو إعادة المحاولة = نبدأ من جديد ولا نعرض بيانات تبويب/شاشة سابقة. التحديث الصامت يُبقي البيانات.
    if (!silent.current) setState({ loading: true, error: null, data: null });
    silent.current = false;
    fnRef.current()
      .then((data) => live && setState({ loading: false, error: null, data }))
      .catch((error) => live && setState((s) => ({ loading: false, error, data: silent.current ? s.data : null })));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  const reload = useCallback((quiet = false) => { silent.current = quiet; setTick((t) => t + 1); }, []);
  return { ...state, reload };
}
