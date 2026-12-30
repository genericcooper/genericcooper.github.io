import { avatar } from './avatar.js?v=1ad4b441';
// The result as text to paste and as a picture to save. Neither one shows
// where any card went.

import { strip, TIERS } from './score.js?v=1ad4b441';

const SQUARES = ['🟩', '🟨', '⬛']; // same tier as the crowd, one away, further off
const TOKENS = { hot: '🌶️ Hot Take', basic: '☕ Basic', oracle: '🔮 Oracle' };

export function siteUrl() {
  return (location.origin + location.pathname).replace(/index\.html$/, '');
}

// The address as it goes on the picture. Nothing while testing on this machine.
export function siteName() {
  if (!location.hostname || /^(localhost|127\.|10\.|192\.168\.|\[)/.test(location.hostname)) return '';
  return siteUrl().replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
}

export function shareLines({ day, deck, result, tokens, streak }) {
  const extras = tokens.map((t) => (t === 'hot' ? `${TOKENS.hot} ×${result.dissents}` : TOKENS[t]));
  if (streak > 1) extras.push(`🔥 ${streak} days`);
  return [
    `TIERDROP #${day} — ${result.score}% Crowd Match`,
    `${deck.emoji} ${deck.label}`,
    strip(result).map((d) => SQUARES[d]).join(''),
    extras.join('  ') || null,
    siteUrl(),
  ].filter(Boolean);
}

export const takeText = (label, tier, day) => `${label}: ${TIERS[tier]} tier. I said what I said.\nTIERDROP #${day} ${siteUrl()}`;

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers, or a page not served over https.
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:0;opacity:0';
    document.body.append(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    area.remove();
    return ok;
  }
}

/* ---------- picture ---------- */

export async function drawPicture(canvas, { day, deck, result, tokens, code, line, site = siteName(), bare=false }) {
  const art = async name => {
    const image = new Image();
    image.src = name==='float'?avatar():new URL('../img/'+name+'.png?v=1ad4b441',import.meta.url);
    await image.decode();
    return image;
  };
  const [world,logo,hero]=await Promise.all([art('world'),art('logo'),art('float'),document.fonts.load('400 100px Jersey')]);
  canvas.width=1080;
  canvas.height=1350;
  const g=canvas.getContext('2d');
  g.imageSmoothingEnabled=false;
  const box=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
  const ink='#1c1139',paper='#fff1d6';
  const text=(words,x,y,size,width,color=ink)=>{
    g.font=size+'px Jersey, sans-serif';
    g.font=Math.min(size,size*width/Math.max(1,g.measureText(words).width))+'px Jersey, sans-serif';
    g.fillStyle=color;
    g.fillText(words,x,y);
  };
  g.drawImage(world,0,0,1080,680);
  g.drawImage(logo,328,12,424,111);
  if(!bare)g.drawImage(hero,457,194,165,220);
  g.drawImage(world,0,145,360,80,0,620,1080,730);
  box(51,454,990,813,ink);box(39,438,990,813,ink);box(49,448,970,791,paper);
  text(deck.plus?'PLUS QUEST':'TIERDROP #'+day,85,521,57,300);
  text(site.toUpperCase(),423,521,45,550);
  box(85,545,898,7,ink);
  text(deck.label,85,653,100,898);
  text(result.score+'%',77,884,300,620);
  box(752,696,212,204,ink);box(760,704,196,188,['#ffd551','#a2ec72','#ffac6b','#d4a0ff','#ff826d'][TIERS.indexOf(result.grade)]);
  text(result.grade,812,857,185,110);
  text('CROWD MATCH',87,949,68,600);
  strip(result).forEach((d,i)=>{
    const x=87+113*i;
    box(x,982,98,72,ink);box(x+6,988,86,60,['#76ce72','#ffab52','#6a5585'][d]);
    if(d===1)box(x+6,988,86,30,paper);
  });
  text(line || 'Eight cards. Five tiers. One crowd.',85,1131,64,896);
  text(code,85,1200,47,280);
  text(tokens.map(t=>t==='hot'?'HOT TAKE ×'+result.dissents:t.toUpperCase()).join('  +  '),425,1200,47,545);
  return canvas;
}

export async function pictureFile(info) {
  const canvas = await drawPicture(document.createElement('canvas'), info);
  const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/png'); });
  return new File([blob], `tierdrop-${info.day}.png`, { type: 'image/png' });
}

export function saveFile(file) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
