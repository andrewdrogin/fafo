// The page itself: the road along it, the short stories on real maps, the phone, the drum and the small screen.
import kaniv from './data/kaniv.js';
import ways from './data/ways.js';
import hud from './data/hud.js';
import { circle } from './circle.js';
import { DAY, calm, dot, ease, fit, inLook, label, look, night, open, paint, path, redraw, rider, span, stage, time, track, unpack, way } from './map.js';
const $ = q => document.querySelector(q), all = q => [...document.querySelectorAll(q)], root = document.documentElement;
const say = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const angle = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2;

const name = document.title.split(':')[0]; all('[data-name]').forEach(e => { e.textContent = name; });

// ---- Day and night of the whole page
const theme = $('#theme'), dress = () => { theme.textContent = night() ? 'День' : 'Ніч'; theme.setAttribute('aria-pressed', night()); };
theme.onclick = () => { root.dataset.theme = night() ? 'day' : 'night'; dress(); redraw(); };
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', dress); dress();

// ---- The road VDNG → Kaniv under the whole page, cut into pieces so that a phone repaints only one of them
{
  const [fast, very] = ways.kaniv, F = open(fast.line), V = open(very.line), box = $('#road'), NS = 'http://www.w3.org/2000/svg';
  const [ex, ey] = V.at(-1), l = Math.hypot(ex, ey), turn = p => p.map(([x, y]) => [(x * ey - y * ex) / l, (x * ex + y * ey) / l]); // the way south-east stands upright
  const RF = turn(F), RV = turn(V), xs = [...RF, ...RV].map(p => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...RV.map(p => p[1])), y1 = Math.max(...RV.map(p => p[1]));
  const metres = track(V); let line, top, pieces = [], me, at = 0, goal = 0, frame = 0, size = '';
  const element = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
  function lay() {
    const W = root.clientWidth, H = $('main').offsetHeight, end = $('.flag').getBoundingClientRect().top + scrollY - 30, key = W + '/' + H; if (key === size) return; size = key;
    const start = Math.min(innerHeight * 0.13, 120), px = ([x, y]) => [W * 0.05 + (x - x0) / (x1 - x0) * W * 0.9, start + (y - y0) / (y1 - y0) * (end - start)];
    box.style.height = H + 'px'; box.replaceChildren(); pieces = [];
    const wide = W < 860 ? 6 : 9, draw = (p, style) => { // one small picture for one piece of a road
      const a = Math.min(...p.map(q => q[0])) - 14, b = Math.min(...p.map(q => q[1])) - 14, w = Math.max(...p.map(q => q[0])) - a + 14, h = Math.max(...p.map(q => q[1])) - b + 14;
      const svg = element('svg', { width: w, height: h, viewBox: `${a} ${b} ${w} ${h}` }), d = element('path', { d: 'M' + p.map(q => q.map(v => v.toFixed(1)).join(' ')).join('L'), 'stroke-width': wide }); d.style.stroke = style; svg.style.left = a + 'px'; svg.style.top = b + 'px'; svg.append(d); box.append(svg); return d;
    };
    const f = RF.map(px), v = RV.map(px); line = track(v); top = []; v.reduceRight((m, q, i) => top[i] = Math.min(m, q[1]), 1e9); // where the road turns back up, the arrow goes with it
    const cut = (p, n) => { for (let i = 0; i < p.length - 1; i += n) yieldTo(p.slice(i, i + n + 1), i); }; let yieldTo;
    yieldTo = p => draw(p, 'var(--other)'); cut(f, 60); cut(v, 60);
    yieldTo = (p, i) => { const a = line.at[i], len = line.at[Math.min(i + 24, v.length - 1)] - a, d = draw(p, 'var(--road)'); d.style.strokeDasharray = `${len} ${len + 30}`; d.style.strokeDashoffset = len; d.style.visibility = 'hidden'; pieces.push({ d, a, len, is: 0 }); }; cut(v, 24);
    me = element('svg', { width: 60, height: 60, viewBox: '-30 -30 60 60' }); me.append(element('path', { d: 'M0-22 16 17 0 8-16 17Z', style: 'fill:var(--ink);stroke:var(--land);stroke-width:5' })); box.append(me); at = Math.min(at, line.length); go(true);
  }
  function find() { // the last place of the road that is not below the reading line
    const y = scrollY + innerHeight * (0.24 + 0.36 * Math.min(1, scrollY / innerHeight)); let lo = 0, hi = top.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; top[m] < y ? lo = m + 1 : hi = m; }
    const a = top[Math.max(0, lo - 1)], b = top[lo], u = b > a ? Math.max(0, Math.min(1, (y - a) / (b - a))) : 0;
    goal = lo ? line.at[lo - 1] + u * (line.at[lo] - line.at[lo - 1]) : 0;
    if (scrollY + innerHeight > root.scrollHeight - 4) goal = line.length;
  }
  function put() {
    frame = 0; at += (goal - at) * (calm.matches ? 1 : 0.14); if (Math.abs(goal - at) < 0.6) at = goal;
    for (const p of pieces) { const n = Math.max(0, Math.min(p.len, at - p.a)); if (n === p.is) continue; p.is = n; p.d.style.visibility = n ? '' : 'hidden'; p.d.style.strokeDashoffset = p.len - n; }
    const [x, y] = line.point(at), to = at < line.length - 6 ? line.point(at + 12) : [x, y + 1];
    me.style.transform = `translate(${x - 30}px,${y - 30}px) rotate(${angle([x, y], to)}rad)`;
    let i = line.at.findIndex(s => s >= at); if (i < 0) i = line.at.length - 1; const done = i && metres.at[i - 1] + (metres.at[i] - metres.at[i - 1]) * (at - line.at[i - 1]) / (line.at[i] - line.at[i - 1] || 1), km = Math.round(done / metres.length * very.km), total = Math.round(very.km);
    say($('#k1'), String(km)); say($('#k2'), String(total - km));
    if (at !== goal) frame = requestAnimationFrame(put);
  }
  const go = () => { if (!line) return; find(); frame ||= requestAnimationFrame(put); };
  addEventListener('scroll', go, { passive: true }); addEventListener('resize', () => { size = ''; lay(); }); new ResizeObserver(lay).observe($('main')); lay();
}

