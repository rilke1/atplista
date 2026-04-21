import { ObjectId } from "mongodb";

export interface PlayerDoc {
  _id: ObjectId;
  name: string;
  createdAt: Date;
  rating: number;
  rd: number;
  wins: number;
  losses: number;
  currentStreak: number; // positive = win streak, negative = loss streak
  longestWinStreak: number;
  lastMatchDate: Date | null;
}

export interface MatchDoc {
  _id: ObjectId;
  date: Date;
  player1Id: string;
  player1Name: string;
  player2Id: string;
  player2Name: string;
  winnerId: string;
  winnerName: string;
  loserId: string;
  loserName: string;
  score?: string;
  format: string;
  player1RatingBefore: number;
  player2RatingBefore: number;
  player1RDBefore: number;
  player2RDBefore: number;
  player1RatingAfter: number;
  player2RatingAfter: number;
  player1RDAfter: number;
  player2RDAfter: number;
  createdAt: Date;
}

export interface RatingHistoryDoc {
  _id: ObjectId;
  playerId: string;
  rating: number;
  rd: number;
  matchId: string;
  date: Date;
}

// Serialized versions for frontend (ObjectId → string, Date → string)
export interface Player {
  _id: string;
  name: string;
  createdAt: string;
  rating: number;
  rd: number;
  wins: number;
  losses: number;
  currentStreak: number;
  longestWinStreak: number;
  lastMatchDate: string | null;
}

export interface Match {
  _id: string;
  date: string;
  player1Id: string;
  player1Name: string;
  player2Id: string;
  player2Name: string;
  winnerId: string;
  winnerName: string;
  loserId: string;
  loserName: string;
  score?: string;
  format: string;
  player1RatingBefore: number;
  player2RatingBefore: number;
  player1RDBefore: number;
  player2RDBefore: number;
  player1RatingAfter: number;
  player2RatingAfter: number;
  player1RDAfter: number;
  player2RDAfter: number;
  createdAt: string;
}

export interface RatingHistory {
  _id: string;
  playerId: string;
  rating: number;
  rd: number;
  matchId: string;
  date: string;
}
