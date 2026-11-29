import mongoose from 'mongoose';
import fs from 'node:fs';
import path from 'node:path';
import { MongoMemoryReplSet, MongoMemoryServer } from 'mongodb-memory-server';
import { env } from './env';

let memoryServer: MongoMemoryServer | MongoMemoryReplSet | null = null;
let transactionsSupported = false;

export function isTransactionsSupported(): boolean {
  return transactionsSupported;
}

export async function connectDatabase(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  if (env.mongodbUri) {
    await mongoose.connect(env.mongodbUri);
    // Check if connected MongoDB supports replica set transactions
    try {
      const admin = mongoose.connection.db?.admin();
      const info = await admin?.command({ hello: 1 });
      transactionsSupported = Boolean(info?.setName);
    } catch {
      transactionsSupported = false;
    }
    console.log(`[DB] Connected to MongoDB URI (transactions=${transactionsSupported})`);
    return mongoose;
  }

  // Embedded MongoDB fallback for zero-config local & preview runs
  const dbDir = path.resolve(process.cwd(), '.data', 'mongodb');
  fs.mkdirSync(dbDir, { recursive: true });

  try {
    // Boot single-node replica set so Mongoose transactions work out-of-the-box
    memoryServer = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
    });
    const uri = memoryServer.getUri();
    await mongoose.connect(uri);
    transactionsSupported = true;
    console.log('[DB] Connected to embedded MongoMemoryReplSet (transactions=true)');
    return mongoose;
  } catch (replErr) {
    console.warn('[DB] ReplSet startup failed, falling back to standalone MongoMemoryServer:', replErr);
    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbPath: dbDir,
        storageEngine: 'wiredTiger',
      },
    });
    const uri = memoryServer.getUri();
    await mongoose.connect(uri);
    transactionsSupported = false;
    console.log('[DB] Connected to embedded MongoMemoryServer (transactions=false)');
    return mongoose;
  }
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
