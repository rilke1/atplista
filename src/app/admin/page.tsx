"use client";

import { useState } from "react";

export default function AdminPage() {
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  async function recalculate() {
    if (!confirm("This will reset and replay all ratings from scratch. Continue?")) return;
    setLoading(true);
    setStatus("");
    const res = await fetch("/api/recalculate", { method: "POST" });
    const data = await res.json();
    setStatus(res.ok ? `Done. ${data.matchesProcessed} matches processed.` : `Error: ${data.error}`);
    setLoading(false);
  }

  return (
    <div className="max-w-md mx-auto px-4 py-10 space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Admin</h1>
      <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
        <div>
          <h2 className="font-semibold text-gray-800 mb-1">Recalculate All Ratings</h2>
          <p className="text-sm text-gray-500 mb-4">
            Replays every match in chronological order using current Glicko-1 parameters.
            Use this if you suspect a bug or after changing algorithm constants.
          </p>
          <button
            onClick={recalculate}
            disabled={loading}
            className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg disabled:opacity-50"
          >
            {loading ? "Recalculating..." : "Recalculate All Ratings"}
          </button>
        </div>
        {status && (
          <div className={`text-sm px-4 py-3 rounded-lg ${status.startsWith("Error") ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>
            {status}
          </div>
        )}
      </div>
    </div>
  );
}
