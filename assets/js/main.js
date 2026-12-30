// The game itself: one screen that moves from poster, to cards, to the reveal,
// to your result.

import site from '../../site.config.js?v=bfa2d669';
import { dayNumber, dateOfDay, msToMidnight, countdown, longDate, shortDate } from './clock.js?v=bfa2d669';
import { loadBook, deckForDay, practiceDecks, isEstimate } from './data.js?v=bfa2d669';
import { TIERS, scoreDeck, tokensFor } from './score.js?v=bfa2d669';
import * as store from './store.js?v=bfa2d669';
import { $, $$, h, say } from './dom.js?v=bfa2d669';
import { pacer, reduced } from './motion.js?v=bfa2d669';
import { setPoster } from './type.js?v=bfa2d669';
import { createBoard } from './board.js?v=bfa2d669';
import { play, setSound, soundOn } from './sound.js?v=bfa2d669';
import { mountLanding, renderHero, renderShare, renderSplit, verdict } from './results.js?v=bfa2d669';
import { saveFile } from './share.js?v=bfa2d669';
import { buildPlus } from './plus.js?v=bfa2d669';
import { dress } from './avatar.js?v=bfa2d669';
import { cardButton } from './card.js?v=bfa2d669';
import { buildHow, buildDecks, buildRecord, openSheet, sheetOpen } from './sheets.js?v=bfa2d669';
import { showAd, hideAd, breakBetweenRounds } from './ads.js?v=bfa2d669';

const ui = Object.fromEntries(['hero', 'share', 'boardHead', 'boardNote', 'board', 'poster', 'barTitle', 'barFill', 'barRead', 'footLabel', 'footFill', 'footRead', 'crate', 'prompt', 'count', 'hand', 'log', 'lamp', 'split', 'next', 'notice'].map((id) => [id, $(`#${id}`)]));
const FLOODS = ['var(--tang)', 'var(--lilac)', 'var(--salmon)', 'var(--peri)', 'var(--tan)'];

let book;
let today; // day number on the player's calendar
let round = null; // the list in play or on show
let phase = 'loading';
let reading = null; // pacer while the crowd is being read
let lampAct = null;

const board = createBoard({ desk: $('.desk'), root: ui.board, hand: ui.hand }, {
  onPick: askAbout,
  onChange: onPlaced,
  focusLamp: () => ui.lamp.focus({ preventScroll: true }),
  onInspect: (id) => $(`#card-${id}`)?.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' }),
});

/* ---------- small parts ---------- */

function setPhase(name) {
  phase = name;
  document.body.dataset.state = name;
  // While cards are out, the title in the frame is the page's main heading.
  const heading = name === 'play' || name === 'reveal';
  if (heading) {
    ui.barTitle.setAttribute('role', 'heading');
    ui.barTitle.setAttribute('aria-level', '1');
  } else {
    ui.barTitle.removeAttribute('role');
    ui.barTitle.removeAttribute('aria-level');
  }
}

const dayCode = (date) => {
  const start = Date.UTC(date.getFullYear(), 0, 0);
  const n = Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - start) / 86400000);
  return `${date.getFullYear()}.${String(n).padStart(3, '0')}`;
};

function setBar({ title, read, fill }) {
  if (title !== undefined) ui.barTitle.textContent = title;
  if (read !== undefined) ui.barRead.textContent = read;
  if (fill !== undefined) ui.barFill.style.setProperty('--f', fill);
}

function setFoot({ label, read, fill = 1 }) {
  ui.footLabel.textContent = label;
  ui.footRead.textContent = read;
  ui.footFill.style.setProperty('--f', fill);
}

function setLamp({ cap, sub, mode = '', warm = 0, act = null }) {
  $('.lamp__cap', ui.lamp).textContent = cap;
  $('.lamp__sub', ui.lamp).textContent = sub;
  ui.lamp.classList.toggle('is-lit', mode === 'lit');
  ui.lamp.classList.toggle('is-running', mode === 'running');
  ui.lamp.style.setProperty('--warm', mode === 'lit' ? 1 : warm);
  if (mode) ui.lamp.style.removeProperty('--glow');
  else ui.lamp.style.setProperty('--glow', `rgb(${169 + 250 * warm}, ${130 + 270 * warm}, ${82 + 250 * warm})`);
  ui.lamp.setAttribute('aria-disabled', String(!act));
  lampAct = act;
}

