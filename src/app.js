import { ROUND_1_2027_SLATE, parseSportsbetPaste } from "./nrl-data.js";
import {
  stripTwoWayVig,
  calcEvAndKelly,
  loadLedger,
  saveLedger,
  computeLedgerStats,
} from "./kelly-engine.js";
import {
  estimateSuperCoachPriceChange,
  loadSuperCoachPlan,
  saveSuperCoachPlan,
} from "./supercoach-engine.js";

const SLATE_KEY = "nrllab_active_slate_v1";

function loadActiveSlate() {
  try {
    const raw = localStorage.getItem(SLATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    }
  } catch (_) {}
  return ROUND_1_2027_SLATE;
}

let activeSlate = loadActiveSlate();
let ledger = loadLedger();
let scPlan = loadSuperCoachPlan();

// DOM refs
const bankPill = document.getElementById("bankPill");
const matchList = document.getElementById("matchList");
const slateStatus = document.getElementById("slateStatus");
const pasteBox = document.getElementById("pasteBox");
const pasteInput = document.getElementById("pasteInput");

const calcMatch = document.getElementById("calcMatch");
const calcBookieOdds = document.getElementById("calcBookieOdds");
const calcFairProb = document.getElementById("calcFairProb");
const calcBankroll = document.getElementById("calcBankroll");
const calcKellyFrac = document.getElementById("calcKellyFrac");
const calcSharpHome = document.getElementById("calcSharpHome");
const calcSharpAway = document.getElementById("calcSharpAway");
const kellyResult = document.getElementById("kellyResult");
const kellyStatus = document.getElementById("kellyStatus");

function switchTab(tabId) {
  document.querySelectorAll(".nav-btn").forEach((x) => x.classList.toggle("active", x.dataset.tab === tabId));
  document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === tabId));
}

document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

// 1. Render 2027 Slate with automatic Vig Stripping
function renderSlate() {
  matchList.innerHTML = "";
  activeSlate.forEach((m) => {
    const vig = stripTwoWayVig(m.homeOdds, m.awayOdds);
    const card = document.createElement("div");
    card.className = "match-card";
    card.innerHTML = `
      <div class="match-meta">
        <span>${m.day}</span>
        <span class="vig-badge">Bookie Vig: ${vig.vigPct}%</span>
      </div>
      <div class="match-teams">
        <div class="team-box">
          <div class="team-name">${m.home}</div>
          <div class="team-odds">$${m.homeOdds.toFixed(2)}</div>
          <div class="team-fair">No-Vig: ${(vig.homeFairProb * 100).toFixed(1)}% ($${vig.homeFairOdds})</div>
        </div>
        <div class="vs-lbl">VS</div>
        <div class="team-box">
          <div class="team-name">${m.away}</div>
          <div class="team-odds">$${m.awayOdds.toFixed(2)}</div>
          <div class="team-fair">No-Vig: ${(vig.awayFairProb * 100).toFixed(1)}% ($${vig.awayFairOdds})</div>
        </div>
      </div>
      <div class="btn-row">
        <button class="btn btn-primary" data-pick="home" style="flex:1;min-height:36px;padding:6px 10px;font-size:12px;" type="button">EV Calc: ${m.home.split(" ").pop()} →</button>
        <button class="btn" data-pick="away" style="flex:1;min-height:36px;padding:6px 10px;font-size:12px;" type="button">EV Calc: ${m.away.split(" ").pop()} →</button>
      </div>
    `;
    card.querySelector('[data-pick="home"]').addEventListener("click", () => {
      calcMatch.value = `${m.home} (vs ${m.away})`;
      calcBookieOdds.value = m.homeOdds.toFixed(2);
      calcFairProb.value = (vig.homeFairProb * 100).toFixed(1);
      calcSharpHome.value = m.homeOdds.toFixed(2);
      calcSharpAway.value = m.awayOdds.toFixed(2);
      renderKelly();
      switchTab("tab-kelly");
    });
    card.querySelector('[data-pick="away"]').addEventListener("click", () => {
      calcMatch.value = `${m.away} (vs ${m.home})`;
      calcBookieOdds.value = m.awayOdds.toFixed(2);
      calcFairProb.value = (vig.awayFairProb * 100).toFixed(1);
      calcSharpHome.value = m.homeOdds.toFixed(2);
      calcSharpAway.value = m.awayOdds.toFixed(2);
      renderKelly();
      switchTab("tab-kelly");
    });
    matchList.appendChild(card);
  });
}

document.getElementById("btnTogglePaste").addEventListener("click", () => {
  pasteBox.style.display = pasteBox.style.display === "none" ? "flex" : "none";
});

