import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getCollections } from "@/lib/mongodb";
import { INITIAL_RATING, INITIAL_RD, effectiveRD, updateGlicko } from "@/lib/glicko";

// POST /api/recalculate — rebuilds all ratings from match history in chronological order.
// Use this if you change the algorithm or need to fix data integrity.
export async function POST() {
  try {
    const { players, matches, ratingHistory } = await getCollections();

    // Reset all players
    await players.updateMany(
      {},
      {
        $set: {
          rating: INITIAL_RATING,
          rd: INITIAL_RD,
          wins: 0,
          losses: 0,
          currentStreak: 0,
          longestWinStreak: 0,
          lastMatchDate: null,
        },
      }
    );

    // Clear rating history
    await ratingHistory.deleteMany({});

    // Replay all matches in chronological order
    const allMatches = await matches.find({}).sort({ date: 1 }).toArray();

    // Build in-memory player state map to avoid N×N DB reads
    const allPlayers = await players.find({}).toArray();
    const state = new Map(
      allPlayers.map((p) => [
        p._id.toString(),
        {
          rating: INITIAL_RATING,
          rd: INITIAL_RD,
          wins: 0,
          losses: 0,
          currentStreak: 0,
          longestWinStreak: 0,
          lastMatchDate: null as Date | null,
        },
      ])
    );

    const historyDocs: any[] = [];
    const matchUpdates: any[] = [];

    for (const match of allMatches) {
      const p1 = state.get(match.player1Id);
      const p2 = state.get(match.player2Id);
      if (!p1 || !p2) continue;

      const p1EffRD = effectiveRD(p1.rd, p1.lastMatchDate);
      const p2EffRD = effectiveRD(p2.rd, p2.lastMatchDate);
      const p1Score = match.winnerId === match.player1Id ? 1 : 0;

      const p1Up = updateGlicko(p1.rating, p1EffRD, p2.rating, p2EffRD, p1Score);
      const p2Up = updateGlicko(p2.rating, p2EffRD, p1.rating, p1EffRD, 1 - p1Score);

      const p1Won = p1Score === 1;
      const p1NewStreak = p1Won ? (p1.currentStreak >= 0 ? p1.currentStreak + 1 : 1) : (p1.currentStreak <= 0 ? p1.currentStreak - 1 : -1);
      const p2NewStreak = !p1Won ? (p2.currentStreak >= 0 ? p2.currentStreak + 1 : 1) : (p2.currentStreak <= 0 ? p2.currentStreak - 1 : -1);

      // Update in-memory state
      state.set(match.player1Id, {
        rating: p1Up.newRating,
        rd: p1Up.newRD,
        wins: p1.wins + (p1Won ? 1 : 0),
        losses: p1.losses + (p1Won ? 0 : 1),
        currentStreak: p1NewStreak,
        longestWinStreak: p1Won ? Math.max(p1.longestWinStreak, p1NewStreak) : p1.longestWinStreak,
        lastMatchDate: match.date,
      });
      state.set(match.player2Id, {
        rating: p2Up.newRating,
        rd: p2Up.newRD,
        wins: p2.wins + (p1Won ? 0 : 1),
        losses: p2.losses + (p1Won ? 1 : 0),
        currentStreak: p2NewStreak,
        longestWinStreak: !p1Won ? Math.max(p2.longestWinStreak, p2NewStreak) : p2.longestWinStreak,
        lastMatchDate: match.date,
      });

      matchUpdates.push({
        id: match._id,
        player1RatingBefore: p1.rating,
        player2RatingBefore: p2.rating,
        player1RDBefore: p1EffRD,
        player2RDBefore: p2EffRD,
        player1RatingAfter: p1Up.newRating,
        player2RatingAfter: p2Up.newRating,
        player1RDAfter: p1Up.newRD,
        player2RDAfter: p2Up.newRD,
      });

      historyDocs.push(
        { playerId: match.player1Id, rating: p1Up.newRating, rd: p1Up.newRD, matchId: match._id.toString(), date: match.date },
        { playerId: match.player2Id, rating: p2Up.newRating, rd: p2Up.newRD, matchId: match._id.toString(), date: match.date }
      );
    }

    // Write back rating history in bulk
    if (historyDocs.length > 0) {
      await ratingHistory.insertMany(historyDocs);
    }

    // Write back match rating snapshots
    for (const u of matchUpdates) {
      await matches.updateOne(
        { _id: u.id },
        {
          $set: {
            player1RatingBefore: u.player1RatingBefore,
            player2RatingBefore: u.player2RatingBefore,
            player1RDBefore: u.player1RDBefore,
            player2RDBefore: u.player2RDBefore,
            player1RatingAfter: u.player1RatingAfter,
            player2RatingAfter: u.player2RatingAfter,
            player1RDAfter: u.player1RDAfter,
            player2RDAfter: u.player2RDAfter,
          },
        }
      );
    }

    // Write final player states back to DB
    for (const [id, s] of Array.from(state.entries())) {
      await players.updateOne({ _id: new ObjectId(id) }, { $set: s });
    }

    return NextResponse.json({ ok: true, matchesProcessed: allMatches.length });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
