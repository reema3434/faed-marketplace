// اقتراح المواصفات (العضوة الثانية). المفتاح والمزوّد على الخادم فقط (.env).
import { api } from './api';

export const getAiMode = () => api('/ai/status');
// يرجع { mode: 'demo'|'ai', suggestions: { material_type:{value,needs_review}, shape, color, treatment } }
export const suggestSpecs = (title, description) => api('/ai/suggest', { method: 'POST', body: { title, description } });