// ---- 1. The circle
{
  const p = $('#p-circle'), [b, s, act] = [p.querySelector('.bot b'), p.querySelector('.bot small'), p.querySelector('.act')]; let far = false, there = false;
  const c = circle(p.querySelector('canvas'), { onPlace(o) {
    ({ far } = o); there = o.name !== null; p.classList.toggle('none', !there); p.classList.toggle('away', far && there);
    say(b, there ? o.name || 'Дорога без назви' : far ? 'Тут немає міста' : 'Тут немає дороги'); say(s, there ? `≈ ${o.km} км навпростець` : 'посунь карту'); say(act, far && there ? 'До міста' : 'Сюди'); act.disabled = !there;
  } });
  const view = p.querySelector('canvas'); view.addEventListener('click', () => p.classList.add('awake')); // a thumb that only scrolls the page is not caught by the map
  new IntersectionObserver(([e]) => { if (!e.isIntersecting) p.classList.remove('awake'); }).observe(view);
  act.onclick = () => { if (far) c.toTown(); else { say(s, 'маршрут будує вже сам застосунок'); } };
  p.querySelectorAll('[data-z]').forEach(z => { z.onclick = () => c.zoom(+z.dataset.z); }); $('#far').onclick = c.far; $('#near').onclick = c.near;
}

