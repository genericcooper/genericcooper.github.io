// The result as text to paste and as a picture to save. Neither one shows
// where any card went.

import { strip, TIERS } from './score.js?v=d8a0d498';
import { fitLines } from './type.js?v=d8a0d498';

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

const COLOURS = ['#ff9c97', '#ffae59', '#ffcc99', '#cc99cc', '#9999ff'];
const DARK = ['#4d2f2d', '#4d341b', '#4d3d2e', '#3d2e3d', '#2e2e4d'];
const DEEP = ['#221312', '#22160a', '#1f1811', '#1b121b', '#131322'];
const CREAM = '#fff1d9';
const CAP = 0.859; // height of an Antonio capital, in ems

export async function drawPicture(canvas, { day, deck, result, tokens, code, line, site = siteName() }) {
  await document.fonts.load('600 100px Antonio').catch(() => {});
  const W = 1080;
  const H = 1350;
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  const grade = TIERS.indexOf(result.grade);
  const flood = COLOURS[grade];
  const M = 44; // margin
  const RAIL = 92;
  const BAR = 54;
  const LIP = 14;
  const font = (px) => { g.font = `600 ${px}px Antonio, "Arial Narrow", Impact, sans-serif`; };
  const widthAt = (str, px) => { font(px); return g.measureText(str).width; };
  const text = (str, x, y, px, colour, align = 'left') => {
    font(px);
    g.fillStyle = colour;
    g.textAlign = align;
    g.textBaseline = 'alphabetic';
    g.fillText(str, x, y);
  };
  const box = (x, y, w, hgt, corners) => {
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, w, hgt, corners);
    else g.rect(x, y, w, hgt);
  };

  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  const top = M;
  const foot = H - M;
  const left = M;
  const right = W - M;

  // Frame: rail and bars in the grade's colour, corner to corner.
  g.fillStyle = flood;
  box(left, top, right - left, foot - top, [96, 27, 27, 96]);
  g.fill();
  g.fillStyle = '#000';
  box(left + RAIL, top + BAR, right - left - RAIL + 4, foot - top - BAR * 2, [44, 0, 0, 44]);
  g.fill();

  // Rail: the five tiers, yours lit.
  const r0 = top + 170;
  const r1 = foot - 170;
  g.fillStyle = '#000';
  g.fillRect(left, r0 - 12, RAIL, r1 - r0 + 24);
  const step = (r1 - r0 + 10) / 5;
  TIERS.forEach((t, i) => {
    g.fillStyle = i === grade ? COLOURS[i] : DARK[i];
    g.fillRect(left, r0 + step * i, RAIL, step - 10);
    text(t, left + RAIL - 16, r0 + step * (i + 1) - 26, 50, i === grade ? '#000' : CREAM, 'right');
    if (i === grade) {
      g.fillStyle = CREAM;
      g.fillRect(left + RAIL, r0 + step * i, LIP - 2, step - 10);
    }
  });

  // Labels cut into the bars.
  const start = left + 170;
  const end = right - 62;
  const cut = (str, y, colour, room = 0) => {
    // The right-hand one gives way: it shrinks to what the left one leaves.
    const px = room ? Math.min(46, (46 * (room - 36)) / widthAt(str, 46)) : 46;
    const w = widthAt(str, px) + 36;
    const x0 = room ? end - w : start;
    g.fillStyle = '#000';
    g.fillRect(x0, y - 1, w, BAR + 2);
    text(str, x0 + 18, y + BAR / 2 + (px * CAP) / 2, px, colour);
    return end - (x0 + w) - 40;
  };
  // A picture gets passed around without its caption, so the address goes on it.
  const topRoom = cut(`TIERDROP #${day}`, top, flood);
  cut(site ? site.toUpperCase() : code, top, CREAM, topRoom);
  const footRoom = cut(`${result.matches} OF 8 WITH THE CROWD`, foot - BAR, flood);
  if (site) cut(code, foot - BAR, CREAM, footRoom);

  // The gauge: the panel fills to your score.
  const sx = left + RAIL + LIP;
  const sy = top + BAR + LIP;
  const sw = W - sx;
  const sh = foot - top - (BAR + LIP) * 2;
  const level = sy + sh * (1 - result.score / 100);
  const x = sx + 50;
  const inner = right - x - 8;

  const paint = (colour) => {
    // Category, sized to the panel.
    const fit = fitLines(deck.label, inner, 268, 3);
    let y = sy + 50;
    fit.lines.forEach((words, i) => {
      const px = fit.sizes[i];
      if (i) y += Math.min(px, fit.sizes[i - 1]) * 0.11;
      y += px * CAP;
      text(words, x - px * 0.035, y, px, colour);
    });

    // From the bottom up: what you earned, the strip, the number.
    let base = sy + sh - 48;
    const earned = [tokens.includes('hot') && `HOT TAKE ×${result.dissents}`, tokens.includes('basic') && 'BASIC', tokens.includes('oracle') && 'ORACLE'].filter(Boolean).join('   ');
    const closing = [line?.toUpperCase(), earned].filter(Boolean);
    for (const words of closing.reverse()) {
      const px = Math.min(56, (inner / widthAt(words, 100)) * 100);
      text(words, x - 1, base, px, colour);
      base -= px * CAP + 24;
    }
    const cells = strip(result);
    const gap = 14;
    const cell = 60;
    base -= cell + 4;
    cells.forEach((d, i) => {
      const cx = x + i * (cell + gap);
      g.fillStyle = colour;
      g.strokeStyle = colour;
      g.lineWidth = 6;
      if (d === 0) g.fillRect(cx, base, cell, cell);
      else {
        g.strokeRect(cx + 3, base + 3, cell - 6, cell - 6);
        if (d === 1) g.fillRect(cx, base + cell / 2, cell, cell / 2);
      }
    });
    base -= 30;
    text('CROWD MATCH', x - 2, base, 74, colour);
    base -= 74 * CAP + 34;
    const num = `${result.score}%`;
    const room = base - y - 40;
    const px = Math.min((inner / widthAt(num, 100)) * 100, room / CAP);
    text(num, x - px * 0.035, base, px, colour);
  };

  g.save();
  box(sx, sy, sw, sh, [40, 0, 0, 40]);
  g.clip();
  g.fillStyle = DEEP[grade];
  g.fillRect(sx, sy, sw, sh);
  paint(flood);
  g.beginPath();
  g.rect(sx, level, sw, sy + sh - level);
  g.clip();
  g.fillStyle = flood;
  g.fillRect(sx, level, sw, sh);
  paint('#000');
  g.restore();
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