document.getElementById("btnParsePaste").addEventListener("click", () => {
  const parsed = parseSportsbetPaste(pasteInput.value);
  if (!parsed.length) {
    slateStatus.textContent = "No NRL team + decimal odds pairs detected — paste the full Sportsbet round text!";
    return;
  }
  activeSlate = parsed;
  try { localStorage.setItem(SLATE_KEY, JSON.stringify(activeSlate)); } catch (_) {}
  pasteBox.style.display = "none";
  slateStatus.textContent = `✅ Loaded ${parsed.length} live matches from Sportsbet paste!`;
  renderSlate();
});

document.getElementById("btnResetR1").addEventListener("click", () => {
  activeSlate = ROUND_1_2027_SLATE;
  try { localStorage.removeItem(SLATE_KEY); } catch (_) {}
  pasteBox.style.display = "none";
  slateStatus.textContent = "Restored 2027 Round 1 Sportsbet slate (9 matches).";
  renderSlate();
});

// 2. EV & 0.10x Kelly Calculator
let lastCalcRes = null;

function renderKelly() {
  const odds = Number(calcBookieOdds.value);
  const fairProb = Number(calcFairProb.value) / 100;
  const bankroll = Number(calcBankroll.value);
  const kellyFraction = Number(calcKellyFrac.value);

  ledger.bankroll = bankroll;
  ledger.kellyFraction = kellyFraction;
  saveLedger(ledger);
  bankPill.textContent = `Bankroll: $${bankroll.toLocaleString()}`;

  const res = calcEvAndKelly({ bookieOdds: odds, fairProb, bankroll, kellyFraction });
  lastCalcRes = { ...res, odds, fairProbPct: +(fairProb * 100).toFixed(1) };

  const isGood = res.stake > 0;
  kellyResult.className = `result-box ${isGood ? "ev-good" : "ev-pass"}`;
  kellyResult.innerHTML = `
    <div style="font-size:16px;font-weight:900;color:${isGood ? "#6ee7b7" : "#fca5a5"};">${res.signal} · EV: ${res.evPct > 0 ? "+" : ""}${res.evPct}%</div>
    <div style="font-size:24px;font-weight:900;color:#fde68a;">Recommended Stake: $${res.stake.toFixed(2)}</div>
    <div class="hint">True Fair Odds: <strong>$${(1 / Math.max(0.01, fairProb)).toFixed(2)}</strong> · Full Kelly: ${res.fullKellyPct}% · Applied (${kellyFraction}× cap 2.5%): ${res.appliedPct}%</div>
  `;
}

[calcBookieOdds, calcFairProb, calcBankroll, calcKellyFrac].forEach((el) => el.addEventListener("input", renderKelly));

document.getElementById("btnStripSharp").addEventListener("click", () => {
  const v = stripTwoWayVig(calcSharpHome.value, calcSharpAway.value);
  if (v.valid) {
    calcFairProb.value = (v.homeFairProb * 100).toFixed(1);
    renderKelly();
    kellyStatus.textContent = `Applied Sharp Home No-Vig Probability (${calcFairProb.value}%, Vig stripped: ${v.vigPct}%).`;
  }
});

document.getElementById("btnStripSharpAway").addEventListener("click", () => {
  const v = stripTwoWayVig(calcSharpHome.value, calcSharpAway.value);
  if (v.valid) {
    calcFairProb.value = (v.awayFairProb * 100).toFixed(1);
    renderKelly();
    kellyStatus.textContent = `Applied Sharp Away No-Vig Probability (${calcFairProb.value}%, Vig stripped: ${v.vigPct}%).`;
  }
});

document.getElementById("btnLogCalcBet").addEventListener("click", () => {
  if (!lastCalcRes) return;
  const stake = lastCalcRes.stake > 0 ? lastCalcRes.stake : 10;
  ledger.bets.unshift({
    id: "b_" + Date.now(),
    date: new Date().toLocaleDateString(),
    label: calcMatch.value.trim() || "NRL Bet",
    odds: lastCalcRes.odds,
    stake,
    evPct: lastCalcRes.evPct,
    status: "pending",
  });
  saveLedger(ledger);
  renderLedger();
  kellyStatus.textContent = `✅ Logged $${stake.toFixed(2)} @ $${lastCalcRes.odds.toFixed(2)} to your offline Ledger!`;
});

// 3. SuperCoach Break-Even & Price Change
const scPrice = document.getElementById("scPrice");
const scBe = document.getElementById("scBe");
const scProj = document.getElementById("scProj");
const scResult = document.getElementById("scResult");
const scCaptain = document.getElementById("scCaptain");
const scVc = document.getElementById("scVc");
const scNotes = document.getElementById("scNotes");

function renderSuperCoach() {
  const r = estimateSuperCoachPriceChange({
    currentPrice: scPrice.value,
    breakEven: scBe.value,
    projectedScore: scProj.value,
  });
  const sign = r.delta >= 0 ? "+" : "-";
  scResult.className = `result-box ${r.delta >= 0 ? "ev-good" : "ev-pass"}`;
  scResult.innerHTML = `
    <div style="font-size:15px;font-weight:900;color:${r.delta >= 0 ? "#6ee7b7" : "#fca5a5"};">${r.signal}</div>
    <div style="font-size:22px;font-weight:900;color:#fde68a;">Est. Price Change: ${sign}$${Math.abs(r.delta).toLocaleString()}</div>
    <div class="hint">Projected New Price: <strong>$${r.newPrice.toLocaleString()}</strong></div>
  `;
}

