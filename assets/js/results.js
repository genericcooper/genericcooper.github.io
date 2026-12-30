// Everything on screen after the cards are locked in.

import site from '../../site.config.js?v=ec6720bb';
import { TIERS, gradeFor } from './score.js?v=ec6720bb';
import { h, toast } from './dom.js?v=ec6720bb';
import { count, reduced } from './motion.js?v=ec6720bb';
import { play } from './sound.js?v=ec6720bb';
import { shareLines, takeText, copyText, pictureFile, saveFile } from './share.js?v=ec6720bb';

const VERDICTS = {
  100: [
    ['Not one original thought.', 'A perfect match. Eight for eight.'],
    ['Eight for eight.', 'A perfect match. The crowd would like its brain back.'],
  ],
  S: [
    ['You are the crowd.', 'S tier. Order for the whole table.'],
    ['Suspiciously in tune.', 'S tier. Were you looking at everyone else’s cards?'],
    ['They could have just asked you.', 'S tier. Use this power responsibly.'],
  ],
  A: [
    ['You read the room.', 'A tier. The group chat would elect you.'],
    ['Safe hands, mostly.', 'A tier. You can be trusted with the pizza order.'],
    ['Popular, with an edge.', 'A tier. One of these will come up at dinner.'],
  ],
  B: [
    ['Mostly one of us.', 'B tier. A few of these need explaining.'],
    ['Good company, odd opinions.', 'B tier. The crowd is willing to hear you out.'],
    ['You get it. Then you don’t.', 'B tier. It was going so well.'],
  ],
  C: [
    ['You and the crowd should talk.', 'C tier. Someone is wrong, and there are more of them.'],
    ['An acquired taste.', 'C tier. The crowd has yet to acquire it.'],
    ['Respectfully, what happened?', 'C tier. We have some follow-up questions.'],
  ],
  D: [
    ['A party of one.', 'D tier. Wrong, according to everyone, but committed.'],
    ['The crowd has left the chat.', 'D tier. You may simply be early.'],
    ['Nobody is taking your side.', 'D tier. Which is what makes it brave.'],
  ],
};

export function verdict(result, seed) {
  const list = VERDICTS[result.score === 100 ? 100 : result.grade];
  return list[seed % list.length];
}

const TOKEN_TEXT = {
  hot: (r) => [`Hot take ×${r.dissents}`, 'var(--salmon)'],
  basic: () => ['Basic', 'var(--tan)'],
  oracle: () => ['Oracle', 'var(--lilac)'],
};

const clockText = (s) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;

/* ---------- score ---------- */