// ---- Stories: each goes once when it is seen, «Ще раз» starts it anew
const stories = {}; let far = null, waiting = null;
const farMap = () => { waiting ||= import('./data/wide.js').then(m => { far = unpack(m.default); redraw(); }); return far; };
const land = (ctx, w, h) => { ctx.fillStyle = look().land; ctx.fillRect(0, 0, w, h); };
const story = (id, length, draw, still = length) => { stories[id] = stage($('#c-' + id), (ctx, w, h, t) => { land(ctx, w, h); draw(ctx, w, h, Math.min(t, length)); return t < length; }, { still, share: 0.5 }); };
all('[data-again]').forEach(b => { b.onclick = () => stories[b.dataset.again].restart(); });
const flag = (ctx, x, y) => { ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fillStyle = look().text; ctx.fill(); ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fillStyle = look().land; ctx.fill(); };

// ---- 2. Fast or curvy: the fast way is chosen, a tap on a time or on a line chooses another
{
  const lines = ways.fastiv.map(f => open(f.line)), canvas = $('#c-levels'), box = $('#p-ways .times'), [sum, far] = all('#p-ways .card b, #p-ways .card small'); let on = 0, place = null;
  const beside = (p, q) => Math.min(...q.map(o => Math.hypot(o[0] - p[0], o[1] - p[1])));
  const apart = lines.map((l, i) => l.map(p => [p, Math.min(...lines.map((o, j) => i === j ? 1e9 : beside(p, o)))]).sort((a, b) => b[1] - a[1]).map(q => q[0])); // the places of each way, those farthest from the others first
  const times = (px, w, h, full) => { // each time lies on its own way, on no other time and on no town
    buttons.forEach((e, i) => {
      const a = e.offsetWidth / 2 + 4, b = e.offsetHeight / 2 + 4, clear = ([x, y]) => x > a && x < w - a && y > b && y < h - 90 - b && full.every(f => Math.abs(f[0] - x) > f[2] + a || Math.abs(f[1] - y) > f[3] + b), at = apart[i].map(px), [x, y] = at.find(clear) || at[0];
      full.push([x, y, a - 4, b - 4]); e.style.left = x + 'px'; e.style.top = y + 'px';
    });
  };
  const buttons = ways.fastiv.map((f, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = time(f.min); b.onclick = () => choose(i); box.append(b); return b; });
  const map = stage(canvas, (ctx, w, h, t) => {
    land(ctx, w, h); const { px } = fit(lines, w, h, [34, 50, 34, 128]); place = px;
    lines.forEach((p, i) => { if (i !== on) way(ctx, p, px, look().other, 5); }); const u = span(t, 0, 1.2), T = track(lines[on]); way(ctx, T.part(0, T.length * u), px, look().way, 7);
    const [a, b] = [px(lines[0][0]), px(lines[0].at(-1))]; flag(ctx, ...a); flag(ctx, ...b); label(ctx, 'Київ', a[0], a[1] - 26, 20); label(ctx, 'Фастів', b[0], b[1] + 28, 20);
    times(px, w, h, [[a[0], a[1] - 12, 26, 26], [b[0], b[1] + 14, 34, 26]]);
    return u < 1;
  }, { still: 2, share: 0.4 });
  const choose = i => { on = i; const f = ways.fastiv[i]; say(sum, time(f.min)); say(far, Math.round(f.km) + ' км'); buttons.forEach((x, j) => x.setAttribute('aria-pressed', i === j)); map.restart(); };
  canvas.onclick = e => { if (!place) return; const r = canvas.getBoundingClientRect(), p = [e.clientX - r.left, e.clientY - r.top], d = lines.map(l => beside(p, l.map(place))), best = Math.min(...d); if (best < 32 && d[on] > best + 1) choose(d.indexOf(best)); };
  choose(0);
}

