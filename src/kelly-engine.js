/**
 * NRL Lab Quantitative Betting Engine:
 *  - 2-Way Overround / Vig Stripper (Proportional Normalization)
 *  - Expected Value (EV %) Calculation
 *  - Safe 0.10x Fractional Kelly Staking (with 2.5% hard single-bet safety cap)
 *  - Offline Bankroll & Bet Ledger
 */

const LEDGER_KEY = "nrllab_bet_ledger_v1";

export function stripTwoWayVig(homeOdds, awayOdds) {
  const h = Number(homeOdds);
  const a = Number(awayOdds);
  if (!(h > 1.0 && a > 1.0)) {
    return { valid: false, vigPct: 0, homeFairProb: 0.5, awayFairProb: 0.5, homeFairOdds: 2.0, awayFairOdds: 2.0 };
  }
  const impH = 1 / h;
  const impA = 1 / a;
  const overround = impH + impA;
  const vigPct = +((overround - 1) * 100).toFixed(2);
  const homeFairProb = impH / overround;
  const awayFairProb = impA / overround;
  return {
    valid: true,
    vigPct,
    homeFairProb,
    awayFairProb,
    homeFairOdds: +(1 / homeFairProb).toFixed(2),
    awayFairOdds: +(1 / awayFairProb).toFixed(2),
  };
}

export function calcEvAndKelly({
  bookieOdds,
  fairProb,
  bankroll = 1000,
  kellyFraction = 0.10,
  maxBetPct = 0.025,
}) {
  const odds = Number(bookieOdds);
  const p = Math.max(0.01, Math.min(0.99, Number(fairProb)));
  const bank = Math.max(0, Number(bankroll));
  const b = odds - 1;
  if (!(b > 0)) {
    return { evPct: -100, fullKellyPct: 0, stake: 0, signal: "PASS" };
  }

  // EV per $1 staked = p * odds - 1
  const ev = p * odds - 1;
  const evPct = +(ev * 100).toFixed(2);

  // Full Kelly f* = (b*p - q) / b
  const q = 1 - p;
  const fullKelly = Math.max(0, (b * p - q) / b);
  const appliedFraction = Math.min(maxBetPct, fullKelly * kellyFraction);
  const stake = ev > 0.015 ? +(bank * appliedFraction).toFixed(2) : 0;

  let signal = "PASS";
  if (evPct >= 4.0) signal = "STRONG +EV";
  else if (evPct >= 1.5) signal = "+EV VALUE";
  else if (evPct > 0) signal = "THIN EDGE (PASS)";

  return {
    evPct,
    fullKellyPct: +(fullKelly * 100).toFixed(2),
    appliedPct: +(appliedFraction * 100).toFixed(2),
    stake,
    signal,
  };
}

export function loadLedger() {
  try {
    const raw = localStorage.getItem(LEDGER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.bets)) return parsed;
    }
  } catch (_) {}
  return { bankroll: 1000, kellyFraction: 0.10, bets: [] };
}

export function saveLedger(ledger) {
  try {
    localStorage.setItem(LEDGER_KEY, JSON.stringify(ledger));
  } catch (_) {}
}

export function computeLedgerStats(bets) {
  let staked = 0;
  let profit = 0;
  let wins = 0;
  let losses = 0;
  let pending = 0;

  for (const bet of bets || []) {
    const s = Number(bet.stake || 0);
    const o = Number(bet.odds || 0);
    if (bet.status === "win") {
      wins++;
      staked += s;
      profit += s * (o - 1);
    } else if (bet.status === "loss") {
      losses++;
      staked += s;
      profit -= s;
    } else {
      pending++;
    }
  }
  const settled = wins + losses;
  const roiPct = staked > 0 ? +((profit / staked) * 100).toFixed(1) : 0;
  const winRatePct = settled > 0 ? +((wins / settled) * 100).toFixed(1) : 0;
  return {
    staked: +staked.toFixed(2),
    profit: +profit.toFixed(2),
    roiPct,
    winRatePct,
    wins,
    losses,
    pending,
  };
}
