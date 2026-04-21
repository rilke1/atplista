"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Player } from "@/lib/types";
import { Check, ChevronLeft, Loader2 } from "lucide-react";
import Link from "next/link";

const FORMAT_OPTIONS = [
  { value: "bo3", label: "Best of 3" },
  { value: "bo5", label: "Best of 5" },
  { value: "bo7", label: "Best of 7" },
  { value: "single", label: "Single game" },
];

export default function AddMatchPage() {
  const router = useRouter();
  const [players, setPlayers] = useState<Player[]>([]);
  const [player1Id, setPlayer1Id] = useState<string | null>(null);
  const [player2Id, setPlayer2Id] = useState<string | null>(null);
  const [winnerId, setWinnerId] = useState<string | null>(null);
  const [score, setScore] = useState("");
  const [format, setFormat] = useState("bo3");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/players")
      .then((r) => r.json())
      .then(setPlayers);
  }, []);

  function selectPlayer(id: string) {
    if (player1Id === id) {
      setPlayer1Id(null);
      if (winnerId === id) setWinnerId(null);
      return;
    }
    if (player2Id === id) {
      setPlayer2Id(null);
      if (winnerId === id) setWinnerId(null);
      return;
    }
    if (!player1Id) {
      setPlayer1Id(id);
    } else if (!player2Id) {
      setPlayer2Id(id);
    } else {
      // Replace player2 and clear winner if it was player2
      if (winnerId === player2Id) setWinnerId(null);
      setPlayer2Id(id);
    }
  }

  async function submit() {
    if (!player1Id || !player2Id || !winnerId) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/matches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ player1Id, player2Id, winnerId, score, format, date }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error ?? "Failed to log match");
        setLoading(false);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error");
      setLoading(false);
    }
  }

  const p1 = players.find((p) => p._id === player1Id);
  const p2 = players.find((p) => p._id === player2Id);
  const bothSelected = p1 && p2;
  const canSubmit = player1Id && player2Id && winnerId;

  return (
    <div className="max-w-lg mx-auto px-4 py-6">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/" className="text-gray-500 hover:text-gray-700">
          <ChevronLeft size={20} />
        </Link>
        <h1 className="text-2xl font-bold text-gray-900">Log Match</h1>
      </div>

      {players.length < 2 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-gray-200">
          <div className="text-4xl mb-3">👥</div>
          <p className="text-gray-600 mb-4">You need at least 2 players before logging a match.</p>
          <Link href="/players" className="inline-flex items-center gap-1.5 bg-green-600 text-white text-sm font-semibold px-5 py-2.5 rounded-lg">
            Add Players
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Step 1: Select players */}
          <section className="bg-white rounded-2xl border border-gray-200 p-5">
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">
              1. Select Players
              {p1 && p2 && (
                <span className="ml-2 text-green-600 normal-case font-normal">
                  {p1.name} vs {p2.name}
                </span>
              )}
            </h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {players.map((p) => {
                const isP1 = player1Id === p._id;
                const isP2 = player2Id === p._id;
                const selected = isP1 || isP2;
                return (
                  <button
                    key={p._id}
                    onClick={() => selectPlayer(p._id)}
                    className={`relative py-3 px-4 rounded-xl text-sm font-semibold transition-all border-2 ${
                      isP1
                        ? "border-blue-500 bg-blue-50 text-blue-700"
                        : isP2
                        ? "border-purple-500 bg-purple-50 text-purple-700"
                        : "border-gray-200 bg-gray-50 text-gray-700 hover:border-gray-300 hover:bg-white"
                    }`}
                  >
                    {selected && (
                      <span className="absolute top-1 right-1.5 text-xs">
                        {isP1 ? "P1" : "P2"}
                      </span>
                    )}
                    {p.name}
                    <div className="text-xs font-normal mt-0.5 opacity-70">
                      {Math.round(p.rating)}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 2: Select winner */}
          {bothSelected && (
            <section className="bg-white rounded-2xl border border-gray-200 p-5">
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">
                2. Who Won?
              </h2>
              <div className="grid grid-cols-2 gap-3">
                {[p1, p2].map((p) => {
                  const isWinner = winnerId === p._id;
                  return (
                    <button
                      key={p._id}
                      onClick={() => setWinnerId(p._id)}
                      className={`py-5 px-4 rounded-xl text-base font-bold transition-all border-2 flex flex-col items-center gap-2 ${
                        isWinner
                          ? "border-green-500 bg-green-50 text-green-700 scale-105"
                          : "border-gray-200 bg-gray-50 text-gray-700 hover:border-gray-300"
                      }`}
                    >
                      {isWinner ? (
                        <span className="text-2xl">🏆</span>
                      ) : (
                        <span className="text-2xl">⚪</span>
                      )}
                      {p.name}
                      <span className="text-xs font-normal text-gray-500">
                        {Math.round(p.rating)} {Math.round(p.rd) > 50 ? `±${Math.round(p.rd)}` : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Step 3: Details */}
          {bothSelected && (
            <section className="bg-white rounded-2xl border border-gray-200 p-5">
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">
                3. Details (optional)
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Score</label>
                  <input
                    type="text"
                    value={score}
                    onChange={(e) => setScore(e.target.value)}
                    placeholder="e.g. 11-9, 11-7, 9-11, 11-5"
                    className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Format</label>
                  <div className="grid grid-cols-2 gap-2">
                    {FORMAT_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => setFormat(opt.value)}
                        className={`py-2 px-3 rounded-lg text-sm font-medium border transition-all ${
                          format === opt.value
                            ? "border-green-500 bg-green-50 text-green-700"
                            : "border-gray-200 text-gray-600 hover:border-gray-300"
                        }`}
                      >
                        {format === opt.value && <Check size={12} className="inline mr-1" />}
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Date</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>
              </div>
            </section>
          )}

          {/* Error */}
          {error && (
            <div className="bg-red-50 text-red-700 border border-red-200 rounded-lg px-4 py-3 text-sm">
              {error}
            </div>
          )}

          {/* Submit */}
          <button
            onClick={submit}
            disabled={!canSubmit || loading}
            className={`w-full py-4 rounded-xl text-base font-bold transition-all flex items-center justify-center gap-2 ${
              canSubmit && !loading
                ? "bg-green-600 hover:bg-green-700 text-white shadow-sm"
                : "bg-gray-100 text-gray-400 cursor-not-allowed"
            }`}
          >
            {loading ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Logging match...
              </>
            ) : (
              "Log Match →"
            )}
          </button>
        </div>
      )}
    </div>
  );
}
