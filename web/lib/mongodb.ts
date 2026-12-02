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
      serverSelectionTimeoutMS: 5000,
    });
  }
  return globalForMongo.__parcelProMongoClient;
}

export function getMongoDb() {
  return getMongoClient().db();
}
