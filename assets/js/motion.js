// Movement. Springs are solved up front and handed to the browser as plain
// keyframes, so they keep running smoothly while the page does other work.

const query = matchMedia('(prefers-reduced-motion: reduce)');
export const reduced = () => query.matches;

const STEP = 1 / 60;

function solver(x0, v0, stiffness, damping) {
  const w = Math.sqrt(stiffness);
  const z = Math.min(0.999, damping / (2 * w));
  const wd = w * Math.sqrt(1 - z * z);
  const b = (v0 + z * w * x0) / wd;
  return (t) => Math.exp(-z * w * t) * (x0 * Math.cos(wd * t) + b * Math.sin(wd * t));
}

// Start displaced by {x, y, r, s} and spring home.
export function springHome(el, from, { delay = 0, stiffness = 480, damping = 32, extra } = {}) {
  if (reduced()) return null;
  const { x = 0, y = 0, r = 0, s = 0, vx = 0, vy = 0 } = from;
  const fx = solver(x, vx, stiffness, damping);
  const fy = solver(y, vy, stiffness, damping);
  const fr = solver(r, 0, stiffness, damping * 0.8);
  const fs = solver(s, 0, stiffness, damping * 0.8);
  const seconds = Math.min(0.9, Math.max(0.3, 9 / damping + 0.12));
  const frames = [];
  for (let t = 0; t <= seconds; t += STEP) {
    frames.push({ transform: `translate(${fx(t).toFixed(2)}px, ${fy(t).toFixed(2)}px) rotate(${fr(t).toFixed(2)}deg) scale(${(1 + fs(t)).toFixed(4)})`, ...(extra ? extra(t / seconds) : null) });
  }
  frames.push({ transform: 'none', ...(extra ? extra(1) : null) });
  const anim = el.animate(frames, { duration: seconds * 1000, delay, fill: 'backwards' });
  anim.id = 'move';
  return anim;
}

export function stopMotion(el) {
  for (const a of el.getAnimations()) if (a.id === 'move') a.cancel();
}

const centre = (el) => {
  const b = el.getBoundingClientRect();
  return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
};

// Note where things are, change the page, then spring each one from its old
// place to its new one. `thrown` carries the speed of a card just let go.
export function flip(els, change, thrown = null) {
  if (reduced()) {
    if (thrown) thrown.el.style.transform = '';
    change();
    return;
  }
  const before = new Map(els.map((el) => [el, centre(el)]));
  for (const el of els) {
    stopMotion(el);
    if (thrown?.el === el) el.style.transform = '';
  }
  change();
  for (const el of els) {
    if (!el.isConnected) continue;
    const a = before.get(el);
    const b = centre(el);
    const x = a.x - b.x;
    const y = a.y - b.y;
    const mine = thrown?.el === el ? thrown : null;
    if (!mine && Math.abs(x) < 0.5 && Math.abs(y) < 0.5) continue;
    springHome(el, { x, y, r: mine?.r || 0, s: mine ? 0.06 : 0, vx: mine?.vx || 0, vy: mine?.vy || 0 });
  }
}

// A pause that can be cut short by the player.
export function pacer() {
  let hurry = false;
  let release = null;
  return {
    get hurried() { return hurry; },
    skip() { hurry = true; release?.(); },
    wait(ms) {
      if (hurry || reduced()) return Promise.resolve();
      return new Promise((resolve) => {
        const id = setTimeout(resolve, ms);
        release = () => { clearTimeout(id); resolve(); };
      });
    },
  };
}

export function count(from, to, ms, draw) {
  if (reduced() || ms <= 0) {
    draw(to);
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / ms);
      const e = 1 - (1 - t) ** 3;
      draw(from + (to - from) * e);
      if (t < 1) requestAnimationFrame(tick);
      else resolve();
    };
    requestAnimationFrame(tick);
  });
}
