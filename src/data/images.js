// صور تجريبية (SVG) بنمط القطع المتناثرة من الهوية. استبدلها بصور حقيقية من الخادم لاحقًا.
const PALETTE = ['#12355B', '#3F6C9E', '#B9C9DE', '#12355B', '#3F6C9E', '#B9C9DE'];

function rng(seed) {
  let s = [...String(seed)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}

export function makeThumb(seed) {
  const r = rng(seed);
  let shapes = '';
  for (let i = 0; i < 9; i++) {
    const x = 20 + r() * 340, y = 15 + r() * 150, s = 14 + r() * 22, a = r() * 70 - 35;
    const c = PALETTE[Math.floor(r() * PALETTE.length)];
    shapes += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${s.toFixed(0)}" height="${s.toFixed(0)}" fill="${c}" transform="rotate(${a.toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})"/>`;
  }
  const ox = 250 + r() * 100, oy = 110 + r() * 50;
  shapes += `<rect x="${ox.toFixed(0)}" y="${oy.toFixed(0)}" width="22" height="22" rx="3" fill="#FF7A1A" transform="rotate(12 ${ox.toFixed(0)} ${oy.toFixed(0)})"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 190"><rect width="400" height="190" fill="#E3EAF3"/>${shapes}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
