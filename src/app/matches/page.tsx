import Link from "next/link";
import { getCollections, serialize } from "@/lib/mongodb";
import { Match } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { Plus, Activity } from "lucide-react";

async function getMatches() {
  const { matches } = await getCollections();
  const docs = await matches.find({}).sort({ date: -1 }).limit(100).toArray();
  return serialize(docs) as Match[];
}

function RatingDelta({ before, after, isWinner }: { before: number; after: number; isWinner: boolean }) {
  const delta = Math.round(after - before);
  const color = isWinner ? "text-green-600" : "text-red-500";
  return (
    <span className={`text-xs font-semibold ${color} tabular-nums`}>
      {delta >= 0 ? `+${delta}` : delta}
    </span>
  );
}

const FORMAT_LABELS: Record<string, string> = {
  bo3: "Best of 3",
  bo5: "Best of 5",
  bo7: "Best of 7",
  single: "Single game",
};

export default async function MatchesPage() {
  const matches = await getMatches();

  return (
    <div className="max-w-3xl mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Activity className="text-green-600" size={24} />
            Match History
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">{matches.length} matches logged</p>
        </div>
        <Link
          href="/matches/new"
          className="flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
        >
          <Plus size={16} />
          Add Match
        </Link>
      </div>

      {matches.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-gray-200">
          <div className="text-5xl mb-4">🎾</div>
          <h2 className="text-xl font-semibold text-gray-700 mb-2">No matches yet</h2>
          <p className="text-gray-500 mb-6 text-sm">Log your first match to start tracking results.</p>
          <Link href="/matches/new" className="inline-flex items-center gap-1.5 bg-green-600 text-white text-sm font-semibold px-5 py-2.5 rounded-lg">
            <Plus size={16} />
            Log Match
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {matches.map((match) => {
            const p1Won = match.winnerId === match.player1Id;
            return (
              <div key={match._id} className="bg-white rounded-xl border border-gray-200 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-gray-400">{formatDate(match.date)}</span>
                  <div className="flex items-center gap-2">
                    {match.score && (
                      <span className="text-xs font-mono bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
                        {match.score}
                      </span>
                    )}
                    <span className="text-xs text-gray-400">
                      {FORMAT_LABELS[match.format] ?? match.format}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {/* Player 1 */}
                  <div className={`flex-1 flex items-center gap-2 ${p1Won ? "" : "opacity-60"}`}>
                    {p1Won && <span className="text-base">🏆</span>}
                    <div>
                      <Link href={`/players/${match.player1Id}`} className="font-semibold text-gray-900 hover:text-green-600 text-sm">
                        {match.player1Name}
                      </Link>
                      <div className="flex items-center gap-1 mt-0.5">
                        <span className="text-xs text-gray-400 tabular-nums">{Math.round(match.player1RatingBefore)}</span>
                        <span className="text-gray-300">→</span>
                        <span className="text-xs text-gray-600 tabular-nums font-medium">{Math.round(match.player1RatingAfter)}</span>
                        <RatingDelta before={match.player1RatingBefore} after={match.player1RatingAfter} isWinner={p1Won} />
                      </div>
                    </div>
                  </div>

                  <div className="text-gray-300 font-light text-lg">vs</div>

                  {/* Player 2 */}
                  <div className={`flex-1 flex items-center justify-end gap-2 ${!p1Won ? "" : "opacity-60"}`}>
                    <div className="text-right">
                      <Link href={`/players/${match.player2Id}`} className="font-semibold text-gray-900 hover:text-green-600 text-sm">
                        {match.player2Name}
                      </Link>
                      <div className="flex items-center justify-end gap-1 mt-0.5">
                        <RatingDelta before={match.player2RatingBefore} after={match.player2RatingAfter} isWinner={!p1Won} />
                        <span className="text-xs text-gray-600 tabular-nums font-medium">{Math.round(match.player2RatingAfter)}</span>
                        <span className="text-gray-300">←</span>
                        <span className="text-xs text-gray-400 tabular-nums">{Math.round(match.player2RatingBefore)}</span>
                      </div>
                    </div>
                    {!p1Won && <span className="text-base">🏆</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