export function renderHero(el, view) {
  const { result, streak, code, practice, seconds, tokens, seed } = view;
  const [line, why] = verdict(result, seed);

  const numbers = [];
  const face = (main) => {
    const num = h('span', {}, `${result.score}%`);
    numbers.push(num);
    return h('div', { class: 'gauge__in' },
      main
        ? h('h1', { class: 'gauge__num', id: 'heroScore', 'aria-label': `${result.score}% Crowd Match` }, num)
        : h('p', { class: 'gauge__num' }, num),
      h('div', {}, h('p', { class: 'gauge__say' }, line), h('p', { class: 'gauge__why' }, why)));
  };

  const gauge = h('div', { class: 'gauge' }, face(true), h('div', { class: 'gauge__wet', 'aria-hidden': 'true' }, face(false)));
  const rail = TIERS.map((t, i) => h('li', { 'data-t': i }, t));
  const frame = h('div', { class: 'frame', style: { '--flood': 'var(--k)', '--floodd': 'var(--kd)' } },
    h('i', { class: 'frame__elbow frame__elbow--top', 'aria-hidden': 'true' }),
    h('ol', { class: 'grades', 'aria-hidden': 'true' }, rail),
    h('i', { class: 'frame__elbow frame__elbow--foot', 'aria-hidden': 'true' }),
    h('div', { class: 'bar bar--top' },
      h('p', { class: 'bar__label' }, practice ? 'Practice match' : 'Crowd match'),
      h('i', { class: 'bar__fill', 'aria-hidden': 'true' }, h('b')),
      h('p', { class: 'bar__read' }, code),
      h('i', { class: 'bar__cap', 'aria-hidden': 'true' })),
    gauge,
    h('div', { class: 'bar bar--foot' },
      h('p', { class: 'bar__label' }, `${result.matches} of 8 with the crowd`),
      h('i', { class: 'bar__fill', 'aria-hidden': 'true' }, h('b')),
      h('p', { class: 'bar__read' }, practice ? 'Unscored' : `Streak ${streak}`),
      h('i', { class: 'bar__cap', 'aria-hidden': 'true' })));

  const wild = result.cards.find((c) => c.wild);
  const chips = tokens.map((t) => {
    const [text, colour] = TOKEN_TEXT[t](result);
    return h('span', { class: 'token', style: { '--k': colour } }, text);
  });
  chips.push(wild.match
    ? h('span', { class: 'token', style: { '--k': 'var(--tang)' } }, 'Wildcard called ×2')
    : h('span', { class: 'token token--off' }, 'Wildcard missed'));

  chips.forEach((chip, i) => chip.style.setProperty('--n', i));

  const spare = site.timerSeconds - seconds;
  const timing = spare >= 0 ? `Locked in ${clockText(seconds)}, with ${clockText(spare)} on the clock.` : `Locked in ${clockText(seconds)}. No rush.`;
  el.replaceChildren(frame, h('div', { class: 'tokenrow' }, h('div', { class: 'tokens' }, chips), h('p', {}, timing)));

  // Size the number to the panel, whatever it says.
  const fit = () => {
    const wide = matchMedia('(min-width: 900px)').matches;
    const most = !wide ? 190 : matchMedia('(min-width: 2000px) and (min-height: 1100px)').matches ? 400 : 300;
    const inner = gauge.clientWidth - (wide ? 78 : 34);
    const room = wide ? inner * 0.58 : inner;
    const probe = `${result.score}%`;
    fit.pen ||= document.createElement('canvas').getContext('2d');
    fit.pen.font = '400 100px Jersey, "Arial Narrow", Impact, sans-serif';
    const size = Math.min(most, (room / (fit.pen.measureText(probe).width * 0.985)) * 100);
    for (const n of numbers) n.parentElement.style.fontSize = `${size.toFixed(1)}px`;
  };
  fit();
  el._fit?.disconnect();
  el._fit = new ResizeObserver(fit);
  el._fit.observe(gauge);

  // The whole frame takes the colour of whichever tier the number is in.
  let lit = -1;
  const light = (tier) => {
    if (tier === lit) return;
    lit = tier;
    frame.dataset.t = tier;
    rail.forEach((li, i) => li.classList.toggle('is-you', i === tier));
  };
  const set = (v) => {
    gauge.style.setProperty('--level', `${v}%`);
    for (const n of numbers) n.textContent = `${Math.round(v)}%`;
    light(TIERS.indexOf(gradeFor(Math.round(v))));
  };

  return {
    show: () => set(result.score),
    // The panel fills like a tank and climbs through the tiers, so the grade
    // isn't known until it stops. What would give it away waits until then.
    async rise() {
      document.body.classList.add('is-rising');
      set(0);
      play('rise');
      await count(0, result.score, 650 + result.score * 12, (v) => {
        const before = lit;
        set(v);
        if (lit !== before) play('tick', lit);
      });
      set(result.score);
      document.body.classList.remove('is-rising');
      play('done');
      if (result.grade === 'S' && !reduced()) chase(rail, result.score === 100 ? 3 : 1);
    },
  };
}

// A run of light up the rail, for the few who end at the top of it.
function chase(rail, times) {
  const order = Array.from({ length: times }, () => rail.slice().reverse()).flat();
  order.forEach((li, i) => {
    setTimeout(() => {
      li.classList.add('is-lit');
      setTimeout(() => li.classList.remove('is-lit'), 150);
    }, 260 + i * 75);
  });
}

/* ---------- share ---------- */

