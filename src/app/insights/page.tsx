import Link from "next/link";
import { getCollections, serialize } from "@/lib/mongodb";
import { Player, Match } from "@/lib/types";
import { Sparkles } from "lucide-react";
import { formatDate, daysSince, winRate } from "@/lib/utils";

async function computeInsights() {
  const { players, matches } = await getCollections();
  const allPlayers = serialize(await players.find({}).toArray()) as unknown as Player[];
  const allMatches: Match[] = serialize(await matches.find({}).sort({ date: -1 }).toArray());

  if (allPlayers.length === 0 || allMatches.length === 0) return null;

  const playerMap = new Map(allPlayers.map((p) => [p._id, p]));
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86_400_000);
  const sevenDaysAgo = new Date(Date.now() - 7 * 86_400_000);
  const monthMatches = allMatches.filter((m) => new Date(m.date) >= thirtyDaysAgo);

  // 1. Most active all time
  const activityCount = new Map<string, number>();
  for (const p of allPlayers) activityCount.set(p._id, p.wins + p.losses);
  const mostActiveAll = allPlayers.sort((a, b) => (b.wins + b.losses) - (a.wins + a.losses))[0];

  // 2. Most active this month
  const monthActivity = new Map<string, number>();
  for (const m of monthMatches) {
    monthActivity.set(m.player1Id, (monthActivity.get(m.player1Id) ?? 0) + 1);
    monthActivity.set(m.player2Id, (monthActivity.get(m.player2Id) ?? 0) + 1);
  }
  const mostActiveMonth = [...monthActivity.entries()]
    .sort((a, b) => b[1] - a[1])[0];

  // 3. Biggest upset (underdog won, sorted by rating diff)
  const upsets = allMatches
    .map((m) => {
      const p1IsWinner = m.winnerId === m.player1Id;
      const winnerRating = p1IsWinner ? m.player1RatingBefore : m.player2RatingBefore;
      const loserRating = p1IsWinner ? m.player2RatingBefore : m.player1RatingBefore;
      const diff = loserRating - winnerRating; // positive = underdog won
      return { match: m, diff };
    })
    .filter((u) => u.diff > 50)
    .sort((a, b) => b.diff - a.diff);
  const biggestUpset = upsets[0] ?? null;

  // 4. Current hot streak (all active streaks > 2)
  const hotStreaks = allPlayers
    .filter((p) => p.currentStreak >= 3)
    .sort((a, b) => b.currentStreak - a.currentStreak);

  // 5. Silent assassin: top 3 by rating, hasn't played in 14+ days
  const sortedByRating = [...allPlayers].sort((a, b) => b.rating - a.rating);
  const silentAssassin = sortedByRating
    .slice(0, Math.min(5, sortedByRating.length))
    .find((p) => daysSince(p.lastMatchDate) > 14 && p.wins + p.losses >= 5);

  // 6. Head-to-head: closest rivalry (most matches, closest win%)
  type H2HKey = string;
  const h2hMap = new Map<H2HKey, { p1Id: string; p2Id: string; p1Name: string; p2Name: string; p1Wins: number; p2Wins: number }>();
  for (const m of allMatches) {
    const key = [m.player1Id, m.player2Id].sort().join(":");
    const [aId, bId] = key.split(":");
    const aName = playerMap.get(aId)?.name ?? "";
    const bName = playerMap.get(bId)?.name ?? "";
    const existing = h2hMap.get(key) ?? { p1Id: aId, p2Id: bId, p1Name: aName, p2Name: bName, p1Wins: 0, p2Wins: 0 };
    if (m.winnerId === aId) existing.p1Wins++;
    else existing.p2Wins++;
    h2hMap.set(key, existing);
  }

  const h2hList = [...h2hMap.values()].filter((h) => h.p1Wins + h.p2Wins >= 4);
  const closestRivalry = h2hList
    .map((h) => ({ ...h, total: h.p1Wins + h.p2Wins, diff: Math.abs(h.p1Wins - h.p2Wins) }))
    .sort((a, b) => a.diff - b.diff || b.total - a.total)[0] ?? null;

  const mostDominantRivalry = h2hList
    .map((h) => ({ ...h, total: h.p1Wins + h.p2Wins, diff: Math.abs(h.p1Wins - h.p2Wins) }))
    .filter((h) => h.total >= 5)
    .sort((a, b) => b.diff - a.diff)[0] ?? null;

  // 7. Most improved (last 30 days, min 3 matches this month)
  const monthStart = new Map<string, number>();
  for (const m of monthMatches) {
    const p1StartRating = m.player1RatingBefore;
    const p2StartRating = m.player2RatingBefore;
    if (!monthStart.has(m.player1Id)) monthStart.set(m.player1Id, p1StartRating);
    if (!monthStart.has(m.player2Id)) monthStart.set(m.player2Id, p2StartRating);
  }
  const improved = allPlayers
    .filter((p) => monthStart.has(p._id))
    .map((p) => ({ player: p, gain: p.rating - (monthStart.get(p._id) ?? p.rating) }))
    .filter((x) => (monthActivity.get(x.player._id) ?? 0) >= 3)
    .sort((a, b) => b.gain - a.gain);
  const mostImproved = improved[0] ?? null;

  // 8. The Farmer: win rate mostly against weak opponents
  // weak = rated 100+ below them at time of match
  const farmerStats = new Map<string, { weak: number; weakWins: number }>();
  for (const m of allMatches) {
    for (const [myId, oppRatingBefore, myRatingBefore] of [
      [m.player1Id, m.player2RatingBefore, m.player1RatingBefore] as [string, number, number],
      [m.player2Id, m.player1RatingBefore, m.player2RatingBefore] as [string, number, number],
    ]) {
      if (myRatingBefore - oppRatingBefore >= 100) {
        const s = farmerStats.get(myId) ?? { weak: 0, weakWins: 0 };
        farmerStats.set(myId, {
          weak: s.weak + 1,
          weakWins: s.weakWins + (m.winnerId === myId ? 1 : 0),
        });
      }
    }
  }
  const farmer = allPlayers
    .filter((p) => (farmerStats.get(p._id)?.weak ?? 0) >= 5)
    .map((p) => {
      const s = farmerStats.get(p._id)!;
      return { player: p, weakMatchPct: (s.weak / (p.wins + p.losses)) * 100, ...s };
    })
    .sort((a, b) => b.weakMatchPct - a.weakMatchPct)[0] ?? null;

  // 9. Giant killer: wins against players rated 100+ above
  const giantKillerStats = new Map<string, { strong: number; strongWins: number }>();
  for (const m of allMatches) {
    for (const [myId, oppRatingBefore, myRatingBefore] of [
      [m.player1Id, m.player2RatingBefore, m.player1RatingBefore] as [string, number, number],
      [m.player2Id, m.player1RatingBefore, m.player2RatingBefore] as [string, number, number],
    ]) {
      if (oppRatingBefore - myRatingBefore >= 100) {
        const s = giantKillerStats.get(myId) ?? { strong: 0, strongWins: 0 };
        giantKillerStats.set(myId, {
          strong: s.strong + 1,
          strongWins: s.strongWins + (m.winnerId === myId ? 1 : 0),
        });
      }
    }
  }
  const giantKiller = allPlayers
    .filter((p) => (giantKillerStats.get(p._id)?.strong ?? 0) >= 3)
    .map((p) => {
      const s = giantKillerStats.get(p._id)!;
      return { player: p, winRate: (s.strongWins / s.strong) * 100, ...s };
    })
    .sort((a, b) => b.winRate - a.winRate)[0] ?? null;

  // 10. Best this month (by win rate, min 3 matches this month)
  const monthStats = new Map<string, { wins: number; losses: number }>();
  for (const m of monthMatches) {
    const w = m.winnerId;
    const l = m.loserId;
    const ws = monthStats.get(w) ?? { wins: 0, losses: 0 };
    const ls = monthStats.get(l) ?? { wins: 0, losses: 0 };
    monthStats.set(w, { ...ws, wins: ws.wins + 1 });
    monthStats.set(l, { ...ls, losses: ls.losses + 1 });
  }
  const bestThisMonth = allPlayers
    .filter((p) => {
      const s = monthStats.get(p._id);
      return s && s.wins + s.losses >= 3;
    })
    .map((p) => {
      const s = monthStats.get(p._id)!;
      return { player: p, ...s, wr: s.wins / (s.wins + s.losses) };
    })
    .sort((a, b) => b.wr - a.wr)[0] ?? null;

  return {
    mostActiveAll,
    mostActiveMonth: mostActiveMonth ? { player: playerMap.get(mostActiveMonth[0])!, count: mostActiveMonth[1] } : null,
    biggestUpset,
    hotStreaks,
    silentAssassin,
    closestRivalry,
    mostDominantRivalry,
    mostImproved,
    farmer,
    giantKiller,
    bestThisMonth,
  };
}

