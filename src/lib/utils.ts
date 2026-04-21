export function formatRating(r: number) {
  return Math.round(r).toLocaleString();
}

export function formatRD(rd: number) {
  return `±${Math.round(rd)}`;
}

export function formatDate(d: string | Date) {
  return new Date(d).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function winRate(wins: number, losses: number) {
  const total = wins + losses;
  if (total === 0) return "—";
  return `${((wins / total) * 100).toFixed(1)}%`;
}

export function streakLabel(streak: number) {
  if (streak === 0) return "—";
  if (streak > 0) return `${streak}W`;
  return `${Math.abs(streak)}L`;
}

export function streakColor(streak: number) {
  if (streak > 2) return "text-green-600";
  if (streak < -2) return "text-red-500";
  return "text-gray-600";
}

export function daysSince(date: string | null): number {
  if (!date) return Infinity;
  return Math.floor((Date.now() - new Date(date).getTime()) / 86_400_000);
}
