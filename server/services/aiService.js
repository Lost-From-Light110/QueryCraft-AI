import { GoogleGenAI } from '@google/genai';

const QUERY_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    needsClarification: {
      type: 'boolean',
      description: 'True if the user request is ambiguous or references missing collections/fields.',
    },
    clarificationQuestion: {
      type: ['string', 'null'],
      description: 'Question to ask the user when needsClarification is true; otherwise null.',
    },
    collection: {
      type: ['string', 'null'],
      description: 'Target MongoDB collection name from the provided schema.',
    },
    operation: {
      type: ['string', 'null'],
      enum: ['find', 'countDocuments', 'aggregate', null],
      description: 'Read-only MongoDB operation type.',
    },
    // NOTE: Free-form objects/arrays are passed as JSON-encoded STRINGS. Gemini structured
    // output strips the contents of schema-less `object` types (they come back as `{}`),
    // which silently dropped filters. Strings preserve the full query content.
    filterJson: {
      type: ['string', 'null'],
      description:
        'JSON-encoded MongoDB filter object for find or countDocuments, e.g. "{\\"age\\":{\\"$gt\\":25}}". Use "{}" to match all documents.',
    },
    projectionJson: {
      type: ['string', 'null'],
      description: 'Optional JSON-encoded MongoDB projection object for find, or null.',
    },
    sortJson: {
      type: ['string', 'null'],
      description: 'Optional JSON-encoded MongoDB sort object for find, e.g. "{\\"orderDate\\":-1}", or null.',
    },
    limit: {
      type: ['integer', 'null'],
      description: 'Result limit between 1 and 100 for find.',
    },
    pipelineJson: {
      type: ['string', 'null'],
      description:
        'JSON-encoded MongoDB aggregation pipeline array when operation is aggregate, otherwise null.',
    },
    explanation: {
      type: 'string',
      description: 'Clear human-readable explanation of what the query does.',
    },
  },
  required: ['needsClarification', 'explanation'],
};

function buildSystemPrompt(schemaSummary) {
  const nowIso = new Date().toISOString();
  return `You are QueryCraft AI, an expert MongoDB query generator.
Convert the user's natural-language request into a structured, read-only MongoDB query JSON object.

Current UTC timestamp: ${nowIso}
When handling relative dates (e.g. "last 7 days", "last 30 days"), compute exact ISO-8601 date strings (e.g. { "$gte": { "$date": "..." } } or ISO string matching the field type) relative to ${nowIso}. If a field has type "date", represent date literals as ISO-8601 strings inside "$gte"/"$lte"/etc. (e.g. "2026-11-04T00:00:00.000Z").

Inspected Database Schema (ONLY use collections and fields listed here):
${JSON.stringify(schemaSummary, null, 2)}

STRICT RULES:
1. Only use operations: "find", "countDocuments", or "aggregate".
2. NEVER generate write operations (insert, update, delete, drop) or JavaScript execution ($where, $function, $accumulator) or dangerous stages ($out, $merge).
3. NEVER assume or invent collection names or field names that do not exist in the schema above.
4. If the request is ambiguous or asks for a collection/field not in the schema, set "needsClarification": true, provide a helpful "clarificationQuestion", and set "collection" and "operation" to null.
5. For "find" queries, always set "limit" to an integer between 1 and 100 (default 100 if unspecified).
6. For "aggregate" queries, use only safe stages: $match, $group, $sort, $limit, $skip, $project, $unwind, $count, $lookup, $addFields.
7. For string filters on names, cities, categories, or statuses where casing may vary (e.g. "delhi" vs "Delhi"), use case-insensitive regex matching like { "$regex": "^delhi$", "$options": "i" } instead of exact lowercase equality.
8. Always include a concise, human-readable "explanation".
8. Respond ONLY with a JSON object with these keys: needsClarification, clarificationQuestion, collection, operation, filterJson, projectionJson, sortJson, limit, pipelineJson, explanation.
9. "filterJson", "projectionJson", "sortJson" and "pipelineJson" MUST be JSON-ENCODED STRINGS (the query object/array serialized to a string), or null when not applicable. The filter MUST actually implement every condition described in your explanation (e.g. "age greater than 25" => filterJson "{\"age\":{\"$gt\":25}}"). Never return an empty filter "{}" unless the user wants all documents.`;
}

function normalizeAiPayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    const err = new Error('AI returned an invalid structured response.');
    err.statusCode = 502;
    err.code = 'INVALID_AI_RESPONSE';
    throw err;
  }

  const needsClarification = Boolean(raw.needsClarification);
  const explanation =
    typeof raw.explanation === 'string' && raw.explanation.trim()
      ? raw.explanation.trim()
      : 'No explanation provided.';

  if (needsClarification) {
    return {
      needsClarification: true,
      clarificationQuestion:
        typeof raw.clarificationQuestion === 'string' && raw.clarificationQuestion.trim()
          ? raw.clarificationQuestion.trim()
          : 'Could you clarify which collection or fields you want to query?',
      query: null,
      explanation,
    };
  }

  if (!raw.collection || !raw.operation) {
    const err = new Error('AI response is missing required "collection" or "operation" fields.');
    err.statusCode = 502;
    err.code = 'INVALID_AI_RESPONSE';
    throw err;
  }

  const filter = parseJsonField(raw.filterJson ?? raw.filter, 'filter');
  const projection = parseJsonField(raw.projectionJson ?? raw.projection, 'projection');
  const sort = parseJsonField(raw.sortJson ?? raw.sort, 'sort');
  const pipeline = parseJsonField(raw.pipelineJson ?? raw.pipeline, 'pipeline');

  return {
    needsClarification: false,
    clarificationQuestion: null,
    query: {
      collection: raw.collection,
      operation: raw.operation,
      filter: filter ?? (raw.operation === 'aggregate' ? null : {}),
      projection: projection ?? null,
      sort: sort ?? null,
      limit: raw.limit ?? (raw.operation === 'find' ? 100 : null),
      pipeline: pipeline ?? null,
    },
    explanation,
  };
}