[scPrice, scBe, scProj].forEach((el) => el.addEventListener("input", renderSuperCoach));

scCaptain.value = scPlan.captain || "";
scVc.value = scPlan.viceCaptain || "";
scNotes.value = scPlan.tradeNotes || "";
document.getElementById("btnSaveSc").addEventListener("click", () => {
  scPlan = { captain: scCaptain.value.trim(), viceCaptain: scVc.value.trim(), tradeNotes: scNotes.value.trim() };
  saveSuperCoachPlan(scPlan);
  document.getElementById("scStatus").textContent = "✅ SuperCoach Captain & Trade Plan saved offline!";
});

// 4. Betting Ledger
const ledgerList = document.getElementById("ledgerList");

function renderLedger() {
  const st = computeLedgerStats(ledger.bets);
  document.getElementById("stProfit").textContent = `${st.profit >= 0 ? "+" : "-"}$${Math.abs(st.profit).toFixed(0)}`;
  document.getElementById("stRoi").textContent = `${st.roiPct}%`;
  document.getElementById("stWinRate").textContent = `${st.winRatePct}%`;
  document.getElementById("stRecord").textContent = `${st.wins}-${st.losses} (${st.pending})`;

  ledgerList.innerHTML = "";
  if (!ledger.bets.length) {
    ledgerList.innerHTML = '<div class="hint">No bets logged yet — tap "Log This Bet" from the EV / Kelly tab!</div>';
    return;
  }
  ledger.bets.forEach((b, idx) => {
    const card = document.createElement("div");
    card.className = "match-card";
    card.innerHTML = `
      <div class="match-meta"><span>${b.date} · EV ${b.evPct >= 0 ? "+" : ""}${b.evPct}%</span><strong>${b.status.toUpperCase()}</strong></div>
      <div style="font-size:14px;font-weight:800;">${b.label}</div>
      <div class="hint">Stake: <strong>$${Number(b.stake).toFixed(2)}</strong> @ <strong>$${Number(b.odds).toFixed(2)}</strong></div>
      <div class="btn-row">
        <button class="btn btn-green" data-st="win" style="min-height:34px;padding:5px 10px;font-size:12px;" type="button">✅ Win</button>
        <button class="btn btn-danger" data-st="loss" style="min-height:34px;padding:5px 10px;font-size:12px;" type="button">❌ Loss</button>
        <button class="btn" data-st="del" style="min-height:34px;padding:5px 10px;font-size:12px;" type="button">✕</button>
      </div>
    `;
    card.querySelector('[data-st="win"]').addEventListener("click", () => { ledger.bets[idx].status = "win"; saveLedger(ledger); renderLedger(); });
    card.querySelector('[data-st="loss"]').addEventListener("click", () => { ledger.bets[idx].status = "loss"; saveLedger(ledger); renderLedger(); });
    card.querySelector('[data-st="del"]').addEventListener("click", () => { ledger.bets.splice(idx, 1); saveLedger(ledger); renderLedger(); });
    ledgerList.appendChild(card);
  });
}

document.getElementById("btnClearLedger").addEventListener("click", () => {
  ledger.bets = [];
  saveLedger(ledger);
  renderLedger();
});

// Guide Modal & Tap-Friendly ? Help Badges
const guideModal = document.getElementById("guideModal");
document.getElementById("btnOpenGuide").addEventListener("click", () => guideModal.classList.add("open"));
document.getElementById("btnCloseGuide").addEventListener("click", () => guideModal.classList.remove("open"));
document.getElementById("btnCloseGuideTop").addEventListener("click", () => guideModal.classList.remove("open"));
document.querySelectorAll("[data-guide-jump]").forEach((btn) => {
  btn.addEventListener("click", () => {
    guideModal.classList.remove("open");
    switchTab(btn.dataset.guideJump);
  });
});

const tipToast = document.getElementById("tipToast");
const tipText = document.getElementById("tipText");
let tipHideTimer = null;

document.querySelectorAll(".help-q").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    tipText.textContent = btn.dataset.tip || "";
    tipToast.classList.add("show");
    if (tipHideTimer) clearTimeout(tipHideTimer);
    tipHideTimer = setTimeout(() => tipToast.classList.remove("show"), 7500);
  });
});
document.getElementById("btnCloseTip").addEventListener("click", () => {
  tipToast.classList.remove("show");
  if (tipHideTimer) clearTimeout(tipHideTimer);
});

// Boot
calcBankroll.value = String(ledger.bankroll || 1000);
calcKellyFrac.value = String(ledger.kellyFraction || 0.10);
renderSlate();
renderKelly();
renderSuperCoach();
renderLedger();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
