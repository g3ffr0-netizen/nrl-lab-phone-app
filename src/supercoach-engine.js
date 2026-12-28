/**
 * SuperCoach NRL Break-Even (BE), Price Change Estimator & Weekly Trade/Captain Planner.
 */

const SC_KEY = "nrllab_supercoach_v1";

/**
 * Estimate next-round SuperCoach price change using the classic 3-round rolling formula.
 */
export function estimateSuperCoachPriceChange({
  currentPrice = 350000,
  breakEven = 35,
  projectedScore = 65,
  magicNumber = 5600,
}) {
  const price = Math.max(150000, Number(currentPrice));
  const be = Number(breakEven);
  const proj = Number(projectedScore);
  const mn = Math.max(4000, Number(magicNumber));

  // Classic SuperCoach approximation: ~$450–$500 per point over BE (mn / 12.2)
  const dollarsPerPt = mn / 12.2;
  const delta = Math.round(((proj - be) * dollarsPerPt) / 100) * 100;
  const newPrice = Math.max(160000, price + delta);

  let signal = "HOLD";
  if (delta >= 25000) signal = "🔥 STRONG BUY / CASH COW BOOM";
  else if (delta >= 10000) signal = "✅ BUY / HOLD (RISING)";
  else if (delta <= -20000) signal = "🔻 SELL / AVOID (BLEEDING CASH)";
  else if (delta < 0) signal = "⚠️ WATCH (PEAKED)";

  return { delta, newPrice, signal };
}

export function loadSuperCoachPlan() {
  try {
    const raw = localStorage.getItem(SC_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return {
    captain: "Nathan Cleary",
    viceCaptain: "Harry Grant",
    tradeNotes: "Round 1 watchlist: target cheap Perth Bears / Tigers cash cows with 60+ min roles.",
  };
}

export function saveSuperCoachPlan(plan) {
  try {
    localStorage.setItem(SC_KEY, JSON.stringify(plan));
  } catch (_) {}
}
