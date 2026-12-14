import { MongoClient } from "mongodb";

const globalForMongo = globalThis as typeof globalThis & {
  __parcelProMongoClient?: MongoClient;
};

function getMongoUri(): string {
  const uri = process.env.DATABASE_URL?.trim();
  if (!uri) {
    throw new Error("DATABASE_URL environment variable is required for Better Auth.");
  }
  return uri;
}

export function getMongoClient(): MongoClient {
  if (!globalForMongo.__parcelProMongoClient) {
    globalForMongo.__parcelProMongoClient = new MongoClient(getMongoUri(), {
      // Allows for a slow first connection on a serverless cold start.
      serverSelectionTimeoutMS: 10_000,
    });
  }
  return globalForMongo.__parcelProMongoClient;
}

export function getMongoDb() {
  return getMongoClient().db();
}

/**
 * Call before querying. If a connection attempt fails, the driver keeps its closed
 * topology and every later query throws "Topology is closed"; connect() builds a new
 * one. It returns immediately while the connection is healthy.
 */
export async function ensureMongoConnected(): Promise<void> {
  await getMongoClient().connect();
}
