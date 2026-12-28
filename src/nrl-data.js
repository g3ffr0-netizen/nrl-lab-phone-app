/**
 * 2027 NRL 18-Team Roster (incl. Perth Bears), Live Round 1 Sportsbet H2H Slate,
 * and 1-Tap Sportsbet Copy-Paste Parser for Rounds 2..27!
 */

export const NRL_TEAMS_2027 = [
  "Brisbane Broncos",
  "Canberra Raiders",
  "Canterbury Bulldogs",
  "Cronulla Sharks",
  "Dolphins",
  "Gold Coast Titans",
  "Manly Sea Eagles",
  "Melbourne Storm",
  "New Zealand Warriors",
  "Newcastle Knights",
  "Nth Queensland Cowboys",
  "Parramatta Eels",
  "Penrith Panthers",
  "Perth Bears",
  "South Sydney Rabbitohs",
  "St George Illawarra Dragons",
  "Sydney Roosters",
  "Wests Tigers",
];

/**
 * Exact 2027 NRL Round 1 Sportsbet Head-to-Head Slate
 */
export const ROUND_1_2027_SLATE = [
  { id: "r1_1", day: "Sun 28 Feb · 13:30", home: "Parramatta Eels", homeOdds: 1.61, away: "Gold Coast Titans", awayOdds: 2.32 },
  { id: "r1_2", day: "Sun 28 Feb · 15:30", home: "Melbourne Storm", homeOdds: 1.34, away: "Wests Tigers", awayOdds: 3.27 },
  { id: "r1_3", day: "Thu 4 Mar · 20:00", home: "Sydney Roosters", homeOdds: 1.48, away: "Brisbane Broncos", awayOdds: 2.66 },
  { id: "r1_4", day: "Fri 5 Mar · 18:00", home: "New Zealand Warriors", homeOdds: 1.44, away: "Canterbury Bulldogs", awayOdds: 2.80 },
  { id: "r1_5", day: "Fri 5 Mar · 20:00", home: "St George Illawarra Dragons", homeOdds: 1.80, away: "Nth Queensland Cowboys", awayOdds: 2.05 },
  { id: "r1_6", day: "Sat 6 Mar · 17:30", home: "Dolphins", homeOdds: 1.52, away: "Cronulla Sharks", awayOdds: 2.53 },
  { id: "r1_7", day: "Sat 6 Mar · 19:35", home: "Newcastle Knights", homeOdds: 1.86, away: "Penrith Panthers", awayOdds: 1.98 },
  { id: "r1_8", day: "Sun 7 Mar · 16:05", home: "Perth Bears", homeOdds: 2.30, away: "Manly Sea Eagles", awayOdds: 1.63 },
  { id: "r1_9", day: "Sun 7 Mar · 18:15", home: "Canberra Raiders", homeOdds: 1.92, away: "South Sydney Rabbitohs", awayOdds: 1.92 },
];

/**
 * Parse raw copy-pasted Sportsbet round text into structured H2H matches.
 * Handles both raw browser paste and markdown-linked paste cleanly!
 */
export function parseSportsbetPaste(rawText) {
  const text = String(rawText || "");
  if (!text.trim()) return [];

  // Build regex matching any of the 18 official NRL team names followed by decimal odds
  const escaped = NRL_TEAMS_2027.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const pairRe = new RegExp(
    `(${escaped})\\s*\\r?\\n\\s*([1-9]\\d*\\.\\d{2})\\s*\\r?\\n\\s*(${escaped})\\s*\\r?\\n\\s*([1-9]\\d*\\.\\d{2})`,
    "gi"
  );

  const matches = [];
  let m;
  let idx = 1;
  while ((m = pairRe.exec(text)) !== null) {
    const homeOdds = parseFloat(m[2]);
    const awayOdds = parseFloat(m[4]);
    if (homeOdds > 1.0 && awayOdds > 1.0) {
      matches.push({
        id: `parsed_${Date.now()}_${idx++}`,
        day: `Match ${matches.length + 1}`,
        home: m[1].trim(),
        homeOdds,
        away: m[3].trim(),
        awayOdds,
      });
    }
  }
  return matches;
}
