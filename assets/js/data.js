// The only file that knows where lists and crowd numbers come from.
// Swap loadBook() for an API call later and nothing else has to change, as long
// as it returns the same shape as data/days.json. When the numbers are real
// votes, set "crowdSource" to "votes" and the on-screen estimate notes go away.

import { TIERS } from './score.js?v=d8a0d498';

const SOURCE = new URL('../../data/days.json?v=d8a0d498', import.meta.url);

export async function loadBook() {
  const res = await fetch(SOURCE);
  if (!res.ok) throw new Error(`days.json: ${res.status}`);
  return res.json();
}

// Small seeded shuffle: everyone gets the cards in the same order.
function hash(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
}

function shuffled(list, seed) {
  const out = list.slice();
  let s = hash(seed);
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const plain = (text) => text.replace(/\u00ad/g, '');

// Lists can be typed with ordinary straight quotes; they're set as proper ones.
const curl = (text) => text.replace(/(^|[\s(])"/g, '$1“').replace(/"/g, '”').replace(/'/g, '’');

function deckFrom(category) {
  return {
    ...category,
    label: curl(plain(category.title)),
    sub: curl(category.sub),
    items: shuffled(category.items, category.id).map((item) => ({ ...item, label: curl(plain(item.name)), line: curl(item.line) })),
  };
}

// Day 1 is the launch date. After the written days run out, the year-round
// lists come back in order, so there is always a game and it is always the same
// one for everybody.
export function deckForDay(book, day) {
  if (day < 1) return null;
  if (day <= book.days.length) return deckFrom(book.days[day - 1]);
  const pool = book.days.filter((d) => d.evergreen);
  return deckFrom({ ...pool[(day - book.days.length - 1) % pool.length], rerun: true });
}

export const practiceDecks = (book) => book.practice.map(deckFrom);

export const isEstimate = (book) => book.crowdSource !== 'votes';

export { TIERS };
