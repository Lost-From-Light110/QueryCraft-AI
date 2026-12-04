import { getSessionConnection } from '../config/db.js';
import { getSchemaSummaryForAi } from '../services/schemaService.js';
import { generateMongoQuery } from '../services/aiService.js';
import { validateQuery } from '../services/queryValidator.js';
import { executeValidatedQuery } from '../services/queryExecutor.js';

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
 */
export async function executeQueryEndpoint(req, res, next) {
  try {
    const db = requireSessionDb(req);
    const schemaSummary = await getSchemaSummaryForAi(db);

    // Never execute an unvalidated query
    const validatedQuery = validateQuery(req.body?.query, schemaSummary);

    const result = await executeValidatedQuery(db, validatedQuery, {
      page: req.body?.page,
      pageSize: req.body?.pageSize,
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}