// ---- 3. No network, and the way is there: the last kilometres to Kaniv
{
  const p = track(open(kaniv.ride)), T = track(p.part(9700, p.length)), text = $('#t-offline'), map = unpack(kaniv);
  story('offline', 12, (ctx, w, h, t) => {
    const c = look(), { k, px } = fit([T.p], w, h, [44, 84, 44, 112]), s = T.length * span(t, 6.2, 11.6), at = T.point(s), end = px(T.p.at(-1)), left = Math.round((T.length - s) / 1000), bars = 4 - Math.min(4, Math.max(0, Math.floor((t - 0.6) / 0.6)));
    paint(ctx, map, px, k, { names: false }); way(ctx, T.part(0, T.length * span(t, 4, 6)), px, c.way, 7);
    flag(ctx, ...end); label(ctx, 'Канів', end[0], end[1] + 28, 20); rider(ctx, ...px(at), angle(at, T.point(s + 60)), 1);
    ctx.fillStyle = c.card; ctx.beginPath(); ctx.roundRect(12, 12, bars ? 60 : 184, 44, 18); ctx.fill();
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i < bars ? '#fff' : '#5a5e65'; ctx.beginPath(); ctx.roundRect(28 + i * 8, 38 - i * 4, 5, 6 + i * 4, 1.5); ctx.fill(); }
    if (!bars) { ctx.font = '700 16px "Fira Sans",sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText('немає мережі', 72, 35); }
    say(text, t < 0.6 ? 'Дороги вже в телефоні' : bars ? 'Мережа тікає' : t < 4 ? 'Втекла. Ну й нехай' : t < 6.2 ? 'Маршрут рахує сам телефон' : left ? `Їдемо, до Канева ${left} км` : 'Приїхали. Мережі так і не було');
  });
}

// ---- 4. Points: added under the circle, sorted by themselves, taken away by the cross
{
  const lines = ways.points.map(w => track(open(w.line))), km = i => Math.round(ways.points[i].km) + ' км', text = $('#t-points'), [early, late] = ways.points[2].points;
  const mark = (ctx, [x, y], lit) => { for (const [r, c] of lit ? [[19, '#15171a'], [16, '#fff'], [12, '#15171a'], [5, '#fff']] : [[13, '#fff'], [10.5, '#15171a'], [3.5, '#fff']]) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = c; ctx.fill(); } };
  const tap = (ctx, [x, y], u) => { if (u <= 0 || u >= 1) return; ctx.globalAlpha = 1 - u; ctx.beginPath(); ctx.arc(x, y, 12 + 30 * u, 0, 7); ctx.lineWidth = 5; ctx.strokeStyle = look().way; ctx.stroke(); ctx.globalAlpha = 1; };
  story('points', 15, (ctx, w, h, t) => {
    const all = fit([lines[2].p], w, h, [44, 50, 44, 118]), c = look(), R = 46, mx = w / 2, my = (h - 70) / 2, home = [(mx - all.px([0, 0])[0]) / all.k, (my - all.px([0, 0])[1]) / all.k]; // what lies in the middle when all of it is seen
    const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u), near = span(t, 1.2, 2.4) - span(t, 8.6, 9.8), k = all.k * (1 + 0.9 * near);
    const eye = t < 4.8 ? mix(home, late, span(t, 1.2, 2.8)) : t < 8.6 ? mix(late, early, span(t, 4.8, 6.4)) : mix(early, home, span(t, 8.6, 9.8)), px = ([x, y]) => [mx + (x - eye[0]) * k, my + (y - eye[1]) * k];
    if (farMap()) paint(ctx, far, px, k, { names: false, thin: 0.55 });
    const turns = [[3.6, 4.5], [7.2, 8.1], [12.4, 13.3]].map(([a, b]) => span(t, a, b)), now = turns.filter(u => u > 0).length, u = now ? turns[now - 1] : 1; // the old way goes, the new one comes: only a piece of them differs
    if (u < 1) { ctx.globalAlpha = 1 - u; way(ctx, lines[now - 1].p, px, c.way, 7); ctx.globalAlpha = u; } way(ctx, lines[now].p, px, c.way, 7); ctx.globalAlpha = 1;
    const s = px(lines[0].p[0]), e = px(lines[0].p.at(-1)); flag(ctx, ...s); flag(ctx, ...e); label(ctx, 'Київ', s[0], s[1] - 26, 20); label(ctx, 'Богуслав', e[0], e[1] + 28, 20);
    if (t > 3.3 && t < 12.3) mark(ctx, px(late), t > 10.5); if (t > 6.9) mark(ctx, px(early));
    const seen = span(t, 1, 1.5) - span(t, 8.5, 8.9); // the circle and its button
    if (seen > 0) {
      const ready = (t > 2.5 && t < 3.3) || (t > 6.1 && t < 6.9), goal = t < 4.8 ? late : early; ctx.globalAlpha = seen; ctx.beginPath(); ctx.arc(mx, my, R, 0, 7); ctx.fillStyle = c.fill; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = night() ? '#0e1012' : '#fff'; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = c.ring; ctx.stroke();
      if (ready) dot(ctx, ...px(goal), 8, '#15171a');
      ctx.fillStyle = ready ? '#fff' : '#2e3035'; ctx.beginPath(); ctx.roundRect(mx - 62, my + R + 16, 124, 44, 15); ctx.fill(); ctx.font = '700 17px "Fira Sans",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = ready ? '#15171a' : '#b9bdc3'; ctx.fillText('Додати', mx, my + R + 39);
      ctx.globalAlpha = 1; tap(ctx, [mx, my + R + 38], (t - 3.1) / 0.6); tap(ctx, [mx, my + R + 38], (t - 6.7) / 0.6);
    }
    const at = px(late), cross = [at[0] - 62, at[1]]; tap(ctx, at, (t - 10.3) / 0.6);
    if (t > 10.5 && t < 12.3) { ctx.beginPath(); ctx.arc(...cross, 23, 0, 7); ctx.fillStyle = '#d3222a'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.lineWidth = 4; ctx.beginPath(); for (const d of [-1, 1]) { ctx.moveTo(cross[0] - 8, cross[1] - 8 * d); ctx.lineTo(cross[0] + 8, cross[1] + 8 * d); } ctx.stroke(); }
    tap(ctx, cross, (t - 12.1) / 0.6);
    say(text, t < 1.2 ? `До Богуслава ${km(0)}` : t < 3.2 ? 'Наводимо кружечок' : t < 4.8 ? `Додали. Тепер ${km(1)}` : t < 6.8 ? 'І ще одну, ближче' : t < 8.6 ? `Сама стала першою: ${km(2)}` : t < 10.3 ? `Обидві на місці: ${km(2)}` : t < 12.3 ? 'Передумали? Дотик і хрестик' : `Прибрали. Знову ${km(3)}`);
  }, 10);
}

