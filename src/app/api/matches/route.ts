import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getCollections, serialize } from "@/lib/mongodb";
import { effectiveRD, updateGlicko } from "@/lib/glicko";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const playerId = searchParams.get("playerId");
    const limit = parseInt(searchParams.get("limit") ?? "50");

    const { matches } = await getCollections();
    const query = playerId
      ? { $or: [{ player1Id: playerId }, { player2Id: playerId }] }
      : {};

    const docs = await matches.find(query).sort({ date: -1 }).limit(limit).toArray();
    return NextResponse.json(serialize(docs));
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { player1Id, player2Id, winnerId, score, format, date } = body;

    if (!player1Id || !player2Id || !winnerId) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }
    if (player1Id === player2Id) {
      return NextResponse.json({ error: "Players must be different" }, { status: 400 });
    }
    if (winnerId !== player1Id && winnerId !== player2Id) {
      return NextResponse.json({ error: "Winner must be one of the players" }, { status: 400 });
    }

    const { players, matches, ratingHistory } = await getCollections();

    const [p1Doc, p2Doc] = await Promise.all([
      players.findOne({ _id: new ObjectId(player1Id) }),
      players.findOne({ _id: new ObjectId(player2Id) }),
    ]);

    if (!p1Doc || !p2Doc) return NextResponse.json({ error: "Player not found" }, { status: 404 });

    const matchDate = date ? new Date(date) : new Date();
    const loserId = winnerId === player1Id ? player2Id : player1Id;

    // Apply time decay before rating update
    const p1EffRD = effectiveRD(p1Doc.rd, p1Doc.lastMatchDate);
    const p2EffRD = effectiveRD(p2Doc.rd, p2Doc.lastMatchDate);

    const p1Score = winnerId === player1Id ? 1 : 0;
    const p2Score = 1 - p1Score;

    const p1Update = updateGlicko(p1Doc.rating, p1EffRD, p2Doc.rating, p2EffRD, p1Score);
    const p2Update = updateGlicko(p2Doc.rating, p2EffRD, p1Doc.rating, p1EffRD, p2Score);

    // Build match document
    const matchDoc = {
      date: matchDate,
      player1Id,
      player1Name: p1Doc.name,
      player2Id,
      player2Name: p2Doc.name,
      winnerId,
      winnerName: winnerId === player1Id ? p1Doc.name : p2Doc.name,
      loserId,
      loserName: loserId === player1Id ? p1Doc.name : p2Doc.name,
      score: score?.trim() || undefined,
      format: format || "bo3",
      player1RatingBefore: p1Doc.rating,
      player2RatingBefore: p2Doc.rating,
      player1RDBefore: p1EffRD,
      player2RDBefore: p2EffRD,
      player1RatingAfter: p1Update.newRating,
      player2RatingAfter: p2Update.newRating,
      player1RDAfter: p1Update.newRD,
      player2RDAfter: p2Update.newRD,
      createdAt: new Date(),
    };

    const matchResult = await matches.insertOne(matchDoc as any);
    const matchId = matchResult.insertedId.toString();

    // Update streaks
    const p1WonMatch = winnerId === player1Id;
    const p1NewStreak =
      p1WonMatch
        ? (p1Doc.currentStreak >= 0 ? p1Doc.currentStreak + 1 : 1)
        : (p1Doc.currentStreak <= 0 ? p1Doc.currentStreak - 1 : -1);
    const p2NewStreak =
      !p1WonMatch
        ? (p2Doc.currentStreak >= 0 ? p2Doc.currentStreak + 1 : 1)
        : (p2Doc.currentStreak <= 0 ? p2Doc.currentStreak - 1 : -1);

    // Update player documents
    await Promise.all([
      players.updateOne(
        { _id: new ObjectId(player1Id) },
        {
          $set: {
            rating: p1Update.newRating,
            rd: p1Update.newRD,
            lastMatchDate: matchDate,
            currentStreak: p1NewStreak,
            longestWinStreak: p1WonMatch
              ? Math.max(p1Doc.longestWinStreak, p1NewStreak)
              : p1Doc.longestWinStreak,
          },
          $inc: { wins: p1WonMatch ? 1 : 0, losses: p1WonMatch ? 0 : 1 },
        }
      ),
      players.updateOne(
        { _id: new ObjectId(player2Id) },
        {
          $set: {
            rating: p2Update.newRating,
            rd: p2Update.newRD,
            lastMatchDate: matchDate,
            currentStreak: p2NewStreak,
            longestWinStreak: !p1WonMatch
              ? Math.max(p2Doc.longestWinStreak, p2NewStreak)
              : p2Doc.longestWinStreak,
          },
          $inc: { wins: p1WonMatch ? 0 : 1, losses: p1WonMatch ? 1 : 0 },
        }
      ),
    ]);

    // Save rating history
    await ratingHistory.insertMany([
      {
        playerId: player1Id,
        rating: p1Update.newRating,
        rd: p1Update.newRD,
        matchId,
        date: matchDate,
      } as any,
      {
        playerId: player2Id,
        rating: p2Update.newRating,
        rd: p2Update.newRD,
        matchId,
        date: matchDate,
      } as any,
    ]);

    return NextResponse.json(serialize({ _id: matchId, ...matchDoc }), { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
