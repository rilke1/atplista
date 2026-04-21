// Glicko-1 rating system
// Ref: http://www.glicko.net/glicko/glicko.pdf

export const INITIAL_RATING = 1500;
export const INITIAL_RD = 150;
export const MIN_RD = 30;
const C = 3; // RD increase per inactive day (returns to initial after ~1 year from min)

const Q = Math.log(10) / 400;

function g(rd: number): number {
  return 1 / Math.sqrt(1 + (3 * Q * Q * rd * rd) / (Math.PI * Math.PI));
}

function expectedScore(r: number, rj: number, rdj: number): number {
  return 1 / (1 + Math.pow(10, (-g(rdj) * (r - rj)) / 400));
}

/** Apply time-based RD decay before a match. */
export function effectiveRD(rd: number, lastMatchDate: Date | null): number {
  if (!lastMatchDate) return rd;
  const days = Math.max(0, (Date.now() - lastMatchDate.getTime()) / 86_400_000);
  return Math.min(Math.sqrt(rd * rd + C * C * days), INITIAL_RD);
}

/**
 * Update a player's Glicko-1 rating after one match.
 * @param r       Player's current rating
 * @param rd      Player's current (effective) RD
 * @param rj      Opponent's rating
 * @param rdj     Opponent's RD
 * @param score   1 = win, 0 = loss
 */
export function updateGlicko(
  r: number,
  rd: number,
  rj: number,
  rdj: number,
  score: number
): { newRating: number; newRD: number } {
  const gj = g(rdj);
  const E = expectedScore(r, rj, rdj);
  const d2 = 1 / (Q * Q * gj * gj * E * (1 - E));
  const denom = 1 / (rd * rd) + 1 / d2;
  const newRating = r + (Q / denom) * gj * (score - E);
  const newRD = Math.max(Math.sqrt(1 / denom), MIN_RD);
  return { newRating, newRD };
}

export function ratingChange(before: number, after: number): string {
  const delta = Math.round(after - before);
  return delta >= 0 ? `+${delta}` : `${delta}`;
}
