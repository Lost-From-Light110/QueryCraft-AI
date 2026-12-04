import { ObjectId } from 'mongodb';

const MAX_SAMPLE_FOR_INFERENCE = 25;
const MAX_SAMPLE_FOR_UI = 5;
const MAX_FIELD_DEPTH = 4;

/**
 * Determines the human-readable BSON/JS type of a value.
 */
function inferValueType(value) {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (value instanceof Date) return 'date';
  if (value instanceof ObjectId || (value?._bsontype === 'ObjectId')) return 'objectId';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'object') return 'object';
  return typeof value; // 'string' | 'number' | 'boolean'
}

/**
 * Recursively collects field paths and observed types from a document.
 */
function collectFields(obj, prefix, fieldMap, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > MAX_FIELD_DEPTH) return;

  for (const [key, val] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    const type = inferValueType(val);

    if (!fieldMap.has(path)) {
      fieldMap.set(path, { name: path, types: new Set(), count: 0 });
    }
    const entry = fieldMap.get(path);
    entry.types.add(type);
    entry.count += 1;

    if (type === 'object' && val !== null && depth < MAX_FIELD_DEPTH) {
      collectFields(val, path, fieldMap, depth + 1);
    } else if (type === 'array' && val.length > 0 && depth < MAX_FIELD_DEPTH) {
      const firstNonNull = val.find((item) => item !== null && item !== undefined);
      if (firstNonNull && inferValueType(firstNonNull) === 'object') {
        collectFields(firstNonNull, path, fieldMap, depth + 1);
      }
    }
  }
}

/**
 * Lists all user collections in the connected target database with approximate counts.
 */
export async function listCollections(db) {
  const rawCollections = await db.listCollections({}, { nameOnly: true }).toArray();
  const userCollections = rawCollections
    .map((c) => c.name)
    .filter((name) => !name.startsWith('system.'))
    .sort();

  const results = await Promise.all(
    userCollections.map(async (name) => {
      let documentCount = 0;
      try {
        documentCount = await db.collection(name).estimatedDocumentCount();
      } catch {
        documentCount = 0;
      }
      return { name, documentCount };
    })
  );

  return results;
}

/**
 * Inspects a single collection: infers field names/types and returns sample documents.
 */
export async function inspectCollectionSchema(db, collectionName) {
  const collections = await db.listCollections({ name: collectionName }, { nameOnly: true }).toArray();
  if (collections.length === 0) {
    const err = new Error(`Collection "${collectionName}" does not exist in the connected database.`);
    err.statusCode = 404;
    err.code = 'COLLECTION_NOT_FOUND';
    throw err;
  }

  const collection = db.collection(collectionName);
  const [documentCount, docs] = await Promise.all([
    collection.estimatedDocumentCount().catch(() => 0),
    collection.find({}).limit(MAX_SAMPLE_FOR_INFERENCE).maxTimeMS(5000).toArray(),
  ]);

  const fieldMap = new Map();
  for (const doc of docs) {
    collectFields(doc, '', fieldMap, 0);
  }

  const fields = Array.from(fieldMap.values()).map((entry) => ({
    name: entry.name,
    types: Array.from(entry.types),
    sampleCount: entry.count,
  }));

  return {
    collectionName,
    documentCount,
    sampledDocumentsCount: docs.length,
    fields,
    sampleDocuments: docs.slice(0, MAX_SAMPLE_FOR_UI),
  };
}

/**
 * Extracts schema metadata (collection names, field names, and inferred types)
 * for AI query generation. Never includes raw document contents.
 */
export async function getSchemaSummaryForAi(db, targetCollections = null) {
  const allCollections = await listCollections(db);
  const selected =
    Array.isArray(targetCollections) && targetCollections.length > 0
      ? allCollections.filter((c) => targetCollections.includes(c.name))
      : allCollections;

  const summaries = await Promise.all(
    selected.map(async (col) => {
      const docs = await db
        .collection(col.name)
        .find({})
        .limit(MAX_SAMPLE_FOR_INFERENCE)
        .maxTimeMS(5000)
        .toArray();

      const fieldMap = new Map();
      for (const doc of docs) {
        collectFields(doc, '', fieldMap, 0);
      }

      return {
        collection: col.name,
        fields: Array.from(fieldMap.values()).map((f) => ({
          name: f.name,
          types: Array.from(f.types),
        })),
      };
    })
  );

  return summaries;
}
