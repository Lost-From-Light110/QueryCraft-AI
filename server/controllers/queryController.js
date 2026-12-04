import { getSessionConnection } from '../config/db.js';
import { getSchemaSummaryForAi } from '../services/schemaService.js';
import { generateMongoQuery } from '../services/aiService.js';

/**
 * POST /api/query/generate
 * Converts a natural-language prompt into a structured MongoDB query
 * using the connected database's inspected schema metadata (never raw documents).
 */
export async function generateQuery(req, res, next) {
  try {
    const conn = getSessionConnection(req.sessionId);
    if (!conn) {
      const err = new Error('No active target database connection. Please connect to a database first.');
      err.statusCode = 400;
      err.code = 'NO_ACTIVE_CONNECTION';
      throw err;
    }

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

    const schemaSummary = await getSchemaSummaryForAi(conn.db, selectedCollections);
    if (schemaSummary.length === 0) {
      const err = new Error('No collections found in the connected database to query against.');
      err.statusCode = 400;
      err.code = 'NO_COLLECTIONS_FOUND';
      throw err;
    }

    const aiResult = await generateMongoQuery({ prompt, schemaSummary });

    res.status(200).json({
      success: true,
      data: {
        prompt,
        ...aiResult,
      },
    });
  } catch (err) {
    next(err);
  }
}