// ---- The map behind the real cards of the app: turned with the rider, as there
const near = unpack(kaniv), ride = track(open(kaniv.ride));
function behind(ctx, w, h, s, { k = h / 1500, at = 0.7, across = 0.5, dark = null } = {}) {
  inLook(dark, () => {
    land(ctx, w, h); const p = ride.point(s), a = angle(p, ride.point(s + 60)), cos = Math.cos(-a), sin = Math.sin(-a), px = ([x, y]) => { const dx = (x - p[0]) * k, dy = (y - p[1]) * k; return [w * across + dx * cos - dy * sin, h * at + dx * sin + dy * cos]; };
    paint(ctx, near, px, 0.09, { names: false }); way(ctx, ride.part(s, Math.min(ride.length, s + 4000)), px, look().way, 9); rider(ctx, w * across, h * at, 0, 1);
  });
}

// ---- 5. Day, night, upright, lying
{
  const phone = $('#p-ride'), img = phone.querySelector('img'), buttons = all('[data-ride]'); let mode = null, auto = true, since = 0;
  const pictures = { day: 'img/ride.webp', night: 'img/ride-night.webp', lying: 'img/ride-lying.webp' };
  const set = m => { if (m === mode) return; mode = m; img.src = pictures[m]; img.width = m === 'lying' ? 1560 : 720; img.height = m === 'lying' ? 720 : 1560; phone.classList.toggle('lying', m === 'lying'); buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.ride === m)); map.wake(); };
  const map = stage(phone.querySelector('canvas'), (ctx, w, h, t, dt) => { // changes by itself twice round at most, then stands
    const lying = w > h; behind(ctx, w, h, 10600, { dark: mode === 'night', k: lying ? h / 700 : h / 1500, at: lying ? 0.8 : 0.7, across: lying ? 0.68 : 0.5 });
    since += dt; if (auto && !calm.matches && since > 3.2) { since = 0; if (t > 21) auto = false; else set({ day: 'night', night: 'lying', lying: 'day' }[mode]); }
    return auto;
  }, { share: 0.5 });
  set('day'); buttons.forEach(b => { b.onclick = () => { auto = false; set(b.dataset.ride); }; });
  addEventListener('load', () => { for (const m in pictures) new Image().src = pictures[m]; }, { once: true });
}

