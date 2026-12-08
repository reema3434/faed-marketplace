// اقتراح المواصفات. بدون AI_PROVIDER يعمل «وضع تجريبي» بقواعد كلمات. مع مزوّد يستدعي الـAPI من الخادم فقط.
import { HttpError } from '../errors.js';
import { MATERIAL_TYPES, SHAPES, COLORS, TREATMENTS } from '../vocab.js';
import { normalizeArabic } from '../matching.js';

const FIELDS = { material_type: MATERIAL_TYPES, shape: SHAPES, color: COLORS, treatment: TREATMENTS };
const KEYWORDS = {
  material_type: { 'PET': ['pet', 'بولي ايثيلين'], 'HDPE': ['hdpe'], 'كرتون': ['كرتون'], 'ورق': ['ورق'], 'ألمنيوم': ['المنيوم', 'المونيوم', 'المنيم'], 'خشب': ['خشب', 'باليت'] },
  shape: { 'رقائق': ['رقائق', 'رقاقه', 'قصاصات', 'flakes'], 'حبيبات': ['حبيبات', 'كريات', 'granules'], 'بالات': ['بالات', 'بالة', 'بالا'], 'ألواح': ['الواح', 'لوح'], 'قطع': ['قطع', 'خردة'] },
  color: { 'شفاف': ['شفاف', 'شفافة', 'clear'], 'أزرق': ['ازرق', 'زرقاء'], 'أبيض': ['ابيض', 'بيضاء'], 'أخضر': ['اخضر', 'خضراء'], 'مختلط': ['مختلط', 'الوان متعددة', 'الوان مختلفة'], 'طبيعي': ['طبيعي', 'طبيعية'] },
  treatment: { 'غير مغسول': [], 'مغسول': ['مغسول', 'مغسولة', 'غسيل'], 'مطحون': ['مطحون', 'مفروم', 'مطحونة'], 'مكبوس': ['مكبوس', 'مكبوسة'], 'خام': ['خام'] },
};
const ci = (t) => t.toLowerCase();

// وضع تجريبي: إذا ظهر أكثر من قيمة للحقل نفسه أو لم تظهر أي قيمة ← null + needs_review (لا تخمين)
function ruleBased(title, description) {
  let text = normalizeArabic(`${title} ${description}`);
  const out = {};
  const notWashed = /غير\s+مغسول/.test(text);
  if (notWashed) text = text.replace(/غير\s+مغسول\w*/g, ' ');
  for (const [field, map] of Object.entries(KEYWORDS)) {
    const hits = Object.entries(map).filter(([, words]) => words.some((w) => ci(text).includes(w))).map(([v]) => v);
    if (field === 'treatment' && notWashed) hits.push('غير مغسول');
    out[field] = hits.length === 1 ? { value: hits[0], needs_review: false } : { value: null, needs_review: true };
  }
  return out;
}

function normalizeAiOutput(raw) {
  const out = {};
  for (const [field, list] of Object.entries(FIELDS)) {
    const v = raw?.[field];
    out[field] = list.includes(v) ? { value: v, needs_review: false } : { value: null, needs_review: true };
  }
  return out;
}
const PROMPT = `صنّف مادة صناعية فائضة من العنوان والوصف. أرجع JSON فقط بدون أي نص آخر بهذه المفاتيح:
material_type من: ${MATERIAL_TYPES.join('، ')}
shape من: ${SHAPES.join('، ')}
color من: ${COLORS.join('، ')}
treatment من: ${TREATMENTS.join('، ')}
إذا لم تتضح المعلومة من النص ضع null ولا تخمّن. القيم حرفيًا كما في القوائم.`;

async function callProvider(title, description) {
  const provider = process.env.AI_PROVIDER.trim().toLowerCase();
  const key = process.env.AI_API_KEY, model = process.env.AI_MODEL;
  if (!key || !model) throw new HttpError(503, 'خدمة التصنيف غير مضبوطة (AI_API_KEY / AI_MODEL). عبّئي الحقول يدويًا.');
  const user = `العنوان: ${title}\nالوصف: ${description}`;
  let res, text;
  const opts = (headers, body) => ({ method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  if (provider === 'anthropic') {
    res = await fetch(`${process.env.AI_BASE_URL || 'https://api.anthropic.com'}/v1/messages`, opts({ 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      { model, max_tokens: 300, system: PROMPT, messages: [{ role: 'user', content: user }] }));
    const j = await res.json(); text = j?.content?.find((c) => c.type === 'text')?.text;
  } else if (provider === 'openai') { // أي مزوّد متوافق مع واجهة OpenAI عبر AI_BASE_URL
    res = await fetch(`${process.env.AI_BASE_URL || 'https://api.openai.com/v1'}/chat/completions`, opts({ authorization: `Bearer ${key}` },
      { model, temperature: 0, messages: [{ role: 'system', content: PROMPT }, { role: 'user', content: user }] }));
    const j = await res.json(); text = j?.choices?.[0]?.message?.content;
  } else throw new HttpError(503, `AI_PROVIDER غير معروف: ${provider}. القيم المدعومة: anthropic أو openai`);
  if (!res.ok || !text) throw new Error(`provider status ${res.status}`);
  const m = /\{[\s\S]*\}/.exec(text);
  return JSON.parse(m[0]);
}

export const aiMode = () => (process.env.AI_PROVIDER?.trim() ? 'ai' : 'demo');

export async function suggestSpecs({ title = '', description = '' }) {
  const t = String(title).slice(0, 300), d = String(description).slice(0, 2000);
  if (!t.trim() && !d.trim()) throw new HttpError(400, 'اكتبي العنوان أو الوصف أولًا ليقترح النظام المواصفات');
  if (aiMode() === 'demo') return { mode: 'demo', suggestions: ruleBased(t, d) };
  try {
    return { mode: 'ai', suggestions: normalizeAiOutput(await callProvider(t, d)) };
  } catch (e) {
    if (e instanceof HttpError) throw e;
    console.error('AI classify failed:', e.message);
    throw new HttpError(502, 'تعذّر اقتراح المواصفات الآن. يمكنك تعبئة الحقول يدويًا ونشر العرض.');
  }
}