export function renderShare(el, view) {
  const lines = shareLines(view);
  const text = lines.join('\n');
  const strip = lines.findIndex((l) => /^[🟩🟨⬛]+$/u.test(l));

  const cap = h('span', { class: 'lamp__cap' }, 'Copy result');
  const sub = h('span', { class: 'lamp__sub' }, 'No spoilers in it');
  let timer;
  const copy = h('button', {
    class: 'lamp is-lit',
    id: 'copy',
    type: 'button',
    onclick: async () => {
      const ok = await copyText(text);
      play('copy');
      cap.textContent = ok ? 'Copied' : 'Couldn’t copy';
      sub.textContent = ok ? 'Paste it somewhere it will cause trouble' : 'Select the text and copy it by hand';
      clearTimeout(timer);
      timer = setTimeout(() => { cap.textContent = 'Copy result'; sub.textContent = 'No spoilers in it'; }, 2600);
    },
  }, cap, sub);

  const save = h('button', {
    class: 'pill',
    id: 'savePicture',
    type: 'button',
    onclick: async () => {
      try {
        saveFile(await pictureFile({ ...view, line: verdict(view.result, view.seed)[0] }));
        toast('Picture saved');
      } catch {
        toast('This browser couldn’t make the picture');
      }
    },
  }, 'Save picture');

  const pills = [save];
  if (navigator.share) {
    pills.unshift(h('button', {
      class: 'pill pill--tan',
      id: 'nativeShare',
      type: 'button',
      onclick: async () => {
        try {
          await navigator.share({ text });
        } catch (err) {
          if (err?.name !== 'AbortError') toast('Sharing isn’t available here. Copy works.');
        }
      },
    }, 'Share'));
  }

  el.replaceChildren(
    h('div', { class: 'share__text', id: 'shareText' }, lines.map((line, i) => [
      i === strip ? h('span', { class: 'share__strip', 'aria-label': 'Eight squares, from closest to the crowd to furthest away' }, line) : i === 0 ? h('b', {}, line) : line,
      i < lines.length - 1 ? '\n' : null,
    ])),
    h('div', { class: 'share__do' }, copy, h('div', { class: 'pills' }, pills)));
}

/* ---------- card by card ---------- */

function spread(item, card) {
  const wide = (v) => v >= 9;
  return [
    h('div', { class: 'spread', role: 'img', 'aria-label': item.crowd.map((v, i) => `${TIERS[i]} ${v}%`).join(', ') },
      item.crowd.map((v, i) => h('span', { 'data-t': i, style: { '--v': v }, class: wide(v) ? null : 'slim' }, `${v}%`))),
    h('div', { class: 'spread__who' }, item.crowd.map((v, i) => h('span', { style: { '--v': v }, class: i === card.pick ? 'is-you' : null }, i === card.pick ? (card.match ? 'You and the crowd' : 'You') : null))),
  ];
}

// For starting the argument. The one share that does give a card away, so the
// button says so.
function copyTake(label, tier, day) {
  const say = 'Copy this take (spoils one card)';
  const button = h('button', {
    class: 'pill pill--line',
    id: 'copyTake',
    type: 'button',
    onclick: async () => {
      const ok = await copyText(takeText(label, tier, day));
      play('copy');
      button.textContent = ok ? 'Copied. Good luck' : 'Couldn’t copy';
      setTimeout(() => { button.textContent = say; }, 2600);
    },
  }, say);
  return button;
}

export function renderSplit(el, view) {
  const { deck, result, day, practice } = view;
  const byId = Object.fromEntries(deck.items.map((i) => [i.id, i]));
  const cards = result.cards.slice().sort((a, b) => a.top - b.top || byId[b.id].crowd[b.top] - byId[a.id].crowd[a.top]);
  const hottest = result.cards.filter((c) => !c.match).sort((a, b) => a.share - b.share || b.distance - a.distance)[0];

  el.replaceChildren(
    h('h2', { id: 'splitTitle' }, 'Card by card'),
    hottest
      ? h('div', { class: 'split__hot', 'data-t': hottest.pick }, h('b', {}, `${byId[hottest.id].label} in ${TIERS[hottest.pick]}`), h('span', {}, `Your hottest take. ${hottest.share}% of the crowd is with you.`), !practice && copyTake(byId[hottest.id].label, hottest.pick, day))
      : h('div', { class: 'split__hot', 'data-t': 2 }, h('b', {}, 'No hot takes'), h('span', {}, 'You sided with the crowd on every card.')),
    h('div', { class: 'cards' }, cards.map((card) => {
      const item = byId[card.id];
      return h('article', { class: 'read', id: `card-${card.id}` },
        h('div', { class: 'read__top' }, h('h3', {}, item.label), h('p', {}, h('b', {}, `${card.share}%`), ' with you')),
        h('p', { class: 'read__line' }, item.line),
        spread(item, card));
    })));

  // Bands power on from the left as they come into view.
  const seen = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      seen.unobserve(entry.target);
      [...entry.target.children].forEach((seg, i) => {
        seg.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 380, delay: i * 55, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
      });
    }
  }, { threshold: 0.6 });
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) el.querySelectorAll('.spread').forEach((s) => seen.observe(s));
}

