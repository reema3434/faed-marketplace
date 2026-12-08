// القوائم المسموحة (نوع المادة، الشكل…) من الخادم حتى لا تتكرر في الواجهة
import { api } from './api';
let cache = null;
export const getMeta = () => (cache ??= api('/meta').catch((e) => { cache = null; throw e; }));
