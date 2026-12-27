// Scoring. Pure functions, no DOM.
//
// Each card is worth the share of the crowd that agrees with you, measured
// against the crowd's most popular tier for that card. Agree with the most
// popular tier and the card is worth a full point; pick a tier half as popular
// and it's worth half. The wildcard pays double, but only if you call it.
//
// The scaling matters: with believable splits, a plain average of "share of
// people who agree" tops out near 40%, so nobody could ever reach 100%.

export const TIERS = ['S', 'A', 'B', 'C', 'D'];

export const topTier = (crowd) => crowd.indexOf(Math.max(...crowd));

export function scoreCard(item, pick) {
  const top = topTier(item.crowd);
  const match = pick === top;
  const credit = item.crowd[pick] / item.crowd[top];
  return {
    id: item.id,
    pick,
    top,
    match,
    wild: !!item.wild,
    share: item.crowd[pick],
    distance: Math.abs(pick - top),
    points: item.wild && match ? 2 : credit,
  };
}

export function scoreDeck(items, picks) {
  const cards = items.map((item) => scoreCard(item, picks[item.id]));
  const max = cards.reduce((sum, c) => sum + (c.wild ? 2 : 1), 0);
  const points = cards.reduce((sum, c) => sum + c.points, 0);
  const matches = cards.filter((c) => c.match).length;
  let score = Math.round((points / max) * 100);
  // 100 is kept for a perfect card, never reached by rounding up.
  if (matches === cards.length) score = 100;
  else score = Math.min(99, score);
  return { cards, points, max, score, matches, dissents: cards.length - matches, grade: gradeFor(score) };
}

// Same steps as a school report: 90, 80, 70, 60.
export function gradeFor(score) {
  if (score >= 90) return 'S';
  if (score >= 80) return 'A';
  if (score >= 70) return 'B';
  if (score >= 60) return 'C';
  return 'D';
}

export function tokensFor(result, streak, rules) {
  const tokens = [];
  if (result.matches === result.cards.length) tokens.push('basic');
  if (result.dissents >= rules.hotTakeAt) tokens.push('hot');
  if (streak >= rules.oracleAt) tokens.push('oracle');
  return tokens;
}

// The share strip runs from closest to furthest, not in card order, so it
// can't be read back as anyone's list.
export function strip(result) {
  return result.cards
    .map((c) => Math.min(c.distance, 2))
    .sort((a, b) => a - b);
}
