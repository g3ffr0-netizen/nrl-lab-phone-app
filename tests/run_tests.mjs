import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { NRL_TEAMS_2027, ROUND_1_2027_SLATE, parseSportsbetPaste } from "../src/nrl-data.js";
import { stripTwoWayVig, calcEvAndKelly, computeLedgerStats } from "../src/kelly-engine.js";
import { estimateSuperCoachPriceChange } from "../src/supercoach-engine.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

// 1. Validate 18 teams (incl. Perth Bears) & 9 Round 1 2027 matches
assert.equal(NRL_TEAMS_2027.length, 18);
assert.ok(NRL_TEAMS_2027.includes("Perth Bears"));
assert.equal(ROUND_1_2027_SLATE.length, 9);

// 2. Validate Sportsbet copy-paste parser on real pasted snippet
const samplePaste = `
Parramatta Eels
1.61
Gold Coast Titans
2.32
Perth Bears
2.30
Manly Sea Eagles
1.63
`;
const parsed = parseSportsbetPaste(samplePaste);
assert.equal(parsed.length, 2);
assert.equal(parsed[0].home, "Parramatta Eels");
assert.equal(parsed[0].homeOdds, 1.61);
assert.equal(parsed[1].home, "Perth Bears");
assert.equal(parsed[1].awayOdds, 1.63);

// 3. Validate 2-way Vig Stripper & 0.10x Kelly Math
const vig = stripTwoWayVig(1.92, 1.92);
assert.ok(vig.valid);
assert.equal(vig.homeFairProb, 0.5);
assert.equal(vig.homeFairOdds, 2.0);
assert.ok(vig.vigPct > 4.0 && vig.vigPct < 4.5);

const goodBet = calcEvAndKelly({ bookieOdds: 2.30, fairProb: 0.48, bankroll: 1000, kellyFraction: 0.10 });
assert.ok(goodBet.evPct > 10.0);
assert.ok(goodBet.stake > 0 && goodBet.stake <= 25.0);

const badBet = calcEvAndKelly({ bookieOdds: 1.80, fairProb: 0.50, bankroll: 1000, kellyFraction: 0.10 });
assert.equal(badBet.stake, 0);
assert.equal(badBet.signal, "PASS");

// 4. Validate Ledger ROI & SuperCoach BE Engine
const ledgerStats = computeLedgerStats([
  { stake: 20, odds: 2.30, status: "win" },
  { stake: 20, odds: 1.90, status: "loss" },
]);
assert.equal(ledgerStats.profit, 6.0);
assert.equal(ledgerStats.roiPct, 15.0);

const sc = estimateSuperCoachPriceChange({ currentPrice: 285000, breakEven: 18, projectedScore: 68 });
assert.ok(sc.delta > 20000);

// 5. Offline PWA & Complete How-To Guide check (zero external CDNs in index.html)
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
assert.ok(!/https?:\/\//i.test(html), "index.html must have zero external CDNs");
assert.ok(html.includes("How to Use NRL Lab (Complete Guide)"));
assert.ok((html.match(/class="help-q"/g) || []).length >= 6, "Expected tap-friendly ? help badges");

console.log("ALL NRL LAB PHONE APP TESTS PASSED! (18 Teams incl. Perth Bears, Round 1 Parser, Vig Stripper, 0.10x Kelly, SuperCoach BE)");