// ---- 6. Petrol ahead and behind
{
  stage($('#p-petrol canvas'), (ctx, w, h) => behind(ctx, w, h, 13500));
  const card = $('#p-petrol .station');
  story('petrol', 6, (ctx, w, h, t) => {
    const c = look(), y = h * 0.56, X = km => 26 + (km + 14) / 80 * (w - 52), grow = 62 * span(t, 0.8, 4), found = grow > 10;
    way(ctx, [[X(-14), y], [X(64), y]], q => q, c.other, 6); way(ctx, [[X(-Math.min(10, grow)), y], [X(found && t > 4.6 ? 0 : Math.min(60, grow)), y]], q => q, found ? '#ffc21a' : c.way, 9);
    for (const [km, hit] of [[-10, found], [60, grow > 60]]) { dot(ctx, X(km), y, 11, hit ? km < 0 ? '#ffc21a' : '#e8590c' : c.soft); label(ctx, hit ? Math.abs(km) + ' км' : '?', X(km), y - 30, 18); }
    rider(ctx, X(0), y, t > 4.6 ? Math.PI / 2 - Math.PI * span(t, 4.6, 5.3) : Math.PI / 2, 0.8); label(ctx, 'позаду', X(-10), y + 32, 15); label(ctx, 'попереду', X(60) - 14, y + 32, 15);
    const out = span(t, 4.6, 5.2); card.style.visibility = out ? 'visible' : 'hidden'; card.style.transform = `translateY(${-13.33 * (1 - out)}%)`; // slides out from under the sign, never see-through
  });
}

// ---- 7. Coffee is not recorded
{
  const text = $('#t-cafe'), stop = ride.length - 2600, p = ride.point(stop), q = ride.point(stop + 30), l = Math.hypot(q[0] - p[0], q[1] - p[1]), side = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l], shop = [p[0] + side[0] * 95, p[1] + side[1] * 95];
  const walk = track([p, [p[0] + side[0] * 40 + 22, p[1] + side[1] * 40 - 12], shop, [shop[0] + 55, shop[1] + 18], [shop[0] + 48, shop[1] - 40], [shop[0] - 30, shop[1] - 34], shop, [p[0] + side[0] * 45 - 20, p[1] + side[1] * 45 + 14], p]);
  story('cafe', 11, (ctx, w, h, t) => {
    const c = look(), k = w / 620, px = ([x, y]) => [w / 2 + (x - p[0]) * k, h * 0.42 + (y - p[1]) * k], s = stop - 420 * (1 - span(t, 0, 2.6)) + 420 * span(t, 8.2, 10.8), at = ride.point(s);
    paint(ctx, near, px, 0.13, { names: false }); way(ctx, ride.part(stop - 1500, s), px, c.way, 8);
    const [sx, sy] = px(shop); dot(ctx, sx, sy, 13, '#8a4b1f'); label(ctx, 'Кава', sx, sy + 28, 18);
    if (t > 3 && t < 8.2) { const [x, y] = px(walk.point(walk.length * span(t, 3, 8))); dot(ctx, x, y, 7, c.text); label(ctx, 'це ти', x, y - 20, 15); }
    rider(ctx, ...px(at), angle(at, ride.point(s + 25)), 1);
    say(text, t < 2.8 ? 'Їдемо. Запис іде сам' : t < 8.2 ? 'Пауза. Мотоцикл стоїть, ти гуляєш' : t < 10.6 ? 'Поїхали, запис теж' : 'У сліді лише дорога');
  });
}

