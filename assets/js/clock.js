// Calendar maths. Everything is based on the player's local date, and compared
// through UTC so daylight-saving changes can't add or drop a day.

const DAY_MS = 86400000;

const utc = (y, m, d) => Date.UTC(y, m, d);

export function dayNumber(now, launch) {
  const [y, m, d] = launch.split('-').map(Number);
  const today = utc(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today - utc(y, m - 1, d)) / DAY_MS) + 1;
}

export function dateOfDay(day, launch) {
  const [y, m, d] = launch.split('-').map(Number);
  return new Date(y, m - 1, d + day - 1);
}

export function msToMidnight(now) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now;
}

export function countdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const two = (n) => String(n).padStart(2, '0');
  return `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}

export function shortDate(date) {
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export function longDate(date) {
  return date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}
