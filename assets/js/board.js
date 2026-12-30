// The board and the hand: picking cards up, putting them down, by drag, tap or
// keyboard, and moving them to the crowd's tiers at the reveal.

import { TIERS } from './score.js?v=45e67359';
import { $, $$, h, say } from './dom.js?v=45e67359';
import { flip, springHome, stopMotion, reduced } from './motion.js?v=45e67359';
import { play, buzz } from './sound.js?v=45e67359';

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

export function createBoard({ desk, root, hand }, hooks) {
  const rows = $$('.tier', root);
  const slots = rows.map((row) => $('.slot', row));
  const keys = rows.map((row) => $('.key', row));

  let items = [];
  let picks = {};
  let picked = null;
  let locked = true;
  let held = null;
  let eatClick = false;
  const tapes = new Map();

  const label = (id) => items.find((i) => i.id === id)?.label || '';
  const inHand = () => items.filter((i) => picks[i.id] === undefined);
  const all = () => [...tapes.values()];

  /* ---------- drawing ---------- */

  function makeTape(item) {
    return h('button', { class: `tape${item.wild ? ' tape--wild' : ''}`, type: 'button', 'data-id': item.id },
      h('span', { class: 'tape__name' }, item.label),
      item.wild && [' ', h('span', { class: 'tape__x2' }, '×2')]);
  }

  function put(id) {
    const el = tapes.get(id);
    const tier = picks[id];
    if (tier !== undefined) {
      slots[tier].append(el);
      return;
    }
    // Back to its own place in the hand.
    const order = items.map((i) => i.id);
    const after = $$('.tape', hand).find((t) => order.indexOf(t.dataset.id) > order.indexOf(id));
    hand.insertBefore(el, after || null);
  }

  function refresh() {
    for (const item of items) {
      const el = tapes.get(item.id);
      const tier = picks[item.id];
      const where = tier === undefined ? 'not placed' : `in ${TIERS[tier]}`;
      // Once the crowd's answer is on a card, its label says so instead.
      if (!el.dataset.settled) el.setAttribute('aria-label', `${item.label}${item.wild ? ' ×2, wildcard' : ''}, ${where}`);
      if (!locked) el.setAttribute('aria-pressed', String(item.id === picked));
      else el.removeAttribute('aria-pressed');
      el.classList.toggle('is-picked', !locked && item.id === picked);
    }
    slots.forEach((slot, t) => {
      const n = $$('.tape', slot).length;
      slot.classList.toggle('has-tape', !!slot.querySelector('.tape, .ghost'));
      const holds = `${TIERS[t]} tier, ${n} ${n === 1 ? 'card' : 'cards'}`;
      keys[t].setAttribute('aria-label', picked && !locked ? `Put ${label(picked)} in ${TIERS[t]}. ${holds}` : holds);
    });
    root.classList.toggle('is-armed', !locked && !!picked);
    root.classList.toggle('is-locked', locked);
  }

  /* ---------- playing ---------- */

  function pick(id, { quiet = false } = {}) {
    if (locked) return;
    picked = id;
    refresh();
    if (id && !quiet) play('lift');
    hooks.onPick?.(id);
  }

  function place(id, tier, { thrown = null, advance = false, focus = false } = {}) {
    if (locked) return;
    const el = tapes.get(id);
    const from = picks[id];
    const next = tier === null ? undefined : tier;
    if (from === next) {
      if (thrown) flip([el], () => {}, thrown);
      return;
    }
    flip(all(), () => {
      if (next === undefined) delete picks[id];
      else picks[id] = next;
      put(id);
      refresh();
    }, thrown);

    if (next === undefined) {
      play('back');
      say(`${label(id)} back in your hand.`);
    } else {
      play('drop');
      buzz();
      if (!reduced()) keys[next].animate([{ filter: 'brightness(1.45)' }, { filter: 'none' }], { duration: 260, easing: 'ease-out' });
      const left = inHand().length;
      say(`${label(id)} in ${TIERS[next]}. ${left ? `${left} left.` : 'All eight placed. Lock it in when you are ready.'}`);
    }

    const up = advance || picked === id ? inHand()[0]?.id || null : picked;
    pick(next === undefined ? id : up, { quiet: true });
    hooks.onChange({ ...picks });
    if (focus) {
      if (picked) tapes.get(picked).focus({ preventScroll: true });
      else hooks.focusLamp();
    }
  }

  /* ---------- pointer ---------- */

  function rowAt(y, x) {
    const box = root.getBoundingClientRect();
    if (x < box.left - 30 || x > box.right + 30) return -1;
    return rows.findIndex((row) => {
      const b = row.getBoundingClientRect();
      return y >= b.top - 3 && y <= b.bottom + 3;
    });
  }

  const overHand = (x, y) => {
    const b = hand.parentElement.getBoundingClientRect();
    return x > b.left && x < b.right && y > b.top && y < b.bottom;
  };

  function mark(tier) {
    rows.forEach((row, i) => row.classList.toggle('is-over', i === tier));
    hand.classList.toggle('is-over', tier === -2);
  }

  function lift() {
    held.live = true;
    stopMotion(held.el);
    pick(held.id);
    held.el.classList.add('is-held');
    root.classList.toggle('is-front', root.contains(held.el));
    buzz(5);
    held.last = performance.now();
    requestAnimationFrame(follow);
  }

  function follow(now) {
    if (!held?.live) return;
    const dt = clamp((now - held.last) / 1000, 0.001, 0.05);
    held.last = now;
    // Near the top or bottom edge, let the page follow the card.
    const edge = 56;
    if (held.cy < edge) window.scrollBy(0, -9);
    else if (held.cy > innerHeight - edge) window.scrollBy(0, 9);
    const tx = held.cx - held.sx;
    const ty = held.cy - held.sy - (held.touch ? 16 : 0) + (scrollY - held.scroll);
    const ease = reduced() ? 1 : 1 - Math.exp(-dt * 34);
    const dx = (tx - held.x) * ease;
    const dy = (ty - held.y) * ease;
    held.x += dx;
    held.y += dy;
    held.vx = held.vx * 0.7 + (dx / dt) * 0.3;
    held.vy = held.vy * 0.7 + (dy / dt) * 0.3;
    held.r = reduced() ? 0 : held.r * 0.8 + clamp((tx - held.x) * 0.22, -8, 8) * 0.2;
    held.el.style.transform = `translate(${held.x.toFixed(1)}px, ${held.y.toFixed(1)}px) rotate(${held.r.toFixed(2)}deg) scale(1.06)`;
    const b = held.el.getBoundingClientRect();
    const y = b.top + b.height / 2;
    const row = rowAt(y, held.cx);
    held.over = row >= 0 ? row : overHand(held.cx, y) ? -2 : -1;
    mark(held.over);
    requestAnimationFrame(follow);
  }

  function down(e) {
    eatClick = false;
    const el = e.target.closest?.('.tape');
    if (!el || locked || held || e.button !== 0 || !tapes.has(el.dataset.id)) return;
    held = { el, id: el.dataset.id, pointer: e.pointerId, sx: e.clientX, sy: e.clientY, cx: e.clientX, cy: e.clientY, x: 0, y: 0, vx: 0, vy: 0, r: 0, live: false, over: -1, touch: e.pointerType === 'touch', scroll: scrollY };
    try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  }

  function move(e) {
    if (!held || e.pointerId !== held.pointer) return;
    held.cx = e.clientX;
    held.cy = e.clientY;
    if (!held.live && Math.hypot(held.cx - held.sx, held.cy - held.sy) > 5) lift();
  }

  function letGo(e, cancelled) {
    if (!held || e.pointerId !== held.pointer) return;
    const { el, id, live, over, vx, vy, r } = held;
    held = null;
    if (!live) return;
    eatClick = true;
    mark(-1);
    el.classList.remove('is-held');
    const thrown = { el, r, vx: clamp(vx, -1400, 1400), vy: clamp(vy, -1400, 1400) };
    const tier = cancelled || over === -1 ? picks[id] ?? null : over === -2 ? null : over;
    place(id, tier, { thrown });
    // Whatever was moved, the next card in the hand is the one to ask about.
    pick(inHand()[0]?.id || null, { quiet: true });
    setTimeout(() => root.classList.remove('is-front'), 420);
  }

  desk.addEventListener('pointerdown', down);
  desk.addEventListener('pointermove', move);
  desk.addEventListener('pointerup', (e) => letGo(e, false));
  desk.addEventListener('pointercancel', (e) => letGo(e, true));
  desk.addEventListener('dragstart', (e) => e.preventDefault());

  desk.addEventListener('click', (e) => {
    if (eatClick) {
      eatClick = false;
      return;
    }
    const el = e.target.closest('.tape');
    if (locked) {
      if (el) hooks.onInspect?.(el.dataset.id);
      return;
    }
    if (el) {
      // Tapping the card that's already up keeps it up: "tap a card, then a
      // tier" has to work on the first card too.
      pick(el.dataset.id);
      return;
    }
    const row = e.target.closest('.tier');
    if (row && picked) {
      const viaKeyboard = e.detail === 0;
      place(picked, rows.indexOf(row), { advance: true, focus: viaKeyboard });
    } else if (e.target.closest('.hand') && picked && picks[picked] !== undefined) {
      place(picked, null);
    }
  });

  /* ---------- keyboard ---------- */

  desk.addEventListener('focusin', (e) => {
    const el = e.target.closest('.tape');
    if (el && !locked && el.matches(':focus-visible') && picked !== el.dataset.id) pick(el.dataset.id, { quiet: true });
  });

  desk.addEventListener('keydown', (e) => {
    if (locked || e.metaKey || e.ctrlKey || e.altKey) return;
    const focused = document.activeElement?.closest?.('.tape')?.dataset.id;
    const id = focused || picked;
    const letter = TIERS.indexOf(e.key.toUpperCase());
    const tier = letter >= 0 ? letter : /^[1-5]$/.test(e.key) ? Number(e.key) - 1 : -1;
    if (tier >= 0 && id) {
      e.preventDefault();
      if (picks[id] === tier) pick(inHand()[0]?.id || id, { quiet: true });
      place(id, tier, { advance: true, focus: true });
    } else if ((e.key === 'Backspace' || e.key === 'Delete') && id && picks[id] !== undefined) {
      e.preventDefault();
      place(id, null, { focus: true });
    } else if (e.key === 'Escape' && picked) {
      pick(null);
    } else if (/^Arrow(Left|Right|Up|Down)$/.test(e.key)) {
      const list = [...$$('.tape', root), ...$$('.tape', hand)];
      if (!list.length) return;
      e.preventDefault();
      const at = list.findIndex((t) => t.dataset.id === (focused || picked));
      const step = /Right|Down/.test(e.key) ? 1 : -1;
      list[(Math.max(at, step > 0 ? -1 : 0) + step + list.length) % list.length].focus();
    }
  });

  /* ---------- outside control ---------- */

  function clear() {
    for (const el of all()) el.remove();
    $$('.ghost', root).forEach((g) => g.remove());
    tapes.clear();
  }

  return {
    get picks() { return { ...picks }; },
    get picked() { return picked; },
    left: () => inHand().length,

    load(newItems, newPicks = {}) {
      clear();
      items = newItems;
      picks = {};
      picked = null;
      for (const item of items) {
        tapes.set(item.id, makeTape(item));
        const tier = newPicks[item.id];
        if (Number.isInteger(tier) && tier >= 0 && tier < 5) picks[item.id] = tier;
      }
      for (const item of items) put(item.id);
      locked = true;
      refresh();
    },

    unlock() {
      locked = false;
      pick(inHand()[0]?.id || null, { quiet: true });
    },

    lock() {
      locked = true;
      picked = null;
      refresh();
    },

    clear,

    focusFirst() {
      const id = inHand()[0]?.id;
      if (id) tapes.get(id).focus({ preventScroll: true, focusVisible: false });
    },

    // The poster comes apart into the eight cards.
    dealFrom(stage, colour) {
      if (reduced()) return Promise.resolve();
      const box = stage.getBoundingClientRect();
      const strip = box.height / items.length;
      const moves = items.map((item, i) => {
        const el = tapes.get(item.id);
        const b = el.getBoundingClientRect();
        const from = {
          x: box.left + box.width / 2 - (b.left + b.width / 2),
          y: box.top + strip * (i + 0.5) - (b.top + b.height / 2),
          sx: box.width / b.width,
          sy: (strip - 3) / b.height,
        };
        const name = el.querySelector('.tape__name');
        name.animate([{ opacity: 0 }, { opacity: 0, offset: 0.62 }, { opacity: 1 }], { duration: 520, delay: 90 + i * 34, fill: 'backwards' });
        setTimeout(() => play('deal', i), 300 + i * 34);
        return el.animate([
          { transform: `translate(${from.x}px, ${from.y}px) scale(${from.sx}, ${from.sy})`, backgroundColor: colour, easing: 'cubic-bezier(.5,0,.2,1)' },
          { transform: `translate(${from.x * 0.04}px, ${from.y * -0.03}px) scale(1.03)`, backgroundColor: colour, offset: 0.78, easing: 'ease-out' },
          { transform: 'none', backgroundColor: '#fff1d9' },
        ], { duration: 520, delay: 90 + i * 34, fill: 'backwards' }).finished;
      });
      return Promise.all(moves).catch(() => {});
    },

    // The wildcard: the light flicks between the two halves of the crowd and
    // stops on the bigger one.
    async waver(card, pace) {
      if (reduced()) return;
      const { crowd } = items.find((i) => i.id === card.id);
      const second = crowd.indexOf(Math.max(...crowd.filter((_, i) => i !== card.top)));
      const steps = [second, card.top, second, card.top, second, card.top];
      for (const [n, tier] of steps.entries()) {
        if (pace.hurried) break;
        mark(tier);
        play('tick', n);
        await pace.wait(105 + n * 32);
      }
      mark(-1);
    },

    // Show one card's result: the crowd's share on it, and if the crowd put it
    // somewhere else, move it there and leave an outline behind.
    settle(card, { quick = false } = {}) {
      const el = tapes.get(card.id);
      const item = items.find((i) => i.id === card.id);
      const moveIt = () => {
        el.dataset.settled = 'true';
        el.querySelector('.tape__x2')?.remove();
        const share = `${item.crowd[card.top]}%`;
        if (!el.querySelector('.tape__pct')) el.append(' ', h('span', { class: 'tape__pct' }, share));
        if (!card.match) {
          el.before(h('span', { class: 'ghost' }, item.label));
          slots[card.top].append(el);
        }
        el.setAttribute('aria-label', card.match
          ? `${item.label} ${share}. You and the crowd both say ${TIERS[card.top]}.`
          : `${item.label} ${share}. The crowd says ${TIERS[card.top]}, you said ${TIERS[card.pick]}.`);
        slots.forEach((slot) => slot.classList.toggle('has-tape', !!slot.querySelector('.tape, .ghost')));
      };
      if (quick) {
        moveIt();
        return;
      }
      flip(all(), moveIt);
      if (card.match && !reduced()) {
        el.animate([{ filter: 'brightness(1.7)' }, { filter: 'none' }], { duration: 420, easing: 'ease-out' });
      }
    },

    shake(el) {
      springHome(el, { x: 0, vx: 900 }, { stiffness: 900, damping: 16 });
    },
  };
}
