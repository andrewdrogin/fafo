// The circle that sticks to roads: it stands still, the map moves under it, the dot finds the nearest road by itself.
// Zoomed out it catches a town instead, as in the app: farther than 10 km across, back at 9.
import kaniv from './data/kaniv.js';
import { calm, dot, look, paint, stage, unpack } from './map.js';
const near = unpack(kaniv), R = 58, HOME = 9500, START = [-70345, -70160];
let far = null;

/** onPlace({ far, name, km }) is called when what lies under the circle changes; name null = nothing there; km = straight from VDNG, where the road of the page begins. */
export function circle(canvas, { onPlace, at = [400, 300], middle = 0.46 }) {
  let [cx, cy] = at, k = 0.075, wish = k, shown = null, speed = [0, 0], key, touched = false, own = 0, high = false, fly = null, from = null, two = new Map();
  const load = async () => { far ||= unpack((await import('./data/wide.js')).default); me.wake(); };
  function nearest() {
    const reach = R / k; let best = reach * reach, hit = null;
    if (high) { for (const [name, x, y, big] of far?.towns || []) { const d = (x - cx) ** 2 + (y - cy) ** 2; if (big && d < best) { best = d; hit = { x, y, name }; } } return hit; }
    for (const r of (Math.max(Math.abs(cx), Math.abs(cy)) < HOME ? near : far || near).roads) for (let i = 1; i < r.p.length; i++) {
      const [ax, ay] = r.p[i - 1], dx = r.p[i][0] - ax, dy = r.p[i][1] - ay, u = Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy) / (dx * dx + dy * dy || 1)));
      const x = ax + u * dx, y = ay + u * dy, d = (x - cx) ** 2 + (y - cy) ** 2;
      if (d < best) { best = d; hit = { x, y, name: r.name }; }
    }
    return hit;
  }
  const me = stage(canvas, (ctx, w, h, t, dt) => {
    if (!touched && !calm.matches) { own += dt; cx = at[0] + 900 * Math.sin(own * 0.33); cy = at[1] + 700 * Math.sin(own * 0.47 + 0.4) - 270; } // shows itself until somebody takes over
    if (fly) { cx += (fly[0] - cx) * Math.min(1, dt * 7); cy += (fly[1] - cy) * Math.min(1, dt * 7); if (calm.matches) [cx, cy] = fly; }
    k = calm.matches ? wish : k * (wish / k) ** Math.min(1, dt * 9);
    const across = 2 * R / k; high = across > (high ? 9000 : 10000); if (high && !far) load();
    const goal = nearest();
    if (!goal) shown = null; else if (!shown || calm.matches) { shown = { x: goal.x, y: goal.y }; speed = [0, 0]; }
    else ['x', 'y'].forEach((a, i) => { speed[i] += ((goal[a] - shown[a]) * 420 - speed[i] * 26) * dt; shown[a] += speed[i] * dt; });
    const km = goal && Math.round(Math.hypot(goal.x - START[0], goal.y - START[1]) / 1000), now = `${high}|${goal && goal.name}|${km}`; if (now !== key) { key = now; onPlace({ far: high, name: goal ? goal.name : null, km }); }

    const c = look(), mx = w / 2, my = h * middle, px = ([x, y]) => [(x - cx) * k + mx, (y - cy) * k + my];
    ctx.fillStyle = c.land; ctx.fillRect(0, 0, w, h);
    const detail = k > 0.012 && Math.max(Math.abs(cx), Math.abs(cy)) < 14000;
    if (far && (!detail || k < 0.03)) paint(ctx, far, px, k, { names: !detail, thin: 0.8 });
    if (detail) paint(ctx, near, px, k);
    ctx.beginPath(); ctx.arc(mx, my, R, 0, 7); ctx.fillStyle = c.fill; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = c.ring === '#ffffff' ? '#0e1012' : '#fff'; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = c.ring; ctx.stroke();
    if (shown) dot(ctx, ...px([shown.x, shown.y]), 9, c.way);
    const flying = fly && Math.hypot(fly[0] - cx, fly[1] - cy) * k > 0.3 || Math.abs(Math.log(wish / k)) > 0.003; if (!flying) fly = null;
    return !touched || flying || from || (shown && goal && (Math.hypot(shown.x - goal.x, shown.y - goal.y) + Math.hypot(...speed) * 0.05) * k > 0.2);
  });
  const limit = v => Math.max(-60000, Math.min(60000, v));
  const move = (dx, dy) => { touched = true; fly = null; cx = limit(cx - dx / k); cy = limit(cy - dy / k); if (!far && Math.max(Math.abs(cx), Math.abs(cy)) > HOME - 2500) load(); me.wake(); };
  const zoom = f => { touched = true; wish = Math.max(0.0045, Math.min(0.4, wish * f)); me.wake(); };
  canvas.addEventListener('pointerdown', e => { two.set(e.pointerId, [e.clientX, e.clientY]); from = [e.clientX, e.clientY]; touched = true; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!two.has(e.pointerId)) return;
    const gap = () => { const [a, b] = [...two.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    if (two.size === 2) { const was = gap(); two.set(e.pointerId, [e.clientX, e.clientY]); zoom(gap() / (was || 1)); k = wish; from = null; return; }
    two.set(e.pointerId, [e.clientX, e.clientY]); if (from) move(e.clientX - from[0], e.clientY - from[1]); from = [e.clientX, e.clientY];
  });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { two.delete(e.pointerId); from = null; });
  canvas.addEventListener('keydown', e => { const d = { ArrowLeft: [24, 0], ArrowRight: [-24, 0], ArrowUp: [0, 24], ArrowDown: [0, -24] }[e.key]; if (d) { e.preventDefault(); move(...d); } else if (e.key === '+' || e.key === '=') zoom(1.6); else if (e.key === '-') zoom(1 / 1.6); });
  return { zoom, far: () => zoom(0.0085 / wish), near: () => zoom(0.075 / wish), toTown() { if (shown) { fly = [shown.x, shown.y]; zoom(2 * R / 5000 / wish); } } };
}
