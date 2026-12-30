import { prefs } from './store.js?v=bfa2d669';
// Ad slots. With no ids in ads.config.js this file does nothing at all: no
// scripts load, no space is taken. See README.md for where each slot sits.

import config from '../../ads.config.js?v=bfa2d669';
import { $$, h } from './dom.js?v=bfa2d669';

const LOCAL = /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname) || location.protocol === 'file:';
const PREVIEW = new URLSearchParams(location.search).get('ads') === 'preview';
const LIVE = !!config.client && (LOCAL ? config.allowOnLocalhost :
  location.protocol==='https:' && location.hostname===config.host && !location.hostname.endsWith('.github.io'));

let loading = null;

function loadScript() {
  loading ||= new Promise((resolve) => {
    window.adsbygoogle = window.adsbygoogle || [];
    const script = h('script', {
      async: true,
      crossorigin: 'anonymous',
      src: `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(config.client)}`,
      'data-ad-frequency-hint': config.h5Games?.enabled ? config.h5Games.frequencyHint : null,
    });
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false); // blocked: carry on without ads
    document.head.append(script);
  });
  return loading;
}

// Give a slot its exact size first, so nothing jumps when the ad arrives.
export function showAd(name) {
  const slot = config.slots[name];
  if (document.body.dataset.state !== (name==='result'?'results':'intro') || prefs().noAds || !slot || (!PREVIEW && !(LIVE && slot.unit))) return false;
  for (const el of $$(`[data-ad="${name}"]`)) {
    if (el.dataset.blocked) continue;
    const parent=el.parentElement.parentElement;
    const style=getComputedStyle(parent);
    const room=parent.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
    if (el.dataset.filled) {
      el.hidden = Number(el.dataset.width)>room;
      continue;
    }
    const [w, hgt] = innerWidth >= slot.wideFrom && room>=slot.wide[0] ? slot.wide : slot.narrow;
    if(w>room)continue;
    el.dataset.width=String(w);
    const box = h('div', { class: 'ad__box', style: { '--w': `${w}px`, '--h': `${hgt}px` } });
    el.replaceChildren(h('p', { class: 'ad__label' }, 'Advertisement'), box);

    el.classList.toggle('is-preview', PREVIEW);
    el.dataset.filled = 'true';
    el.hidden = false;
    if (PREVIEW) {
      box.textContent = `Reserved ad space ${w} × ${hgt}`;
      continue;
    }
    box.append(h('ins', { class: 'adsbygoogle', style: { display: 'inline-block', width: `${w}px`, height: `${hgt}px` }, 'data-ad-client': config.client, 'data-ad-slot': slot.unit }));
    const giveUp = () => {
      el.hidden = true;
      el.dataset.blocked = 'true';
    };
    loadScript().then((ok) => {
      if(el.hidden || prefs().noAds || !el.getClientRects().length){
        el.hidden=true;
        delete el.dataset.filled;
        el.replaceChildren();
        return;
      }
      if (!ok) {
        giveUp();
        return;
      }
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch { giveUp(); }
    });
  }
  return true;
}

export function hideAd(name) {
  for (const el of $$(`[data-ad="${name}"]`)) el.hidden = true;
}

// AdSense for games: an optional break between practice rounds. The game never
// waits more than a moment for it, and carries on if it's blocked.
export async function breakBetweenRounds() {
  if (PREVIEW || prefs().noAds || !LIVE || !config.h5Games?.enabled) return;
  const ready = await Promise.race([loadScript(), new Promise((r) => { setTimeout(() => r(false), 1200); })]);
  if (!ready) return;
  await new Promise((resolve) => {
    let started = false;
    const bail = setTimeout(() => { if (!started) resolve(); }, 1500);
    window.adsbygoogle.push({
      type: 'next',
      name: 'practice-round',
      beforeAd: () => { started = true; },
      adBreakDone: () => { clearTimeout(bail); resolve(); },
    });
  });
}
