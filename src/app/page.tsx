import Link from "next/link";
import { getCollections, serialize } from "@/lib/mongodb";
import { formatRating, formatRD, winRate, streakLabel, streakColor, daysSince } from "@/lib/utils";
import { Player } from "@/lib/types";
import { TrendingUp, TrendingDown, Minus, Trophy, Plus } from "lucide-react";

async function getLeaderboardData() {
  const { players, ratingHistory } = await getCollections();

  const rawPlayers = await players.find({}).sort({ rating: -1 }).toArray();
  const serializedPlayers: Player[] = serialize(rawPlayers);

  // For each player, find their rating 7 days ago to compute trend
  const sevenDaysAgo = new Date(Date.now() - 7 * 86_400_000);
  const trendMap = new Map<string, number>();

  for (const p of serializedPlayers) {
    const entry = await ratingHistory.findOne(
      { playerId: p._id, date: { $lte: sevenDaysAgo } },
      { sort: { date: -1 } }
    );
    trendMap.set(p._id, entry ? p.rating - entry.rating : 0);
  }

  return { players: serializedPlayers, trendMap: Object.fromEntries(trendMap) };
}

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) return <span className="text-xl">🥇</span>;
  if (rank === 2) return <span className="text-xl">🥈</span>;
  if (rank === 3) return <span className="text-xl">🥉</span>;
  return <span className="text-sm font-semibold text-gray-500 tabular-nums">{rank}</span>;
}

function TrendBadge({ delta }: { delta: number }) {
  if (delta > 5)
    return (
      <span className="inline-flex items-center gap-0.5 text-green-600 text-xs font-semibold">
        <TrendingUp size={13} />+{Math.round(delta)}
      </span>
    );
  if (delta < -5)
    return (
      <span className="inline-flex items-center gap-0.5 text-red-500 text-xs font-semibold">
        <TrendingDown size={13} />{Math.round(delta)}
      </span>
    );
  return (
    <span className="inline-flex items-center gap-0.5 text-gray-400 text-xs">
      <Minus size={13} />
    </span>
  );
}

export default async function LeaderboardPage() {
  const { players, trendMap } = await getLeaderboardData();

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Trophy className="text-yellow-500" size={24} />
            Rankings
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">Glicko-1 ratings · updated after every match</p>
        </div>
        <Link
          href="/matches/new"
          className="hidden sm:flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
        >
          <Plus size={16} />
          Add Match
        </Link>
      </div>

      {players.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-gray-200">
          <div className="text-5xl mb-4">🏓</div>
          <h2 className="text-xl font-semibold text-gray-700 mb-2">No players yet</h2>
          <p className="text-gray-500 mb-6 text-sm">Add players and log your first match to get started.</p>
          <Link href="/players" className="inline-flex items-center gap-1.5 bg-green-600 text-white text-sm font-semibold px-5 py-2.5 rounded-lg">
            <Plus size={16} />
            Add Players
          </Link>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden sm:block bg-white rounded-2xl border border-gray-200 overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wide px-5 py-3 w-12">#</th>
                  <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wide px-4 py-3">Player</th>
                  <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wide px-4 py-3">Rating</th>
                  <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wide px-4 py-3">RD</th>
                  <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wide px-4 py-3">W–L</th>
                  <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wide px-4 py-3">Win%</th>
                  <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wide px-4 py-3">Streak</th>
                  <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wide px-4 py-3">7-day</th>
                </tr>
              </thead>
              <tbody>
                {players.map((player, i) => {
                  const trend = trendMap[player._id] ?? 0;
                  const inactive = daysSince(player.lastMatchDate) > 30;
                  return (
                    <tr key={player._id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50 transition-colors">
                      <td className="px-5 py-4 w-12">
                        <div className="flex items-center justify-center">
                          <RankBadge rank={i + 1} />
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <Link href={`/players/${player._id}`} className="font-semibold text-gray-900 hover:text-green-600 transition-colors">
                          {player.name}
                        </Link>
                        {inactive && (
                          <span className="ml-2 text-xs text-gray-400">inactive</span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-right font-bold tabular-nums text-gray-900">
                        {formatRating(player.rating)}
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums text-gray-400 text-sm">
                        {formatRD(player.rd)}
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums text-gray-700 text-sm">
                        {player.wins}–{player.losses}
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums text-gray-700 text-sm">
                        {winRate(player.wins, player.losses)}
                      </td>
                      <td className={`px-4 py-4 text-right text-sm font-medium ${streakColor(player.currentStreak)}`}>
                        {streakLabel(player.currentStreak)}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <TrendBadge delta={trend} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile card list */}
          <div className="sm:hidden space-y-2">
            {players.map((player, i) => {
              const trend = trendMap[player._id] ?? 0;
              return (
                <Link key={player._id} href={`/players/${player._id}`}>
                  <div className="bg-white rounded-xl border border-gray-200 px-4 py-3 flex items-center gap-3 active:bg-gray-50">
                    <div className="w-8 flex justify-center shrink-0">
                      <RankBadge rank={i + 1} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-gray-900 truncate">{player.name}</div>
                      <div className="text-xs text-gray-500">{player.wins}W · {player.losses}L · {winRate(player.wins, player.losses)}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-bold tabular-nums text-gray-900">{formatRating(player.rating)}</div>
                      <div className="text-xs text-gray-400">{formatRD(player.rd)}</div>
                    </div>
                    <div className="shrink-0">
                      <TrendBadge delta={trend} />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Legend */}
          <p className="text-xs text-gray-400 mt-4 text-center">
            RD (Rating Deviation) shows confidence — lower = more reliable rating.
            Players with high RD haven't played enough to stabilize.
          </p>
        </>
      )}
    </div>
  );
}
