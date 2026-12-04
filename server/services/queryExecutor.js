const MAX_RESULT_LIMIT = 100;

function getMaxTimeMs() {
  const configured = Number(process.env.QUERY_MAX_TIME_MS);
  return Number.isFinite(configured) && configured > 0 ? configured : 5000;
}

function normalizePagination(pageInput, pageSizeInput) {
  const page = pageInput === undefined ? 1 : Number(pageInput);
  const pageSize = pageSizeInput === undefined ? 20 : Number(pageSizeInput);

  if (!Number.isInteger(page) || page < 1) {
    const err = new Error('Page must be a positive integer.');
    err.statusCode = 400;
    err.code = 'INVALID_PAGINATION';
    throw err;
  }

  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > MAX_RESULT_LIMIT) {
    const err = new Error(`Page size must be an integer between 1 and ${MAX_RESULT_LIMIT}.`);
    err.statusCode = 400;
    err.code = 'INVALID_PAGINATION';
    throw err;
  }

  return { page, pageSize };
}

/**
 * Executes an already-validated MongoDB query against the target database.
 * Enforces maxTimeMS, hard 100-document result cap, and bounded pagination.
 */
export async function executeValidatedQuery(db, validatedQuery, pagination = {}) {
  const { page, pageSize } = normalizePagination(pagination.page, pagination.pageSize);
  const maxTimeMS = getMaxTimeMs();
  const collection = db.collection(validatedQuery.collection);
  const start = performance.now();

  if (validatedQuery.operation === 'countDocuments') {
    const count = await collection.countDocuments(validatedQuery.filter || {}, { maxTimeMS });
    const executionTimeMs = Math.round((performance.now() - start) * 100) / 100;

    return {
      collection: validatedQuery.collection,
      operation: validatedQuery.operation,
      executionTimeMs,
      returnedCount: 1,
      totalCount: 1,
      page: 1,
      pageSize: 1,
      totalPages: 1,
      documents: [{ count }],
    };
  }

  if (validatedQuery.operation === 'find') {
    const maxAllowed = Math.min(validatedQuery.limit || MAX_RESULT_LIMIT, MAX_RESULT_LIMIT);
    const skip = (page - 1) * pageSize;

    // Ensure pagination can never retrieve documents beyond maxAllowed (<= 100)
    if (skip >= maxAllowed) {
      const executionTimeMs = Math.round((performance.now() - start) * 100) / 100;
      return {
        collection: validatedQuery.collection,
        operation: validatedQuery.operation,
        executionTimeMs,
        returnedCount: 0,
        totalCount: maxAllowed,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(maxAllowed / pageSize)),
        documents: [],
      };
    }

    const effectiveLimit = Math.min(pageSize, maxAllowed - skip);
    const cursor = collection.find(validatedQuery.filter || {});
    if (validatedQuery.projection) cursor.project(validatedQuery.projection);
    if (validatedQuery.sort) cursor.sort(validatedQuery.sort);
    cursor.skip(skip).limit(effectiveLimit).maxTimeMS(maxTimeMS);

    const [documents, rawMatchCount] = await Promise.all([
      cursor.toArray(),
      collection.countDocuments(validatedQuery.filter || {}, { maxTimeMS, limit: maxAllowed }),
    ]);

    const totalCount = Math.min(rawMatchCount, maxAllowed);
    const executionTimeMs = Math.round((performance.now() - start) * 100) / 100;

    return {
      collection: validatedQuery.collection,
      operation: validatedQuery.operation,
      executionTimeMs,
      returnedCount: documents.length,
      totalCount,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
      documents,
    };
  }

  // operation === 'aggregate' (pipeline already capped at <= 100 by validator)
  const allDocs = await collection
    .aggregate(validatedQuery.pipeline, { maxTimeMS })
    .toArray();

  const cappedDocs = allDocs.slice(0, MAX_RESULT_LIMIT);
  const skip = (page - 1) * pageSize;
  const documents = skip >= cappedDocs.length ? [] : cappedDocs.slice(skip, skip + pageSize);
  const executionTimeMs = Math.round((performance.now() - start) * 100) / 100;

  return {
    collection: validatedQuery.collection,
    operation: validatedQuery.operation,
    executionTimeMs,
    returnedCount: documents.length,
    totalCount: cappedDocs.length,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(cappedDocs.length / pageSize)),
    documents,
  };
}
