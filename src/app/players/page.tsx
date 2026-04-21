"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Player } from "@/lib/types";
import { formatRating, formatRD, winRate, daysSince } from "@/lib/utils";
import { Users, Plus, Loader2, ChevronRight } from "lucide-react";

export default function PlayersPage() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [name, setName] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);

  async function loadPlayers() {
    const res = await fetch("/api/players");
    setPlayers(await res.json());
  }

  useEffect(() => { loadPlayers(); }, []);

  async function addPlayer(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setAdding(true);
    setError("");
    const res = await fetch("/api/players", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Error");
    } else {
      setName("");
      setShowForm(false);
      await loadPlayers();
    }
    setAdding(false);
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Users className="text-green-600" size={24} />
            Players
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">{players.length} players in the group</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
        >
          <Plus size={16} />
          Add Player
        </button>
      </div>

      {/* Add player form */}
      {showForm && (
        <form onSubmit={addPlayer} className="bg-white rounded-2xl border border-gray-200 p-5 mb-4">
          <h2 className="text-sm font-semibold text-gray-700 mb-3">New Player</h2>
          <div className="flex gap-2">
            <input
              autoFocus
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Player name"
              className="flex-1 px-3 py-2.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            />
            <button
              type="submit"
              disabled={adding}
              className="px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white text-sm font-semibold rounded-lg flex items-center gap-1.5 disabled:opacity-50"
            >
              {adding ? <Loader2 size={14} className="animate-spin" /> : null}
              Add
            </button>
          </div>
          {error && <p className="text-red-600 text-sm mt-2">{error}</p>}
          <p className="text-xs text-gray-400 mt-2">
            New players start at 1500 rating with high uncertainty (RD 150).
          </p>
        </form>
      )}

      {players.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-gray-200">
          <div className="text-5xl mb-4">👥</div>
          <h2 className="text-xl font-semibold text-gray-700 mb-2">No players yet</h2>
          <p className="text-gray-500 text-sm mb-4">Add the people in your group to get started.</p>
          <button
            onClick={() => setShowForm(true)}
            className="inline-flex items-center gap-1.5 bg-green-600 text-white text-sm font-semibold px-5 py-2.5 rounded-lg"
          >
            <Plus size={16} />
            Add First Player
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {players.map((player, i) => {
            const inactive = daysSince(player.lastMatchDate) > 14;
            const noMatches = player.wins + player.losses === 0;
            return (
              <Link key={player._id} href={`/players/${player._id}`}>
                <div className="bg-white rounded-xl border border-gray-200 px-4 py-3.5 flex items-center gap-4 hover:border-gray-300 hover:bg-gray-50 transition-colors">
                  <div className="w-9 h-9 rounded-full bg-green-100 text-green-700 font-bold text-sm flex items-center justify-center shrink-0">
                    {player.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gray-900">{player.name}</span>
                      <span className="text-xs text-gray-400">#{i + 1}</span>
                      {inactive && !noMatches && (
                        <span className="text-xs bg-gray-100 text-gray-400 px-1.5 py-0.5 rounded-full">
                          inactive
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5">
                      {noMatches
                        ? "No matches yet"
                        : `${player.wins}W · ${player.losses}L · ${winRate(player.wins, player.losses)}`}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-bold tabular-nums text-gray-900">{formatRating(player.rating)}</div>
                    <div className="text-xs text-gray-400">{formatRD(player.rd)}</div>
                  </div>
                  <ChevronRight size={16} className="text-gray-400 shrink-0" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
