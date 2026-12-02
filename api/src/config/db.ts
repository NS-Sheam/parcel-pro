import mongoose from 'mongoose';
import env from './env';

export type DatabaseStatus = 'CONNECTED' | 'CONNECTING' | 'DISCONNECTING' | 'DISCONNECTED';

const READY_STATE_MAP: Record<number, DatabaseStatus> = {
  0: 'DISCONNECTED',
  1: 'CONNECTED',
  2: 'CONNECTING',
  3: 'DISCONNECTING',
};

let listenersRegistered = false;

const registerConnectionListeners = (): void => {
  if (listenersRegistered) {
    return;
  }
  listenersRegistered = true;

  mongoose.connection.on('error', (error: unknown) => {
    const message = error instanceof Error ? error.message : 'Unknown Mongoose error';
    console.error('MongoDB connection error:', message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected');
  });
};

/**
 * Establishes the Mongoose connection to MongoDB.
 */
export const connectDB = async (): Promise<void> => {
  registerConnectionListeners();

  try {
    await mongoose.connect(env.DATABASE_URL, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`MongoDB connected (db: ${mongoose.connection.name || 'default'})`);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown connection error';
    console.error('MongoDB connection failed:', message);
    throw error;
  }
};

/**
 * Gracefully closes the active Mongoose connection if open.
 */
export const disconnectDB = async (): Promise<void> => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

/**
 * Returns the current MongoDB connection state for health checks.
 */
export const getDatabaseStatus = (): { status: DatabaseStatus; isConnected: boolean } => {
  const status = READY_STATE_MAP[mongoose.connection.readyState] ?? 'DISCONNECTED';
  return {
    status,
    isConnected: status === 'CONNECTED',
  };
};

export default connectDB;
