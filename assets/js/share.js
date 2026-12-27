// The result as text to paste and as a picture to save. Neither one shows
// where any card went.

import { strip, TIERS } from './score.js';

const SQUARES = ['🟩', '🟨', '⬛']; // same tier as the crowd, one away, further off
const TOKENS = { hot: '🌶️ Hot Take', basic: '☕ Basic', oracle: '🔮 Oracle' };

export function siteUrl() {
  return (location.origin + location.pathname).replace(/index\.html$/, '');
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
const CREAM = '#fff1d9';

function round(g, x, y, w, hgt, radii) {
  g.beginPath();
  g.roundRect(x, y, w, hgt, radii);
}

export async function drawPicture(canvas, { day, deck, result, tokens, streak, code }) {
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
  const caps = (px) => `600 ${px}px Antonio, "Arial Narrow", Impact, sans-serif`;
  const text = (str, x, y, px, colour, align = 'left') => {
    g.font = caps(px);
    g.fillStyle = colour;
    g.textAlign = align;
    g.textBaseline = 'alphabetic';
    g.fillText(str, x, y);
    return g.measureText(str).width;
  };

  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);

  const top = M;
  const foot = H - M;
  const left = M;
  const right = W - M;

  // Frame: rail and bars in the grade's colour, corner to corner.
  g.fillStyle = flood;
  round(g, left, top, right - left, foot - top, [96, 27, 27, 96]);
  g.fill();
  g.fillStyle = '#000';
  round(g, left + RAIL, top + BAR, right - left - RAIL + 4, foot - top - BAR * 2, [44, 0, 0, 44]);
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
  const cut = (str, x, y, colour, align = 'left') => {
    g.font = caps(46);
    const w = g.measureText(str).width + 36;
    const x0 = align === 'left' ? x : x - w;
    g.fillStyle = '#000';
    g.fillRect(x0, y - 1, w, BAR + 2);
    text(str, x0 + 18, y + 46.5, 46, colour);
    return w;
  };
  cut(`TIERDROP #${day}`, left + 210, top, flood);
  cut(code, right - 62, top, CREAM, 'right');
  cut(`${result.matches} OF 8 WITH THE CROWD`, left + 210, foot - BAR, flood);

  // The gauge: the panel fills to your score.
  const sx = left + RAIL + LIP;
  const sy = top + BAR + LIP;
  const sw = W - sx;
  const sh = foot - top - (BAR + LIP) * 2;
  g.save();
  round(g, sx, sy, sw, sh, [40, 0, 0, 40]);
  g.clip();
  g.fillStyle = '#17100a';
  g.fillRect(sx, sy, sw, sh);
  const level = sy + sh * (1 - result.score / 100);

  const paint = (colour) => {
    const x = sx + 52;
    const inner = right - x - 6;
    let y = sy + 96;
    // Category, up to two lines.
    let px = 76;
    g.font = caps(px);
    const words = deck.label.toUpperCase().split(' ');
    let lines = [words.join(' ')];
    if (g.measureText(lines[0]).width > inner) {
      let best = null;
      for (let i = 1; i < words.length; i += 1) {
        const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
        const w = Math.max(...pair.map((l) => g.measureText(l).width));
        if (!best || w < best.w) best = { w, pair };
      }
      if (best) lines = best.pair;
      const widest = Math.max(...lines.map((l) => g.measureText(l).width));
      px = Math.min(px, (px * inner) / widest);
    }
    for (const line of lines) {
      text(line, x - 3, y, px, colour);
      y += px * 1.03;
    }
    // The number, as wide as the panel.
    const num = `${result.score}%`;
    g.font = caps(100);
    const size = Math.min(520, (inner / g.measureText(num).width) * 100);
    const base = sy + sh - 300;
    text(num, x - size * 0.03, base, size, colour);
    text('CROWD MATCH', x - 2, base + 104, 76, colour);
    // Strip: closest to furthest.
    const cells = strip(result);
    const cell = 58;
    cells.forEach((d, i) => {
      const cx = x + i * (cell + 14);
      const cy = base + 146;
      g.strokeStyle = colour;
      g.fillStyle = colour;
      g.lineWidth = 6;
      if (d === 0) g.fillRect(cx, cy, cell, cell);
      else {
        g.strokeRect(cx + 3, cy + 3, cell - 6, cell - 6);
        if (d === 1) g.fillRect(cx, cy + cell / 2, cell, cell / 2);
      }
    });
    const extra = [tokens.includes('basic') && 'BASIC', tokens.includes('hot') && `HOT TAKE ×${result.dissents}`, tokens.includes('oracle') && 'ORACLE', streak > 1 && `${streak} DAYS RUNNING`].filter(Boolean).join('   ');
    if (extra) text(extra, x - 1, base + 268, 42, colour);
  };

  paint(flood);
  g.save();
  g.beginPath();
  g.rect(sx, level, sw, sy + sh - level);
  g.clip();
  g.fillStyle = flood;
  g.fillRect(sx, level, sw, sh);
  paint('#000');
  g.restore();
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
