import { MongoClient } from 'mongodb';
import {
  getAppDbStatus,
  getSessionConnection,
  setSessionConnection,
  removeSessionConnection,
  maskMongoUri,
} from '../config/db.js';
import { validateConnectionInput } from '../utils/uriValidator.js';

/**
 * GET /api/database/status
 * Returns connection status without exposing URIs or credentials.
 */
export function getDatabaseStatus(req, res) {
  const sessionConn = getSessionConnection(req.sessionId);
  const appDbStatus = getAppDbStatus();

  res.status(200).json({
    success: true,
    data: {
      targetDb: sessionConn
        ? {
            connected: true,
            databaseName: sessionConn.databaseName,
            connectedAt: sessionConn.connectedAt,
          }
        : {
            connected: false,
            databaseName: null,
            connectedAt: null,
          },
      appDb: appDbStatus,
    },
  });
}

/**
 * POST /api/database/connect
 * Validates URI & databaseName, establishes a session-scoped MongoClient,
 * and stores it in the server-side session registry.
 */
export async function connectDatabase(req, res, next) {
  let client = null;
  try {
    const { uri, databaseName, lookup } = await validateConnectionInput(
      req.body?.uri,
      req.body?.databaseName
    );

    client = new MongoClient(uri, {
      connectTimeoutMS: 5000,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 10000,
      lookup,
    });

    await client.connect();
    const db = client.db(databaseName);
    await db.command({ ping: 1 });

    await setSessionConnection(req.sessionId, {
      client,
      db,
      databaseName,
    });

    const sessionConn = getSessionConnection(req.sessionId);
    console.log(`[TargetDB] Session connected to database "${databaseName}" (${maskMongoUri(uri)})`);

    res.status(200).json({
      success: true,
      data: {
        connected: true,
        databaseName,
        connectedAt: sessionConn?.connectedAt || new Date().toISOString(),
      },
    });
  } catch (err) {
    if (client) {
      await client.close().catch(() => {});
    }
    if (!err.statusCode) {
      err.statusCode = 400;
      err.code = 'CONNECTION_FAILED';
      err.message = `Failed to connect to MongoDB: ${maskMongoUri(err.message)}`;
    }
    next(err);
  }
}

/**
 * POST /api/database/disconnect
 * Cleanly closes and removes the session-scoped target database connection.
 */
export async function disconnectDatabase(req, res, next) {
  try {
    await removeSessionConnection(req.sessionId);
    res.status(200).json({
      success: true,
      data: {
        connected: false,
        databaseName: null,
        connectedAt: null,
      },
    });
  } catch (err) {
    next(err);
  }
}