// ---- 8. The ring and its drum
{
  const phone = $('#p-ring'), drum = phone.querySelector('.drum'), sum = phone.querySelector('.sum'), prev = phone.querySelector('.ring-l'), next = phone.querySelector('.ring-r'), strip = document.createElement('div'); let hours = 3, which = 0, x = null, moved = 0;
  const hour = n => `${n} год`; strip.innerHTML = ways.rings.map((_, i) => `<span role="option" id="h${i + 1}">${hour(i + 1)}</span>`).join(''); drum.append(strip);
  const lines = ways.rings.map(r => r.map(o => track(open(o.line))));
  const map = stage(phone.querySelector('canvas'), (ctx, w, h, t) => {
    land(ctx, w, h); const T = lines[hours - 1][which], { k, px } = fit([T.p], w, h, [30, 92, 30, 262]), u = span(t, 0, 1.8); if (farMap()) paint(ctx, far, px, k, { names: false, thin: 0.5 });
    way(ctx, T.part(0, T.length * u), px, look().way, 6); const s = px(T.p[0]), at = T.length * (u < 1 ? u : 0), a = px(T.point(at)), b = px(T.point(at + 500)); label(ctx, 'Канів', s[0], s[1] + 30, 17); rider(ctx, ...a, angle(a, b), 0.75); return u < 1;
  }, { still: 2, share: 0.4 });
  const graph = stage($('#c-graph'), (ctx, w, h, t) => { // the graph of the motto: hours on the road, km of bends, the first ring the app offers for each
    land(ctx, w, h); const c = look(), L = 40, B = h - 42, R = w - 16, T = 14, most = Math.max(...ways.rings.flat().map(o => o.bend)), X = n => L + n / 8.4 * (R - L), Y = b => B - b / most * 0.94 * (B - T);
    ctx.lineWidth = 3; ctx.strokeStyle = c.text; ctx.beginPath(); ctx.moveTo(L, T); ctx.lineTo(L, B); ctx.lineTo(R, B); ctx.stroke();
    const pts = ways.rings.map((r, i) => [X(i + 1), Y(r[0].bend)]), line = track([[X(0), Y(0)], ...pts]), u = span(t, 0.2, 2.4); way(ctx, line.part(0, line.length * u), q => q, c.way, 6);
    if (u === 1) { const o = ways.rings[hours - 1][which], x = X(hours), y = Y(o.bend); dot(ctx, x, y, 11, c.way); label(ctx, `${hours} год: ${Math.round(o.bend)} км`, Math.max(L + 62, Math.min(R - 52, x)), y > T + 60 ? y - 28 : y + 30, 16); }
    label(ctx, 'f*ck around, годин', (L + R) / 2, B + 24, 16); ctx.save(); ctx.translate(18, (B + T) / 2); ctx.rotate(-Math.PI / 2); label(ctx, 'find out, км поворотів', 0, 0, 15); ctx.restore(); return u < 1;
  }, { still: 3, share: 0.5 });
  const show = () => { const o = ways.rings[hours - 1][which]; sum.innerHTML = `<small>Коло ${which + 1}</small><b>${time(o.min)}</b> ${Math.round(o.km)} км`; prev.disabled = !which; next.disabled = which === lines[hours - 1].length - 1; [...strip.children].forEach((s, i) => s.setAttribute('aria-selected', i === hours - 1)); drum.setAttribute('aria-activedescendant', 'h' + hours); strip.style.transform = `translateX(${-37 - (hours - 1) * 74}px)`; map.restart(); graph.wake(); };
  const pick = n => { n = Math.max(1, Math.min(8, n)); if (n !== hours) { hours = n; which = 0; show(); } };
  drum.addEventListener('pointerdown', e => { x = e.clientX; moved = 0; drum.setPointerCapture(e.pointerId); });
  drum.addEventListener('pointermove', e => { if (x === null) return; const d = x - e.clientX; if (Math.abs(d) > 40) { pick(hours + Math.sign(d)); x = e.clientX; moved = 1; } });
  drum.addEventListener('pointerup', e => { if (!moved && x !== null) { const r = drum.getBoundingClientRect(); pick(hours + Math.round((e.clientX - r.left - r.width / 2) / 74)); } x = null; }); drum.addEventListener('pointercancel', () => { x = null; });
  drum.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (d) { e.preventDefault(); pick(hours + d); } });
  prev.onclick = () => { which--; show(); }; next.onclick = () => { which++; show(); }; show();
}

