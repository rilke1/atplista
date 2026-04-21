import { NextRequest, NextResponse } from "next/server";
import { getCollections, serialize } from "@/lib/mongodb";
import { INITIAL_RATING, INITIAL_RD } from "@/lib/glicko";

export async function GET() {
  try {
    const { players } = await getCollections();
    const docs = await players.find({}).sort({ rating: -1 }).toArray();
    return NextResponse.json(serialize(docs));
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { name } = await req.json();
    if (!name?.trim()) return NextResponse.json({ error: "Name required" }, { status: 400 });

    const { players } = await getCollections();
    const existing = await players.findOne({ name: { $regex: new RegExp(`^${name.trim()}$`, "i") } });
    if (existing) return NextResponse.json({ error: "Player already exists" }, { status: 409 });

    const doc = {
      name: name.trim(),
      createdAt: new Date(),
      rating: INITIAL_RATING,
      rd: INITIAL_RD,
      wins: 0,
      losses: 0,
      currentStreak: 0,
      longestWinStreak: 0,
      lastMatchDate: null,
    };
    const result = await players.insertOne(doc as any);
    return NextResponse.json(serialize({ _id: result.insertedId, ...doc }), { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
