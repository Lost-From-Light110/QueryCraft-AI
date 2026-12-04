import { MongoClient } from 'mongodb';

let appClient = null;
let appDb = null;
let appDbState = {
  configured: false,
  connected: false,
  lastError: null,
};

/**
 * Session-scoped target database connections.
 * Keyed by server-generated cryptographic sessionId.
 * Value: { client: MongoClient, db: Db, databaseName: string, connectedAt: Date, lastUsedAt: number }
 */
const sessionConnections = new Map();

const SESSION_TTL_MS = Number(process.env.SESSION_TTL_MS) || 30 * 60 * 1000;

/**
 * Masks credentials in a MongoDB URI for safe logging.
 */
export function maskMongoUri(uri) {
  if (!uri || typeof uri !== 'string') return '[empty]';
  return uri.replace(/(mongodb(?:\+srv)?:\/\/)([^@]+@)/i, '$1***:***@');
}

/**
 * Connects to the application's own internal MongoDB database (used for Query History).
 * Never crashes the server if MONGODB_URI is missing or unavailable.
 */
export async function connectAppDb() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    appDbState = {
      configured: false,
      connected: false,
      lastError: 'MONGODB_URI is not configured in environment variables.',
    };
    console.warn('[AppDB] MONGODB_URI not set. Running without persistent app database.');
    return null;
  }

  appDbState.configured = true;

  try {
    appClient = new MongoClient(uri, {
      connectTimeoutMS: 5000,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 10000,
    });
    await appClient.connect();
    await appClient.db().command({ ping: 1 });
    appDb = appClient.db();
    appDbState = {
      configured: true,
      connected: true,
      lastError: null,
    };
    console.log(`[AppDB] Connected to application database (${maskMongoUri(uri)})`);
    return appDb;
  } catch (err) {
    appDbState = {
      configured: true,
      connected: false,
      lastError: err.message || 'Failed to connect to application database.',
    };
    console.warn(`[AppDB] Connection failed (${maskMongoUri(uri)}): ${err.message}`);
    if (appClient) {
      await appClient.close().catch(() => {});
      appClient = null;
      appDb = null;
    }
    return null;
  }
}

export function getAppDb() {
  return appDb;
}

export function getAppDbStatus() {
  return {
    configured: appDbState.configured,
    connected: appDbState.connected,
    ...(appDbState.lastError ? { message: appDbState.lastError } : {}),
  };
}

/**
 * Session-scoped target DB helpers
 */
export function getSessionConnection(sessionId) {
  if (!sessionId) return null;
  const entry = sessionConnections.get(sessionId);
  if (!entry) return null;
  entry.lastUsedAt = Date.now();
  return entry;
}

export async function setSessionConnection(sessionId, { client, db, databaseName }) {
  await removeSessionConnection(sessionId);
  sessionConnections.set(sessionId, {
    client,
    db,
    databaseName,
    connectedAt: new Date().toISOString(),
    lastUsedAt: Date.now(),
  });
}

export async function removeSessionConnection(sessionId) {
  const existing = sessionConnections.get(sessionId);
  if (existing) {
    sessionConnections.delete(sessionId);
    await existing.client.close().catch(() => {});
  }
}

/**
 * Periodically clean up idle session connections to prevent resource leaks.
 */
const cleanupTimer = setInterval(async () => {
  const now = Date.now();
  for (const [sessionId, entry] of sessionConnections.entries()) {
    if (now - entry.lastUsedAt > SESSION_TTL_MS) {
      sessionConnections.delete(sessionId);
      await entry.client.close().catch(() => {});
    }
  }
}, 60 * 1000);
cleanupTimer.unref();

/**
 * Gracefully close all database connections on server shutdown.
 */
export async function closeAllConnections() {
  clearInterval(cleanupTimer);
  const closePromises = [];

  for (const [sessionId, entry] of sessionConnections.entries()) {
    sessionConnections.delete(sessionId);
    closePromises.push(entry.client.close().catch(() => {}));
  }

  if (appClient) {
    closePromises.push(appClient.close().catch(() => {}));
    appClient = null;
    appDb = null;
  }

  await Promise.all(closePromises);
}