// ---- 9. The small screen on the handlebar, pictures of the emulator
{
  const g = $('#c-hud').getContext('2d'), sheet = new Image(), button = $('#hud-play'), left = $('#hud-left'), at = $('#hud-at'), T = track(hud.track); let t = 0, going = false, side = 0, last = 0, was = null, now = 0, change = 0; at.max = hud.length;
  const frame = () => { const l = hud.show[side]; let i = l.findIndex(([s]) => s > t); return l[(i < 0 ? l.length : i) - 1][1]; };
  const put = (n, a) => { g.globalAlpha = a; g.drawImage(sheet, n % 16 * 200, Math.floor(n / 16) * 200, 200, 200, 0, 0, 200, 200); };
  const map = stage($('#c-hudmap'), (ctx, w, h) => { land(ctx, w, h); const { px } = fit([hud.track], w, h, 22), i = Math.min(hud.along.length - 1, t / 2), a = hud.along[Math.floor(i)], b = hud.along[Math.ceil(i)], s = Math.min(T.length - 1, a + (b - a) * (i % 1)); way(ctx, hud.track, px, look().other, 6); way(ctx, T.part(0, s), px, look().way, 6); const p = px(T.point(s)); rider(ctx, ...p, angle(p, px(T.point(s + 12))), 0.7); });
  const draw = time => { if (!sheet.complete || !sheet.naturalWidth) return; const f = frame(); if (f !== now) { was = now; now = f; change = time; } const u = calm.matches || was === null ? 1 : Math.min(1, (time - change) / 260); if (u < 1) put(was, 1); put(now, u); map.wake(); return u < 1; };
  const step = time => { const dt = Math.max(0, Math.min(0.1, (time - last) / 1000)); last = time; if (going && seen) { t = Math.min(hud.length, t + dt * 4); at.value = t; if (t >= hud.length) halt(); } const more = draw(time); if ((going && seen) || more) requestAnimationFrame(step); };
  const kick = () => { last = performance.now(); requestAnimationFrame(step); }, halt = () => { going = false; say(button, t >= hud.length ? 'Ще раз' : 'Поїхали'); };
  let seen = false; new IntersectionObserver(([e]) => { const v = e.isIntersecting; if (v && !seen) { seen = true; kick(); } seen = v; }).observe($('#c-hud'));
  button.onclick = () => { if (going) halt(); else { if (t >= hud.length) t = 0; going = true; say(button, 'Стій'); kick(); } };
  left.onclick = () => { side ^= 1; left.setAttribute('aria-pressed', !!side); kick(); }; at.oninput = () => { t = +at.value; kick(); };
  sheet.onload = kick; sheet.src = 'img/hud.webp';
}

// ---- 10. Two of the small screens have a map, too
stage($('#c-edge'), (ctx, w, h) => behind(ctx, w, h, 17700));
stage($('#c-onward'), (ctx, w, h) => {
  const c = DAY, [x, y] = ride.point(13000), at = [w / 2, h * 0.461], px = q => [at[0] + (q[0] - x) * 0.11, at[1] + (q[1] - y) * 0.11]; inLook(false, () => { land(ctx, w, h); paint(ctx, near, px, 0.09, { names: false }); });
  ctx.beginPath(); ctx.arc(...at, w * 0.176, 0, 7); ctx.fillStyle = c.fill; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = c.ring; ctx.stroke(); dot(ctx, ...at, 5, '#1f6fff');
});
document.fonts.ready.then(redraw);