// Anywhere on the board also skips the reveal.
ui.board.addEventListener('click', () => { if (phase === 'reveal') reading?.skip(); });

ui.lamp.addEventListener('click', (e) => {
  if (lampAct) {
    lampAct(e);
    return;
  }
  if (phase === 'play') {
    const n = board.left();
    say(`${n} ${n === 1 ? 'card still needs' : 'cards still need'} a tier.`);
    if (!reduced()) board.shake(ui.hand);
  }
});

function notice(...content) {
  ui.notice.hidden = !content.length;
  ui.notice.replaceChildren(...content);
}

/* ---------- clock ---------- */

let last = performance.now();
function tick() {
  const now = performance.now();
  const dt = Math.min(1.5, (now - last) / 1000);
  last = now;
  if (phase === 'play' && round && !document.hidden && !sheetOpen()) {
    round.seconds += dt;
    showClock();
  }
  const ms = msToMidnight(new Date());
  const face = $('.next__clock');
  if (face) setDigits(face, countdown(ms));
  if (phase === 'soon') setDigits($('.next__clock') || ui.footRead, countdown(dateOfDay(1, book.launch) - new Date()));
  if (book && dayNumber(new Date(), book.launch) !== today) turnOver();
}

function showClock() {
  const left = site.timerSeconds - round.seconds;
  const s = Math.ceil(Math.abs(left));
  const read = `${left < 0 ? '+' : ''}${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  if (ui.barRead.textContent !== read) setBar({ read, fill: Math.max(0, left / site.timerSeconds).toFixed(4) });
}

// Fixed-width digits, so the countdown doesn't shuffle sideways.
function setDigits(el, text) {
  if (el.dataset.now === text) return;
  el.dataset.now = text;
  el.replaceChildren(...[...text].map((c) => h('i', { class: c === ':' ? 'c' : null }, c)));
}

// Midnight. Anyone mid-game finishes the list they started and keeps the
// result on screen; everyone else gets the new list.
let late = false;
function turnOver() {
  if (phase === 'play' || phase === 'reveal') {
    late = true;
    return;
  }
  if (phase === 'results' && (late || round.practice || round.day !== today)) {
    today = dayNumber(new Date(), book.launch);
    late = false;
    return;
  }
  start();
  notice('A new list just dropped.');
}

/* ---------- screens ---------- */

function start() {
  notice();
  today = dayNumber(new Date(), book.launch);
  // Looking ahead at a later list works on your own machine only.
  const ask = Number(new URLSearchParams(location.search).get('day'));
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const day = local && ask > 0 ? ask : today;

  const deck = deckForDay(book, day);
  if (!deck) {
    soon();
    return;
  }
  round = { day, deck, practice: false, seconds: 0, date: dateOfDay(day, book.launch) };
  const done = store.playFor(day);
  if (done && deck.items.every((i) => done.picks[i.id] !== undefined)) {
    showDay(day, deck, done);
    return;
  }
  const live = store.liveFor(day);
  if (live && live.started) {
    round.seconds = Number(live.seconds) || 0;
    begin(live.picks);
    return;
  }
  poster();
}

addEventListener('resize', () => { ui.crate.style.minHeight = ''; });

function clearResults() {
  ui.crate.style.minHeight = '';
  for (const el of [ui.hero, ui.share, ui.boardHead, ui.split, ui.next]) {
    el.hidden = true;
    el.replaceChildren(...(el === ui.boardHead ? el.children : []));
  }
  hideAd('result');
  ui.crate.hidden = false;
  $('.crate__done')?.remove();
  ui.log.hidden = true;
  ui.log.replaceChildren();
  ui.hand.hidden = false;
}



function topicIcon(emoji) {
  const tile = h('canvas', { class:'topic', width:26, height:26, 'aria-hidden':'true' }, emoji);
  const pen = tile.getContext('2d');
  if (!pen) return h('span',{class:'topic','aria-hidden':'true'},emoji);
  pen.textAlign='center';
  pen.textBaseline='middle';
  pen.font='20px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  pen.fillText(emoji,13,14,23);
  return tile;
}

function poster() {
  setPhase('intro');
  clearResults();
  board.clear();
  const { deck, practice, day } = round;
  ui.poster.hidden = false;
  ui.poster.style.removeProperty('--flood');
  const title = h('h1', { class: 'poster__title', 'aria-label': deck.label });
  title.append(h('span',{class:'fitline'},deck.label));
  ui.poster.replaceChildren(topicIcon(deck.emoji),
    h('div',{class:'topicText'},title,h('p',{class:'poster__sub'},deck.sub)),
    h('div',{class:'dateTag'},deck.plus?'Plus':practice?'Practice':'Day '+day,h('small',{},deck.plus?'Goal '+deck.goal+'%':practice?'Free play':round.date.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'}))));
  setBar({ title: practice ? 'Practice' : `Drop ${String(day).padStart(3, '0')}`, read: dayCode(practice ? new Date() : round.date), fill: 1 });
  const roomy = matchMedia('(min-width: 640px)').matches;
  setFoot({ label: practice ? 'Unscored' : (roomy ? longDate : shortDate)(round.date), read: practice ? '' : `Streak ${store.streakAt(today)}` });

  ui.prompt.replaceChildren(h('i', {}, 'Eight cards.'), ' ', h('i', {}, 'Five tiers.'), ' ', h('i', {}, 'One crowd.'));
  ui.count.textContent = '';
  ui.hand.replaceChildren();
  ui.hand.hidden = true;
  setLamp({ cap: 'Drop in', sub: deck.plus ? 'Reach '+deck.goal+'% · Streak safe' : practice ? 'Practice round. It won’t be scored.' : `About ${site.timerSeconds} seconds · 8 cards`, mode: 'lit', act: deal });
  showAd('leaderboard');
}

async function deal(e) {
  const byKeyboard = e?.detail === 0;
  const colour = '#ffd440';
  const origin = ui.poster.getBoundingClientRect();
  if (!round.practice) store.saveLive({ day: round.day, picks: {}, seconds: 0, started: true });
  begin({}, { dealt: true });
  board.lock();
  board.dealFrom(origin, colour).then(() => {
    if (phase !== 'play') return;
    board.unlock();
    if (byKeyboard) board.focusFirst();
  });
  ui.poster.hidden = true;
}

// Put the cards out, fresh or part-way through.
function begin(picks, { dealt = false } = {}) {
  setPhase('play');
  hideAd('leaderboard');
  window.scrollTo({top: 0, behavior: 'instant'});
  clearResults();
  // Hold the rack at its full height while cards leave it, so the board beside
  // it never shifts under the pointer.
  board.load(round.deck.items);
  if (matchMedia('(min-width: 640px)').matches) ui.crate.style.minHeight = `${Math.ceil(ui.crate.getBoundingClientRect().height)}px`;
  if (Object.keys(picks).length) board.load(round.deck.items, picks);
  if (!dealt) {
    ui.poster.hidden = true;
    board.unlock();
  }
  setBar({ title: round.deck.label });
  last = performance.now();
  ui.barRead.textContent = '';
  showClock();
  showProgress();
  askAbout(board.picked);
  say(`${round.deck.label}. ${board.left()} cards to place.`);
}

function askAbout(id) {
  if (phase !== 'play') return;
  const card = round.deck.items.find((i) => i.id === id);
  if (card) ui.prompt.textContent = `Where does “${card.label}” go?`;
  else if (board.left() === 0) ui.prompt.textContent = 'Happy with that?';
  else ui.prompt.textContent = 'Pick a card, then a tier';
}

function showProgress() {
  const left = board.left();
  ui.count.textContent = left ? `${left} left` : '';
  setFoot({ label: `${8 - left} of 8 placed`, read: round.deck.plus ? 'Goal '+round.deck.goal+'%' : round.practice ? 'Practice' : `Drop ${String(round.day).padStart(3, '0')}`, fill: (8 - left) / 8 });
  ui.hand.hidden = left === 0;
  $('.crate__done')?.remove();
  if (!left) ui.hand.after(h('p', { class: 'crate__done' }, 'Nothing is final yet. Drag a card to another tier, or tap it and tap the tier.'));
  if (left) setLamp({ cap: 'Lock it in', sub: `${left} ${left === 1 ? 'card' : 'cards'} to go`, warm: ((8 - left) / 8) * 0.34 });
  else {
    if (!ui.lamp.classList.contains('is-lit')) play('lit');
    setLamp({ cap: 'Lock it in', sub: 'All eight placed. Move any you like first.', mode: 'lit', act: lockIn });
  }
}

function onPlaced(picks) {
  if (!round.practice) store.saveLive({ day: round.day, picks, seconds: Math.round(round.seconds), started: true });
  showProgress();
  askAbout(board.picked);
}

/* ---------- the reveal ---------- */

async function lockIn() {
  const picks = board.picks;
  board.lock();
  setPhase('reveal');
  const { deck, day, practice } = round;
  const result = scoreDeck(deck.items, picks);
  if (!practice) {
    const mine = { picks, score: result.score, matches: result.matches, seconds: Math.round(round.seconds), at: new Date().toISOString() };
    const kept = store.savePlay(day, mine);
    if (kept !== mine) {
      showDay(day, deck, kept);
      notice('This list was already locked in, in another tab. The first go is the one that counts.');
      return;
    }
  }

  const pace = pacer();
  reading = pace;
  const order = result.cards.slice().sort((a, b) => a.wild - b.wild || a.pick - b.pick);
  const byId = Object.fromEntries(deck.items.map((i) => [i.id, i]));
  ui.prompt.textContent = 'Reading the crowd';
  ui.count.textContent = '';
  $('.crate__done')?.remove();
  ui.hand.hidden = true;
  ui.log.hidden = false;
  setBar({ title: 'Crowd match', read: '', fill: 0 });
  ui.lamp.style.setProperty('--p', 0);
  setLamp({ cap: 'Reading…', sub: 'Tap to skip', mode: 'running', act: () => pace.skip() });
  ui.board.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });

  let points = 0;
  let matches = 0;
  await pace.wait(520);
  for (const [i, card] of order.entries()) {
    if (card.wild) {
      ui.prompt.textContent = 'And the wildcard';
      await pace.wait(380);
      await board.waver(card, pace);
    }
    board.settle(card, { quick: pace.hurried });
    points += card.points;
    matches += card.match;
    if (!pace.hurried) play(card.match ? 'match' : 'miss', matches);
    ui.log.append(h('li', {},
      h('span', { class: 'chip', 'data-t': card.top }, TIERS[card.top]),
      h('b', {}, byId[card.id].label),
      h('span', {}, card.match ? (card.wild ? 'Called it, ×2' : 'With you') : `You said ${TIERS[card.pick]}`)));
    setBar({ fill: (points / result.max).toFixed(4), read: `${matches} of ${i + 1}` });
    ui.lamp.style.setProperty('--p', ((i + 1) / 8).toFixed(3));
    await pace.wait(card.wild ? 900 : 430);
  }
  await pace.wait(500);
  reading = null;
  showResults({ result, animate: true });
}

/* ---------- results ---------- */

function showDay(day, deck, saved) {
  board.load(deck.items, saved.picks);
  const result = scoreDeck(deck.items, saved.picks);
  for (const card of result.cards) board.settle(card, { quick: true });
  round = { day, deck, practice: false, seconds: saved.seconds || 0, date: dateOfDay(day, book.launch) };
  showResults({ result, animate: false });
}

async function showResults({ result, animate }) {
  const { deck, day, practice, seconds } = round;
  const streak = practice ? 0 : store.streakAt(day);
  const view = {
    day,
    deck,
    result,
    practice,
    seconds,
    streak,
    tokens: tokensFor(result, streak, site),
    code: dayCode(practice ? new Date() : round.date),
    seed: day || deck.id.length,
  };

  setPhase('results');
  ui.poster.hidden = true;
  ui.crate.hidden = true;
  board.lock();
  setBar({ title: deck.label, read: view.code, fill: 1 });
  setFoot({ label: 'Dashed: where you had it', read: '' });

  ui.hero.hidden = false;
  const hero = renderHero(ui.hero, view);
  mountLanding($('.gauge', ui.hero), TIERS.indexOf(result.grade), animate);
  ui.share.hidden = practice;
  if (!practice) renderShare(ui.share, view);
  ui.boardHead.hidden = false;
  ui.boardNote.replaceChildren(...(isEstimate(book) ? ['Crowd numbers are our estimates for now, not live votes. ', h('a', { href: 'about.html#crowd' }, 'More on that')] : ['Tap a card to see how the crowd split.']));
  ui.split.hidden = false;
  renderSplit(ui.split, view);
  renderNext(practice);
  if(deck.plus){
    const best=Math.max(store.prefs()[deck.id]??0,result.score);
    store.setPref(deck.id,best);
    ui.next.firstChild.textContent='Plus challenge · Your daily streak is safe.';
    ui.next.querySelector('button').textContent='More challenges';
    ui.next.querySelector('button').dataset.open='challenges';
    ui.share.hidden=false;
    ui.share.replaceChildren(h('p',{},'Plus challenge · '+result.score+'% · Target '+deck.goal+'% · Best '+best+'%'),
      h('div',{class:'pills'},cardButton(view),h('button',{class:'pill',onclick:()=>practise(deck)},'Retry')));
  }
  hideAd('leaderboard');
  showAd('result');

  window.scrollTo({ top: 0, behavior: 'auto' });
  const [line, why] = verdict(result, view.seed);
  if (animate) {
    const head = $('#heroScore');
    head.tabIndex = -1;
    head.focus({ preventScroll: true });
    say(`${result.score}% Crowd Match. ${why} ${line}`);
    await hero.rise();
  } else hero.show();

  if (!practice && dayNumber(new Date(), book.launch) !== day && day === today) {
    notice('It’s past midnight and a new list has dropped. ', h('button', { type: 'button', onclick: start }, 'Go to it'));
  }
}

function renderNext(practice) {
  ui.next.hidden = false;
  const decks = h('button', { class: 'pill pill--lilac', type: 'button', 'data-open': 'decks' }, practice ? 'Another deck' : 'Practice decks');
  if (practice) {
    const done = store.playFor(today);
    ui.next.replaceChildren(
      h('p', {}, 'That one was just for practice.'),
      h('div', { class: 'pills' }, decks, today > 0 && h('button', { class: 'pill pill--tan', type: 'button', onclick: start }, done ? 'Back to today’s result' : 'Play today’s list')));
    return;
  }
  const clockFace = h('p', { class: 'next__clock', role: 'timer', 'aria-label': 'Time until the next list' });
  setDigits(clockFace, countdown(msToMidnight(new Date())));
  ui.next.replaceChildren(
    clockFace,
    h('p', {}, 'until the next list. It drops at midnight, your time.'),
    h('div', { class: 'pills' }, decks, h('a', { class: 'pill pill--line', 'data-idea': true, href: ideaLink() }, 'Suggest a list')));
}

/* ---------- before launch, and when things go wrong ---------- */

function soon() {
  setPhase('soon');
  round = null;
  clearResults();
  board.clear();
  ui.poster.hidden = false;
  ui.poster.style.setProperty('--flood', FLOODS[0]);
  const title = h('h1', { class: 'poster__title', 'aria-label': 'First list soon' });
  ui.poster.replaceChildren(title, h('p', { class: 'poster__sub' }, `The first list drops on ${longDate(dateOfDay(1, book.launch))}.`));
  setPoster(title, 'First list soon');
  setBar({ title: 'Drop 001', read: '', fill: 0 });
  setFoot({ label: 'First drop in', read: countdown(dateOfDay(1, book.launch) - new Date()), fill: 0 });
  ui.prompt.textContent = 'Warm up while you wait';
  ui.count.textContent = '';
  ui.hand.hidden = true;
  setLamp({ cap: 'Practice decks', sub: 'Play as many as you like', mode: 'lit', act: () => open('decks') });
}

function trouble() {
  setPhase('trouble');
  ui.poster.hidden = false;
  ui.poster.style.setProperty('--flood', FLOODS[2]);
  const title = h('h1', { class: 'poster__title', 'aria-label': 'No list yet' });
  ui.poster.replaceChildren(title, h('p', { class: 'poster__sub' }, 'Today’s list didn’t load. Check your connection and try again.'));
  setPoster(title, 'No list yet');
  setBar({ title: 'TierDrop', read: '', fill: 0 });
  ui.prompt.textContent = 'Nothing to deal';
  ui.hand.hidden = true;
  setLamp({ cap: 'Try again', sub: 'Fetch today’s list', mode: 'lit', act: boot });
}

/* ---------- sheets ---------- */

function practise(deck, day) {
  breakBetweenRounds().then(() => {
    notice();
    round = { day: day || null, deck, practice: true, seconds: 0, date: new Date() };
    poster();
    window.scrollTo({ top: 0 });
  });
}

function open(id) {
  if (!book) return;
  if (id === 'how') buildHow(isEstimate(book));
  const challenges=id==='challenges';
  if(challenges)id='plus';
  if (id === 'plus') buildPlus(store.plays(), book, today, practise, (...args)=>{
    clearResults();
    showDay(...args);
  });
  if (id === 'record') {
    buildRecord(store.record(today), store.plays());
    const status=h('p',{role:'status'});
    const input=h('input',{type:'file',accept:'.json,application/json',hidden:true});
    input.addEventListener('change', async () => {
      const file=input.files[0];
      if(!file) return;
      try {
        if(file.size>2000000) throw new Error('Oversized');
        store.restoreProgress(await file.text(),today,n=>deckForDay(book,n),scoreDeck);
        location.reload();
      } catch {
        status.textContent='Couldn’t import this save. Check the file and browser storage. Your current results are unchanged.';
        input.value='';
      }
    });
    const download=()=>saveFile(new File([store.transferData()],'TierDrop-save.json',{type:'application/json'}));
    $('#record .sheet__in').append(h('section',{},h('h3',{},'Move your streak'),
      h('p',{},'Save a private copy of your picks and progress. Import adds missing days and keeps existing games. This page reloads after import.'),
      h('div',{class:'pills'},h('button',{type:'button',class:'pill',onclick:download},'Save file'),
        h('button',{type:'button',class:'pill',onclick:()=>input.click()},'Import file')),input,status));
  }
  if (id === 'decks') {
    const deck = deckForDay(book, today);
    const past = [];
    for (let d = today - 1; d >= 1 && past.length < 30; d -= 1) past.push({ day: d, deck: deckForDay(book, d), play: store.playFor(d) });
    buildDecks({
      today: deck && { deck, day: today, play: store.playFor(today) },
      practice: practiceDecks(book),
      past,
      onToday: start,
      onDeck: practise,
      onPast: (p) => {
        if (p.play && p.deck.items.every((i) => p.play.picks[i.id] !== undefined)) {
          clearResults();
          showDay(p.day, p.deck, p.play);
        } else practise(p.deck, p.day);
      },
    });
  }
  openSheet(id);
  if(challenges)$('#plus [data-tab=Challenges]').click();
}

document.addEventListener('click', (e) => {
  const opener = e.target.closest('[data-open]');
  if (opener) open(opener.dataset.open);
});

const ideaLink = () => `mailto:${site.email}?subject=${encodeURIComponent('TierDrop idea')}&body=${encodeURIComponent('You should tier: ')}`;
for (const a of $$('[data-idea]')) a.href = ideaLink();

const soundButton = $('#sound');
soundButton.addEventListener('click', () => {
  setSound(!soundOn());
  soundButton.setAttribute('aria-pressed', String(soundOn()));
});

/* ---------- go ---------- */

async function boot() {
  store.load();
  dress();
  soundButton.setAttribute('aria-pressed', String(soundOn()));
  try {
    // Lines are measured to fit, so the lettering has to be here first.
    const lettering = Promise.race([document.fonts.load('400 40px Jersey').catch(() => {}), new Promise((r) => { setTimeout(r, 1500); })]);
    [book] = await Promise.all([loadBook(), lettering]);
  } catch {
    trouble();
    return;
  }
  start();
  const panel=new URLSearchParams(location.search).get('plus');
  if(panel){
    open('plus');
    $$('#plus [data-tab]').find(b=>b.dataset.tab.toLowerCase()===panel.toLowerCase())?.click();
  }
}

boot();
setInterval(tick, 250);
document.addEventListener('visibilitychange', () => {
  last = performance.now();
  if (!document.hidden) tick();
});
// Finished in another tab: show that result here too.
addEventListener('storage', () => {
  store.load();
  if(store.prefs().noAds){hideAd('leaderboard');hideAd('result')}
  if (round && !round.practice && (phase === 'intro' || phase === 'play') && store.playFor(round.day)) start();
});
addEventListener('pagehide', () => {
  if (phase === 'play' && round && !round.practice) store.saveLive({ day: round.day, picks: board.picks, seconds: Math.round(round.seconds), started: true });
});

