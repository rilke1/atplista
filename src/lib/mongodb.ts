import { MongoClient, MongoClientOptions } from "mongodb";
import { PlayerDoc, MatchDoc, RatingHistoryDoc } from "./types";

if (!process.env.MONGODB_URI) {
  throw new Error('Missing environment variable: "MONGODB_URI"');
}

const uri = process.env.MONGODB_URI;
const options: MongoClientOptions = {};

let client: MongoClient;
let clientPromise: Promise<MongoClient>;

declare global {
  // eslint-disable-next-line no-var
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

if (process.env.NODE_ENV === "development") {
  if (!global._mongoClientPromise) {
    client = new MongoClient(uri, options);
    global._mongoClientPromise = client.connect();
  }
  clientPromise = global._mongoClientPromise;
} else {
  client = new MongoClient(uri, options);
  clientPromise = client.connect();
}

export default clientPromise;

export async function getDb() {
  const c = await clientPromise;
  return c.db("atplista");
}

export async function getCollections() {
  const db = await getDb();
  return {
    players: db.collection<PlayerDoc>("players"),
    matches: db.collection<MatchDoc>("matches"),
    ratingHistory: db.collection<RatingHistoryDoc>("rating_history"),
  };
}

export function serialize<T = unknown>(doc: unknown): T {
  return JSON.parse(
    JSON.stringify(doc, (_key, val) => {
      if (val && typeof val === "object" && val.constructor?.name === "ObjectId") {
        return val.toString();
      }
      return val;
    })
  );
}
