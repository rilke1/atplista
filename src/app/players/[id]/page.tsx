import { notFound } from "next/navigation";
import Link from "next/link";
import { ObjectId } from "mongodb";
import { getCollections, serialize } from "@/lib/mongodb";
import { Player, Match, RatingHistory } from "@/lib/types";
import { formatRating, formatRD, winRate, streakLabel, streakColor, formatDate, daysSince } from "@/lib/utils";
import { ChevronLeft } from "lucide-react";
import RatingChart from "@/components/rating-chart";

async function getPlayerData(id: string) {
  let oid: ObjectId;
  try { oid = new ObjectId(id); } catch { return null; }

  const { players, matches, ratingHistory } = await getCollections();

  const [playerDoc, matchDocs, historyDocs] = await Promise.all([
    players.findOne({ _id: oid }),
    matches.find({ $or: [{ player1Id: id }, { player2Id: id }] }).sort({ date: -1 }).limit(50).toArray(),
    ratingHistory.find({ playerId: id }).sort({ date: 1 }).toArray(),
  ]);

  if (!playerDoc) return null;

  const player: Player = serialize(playerDoc);
  const playerMatches: Match[] = serialize(matchDocs);
  const history: RatingHistory[] = serialize(historyDocs);

  // Build H2H stats
  const h2hMap = new Map<string, { name: string; wins: number; losses: number }>();
  for (const m of playerMatches) {
    const oppId = m.player1Id === id ? m.player2Id : m.player1Id;
    const oppName = m.player1Id === id ? m.player2Name : m.player1Name;
    const won = m.winnerId === id;
    const existing = h2hMap.get(oppId) ?? { name: oppName, wins: 0, losses: 0 };
    h2hMap.set(oppId, {
      name: oppName,
      wins: existing.wins + (won ? 1 : 0),
      losses: existing.losses + (won ? 0 : 1),
    });
  }
  const h2h = Array.from(h2hMap.entries())
    .map(([oppId, stats]) => ({ oppId, ...stats }))
    .sort((a, b) => b.wins + b.losses - (a.wins + a.losses));

  // Best win / worst loss: by opponent rating at time of match
  let bestWin: Match | null = null;
  let bestWinOppRating = 0;
  let worstLoss: Match | null = null;
  let worstLossOppRating = Infinity;

  for (const m of playerMatches) {
    const won = m.winnerId === id;
    const oppRating = m.player1Id === id ? m.player2RatingBefore : m.player1RatingBefore;
    if (won && oppRating > bestWinOppRating) {
      bestWinOppRating = oppRating;
      bestWin = m;
    }
    if (!won && oppRating < worstLossOppRating) {
      worstLossOppRating = oppRating;
      worstLoss = m;
    }
  }

  // Recent form (last 10 matches)
  const recentForm = playerMatches.slice(0, 10).map((m) => m.winnerId === id ? "W" : "L");

  // Rating change this month
  const monthAgo = new Date(Date.now() - 30 * 86_400_000);
  const monthAgoEntry = history.filter((h) => new Date(h.date) <= monthAgo).pop();
  const ratingChangeMonth = monthAgoEntry ? player.rating - monthAgoEntry.rating : null;

  return { player, playerMatches, history, h2h, bestWin, worstLoss, recentForm, ratingChangeMonth };
}

