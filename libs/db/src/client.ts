import { MongoClient, type Db, type Collection } from 'mongodb';

let _client: MongoClient | null = null;
let _db: Db | null = null;

export async function connectDb(uri: string, dbName = 'evie'): Promise<void> {
  if (_client) return;
  _client = new MongoClient(uri, {
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 10000,
  });

  let retries = 3;
  while (retries > 0) {
    try {
      await _client.connect();
      _db = _client.db(dbName);
      return;
    } catch (err) {
      retries--;
      if (retries === 0) {
        console.error('[db] MongoDB connection failed after 3 attempts — exiting');
        process.exit(1);
      }
      await new Promise((r) => setTimeout(r, 2000 * (4 - retries)));
    }
  }
}

export function getDb(): Db {
  if (!_db) throw new Error('DB not connected. Call connectDb() first.');
  return _db;
}

export function getCollection<T extends object>(name: string): Collection<T> {
  return getDb().collection<T>(name);
}

export async function closeDb(): Promise<void> {
  if (_client) {
    await _client.close();
    _client = null;
    _db = null;
  }
}