function InsightCard({ emoji, title, children }: { emoji: string; title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-5">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-2xl">{emoji}</span>
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">{title}</h3>
      </div>
      {children}
    </div>
  );
}

export default async function InsightsPage() {
  const data = await computeInsights();

  return (
    <div className="max-w-3xl mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Sparkles className="text-yellow-500" size={24} />
          Insights
        </h1>
        <p className="text-sm text-gray-500 mt-0.5">Fun stats and narratives from your matches</p>
      </div>

      {!data ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-gray-200">
          <div className="text-5xl mb-4">📊</div>
          <p className="text-gray-500">Log some matches first to see insights here.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

          {data.hotStreaks.length > 0 && (
            <InsightCard emoji="🔥" title="On Fire">
              {data.hotStreaks.slice(0, 3).map((p) => (
                <div key={p._id} className="flex items-center justify-between mb-1.5 last:mb-0">
                  <Link href={`/players/${p._id}`} className="font-semibold text-gray-900 hover:text-green-600">{p.name}</Link>
                  <span className="text-green-600 font-bold">{p.currentStreak}W streak</span>
                </div>
              ))}
            </InsightCard>
          )}

          {data.biggestUpset && (
            <InsightCard emoji="💥" title="Biggest Upset">
              <div className="font-semibold text-gray-900">
                <Link href={`/players/${data.biggestUpset.match.winnerId}`} className="hover:text-green-600">
                  {data.biggestUpset.match.winnerName}
                </Link>
                {" "}beat{" "}
                <Link href={`/players/${data.biggestUpset.match.loserId}`} className="hover:text-green-600">
                  {data.biggestUpset.match.loserName}
                </Link>
              </div>
              <div className="text-sm text-gray-500 mt-1">
                Won as underdog by{" "}
                <span className="font-semibold text-orange-600">{Math.round(data.biggestUpset.diff)} points</span>
              </div>
              {data.biggestUpset.match.score && (
                <div className="text-xs font-mono text-gray-400 mt-1">{data.biggestUpset.match.score}</div>
              )}
              <div className="text-xs text-gray-400 mt-1">{formatDate(data.biggestUpset.match.date)}</div>
            </InsightCard>
          )}

          {data.closestRivalry && (
            <InsightCard emoji="⚔️" title="Closest Rivalry">
              <div className="font-semibold text-gray-900">
                <Link href={`/players/${data.closestRivalry.p1Id}`} className="hover:text-green-600">{data.closestRivalry.p1Name}</Link>
                {" vs "}
                <Link href={`/players/${data.closestRivalry.p2Id}`} className="hover:text-green-600">{data.closestRivalry.p2Name}</Link>
              </div>
              <div className="text-sm text-gray-500 mt-1">
                {data.closestRivalry.p1Wins}–{data.closestRivalry.p2Wins} across{" "}
                <span className="font-medium">{data.closestRivalry.total} matches</span>
              </div>
              <div className="h-2 bg-gray-100 rounded-full overflow-hidden mt-2">
                <div
                  className="h-full bg-green-400 rounded-full"
                  style={{ width: `${(data.closestRivalry.p1Wins / data.closestRivalry.total) * 100}%` }}
                />
              </div>
            </InsightCard>
          )}

          {data.mostDominantRivalry && data.mostDominantRivalry !== data.closestRivalry && (
            <InsightCard emoji="👑" title="Most Dominant H2H">
              {(() => {
                const r = data.mostDominantRivalry!;
                const dominantId = r.p1Wins > r.p2Wins ? r.p1Id : r.p2Id;
                const dominantName = r.p1Wins > r.p2Wins ? r.p1Name : r.p2Name;
                const subdominantName = r.p1Wins > r.p2Wins ? r.p2Name : r.p1Name;
                const wins = Math.max(r.p1Wins, r.p2Wins);
                const losses = Math.min(r.p1Wins, r.p2Wins);
                return (
                  <>
                    <div className="font-semibold text-gray-900">
                      <Link href={`/players/${dominantId}`} className="hover:text-green-600">{dominantName}</Link>
                      {" over "}
                      {subdominantName}
                    </div>
                    <div className="text-sm text-gray-500 mt-1">
                      <span className="font-semibold text-green-600">{wins}–{losses}</span>{" "}
                      ({((wins / (wins + losses)) * 100).toFixed(0)}% win rate)
                    </div>
                  </>
                );
              })()}
            </InsightCard>
          )}

          {data.silentAssassin && (
            <InsightCard emoji="🥷" title="Silent Assassin">
              <div className="font-semibold text-gray-900">
                <Link href={`/players/${data.silentAssassin._id}`} className="hover:text-green-600">
                  {data.silentAssassin.name}
                </Link>
              </div>
              <div className="text-sm text-gray-500 mt-1">
                Ranked in the top 5 but hasn't played in{" "}
                <span className="font-semibold">{daysSince(data.silentAssassin.lastMatchDate)} days</span>.
                Rating: {Math.round(data.silentAssassin.rating)}
              </div>
            </InsightCard>
          )}

          {data.mostImproved && (
            <InsightCard emoji="📈" title="Most Improved (30 days)">
              <div className="font-semibold text-gray-900">
                <Link href={`/players/${data.mostImproved.player._id}`} className="hover:text-green-600">
                  {data.mostImproved.player.name}
                </Link>
              </div>
              <div className="text-sm text-gray-500 mt-1">
                Rating up{" "}
                <span className="font-semibold text-green-600">+{Math.round(data.mostImproved.gain)}</span>{" "}
                this month
              </div>
            </InsightCard>
          )}

          {data.bestThisMonth && (
            <InsightCard emoji="⭐" title="Best This Month">
              <div className="font-semibold text-gray-900">
                <Link href={`/players/${data.bestThisMonth.player._id}`} className="hover:text-green-600">
                  {data.bestThisMonth.player.name}
                </Link>
              </div>
              <div className="text-sm text-gray-500 mt-1">
                {data.bestThisMonth.wins}–{data.bestThisMonth.losses} this month{" "}
                <span className="font-semibold text-green-600">
                  ({(data.bestThisMonth.wr * 100).toFixed(0)}% win rate)
                </span>
              </div>
            </InsightCard>
          )}

          {data.mostActiveMonth && (
            <InsightCard emoji="🏃" title="Most Active (30 days)">
              <div className="font-semibold text-gray-900">
                <Link href={`/players/${data.mostActiveMonth.player._id}`} className="hover:text-green-600">
                  {data.mostActiveMonth.player.name}
                </Link>
              </div>
              <div className="text-sm text-gray-500 mt-1">
                <span className="font-semibold">{data.mostActiveMonth.count} matches</span> played this month
              </div>
            </InsightCard>
          )}

          {data.giantKiller && (
            <InsightCard emoji="🗡️" title="Giant Killer">
              <div className="font-semibold text-gray-900">
                <Link href={`/players/${data.giantKiller.player._id}`} className="hover:text-green-600">
                  {data.giantKiller.player.name}
                </Link>
              </div>
              <div className="text-sm text-gray-500 mt-1">
                <span className="font-semibold text-green-600">{data.giantKiller.winRate.toFixed(0)}% win rate</span>{" "}
                against players rated 100+ above ({data.giantKiller.strong} matches)
              </div>
            </InsightCard>
          )}

          {data.farmer && (
            <InsightCard emoji="🌾" title="The Farmer">
              <div className="font-semibold text-gray-900">
                <Link href={`/players/${data.farmer.player._id}`} className="hover:text-green-600">
                  {data.farmer.player.name}
                </Link>
              </div>
              <div className="text-sm text-gray-500 mt-1">
                {data.farmer.weakMatchPct.toFixed(0)}% of matches against weaker opponents{" "}
                <span className="text-gray-400">(100+ rating below)</span>
              </div>
            </InsightCard>
          )}

          {data.mostActiveAll && (
            <InsightCard emoji="🤺" title="All-Time Grinder">
              <div className="font-semibold text-gray-900">
                <Link href={`/players/${data.mostActiveAll._id}`} className="hover:text-green-600">
                  {data.mostActiveAll.name}
                </Link>
              </div>
              <div className="text-sm text-gray-500 mt-1">
                <span className="font-semibold">{data.mostActiveAll.wins + data.mostActiveAll.losses} matches</span> played total ·{" "}
                {winRate(data.mostActiveAll.wins, data.mostActiveAll.losses)} win rate
              </div>
            </InsightCard>
          )}

        </div>
      )}
    </div>
  );
}
