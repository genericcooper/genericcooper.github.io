// Everything the game remembers lives in this browser under one key.
// If storage is blocked or full the game still runs, it just forgets.

const KEY = 'tierdrop.v1';

const blank = () => ({ v: 1, plays: {}, live: null, prefs: { sound: false } });

let memory = null;

function sane(raw) {
  const data = blank();
  if (!raw || typeof raw !== 'object') return data;
  if (raw.plays && typeof raw.plays === 'object') {
    for (const [day, play] of Object.entries(raw.plays)) {
      if (/^\d+$/.test(day) && play && typeof play === 'object' && play.picks && Number.isFinite(play.score)) {
        data.plays[day] = play;
      }
    }
  }
  if (raw.live && typeof raw.live === 'object' && raw.live.picks) data.live = raw.live;
  if (raw.prefs && typeof raw.prefs === 'object') data.prefs = { ...data.prefs, ...raw.prefs };
  return data;
}

export function load() {
  try {
    memory = sane(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    memory = memory || blank();
  }
  return memory;
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(memory));
  } catch {
    /* private mode or full: keep going in memory */
  }
}

const data = () => memory || load();

export const plays = () => data().plays;
export const playFor = (day) => data().plays[day] || null;

// One scored go per day. The first result stands, even if a second tab is open.
export function savePlay(day, play) {
  load();
  if (!data().plays[day]) data().plays[day] = play;
  if (data().live && data().live.day === day) data().live = null;
  save();
  return data().plays[day];
}

export const liveFor = (day) => {
  const live = data().live;
  return live && live.day === day ? live : null;
};

// Always re-read before writing: another tab may have saved a result since.
export function saveLive(live) {
  load();
  data().live = live;
  save();
}

export const prefs = () => data().prefs;

export function setPref(name, value) {
  load();
  data().prefs[name] = value;
  save();
}

// Streaks are counted from the saved days, so they can't drift out of step.
export function streakAt(today, all = plays()) {
  let day = all[today] ? today : today - 1;
  let n = 0;
  while (all[day]) {
    n += 1;
    day -= 1;
  }
  return n;
}

export function record(today) {
  const all = plays();
  const days = Object.keys(all).map(Number).sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let prev = null;
  for (const day of days) {
    run = prev !== null && day === prev + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  const scores = days.map((d) => all[d].score);
  const average = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
  return { days, played: days.length, best, streak: streakAt(today, all), average, top: scores.length ? Math.max(...scores) : null };
}

// A player can move progress between origins without sending picks to a server.
export function transferData() {
  const {plays,live,prefs}=load();
  return JSON.stringify({v:1,game:'TierDrop',plays,live,prefs:{sound:!!prefs.sound}});
}

export function restoreProgress(text,today,deckFor,scoreDeck) {
  const source=JSON.parse(text);
  const valid=ok=>{if(!ok) throw new Error('Invalid save')};
  valid(source?.game==='TierDrop' && source.v===1 && typeof source.prefs?.sound==='boolean');
  valid(source.plays && typeof source.plays==='object' && !Array.isArray(source.plays));
  const current=load();
  const merged={...current,plays:{...current.plays}};
  const check=(day,entry,complete)=>{
    valid(Number.isInteger(day) && day>0 && day<=today && entry?.picks && typeof entry.picks==='object' && !Array.isArray(entry.picks));
    valid(Number.isFinite(entry.seconds) && entry.seconds>=0);
    const deck=deckFor(day);
    const picks={};
    for(const [id,t] of Object.entries(entry.picks)){
      valid(deck.items.some(c=>c.id===id) && Number.isInteger(t) && t>=0 && t<5);
      picks[id]=t;
    }
    if(!complete) return {day,picks,seconds:entry.seconds,started:true};
    valid(Object.keys(picks).length===deck.items.length);
    const {score,matches}=scoreDeck(deck.items,picks);
    valid(score===entry.score && matches===entry.matches);
    return {picks,score,matches,seconds:entry.seconds};
  };
  for(const [key,value] of Object.entries(source.plays)){
    valid(/^[1-9][0-9]*$/.test(key));
    const entry=check(Number(key),value,true);
    if(!merged.plays[key] && current.live?.day!==Number(key)) merged.plays[key]=entry;
  }
  if(source.live!=null){
    const active=check(source.live.day,source.live,false);
    if(active.day===today && !merged.plays[today] && current.live?.day!==today) merged.live=active;
  }
  if(!current.live && !Object.keys(current.plays).length) merged.prefs={...merged.prefs,sound:source.prefs.sound};
  localStorage.setItem(KEY,JSON.stringify(merged));
  memory=merged;
}
