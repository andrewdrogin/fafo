// What every moving piece shares: the look of the map, day and night, and a loop that runs only while it is seen.
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
const dark = matchMedia('(prefers-color-scheme: dark)'), root = document.documentElement;
export const night = () => (root.dataset.theme || (dark.matches ? 'night' : 'day')) === 'night';
const pieces = new Set();
export const redraw = () => pieces.forEach(p => p.wake());
dark.addEventListener('change', redraw); calm.addEventListener('change', redraw);

export const DAY = { land: '#f1eee6', water: '#a9d3e6', edge: '#cfc8b8', road: ['#ffd98a', '#ffffff', '#ffffff'], text: '#15171a', soft: '#55595e', ring: '#15171a', fill: '#ffffff66', way: '#d4007a', other: '#aaa392', card: '#1b1c20' };
export const NIGHT = { land: '#1b1e21', water: '#18364a', edge: '#0e1012', road: ['#9c8c60', '#8d959e', '#5d656d'], text: '#e9ecef', soft: '#b3b9bf', ring: '#ffffff', fill: '#ffffff1c', way: '#ff3d9f', other: '#69717a', card: '#0f1012' };
let mine = null; // a phone on the page may have its own night
export const inLook = (dark, f) => { mine = dark; f(); mine = null; };
export const look = () => (mine ?? night()) ? NIGHT : DAY;

/** The files keep steps between neighbours, x and y in turn. */
export const open = a => { let x = 0, y = 0; const r = []; for (let i = 0; i < a.length; i += 2) r.push([x += a[i], y += a[i + 1]]); return r; };
export const unpack = d => ({ towns: d.towns, water: d.water.map(rs => rs.map(open)), roads: d.roads.map(([kind, name, a]) => ({ kind, name: d.names[name], p: open(a) })) });

/** A line that can be asked for the place at a distance. */
export function track(p) {
  const at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const index = s => { let lo = 1, hi = p.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; at[m] < s ? lo = m + 1 : hi = m; } return lo; };
  const point = s => { s = Math.max(0, Math.min(at.at(-1), s)); const i = index(s), u = (s - at[i - 1]) / (at[i] - at[i - 1] || 1); return [p[i - 1][0] + u * (p[i][0] - p[i - 1][0]), p[i - 1][1] + u * (p[i][1] - p[i - 1][1])]; };
  return { p, at, length: at.at(-1), point, part: (a, b) => b <= a ? [] : [point(a), ...p.filter((_, i) => at[i] > a && at[i] < b), point(b)] };
}

const tidy = matchMedia('(max-width: 760px)');
/** canvas + draw(ctx, w, h, seconds) → true to go on. With motion switched off it is drawn once, at `still` seconds. */
export function stage(canvas, draw, { still = 0, share = 0 } = {}) {
  const ctx = canvas.getContext('2d'); let w = 0, h = 0, seen = false, frame = 0, t = 0, last = 0;
  const step = now => { frame = 0; if (!w) return; const dt = Math.max(0, Math.min(0.05, (now - last) / 1000 || 0.016)); last = now; t += dt;
    const d = canvas.width / w; ctx.setTransform(d, 0, 0, d, 0, 0); ctx.lineJoin = ctx.lineCap = 'round'; ctx.globalAlpha = 1;
    if (draw(ctx, w, h, calm.matches ? still : t, dt) && seen && !calm.matches) wake(); };
  const wake = () => { frame ||= requestAnimationFrame(step); };
  // a new size empties the canvas, so it is drawn again before anybody sees it
  new ResizeObserver(() => { w = canvas.clientWidth; h = canvas.clientHeight; const d = Math.min(tidy.matches ? 2.5 : 2, devicePixelRatio || 1); canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); cancelAnimationFrame(frame); step(performance.now()); }).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting && (share < 0.01 || e.intersectionRatio >= share || e.intersectionRect.height > innerHeight * 0.6); if (seen) { last = performance.now(); wake(); } }, { rootMargin: '-8% 0px', threshold: [0, share || 0.01, 0.8] }).observe(canvas);
  const me = { wake, restart() { t = 0; wake(); } }; pieces.add(me); return me;
}

export const path = (ctx, p, px) => { ctx.beginPath(); p.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](...px(q))); };
export function way(ctx, p, px, color, wide = 6, halo = look().land) { if (p.length < 2) return; path(ctx, p, px); if (halo) { ctx.strokeStyle = halo; ctx.lineWidth = wide + 5; ctx.stroke(); } ctx.strokeStyle = color; ctx.lineWidth = wide; ctx.stroke(); }
export function paint(ctx, data, px, k, { names = true, thin = 1 } = {}) {
  const c = look(), f = Math.min(1.5, Math.max(0.5, k / 0.075)) * thin;
  ctx.fillStyle = c.water; ctx.beginPath();
  for (const rs of data.water) for (const r of rs) { r.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](...px(q))); ctx.closePath(); }
  ctx.fill('evenodd');
  for (const [colour, more] of [[null, 2], [c.road, 0]]) for (const kind of [2, 1, 0]) {
    ctx.strokeStyle = colour ? colour[kind] : c.edge; ctx.lineWidth = [9, 6, 3.4][kind] * f + more; ctx.beginPath();
    for (const r of data.roads) if (r.kind === kind) r.p.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](...px(q)));
    ctx.stroke();
  }
  if (names) for (const [t, x, y, big] of data.towns) label(ctx, t, ...px([x, y]), big ? 18 : 14);
}
export function label(ctx, text, x, y, size = 16, align = 'center') { const c = look(); ctx.font = `700 ${size}px "Fira Sans",sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineWidth = 4; ctx.strokeStyle = c.land; ctx.fillStyle = c.text; ctx.strokeText(text, x, y); ctx.fillText(text, x, y); }
export function dot(ctx, x, y, r, color) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke(); }
export function rider(ctx, x, y, angle, size = 1) { ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(size, size); ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(16, 17); ctx.lineTo(0, 8); ctx.lineTo(-16, 17); ctx.closePath(); ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.fillStyle = '#15171a'; ctx.fill(); ctx.restore(); }
/** Everything of these lines fits into the picture. */
export function fit(lines, w, h, pad) {
  const all = lines.flat(), [xs, ys] = [all.map(p => p[0]), all.map(p => p[1])], [a, b, c, d] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const [l, t, r, u] = Array.isArray(pad) ? pad : [pad, pad, pad, pad], k = Math.min((w - l - r) / (b - a), (h - t - u) / (d - c));
  return { k, px: ([x, y]) => [l + (w - l - r) / 2 + (x - (a + b) / 2) * k, t + (h - t - u) / 2 + (y - (c + d) / 2) * k] };
}
export const ease = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
export const span = (t, from, to) => ease((t - from) / (to - from));
export const time = m => { m = Math.round(m); return `${Math.floor(m / 60) ? Math.floor(m / 60) + ' год ' : ''}${m % 60 || m < 60 ? m % 60 + ' хв' : ''}`.trim(); };
