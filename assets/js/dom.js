// Tiny DOM helpers. Text always goes in as text, never as markup.

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'style') for (const [k, v] of Object.entries(value)) el.style.setProperty(k, v);
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

let speaker;
export function say(text) {
  speaker ||= $('#live');
  speaker.textContent = '';
  // A beat apart, so repeated messages are still read out.
  setTimeout(() => { speaker.textContent = text; }, 40);
}

let toastTimer;
export function toast(text) {
  $('.toast')?.remove();
  clearTimeout(toastTimer);
  document.body.append(h('div', { class: 'toast' }, text));
  toastTimer = setTimeout(() => $('.toast')?.remove(), 2600);
}
