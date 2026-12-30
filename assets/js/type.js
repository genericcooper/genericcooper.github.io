// Poster type: breaks a title into lines and sizes each one to the same width,
// choosing the break that fills the space best.

import { h } from './dom.js?v=45e67359';

const FONT = '600 100px Antonio, "Arial Narrow", Impact, sans-serif';
const CAP = 0.86; // height of a capital, in ems
const GAP = 0.055; // space between lines, as a share of the smaller line

let pen;
function widthOf(text) {
  pen ||= document.createElement('canvas').getContext('2d');
  pen.font = FONT;
  return pen.measureText(text).width / 100;
}

export function fitLines(text, boxW, boxH, maxLines = 4) {
  const words = text.replace(/\u00ad/g, '').toUpperCase().split(' ');
  let best = null;
  for (let mask = 0; mask < 1 << (words.length - 1); mask += 1) {
    const lines = [words[0]];
    for (let i = 1; i < words.length; i += 1) {
      if ((mask >> (i - 1)) & 1) lines.push(words[i]);
      else lines[lines.length - 1] += ` ${words[i]}`;
    }
    if (lines.length > maxLines) continue;
    let sizes = lines.map((line) => boxW / widthOf(line));
    // Keep neighbours related: no line more than 2.4 times its smallest.
    const least = Math.min(...sizes);
    sizes = sizes.map((s) => Math.min(s, least * 2.4));
    const gaps = sizes.slice(1).reduce((sum, s, i) => sum + Math.min(s, sizes[i]) * GAP * 2, 0);
    const total = sizes.reduce((sum, s) => sum + s * CAP, 0) + gaps;
    const scale = Math.min(1, boxH / total);
    const area = lines.reduce((sum, line, i) => sum + widthOf(line) * sizes[i] * scale * sizes[i] * scale * CAP, 0);
    const smallest = Math.min(...sizes) * scale;
    const value = area / (boxW * boxH) + smallest / boxH;
    if (!best || value > best.value) best = { value, lines, sizes: sizes.map((s) => s * scale) };
  }
  return best;
}

export function setPoster(el, text) {
  const draw = () => {
    const w = el.clientWidth;
    const hgt = el.clientHeight;
    if (!w || !hgt) return;
    const fit = fitLines(text, w, hgt);
    el.replaceChildren(...fit.lines.map((line, i) => {
      const size = fit.sizes[i];
      const above = i ? Math.min(size, fit.sizes[i - 1]) * GAP * 2 : 0;
      return h('span', { class: 'fitline', style: { 'font-size': `${size.toFixed(2)}px`, 'margin-top': `${above.toFixed(2)}px` } }, h('span', {}, line));
    }));
  };
  draw();
  el._refit?.disconnect();
  el._refit = new ResizeObserver(draw);
  el._refit.observe(el);
}