export default async function PlayerProfilePage({ params }: { params: { id: string } }) {
  const data = await getPlayerData(params.id);
  if (!data) notFound();

  const { player, playerMatches, history, h2h, bestWin, worstLoss, recentForm, ratingChangeMonth } = data;
  const totalMatches = player.wins + player.losses;
  const inactive = daysSince(player.lastMatchDate) > 14;

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-5">
      {/* Back */}
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700">
        <ChevronLeft size={16} />
        Rankings
      </Link>

      {/* Hero card */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-full bg-green-100 text-green-700 font-bold text-xl flex items-center justify-center shrink-0">
            {player.name.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-bold text-gray-900">{player.name}</h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5">
              <span className="text-3xl font-bold tabular-nums text-gray-900">{formatRating(player.rating)}</span>
              <span className="text-gray-400 text-sm">{formatRD(player.rd)}</span>
              {inactive && totalMatches > 0 && (
                <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full">
                  {daysSince(player.lastMatchDate)}d inactive
                </span>
              )}
              {ratingChangeMonth !== null && (
                <span className={`text-sm font-semibold ${ratingChangeMonth >= 0 ? "text-green-600" : "text-red-500"}`}>
                  {ratingChangeMonth >= 0 ? "+" : ""}{Math.round(ratingChangeMonth)} this month
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 mt-5">
          {[
            { label: "Matches", value: totalMatches },
            { label: "Wins", value: player.wins },
            { label: "Losses", value: player.losses },
            { label: "Win Rate", value: winRate(player.wins, player.losses) },
            { label: "Streak", value: streakLabel(player.currentStreak), color: streakColor(player.currentStreak) },
            { label: "Best Streak", value: player.longestWinStreak > 0 ? `${player.longestWinStreak}W` : "—" },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-gray-50 rounded-xl p-3 text-center">
              <div className={`text-xl font-bold tabular-nums ${color ?? "text-gray-900"}`}>{value}</div>
              <div className="text-xs text-gray-500 mt-0.5">{label}</div>
            </div>
          ))}
        </div>

        {/* Recent form */}
        {recentForm.length > 0 && (
          <div className="mt-4">
            <div className="text-xs text-gray-500 mb-2 font-medium">Recent form (newest →)</div>
            <div className="flex gap-1 flex-wrap">
              {recentForm.map((r, i) => (
                <span
                  key={i}
                  className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center ${
                    r === "W"
                      ? "bg-green-100 text-green-700"
                      : "bg-red-100 text-red-600"
                  }`}
                >
                  {r}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Rating history chart */}
      {history.length > 1 && (
        <div className="bg-white rounded-2xl border border-gray-200 p-5">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Rating History</h2>
          <RatingChart data={history} initialRating={1500} />
        </div>
      )}

      {/* Best win / worst loss */}
      {(bestWin || worstLoss) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {bestWin && (
            <div className="bg-white rounded-2xl border border-gray-200 p-4">
              <div className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-2">Best Win</div>
              <div className="font-semibold text-gray-900">
                vs {bestWin.player1Id === params.id ? bestWin.player2Name : bestWin.player1Name}
              </div>
              <div className="text-sm text-gray-500 mt-0.5">
                Opp. rating: <span className="font-medium text-gray-700">
                  {Math.round(bestWin.player1Id === params.id ? bestWin.player2RatingBefore : bestWin.player1RatingBefore)}
                </span>
              </div>
              {bestWin.score && <div className="text-xs font-mono text-gray-400 mt-1">{bestWin.score}</div>}
              <div className="text-xs text-gray-400 mt-1">{formatDate(bestWin.date)}</div>
            </div>
          )}
          {worstLoss && (
            <div className="bg-white rounded-2xl border border-gray-200 p-4">
              <div className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-2">Worst Loss</div>
              <div className="font-semibold text-gray-900">
                vs {worstLoss.player1Id === params.id ? worstLoss.player2Name : worstLoss.player1Name}
              </div>
              <div className="text-sm text-gray-500 mt-0.5">
                Opp. rating: <span className="font-medium text-gray-700">
                  {Math.round(worstLoss.player1Id === params.id ? worstLoss.player2RatingBefore : worstLoss.player1RatingBefore)}
                </span>
              </div>
              {worstLoss.score && <div className="text-xs font-mono text-gray-400 mt-1">{worstLoss.score}</div>}
              <div className="text-xs text-gray-400 mt-1">{formatDate(worstLoss.date)}</div>
            </div>
          )}
        </div>
      )}

      {/* Head-to-head */}
      {h2h.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 p-5">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Head-to-Head</h2>
          <div className="space-y-2">
            {h2h.map(({ oppId, name, wins, losses }) => {
              const total = wins + losses;
              const pct = total > 0 ? (wins / total) * 100 : 50;
              return (
                <Link href={`/players/${oppId}`} key={oppId}>
                  <div className="flex items-center gap-3 py-2 hover:bg-gray-50 rounded-lg px-1 transition-colors">
                    <div className="w-24 text-sm font-medium text-gray-900 truncate">{name}</div>
                    <div className="flex-1">
                      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-green-500 rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                    <div className="text-sm font-semibold tabular-nums text-gray-700 w-12 text-right">
                      {wins}–{losses}
                    </div>
                    <div className="text-xs text-gray-400 w-10 text-right">
                      {total > 0 ? `${pct.toFixed(0)}%` : ""}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent matches */}
      {playerMatches.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 p-5">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Recent Matches</h2>
          <div className="space-y-2.5">
            {playerMatches.slice(0, 15).map((m) => {
              const won = m.winnerId === player._id;
              const oppName = m.player1Id === player._id ? m.player2Name : m.player1Name;
              const oppId = m.player1Id === player._id ? m.player2Id : m.player1Id;
              const myRatingBefore = m.player1Id === player._id ? m.player1RatingBefore : m.player2RatingBefore;
              const myRatingAfter = m.player1Id === player._id ? m.player1RatingAfter : m.player2RatingAfter;
              const delta = Math.round(myRatingAfter - myRatingBefore);

              return (
                <div key={m._id} className="flex items-center gap-3 text-sm">
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                      won ? "bg-green-100 text-green-700" : "bg-red-100 text-red-500"
                    }`}
                  >
                    {won ? "W" : "L"}
                  </span>
                  <span className="text-gray-500 text-xs w-20 shrink-0">{formatDate(m.date)}</span>
                  <Link href={`/players/${oppId}`} className="flex-1 font-medium text-gray-800 hover:text-green-600 truncate">
                    vs {oppName}
                  </Link>
                  {m.score && <span className="text-xs font-mono text-gray-400">{m.score}</span>}
                  <span className={`text-xs font-semibold tabular-nums shrink-0 ${delta >= 0 ? "text-green-600" : "text-red-500"}`}>
                    {delta >= 0 ? "+" : ""}{delta}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// Need to add params type for TypeScript
export type { };
