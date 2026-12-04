import crypto from 'node:crypto';
import { ObjectId } from 'mongodb';
import { getAppDb } from '../config/db.js';

const COLLECTION_NAME = 'query_history';
const MAX_FALLBACK_ITEMS = 100;
const memoryFallbackHistory = [];

/**
 * Persists a query execution record to the app's internal MongoDB (or in-memory fallback).
 * Never stores connection URIs or credentials.
 */
export async function recordQueryHistory({
  prompt,
  generatedQuery,
  collection,
  operation,
  explanation,
  status,
  executionTimeMs = null,
  returnedCount = null,
  errorMessage = null,
  databaseName = null,
}) {
  const entry = {
    prompt: typeof prompt === 'string' ? prompt : '',
    generatedQuery: generatedQuery || null,
    collection: collection || generatedQuery?.collection || null,
    operation: operation || generatedQuery?.operation || null,
    explanation: explanation || null,
    status,
    executionTimeMs,
    returnedCount,
    errorMessage,
    databaseName,
    createdAt: new Date(),
  };

  const appDb = getAppDb();
  if (appDb) {
    try {
      const res = await appDb.collection(COLLECTION_NAME).insertOne(entry);
      return { ...entry, _id: res.insertedId.toString() };
    } catch (err) {
      console.warn('[QueryHistory] Failed to write to AppDB, using memory fallback:', err.message);
    }
  }

  const fallbackEntry = {
    ...entry,
    _id: crypto.randomUUID(),
  };
  memoryFallbackHistory.unshift(fallbackEntry);
  if (memoryFallbackHistory.length > MAX_FALLBACK_ITEMS) {
    memoryFallbackHistory.pop();
  }
  return fallbackEntry;
}

/**
 * Fetches recent query history entries and aggregate statistics.
 */
export async function getQueryHistory(limit = 50) {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
  const appDb = getAppDb();

  if (appDb) {
    try {
      const col = appDb.collection(COLLECTION_NAME);
      const [items, totalQueries, successCount, avgAgg] = await Promise.all([
        col.find({}).sort({ createdAt: -1 }).limit(safeLimit).toArray(),
        col.countDocuments({}),
        col.countDocuments({ status: 'success' }),
        col
          .aggregate([
            { $match: { status: 'success', executionTimeMs: { $ne: null } } },
            { $group: { _id: null, avgTime: { $avg: '$executionTimeMs' } } },
          ])
          .toArray(),
      ]);

      const avgExecutionTimeMs =
        avgAgg.length > 0 && typeof avgAgg[0].avgTime === 'number'
          ? Math.round(avgAgg[0].avgTime * 100) / 100
          : 0;

      return {
        items: items.map((doc) => ({ ...doc, _id: doc._id.toString() })),
        stats: {
          totalQueries,
          successCount,
          avgExecutionTimeMs,
        },
      };
    } catch (err) {
      console.warn('[QueryHistory] Failed to read from AppDB:', err.message);
    }
  }

  const items = memoryFallbackHistory.slice(0, safeLimit);
  const totalQueries = memoryFallbackHistory.length;
  const successItems = memoryFallbackHistory.filter((i) => i.status === 'success');
  const timedItems = successItems.filter((i) => typeof i.executionTimeMs === 'number');
  const avgExecutionTimeMs =
    timedItems.length > 0
      ? Math.round(
          (timedItems.reduce((sum, i) => sum + i.executionTimeMs, 0) / timedItems.length) * 100
        ) / 100
      : 0;

  return {
    items,
    stats: {
      totalQueries,
      successCount: successItems.length,
      avgExecutionTimeMs,
    },
  };
}

/**
 * Fetches a single query history record by ID.
 */
export async function getQueryHistoryById(id) {
  if (!id || typeof id !== 'string') return null;

  const appDb = getAppDb();
  if (appDb && ObjectId.isValid(id)) {
    try {
      const doc = await appDb.collection(COLLECTION_NAME).findOne({ _id: new ObjectId(id) });
      return doc ? { ...doc, _id: doc._id.toString() } : null;
    } catch {
      return null;
    }
  }

  return memoryFallbackHistory.find((item) => item._id === id) || null;
}