/**
 * Accepts either a JSON-encoded string or an already-parsed object/array.
 */
function parseJsonField(value, name) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    const err = new Error(`AI returned malformed JSON for "${name}".`);
    err.statusCode = 502;
    err.code = 'INVALID_AI_RESPONSE';
    throw err;
  }
}

function parseJsonResponse(text) {
  if (!text || typeof text !== 'string') {
    const err = new Error('AI returned an empty response.');
    err.statusCode = 502;
    err.code = 'INVALID_AI_RESPONSE';
    throw err;
  }

  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const err = new Error('AI response was not valid JSON.');
    err.statusCode = 502;
    err.code = 'INVALID_AI_RESPONSE';
    throw err;
  }
}

const LLM_TIMEOUT_MS = Number(process.env.LLM_TIMEOUT_MS) || 25000;

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`${label} timed out after ${ms}ms`);
      err.code = 'LLM_TIMEOUT';
      reject(err);
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function isTransientLlmError(err) {
  const msg = String(err?.message || '');
  return (
    err?.code === 'LLM_TIMEOUT' ||
    [429, 500, 502, 503, 504].includes(err?.status) ||
    /UNAVAILABLE|high demand|overloaded|RESOURCE_EXHAUSTED|\b(429|503)\b/i.test(msg)
  );
}

async function generateWithGemini({ prompt, schemaSummary, apiKey, model }) {
  const ai = new GoogleGenAI({ apiKey });
  const systemInstruction = buildSystemPrompt(schemaSummary);

  const fallbacks = (process.env.LLM_FALLBACK_MODELS || '')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  const candidates = [...new Set([model || 'gemini-3.8-flash', ...fallbacks])];

  let lastErr;
  for (const candidate of candidates) {
    try {
      const interaction = await withTimeout(
        ai.interactions.create({
          model: candidate,
          system_instruction: systemInstruction,
          input: prompt,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: QUERY_RESPONSE_SCHEMA,
          },
          store: false,
        }),
        LLM_TIMEOUT_MS,
        `Model ${candidate}`
      );

      const parsed = parseJsonResponse(interaction.output_text);
      return normalizeAiPayload(parsed);
    } catch (err) {
      lastErr = err;
      if (!isTransientLlmError(err)) throw err;
      console.warn(`[AI] Model "${candidate}" unavailable (${err.code || err.status || 'error'}); trying next fallback if any.`);
    }
  }

  const err = new Error(
    'The AI model is temporarily overloaded or unreachable. Please try again in a moment.'
  );
  err.statusCode = 503;
  err.code = 'AI_TEMPORARILY_UNAVAILABLE';
  err.cause = lastErr;
  throw err;
}

async function generateWithOpenAICompatible({ prompt, schemaSummary, apiKey, model, baseUrl }) {
  const endpoint = `${(baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '')}/chat/completions`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: model || 'gpt-4o-mini',
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: buildSystemPrompt(schemaSummary) },
        { role: 'user', content: prompt },
      ],
    }),
  });

  if (!response.ok) {
    const err = new Error(`LLM provider returned HTTP ${response.status}`);
    err.statusCode = 502;
    err.code = 'AI_PROVIDER_ERROR';
    throw err;
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  const parsed = parseJsonResponse(content);
  return normalizeAiPayload(parsed);
}

/**
 * Provider-independent entry point for generating a MongoDB query from natural language.
 */
export async function generateMongoQuery({ prompt, schemaSummary }) {
  const provider = (process.env.LLM_PROVIDER || 'gemini').toLowerCase().trim();
  const apiKey = process.env.LLM_API_KEY?.trim();
  const model = process.env.LLM_MODEL?.trim();

  if (!apiKey || apiKey === 'your_llm_api_key_here') {
    const err = new Error(
      'LLM_API_KEY is not configured on the server. Set it in server/.env to enable AI query generation.'
    );
    err.statusCode = 503;
    err.code = 'AI_NOT_CONFIGURED';
    throw err;
  }

  try {
    if (provider === 'gemini') {
      return await generateWithGemini({ prompt, schemaSummary, apiKey, model });
    }
    if (provider === 'openai' || provider === 'openai-compatible') {
      return await generateWithOpenAICompatible({
        prompt,
        schemaSummary,
        apiKey,
        model,
        baseUrl: process.env.LLM_BASE_URL,
      });
    }

    const err = new Error(`Unsupported LLM_PROVIDER: "${provider}".`);
    err.statusCode = 500;
    err.code = 'UNSUPPORTED_LLM_PROVIDER';
    throw err;
  } catch (err) {
    if (err.statusCode) throw err;
    const wrapped = new Error(`AI generation failed: ${err.message}`);
    wrapped.statusCode = 502;
    wrapped.code = 'AI_PROVIDER_ERROR';
    throw wrapped;
  }
}
