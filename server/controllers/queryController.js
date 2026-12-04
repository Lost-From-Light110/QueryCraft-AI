import { getSessionConnection } from '../config/db.js';
import { getSchemaSummaryForAi } from '../services/schemaService.js';
import { generateMongoQuery } from '../services/aiService.js';
import { validateQuery } from '../services/queryValidator.js';
import { executeValidatedQuery } from '../services/queryExecutor.js';
import {
  recordQueryHistory,
  getQueryHistory,
  getQueryHistoryById,
} from '../models/queryHistoryModel.js';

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
 * POST /api/query/generate
 * Converts a natural-language prompt into a structured MongoDB query
 * and runs initial validation for the Query Preview.
 */
export async function generateQuery(req, res, next) {
  try {
    const db = requireSessionDb(req);

    const rawPrompt = req.body?.prompt;
    if (typeof rawPrompt !== 'string' || !rawPrompt.trim()) {
      const err = new Error('Natural-language query prompt cannot be empty.');
      err.statusCode = 400;
      err.code = 'EMPTY_PROMPT';
      throw err;
    }

    const prompt = rawPrompt.trim();
    if (prompt.length > 1000) {
      const err = new Error('Prompt exceeds maximum allowed length of 1000 characters.');
      err.statusCode = 400;
      err.code = 'PROMPT_TOO_LONG';
      throw err;
    }

    const selectedCollections = Array.isArray(req.body?.collections)
      ? req.body.collections.filter((c) => typeof c === 'string' && c.trim())
      : null;

    const schemaSummary = await getSchemaSummaryForAi(db, selectedCollections);
    if (schemaSummary.length === 0) {
      const err = new Error('No collections found in the connected database to query against.');
      err.statusCode = 400;
      err.code = 'NO_COLLECTIONS_FOUND';
      throw err;
    }

    const aiResult = await generateMongoQuery({ prompt, schemaSummary });

    let validation = null;
    if (!aiResult.needsClarification && aiResult.query) {
      try {
        const validatedQuery = validateQuery(aiResult.query, schemaSummary);
        validation = { valid: true, validatedQuery, error: null };
      } catch (valErr) {
        validation = { valid: false, validatedQuery: null, error: valErr.message };
      }
    }

    res.status(200).json({
      success: true,
      data: {
        prompt,
        ...aiResult,
        validation,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/query/validate
 * Validates a structured query against the connected database schema and security rules.
 */
export async function validateQueryEndpoint(req, res, next) {
  try {
    const db = requireSessionDb(req);
    const schemaSummary = await getSchemaSummaryForAi(db);
    const validatedQuery = validateQuery(req.body?.query, schemaSummary);

    res.status(200).json({
      success: true,
      data: {
        valid: true,
        validatedQuery,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/query/execute
 * Always validates the query server-side before executing it against the target DB.
 * Logs execution metadata (never credentials) to persistent Query History.
 */
export async function executeQueryEndpoint(req, res, next) {
  const conn = getSessionConnection(req.sessionId);
  const rawQuery = req.body?.query;
  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  const explanation = typeof req.body?.explanation === 'string' ? req.body.explanation.trim() : null;
  const skipHistory = Boolean(req.body?.skipHistory);

  try {
    if (!conn) {
      const err = new Error('No active target database connection. Please connect to a database first.');
      err.statusCode = 400;
      err.code = 'NO_ACTIVE_CONNECTION';
      throw err;
    }

    const schemaSummary = await getSchemaSummaryForAi(conn.db);

    // Never execute an unvalidated query
    const validatedQuery = validateQuery(rawQuery, schemaSummary);

    const result = await executeValidatedQuery(conn.db, validatedQuery, {
      page: req.body?.page,
      pageSize: req.body?.pageSize,
    });

    if (!skipHistory) {
      await recordQueryHistory({
        sessionId: req.sessionId,
        prompt,
        generatedQuery: rawQuery,
        collection: validatedQuery.collection,
        operation: validatedQuery.operation,
        explanation,
        status: 'success',
        executionTimeMs: result.executionTimeMs,
        returnedCount: result.returnedCount,
        databaseName: conn.databaseName,
      });
    }

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    if (!skipHistory && conn) {
      await recordQueryHistory({
        sessionId: req.sessionId,
        prompt,
        generatedQuery: rawQuery || null,
        collection: rawQuery?.collection || null,
        operation: rawQuery?.operation || null,
        explanation,
        status: 'error',
        errorMessage: err.message,
        databaseName: conn.databaseName,
      }).catch(() => {});
    }
    next(err);
  }
}

/**
 * GET /api/query/history
 */
export async function listQueryHistory(req, res, next) {
  try {
    const limit = req.query?.limit ? Number(req.query.limit) : 50;
    const history = await getQueryHistory(req.sessionId, limit);
    res.status(200).json({
      success: true,
      data: history,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/query/history/:id
 */
export async function getQueryHistoryItem(req, res, next) {
  try {
    const item = await getQueryHistoryById(req.sessionId, req.params.id);
    if (!item) {
      const err = new Error('Query history item not found.');
      err.statusCode = 404;
      err.code = 'HISTORY_NOT_FOUND';
      throw err;
    }
    res.status(200).json({
      success: true,
      data: item,
    });
  } catch (err) {
    next(err);
  }
}
