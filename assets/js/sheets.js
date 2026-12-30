// The three pop-up sheets: how to play, practice decks, your record.

import site from '../../site.config.js?v=bfa2d669';
import { TIERS, gradeFor } from './score.js?v=bfa2d669';
import { $, h } from './dom.js?v=bfa2d669';

const COLOURS = ['var(--tang)', 'var(--lilac)', 'var(--peri)', 'var(--salmon)', 'var(--tan)'];

export function fill(id, title, ...body) {
  const sheet = $(`#${id}`);
  sheet.replaceChildren(h('div', { class: 'sheet__in' },
    h('div', { class: 'sheet__top' },
      h('h2', { id: `${id}Title`, tabindex: '-1', autofocus: true }, title),
      h('button', { class: 'pill', type: 'button', onclick: () => sheet.close() }, 'Close')),
    ...body));
  return sheet;
}

export function openSheet(id) {
  const sheet = $(`#${id}`);
  if (!sheet.dataset.ready) {
    // A click on the dimmed page behind closes it.
    sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });
    sheet.dataset.ready = 'true';
  }
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}

export const sheetOpen = () => !!document.querySelector('dialog[open]');

const demo = (tier, text, wild) => h('div', { class: 'demo', 'aria-hidden': 'true' },
  h('div', { class: 'key', 'data-t': tier }, h('span', {}, TIERS[tier])),
  h('div', { class: 'tier', style: { display: 'block', 'min-height': 0 }, 'data-t': tier },
    h('span', { class: `tape${wild ? ' tape--wild' : ''}` }, h('span', { class: 'tape__name' }, text), wild && h('span', { class: 'tape__x2' }, '×2'))));

export function buildHow(estimate) {
  return fill('how', 'How to play',
    h('section', {},
      h('h3', {}, 'Put all eight cards in a tier'),
      h('p', {}, 'S is the best there is, D is the bottom. Tap a card, then a tier, or drag it across. Several cards can share a tier.'),
      demo(0, 'Grilled cheese'),
      demo(4, 'Cucumber')),
    h('section', {},
      h('h3', {}, 'Match the crowd'),
      h('p', {}, 'Your score is how closely you agree with everyone else. Pick the crowd’s favorite tier for a card and it scores in full. Pick one half as popular and it scores half.')),
    h('section', {},
      h('h3', {}, 'Call the wildcard'),
      h('p', {}, 'One card a day splits the crowd almost evenly. Pick the bigger side and it counts double.'),
      demo(2, 'Tuna melt', true)),
    h('section', {},
      h('h3', {}, 'Lock it in'),
      h('p', {}, 'You get one go a day. The clock is only for bragging, and nothing happens when it runs out. A new list drops at midnight your time.')),
    h('section', {},
      h('h3', {}, 'Tokens'),
      h('p', {}, h('b', {}, 'Hot take: '), `${site.hotTakeAt} or more cards away from the crowd. `, h('b', {}, 'Basic: '), 'all eight with it. ', h('b', {}, 'Oracle: '), `${site.oracleAt} days in a row.`)),
    h('section', {},
      h('h3', {}, 'On a keyboard'),
      h('div', { class: 'keys' },
        h('span', {}, h('kbd', {}, '←'), ' ', h('kbd', {}, '→')), h('span', {}, 'Move between cards'),
        h('span', {}, h('kbd', {}, 'S'), ' ', h('kbd', {}, 'A'), ' ', h('kbd', {}, 'B'), ' ', h('kbd', {}, 'C'), ' ', h('kbd', {}, 'D')), h('span', {}, 'Put it in that tier'),
        h('span', {}, h('kbd', {}, 'Backspace')), h('span', {}, 'Take it back'),
        h('span', {}, h('kbd', {}, 'Enter')), h('span', {}, 'Lock it in'))),
    estimate && h('section', {},
      h('h3', {}, 'Who is the crowd?'),
      h('p', {}, 'For now the crowd’s numbers are our own estimates, not live votes. ', h('a', { href: 'about.html#crowd' }, 'How we set them'), '.')));
}

const shelfItem = (label, note, i, act) => h('button', { type: 'button', style: { '--k': COLOURS[i % 5] }, onclick: act }, h('b', {}, label), h('span', {}, note));

export function buildDecks({ today, practice, past, onToday, onDeck, onPast }) {
  const close = (fn) => () => { $('#decks').close(); fn(); };
  return fill('decks', 'Decks',
    today && h('section', {},
      h('h3', {}, 'Today'),
      h('div', { class: 'shelf' },
        shelfItem(today.deck.label, today.play ? `${today.play.score}%` : 'Play', 0, close(onToday)),
        today.play && shelfItem('Same list again', 'Unscored', 4, close(() => onDeck(today.deck, today.day))))),
    h('section', {},
      h('h3', {}, 'Practice decks'),
      h('p', {}, 'Play as often as you like. They don’t touch your streak or your record.'),
      h('div', { class: 'shelf' }, practice.map((deck, i) => shelfItem(deck.label, 'Practice', i, close(() => onDeck(deck, null)))))),
    h('section', {},
      h('h3', {}, 'Past drops'),
      past.length
        ? h('div', { class: 'shelf' }, past.map((p, i) => shelfItem(p.deck.label, p.play ? `${p.play.score}%` : 'Missed it', i + 1, close(() => onPast(p)))))
        : h('p', {}, 'The first drop is today’s, so there’s nothing on this shelf yet. Tomorrow there will be.')));
}

export function buildRecord(record, plays) {
  if (!record.played) {
    return fill('record', 'Your record',
      h('section', {}, h('p', {}, 'Nothing here yet. Play today’s list and your first result lands here.')));
  }
  const need = site.oracleAt;
  const lit = Math.min(record.streak, need);
  const more = need - record.streak;
  const tally = TIERS.map((t) => record.days.filter((d) => gradeFor(plays[d].score) === t).length);
  const stat = (name, value) => h('div', {}, h('dt', {}, name), h('dd', {}, value));
  return fill('record', 'Your record',
    h('section', {}, h('dl', { class: 'stats' },
      stat('Streak', record.streak), stat('Best', record.best), stat('Average', `${record.average}%`), stat('Played', record.played))),
    h('section', {},
      h('h3', {}, 'Oracle'),
      h('div', { class: 'cells', 'aria-hidden': 'true' }, Array.from({ length: need }, (_, i) => h('i', { class: i < lit ? 'on' : null }))),
      h('p', {}, more <= 0 ? `${record.streak} days in a row. The Oracle token is yours until you miss one.` : `${more} more ${more === 1 ? 'day' : 'days'} in a row and you’re an Oracle.`)),
    h('section', {},
      h('h3', {}, 'Where the crowd has put you'),
      h('div', { class: 'spread', role: 'img', 'aria-label': tally.map((n, i) => `${TIERS[i]} tier ${n}`).join(', ') },
        tally.map((n, i) => n > 0 && h('span', { 'data-t': i, style: { '--v': n } }, `${TIERS[i]} ×${n}`))),
      h('p', {}, `Best day so far: ${record.top}%.`)));
}

