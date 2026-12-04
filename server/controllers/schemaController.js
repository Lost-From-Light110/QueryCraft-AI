import { getSessionConnection } from '../config/db.js';
import { listCollections, inspectCollectionSchema } from '../services/schemaService.js';

function requireSessionDb(req) {
  const conn = getSessionConnection(req.sessionId);
  if (!conn) {
    const err = new Error('No active target database connection. Please connect to a database first.');
    err.statusCode = 400;
    err.code = 'NO_ACTIVE_CONNECTION';
    throw err;
  }
  return conn.db;
}

/**
 * GET /api/database/collections
 */
export async function getCollections(req, res, next) {
  try {
    const db = requireSessionDb(req);
    const collections = await listCollections(db);
    res.status(200).json({
      success: true,
      data: { collections },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/database/schema/:collection
 */
export async function getCollectionSchema(req, res, next) {
  try {
    const db = requireSessionDb(req);
    const collectionName = req.params.collection;
    if (!collectionName || !collectionName.trim()) {
      const err = new Error('Collection name is required.');
      err.statusCode = 400;
      err.code = 'INVALID_COLLECTION';
      throw err;
    }
    const schema = await inspectCollectionSchema(db, collectionName.trim());
    res.status(200).json({
      success: true,
      data: schema,
    });
  } catch (err) {
    next(err);
  }
}
