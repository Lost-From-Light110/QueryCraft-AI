export const ALLOWED_OPERATIONS = new Set(['find', 'countDocuments', 'aggregate']);

export const ALLOWED_QUERY_OPERATORS = new Set([
  '$eq',
  '$ne',
  '$gt',
  '$gte',
  '$lt',
  '$lte',
  '$in',
  '$nin',
  '$and',
  '$or',
  '$not',
  '$nor',
  '$exists',
  '$type',
  '$regex',
  '$options',
  '$size',
  '$all',
  '$elemMatch',
]);

export const FORBIDDEN_OPERATORS = new Set([
  '$where',
  '$function',
  '$accumulator',
  '$expr',
]);

export const ALLOWED_AGGREGATION_STAGES = new Set([
  '$match',
  '$group',
  '$sort',
  '$limit',
  '$skip',
  '$project',
  '$unwind',
  '$count',
  '$lookup',
  '$addFields',
]);

export const FORBIDDEN_STAGES = new Set([
  '$out',
  '$merge',
  '$unionWith',
  '$collStats',
  '$currentOp',
  '$indexStats',
  '$listLocalSessions',
  '$planCacheStats',
]);

const ALLOWED_ACCUMULATORS = new Set([
  '$sum',
  '$avg',
  '$min',
  '$max',
  '$first',
  '$last',
  '$push',
  '$addToSet',
  '$count',
]);

const ALLOWED_EXPR_OPERATORS = new Set([
  '$add',
  '$subtract',
  '$multiply',
  '$divide',
  '$cond',
  '$ifNull',
  '$size',
  '$year',
  '$month',
  '$dayOfMonth',
  '$dateToString',
  '$toLower',
  '$toUpper',
  '$concat',
]);

const MAX_RESULT_LIMIT = 100;
const MAX_REGEX_LENGTH = 150;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?)?$/;

function validationError(message, code = 'QUERY_VALIDATION_ERROR') {
  const err = new Error(message);
  err.statusCode = 400;
  err.code = code;
  return err;
}

/**
 * Validates regex pattern and options to prevent catastrophic backtracking (ReDoS).
 */
function validateRegexPattern(pattern, options) {
  if (typeof pattern !== 'string') {
    throw validationError('Regex pattern must be a string.', 'INVALID_REGEX');
  }
  if (pattern.length > MAX_REGEX_LENGTH) {
    throw validationError(
      `Regex pattern exceeds maximum allowed length of ${MAX_REGEX_LENGTH} characters.`,
      'DANGEROUS_REGEX'
    );
  }

  // Detect nested quantifiers like (a+)+, (.*)*, ([a-z]+){2,} and backreferences
  if (
    /(\+|\*|\{\d+,?\d*\})\s*\)\s*(\+|\*|\?|\{\d+,?\d*\})/.test(pattern) ||
    /\\[1-9]/.test(pattern)
  ) {
    throw validationError(
      'Potentially unsafe regular expression (nested quantifiers or backreferences) is not allowed.',
      'DANGEROUS_REGEX'
    );
  }

  if (options !== undefined) {
    if (typeof options !== 'string' || !/^[imsx]*$/.test(options)) {
      throw validationError('Regex options may only include i, m, s, or x.', 'INVALID_REGEX');
    }
  }

  try {
    new RegExp(pattern, options || '');
  } catch {
    throw validationError('Malformed regular expression syntax.', 'INVALID_REGEX');
  }
}

/**
 * Checks whether a field path exists in the allowed field sets
 * (supporting exact match or parent-object prefix match for nested paths).
 */
function isKnownField(fieldPath, dbFields, computedFields = new Set()) {
  if (computedFields.has(fieldPath) || dbFields.has(fieldPath)) {
    return true;
  }
  // Allow sub-paths of known computed fields (e.g. "userDocs.name" after $lookup as "userDocs")
  const parts = fieldPath.split('.');
  for (let i = 1; i < parts.length; i++) {
    const prefix = parts.slice(0, i).join('.');
    if (computedFields.has(prefix)) return true;
  }
  return false;
}

/**
 * Converts ISO date strings or { $date: ... } wrappers to Date objects
 * when the target field is typed as "date" in the schema.
 */
function coerceDateValue(val, isDateField) {
  if (!isDateField) return val;
  if (typeof val === 'string' && ISO_DATE_REGEX.test(val)) {
    const parsed = new Date(val);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  if (val && typeof val === 'object' && typeof val.$date === 'string') {
    const parsed = new Date(val.$date);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return val;
}

/**
 * Recursively validates a MongoDB filter object against allowed operators and known fields.
 */
function validateFilter(filter, dbFields, fieldTypesMap, computedFields = new Set()) {
  if (filter === null || filter === undefined) return {};
  if (typeof filter !== 'object' || Array.isArray(filter)) {
    throw validationError('Filter must be a JSON object.', 'INVALID_FILTER');
  }

  const sanitized = {};

  for (const [key, value] of Object.entries(filter)) {
    if (key.startsWith('$')) {
      if (FORBIDDEN_OPERATORS.has(key) || !ALLOWED_QUERY_OPERATORS.has(key)) {
        throw validationError(`Unsupported or forbidden query operator: "${key}".`, 'UNSUPPORTED_OPERATOR');
      }

      if (key === '$and' || key === '$or' || key === '$nor') {
        if (!Array.isArray(value)) {
          throw validationError(`Operator "${key}" requires an array.`, 'INVALID_FILTER');
        }
        sanitized[key] = value.map((sub) =>
          validateFilter(sub, dbFields, fieldTypesMap, computedFields)
        );
      } else if (key === '$not') {
        sanitized[key] = validateFilter(value, dbFields, fieldTypesMap, computedFields);
      } else {
        sanitized[key] = value;
      }
      continue;
    }

    // Field name check
    if (!isKnownField(key, dbFields, computedFields)) {
      throw validationError(`Unknown field "${key}" in query filter.`, 'UNKNOWN_FIELD');
    }

    const isDateField = (fieldTypesMap.get(key) || []).includes('date');

    if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
      // Check if it's a { $date: "..." } literal
      if (Object.keys(value).length === 1 && typeof value.$date === 'string') {
        sanitized[key] = coerceDateValue(value, true);
        continue;
      }

      const opKeys = Object.keys(value).filter((k) => k.startsWith('$'));
      if (opKeys.length > 0) {
        const subObj = {};
        if ('$regex' in value) {
          validateRegexPattern(value.$regex, value.$options);
        }
        for (const [opKey, opVal] of Object.entries(value)) {
          if (!opKey.startsWith('$')) {
            throw validationError(`Mixed operator/field key "${opKey}" under "${key}".`, 'INVALID_FILTER');
          }
          if (FORBIDDEN_OPERATORS.has(opKey) || !ALLOWED_QUERY_OPERATORS.has(opKey)) {
            throw validationError(
              `Unsupported or forbidden query operator: "${opKey}".`,
              'UNSUPPORTED_OPERATOR'
            );
          }
          if (opKey === '$elemMatch') {
            subObj[opKey] = validateFilter(opVal, dbFields, fieldTypesMap, computedFields);
          } else if ((opKey === '$in' || opKey === '$nin' || opKey === '$all') && Array.isArray(opVal)) {
            subObj[opKey] = opVal.map((item) => coerceDateValue(item, isDateField));
          } else {
            subObj[opKey] = coerceDateValue(opVal, isDateField);
          }
        }
        sanitized[key] = subObj;
      } else {
        sanitized[key] = value;
      }
    } else {
      sanitized[key] = coerceDateValue(value, isDateField);
    }
  }

  return sanitized;
}

/**
 * Validates limit as an integer >= 1 and caps at MAX_RESULT_LIMIT (100).
 * Rejects negative, zero, non-numeric, float, and malformed values.
 */
export function validateLimit(limit, defaultLimit = MAX_RESULT_LIMIT) {
  if (limit === null || limit === undefined) {
    return defaultLimit;
  }
  if (typeof limit !== 'number' || !Number.isInteger(limit) || limit < 1) {
    throw validationError(
      'Query limit must be a positive integer between 1 and 100.',
      'INVALID_LIMIT'
    );
  }
  return Math.min(limit, MAX_RESULT_LIMIT);
}

function validateSort(sort, dbFields, computedFields = new Set()) {
  if (sort === null || sort === undefined) return null;
  if (typeof sort !== 'object' || Array.isArray(sort)) {
    throw validationError('Sort must be a JSON object.', 'INVALID_SORT');
  }
  for (const [field, dir] of Object.entries(sort)) {
    if (!isKnownField(field, dbFields, computedFields)) {
      throw validationError(`Unknown field "${field}" in sort specification.`, 'UNKNOWN_FIELD');
    }
    if (dir !== 1 && dir !== -1) {
      throw validationError(`Sort direction for "${field}" must be 1 or -1.`, 'INVALID_SORT');
    }
  }
  return sort;
}

function validateProjection(projection, dbFields, computedFields = new Set()) {
  if (projection === null || projection === undefined) return null;
  if (typeof projection !== 'object' || Array.isArray(projection)) {
    throw validationError('Projection must be a JSON object.', 'INVALID_PROJECTION');
  }
  for (const [field, val] of Object.entries(projection)) {
    if (field.startsWith('$')) {
      throw validationError(`Unsupported operator "${field}" in projection.`, 'UNSUPPORTED_OPERATOR');
    }
    if (val !== 0 && val !== 1 && val !== true && val !== false) {
      // Allow computed projection fields if expression is safe
      validateExpression(val, dbFields, computedFields);
      computedFields.add(field);
    } else if (!isKnownField(field, dbFields, computedFields)) {
      throw validationError(`Unknown field "${field}" in projection.`, 'UNKNOWN_FIELD');
    }
  }
  return projection;
}

/**
 * Validates aggregation expressions (accumulators, field references "$field", safe operators).
 */
function validateExpression(expr, dbFields, computedFields, extraVars = new Set()) {
  if (expr === null || typeof expr === 'number' || typeof expr === 'boolean') return;

  if (typeof expr === 'string') {
    if (expr.startsWith('$$')) {
      const varName = expr.slice(2).split('.')[0];
      if (!extraVars.has(varName) && varName !== 'ROOT' && varName !== 'CURRENT') {
        throw validationError(`Unknown aggregation variable "${expr}".`, 'UNKNOWN_FIELD');
      }
      return;
    }
    if (expr.startsWith('$')) {
      const fieldPath = expr.slice(1);
      if (!isKnownField(fieldPath, dbFields, computedFields)) {
        throw validationError(`Unknown field reference "${expr}" in aggregation.`, 'UNKNOWN_FIELD');
      }
    }
    return;
  }

  if (Array.isArray(expr)) {
    for (const item of expr) {
      validateExpression(item, dbFields, computedFields, extraVars);
    }
    return;
  }

  if (typeof expr === 'object') {
    for (const [k, v] of Object.entries(expr)) {
      if (k.startsWith('$')) {
        if (
          FORBIDDEN_OPERATORS.has(k) ||
          (!ALLOWED_ACCUMULATORS.has(k) && !ALLOWED_EXPR_OPERATORS.has(k))
        ) {
          throw validationError(`Unsupported or forbidden expression operator: "${k}".`, 'UNSUPPORTED_OPERATOR');
        }
      }
      validateExpression(v, dbFields, computedFields, extraVars);
    }
  }
}

/**
 * Validates an aggregation pipeline recursively (including nested $lookup pipelines).
 */
function validatePipeline(
  pipeline,
  collectionName,
  schemaMap,
  extraVars = new Set(),
  enforceDefaultLimit = true
) {
  if (!Array.isArray(pipeline) || pipeline.length === 0) {
    throw validationError('Aggregation pipeline must be a non-empty array.', 'INVALID_PIPELINE');
  }

  const colSchema = schemaMap.get(collectionName);
  const dbFields = new Set(colSchema.fields.map((f) => f.name));
  const fieldTypesMap = new Map(colSchema.fields.map((f) => [f.name, f.types || []]));
  const computedFields = new Set();

  let hasLimitStage = false;
  const sanitizedPipeline = [];

  for (const stage of pipeline) {
    if (!stage || typeof stage !== 'object' || Array.isArray(stage)) {
      throw validationError('Each aggregation stage must be an object.', 'INVALID_PIPELINE');
    }
    const stageKeys = Object.keys(stage);
    if (stageKeys.length !== 1) {
      throw validationError('Each aggregation stage must have exactly one stage operator.', 'INVALID_PIPELINE');
    }

    const stageName = stageKeys[0];
    const stageVal = stage[stageName];

    if (FORBIDDEN_STAGES.has(stageName) || !ALLOWED_AGGREGATION_STAGES.has(stageName)) {
      throw validationError(
        `Dangerous or unsupported aggregation stage: "${stageName}".`,
        'FORBIDDEN_STAGE'
      );
    }

    if (stageName === '$match') {
      sanitizedPipeline.push({
        $match: validateFilter(stageVal, dbFields, fieldTypesMap, computedFields),
      });
    } else if (stageName === '$sort') {
      sanitizedPipeline.push({
        $sort: validateSort(stageVal, dbFields, computedFields),
      });
    } else if (stageName === '$limit') {
      hasLimitStage = true;
      sanitizedPipeline.push({ $limit: validateLimit(stageVal) });
    } else if (stageName === '$skip') {
      if (typeof stageVal !== 'number' || !Number.isInteger(stageVal) || stageVal < 0) {
        throw validationError('$skip must be a non-negative integer.', 'INVALID_SKIP');
      }
      sanitizedPipeline.push({ $skip: stageVal });
    } else if (stageName === '$unwind') {
      const path = typeof stageVal === 'string' ? stageVal : stageVal?.path;
      if (typeof path !== 'string' || !path.startsWith('$')) {
        throw validationError('$unwind requires a field path starting with "$".', 'INVALID_STAGE');
      }
      const fieldName = path.slice(1);
      if (!isKnownField(fieldName, dbFields, computedFields)) {
        throw validationError(`Unknown field "${fieldName}" in $unwind.`, 'UNKNOWN_FIELD');
      }
      sanitizedPipeline.push({ $unwind: stageVal });
    } else if (stageName === '$count') {
      if (typeof stageVal !== 'string' || !stageVal.trim()) {
        throw validationError('$count requires a non-empty output field name.', 'INVALID_STAGE');
      }
      computedFields.add(stageVal.trim());
      sanitizedPipeline.push({ $count: stageVal.trim() });
    } else if (stageName === '$group') {
      if (!stageVal || typeof stageVal !== 'object' || !('_id' in stageVal)) {
        throw validationError('$group stage must specify an "_id" field.', 'INVALID_STAGE');
      }
      validateExpression(stageVal._id, dbFields, computedFields, extraVars);
      const newComputed = new Set(['_id']);
      for (const [outField, accExpr] of Object.entries(stageVal)) {
        if (outField === '_id') continue;
        validateExpression(accExpr, dbFields, computedFields, extraVars);
        newComputed.add(outField);
      }
      for (const f of newComputed) computedFields.add(f);
      sanitizedPipeline.push({ $group: stageVal });
    } else if (stageName === '$addFields') {
      if (!stageVal || typeof stageVal !== 'object' || Array.isArray(stageVal)) {
        throw validationError('$addFields must be an object.', 'INVALID_STAGE');
      }
      for (const [outField, expr] of Object.entries(stageVal)) {
        validateExpression(expr, dbFields, computedFields, extraVars);
        computedFields.add(outField);
      }
      sanitizedPipeline.push({ $addFields: stageVal });
    } else if (stageName === '$project') {
      sanitizedPipeline.push({
        $project: validateProjection(stageVal, dbFields, computedFields),
      });
    } else if (stageName === '$lookup') {
      if (!stageVal || typeof stageVal !== 'object') {
        throw validationError('$lookup must be an object.', 'INVALID_STAGE');
      }
      const { from, localField, foreignField, as, let: letVars, pipeline: nestedPipeline } = stageVal;
      if (!from || typeof from !== 'string' || !schemaMap.has(from)) {
        throw validationError(
          `Invalid or unknown destination collection "${from}" in $lookup.`,
          'INVALID_COLLECTION'
        );
      }
      if (!as || typeof as !== 'string' || !as.trim()) {
        throw validationError('$lookup requires a valid "as" output field name.', 'INVALID_STAGE');
      }

      const destSchema = schemaMap.get(from);
      const destFields = new Set(destSchema.fields.map((f) => f.name));

      if (localField !== undefined && !isKnownField(localField, dbFields, computedFields)) {
        throw validationError(
          `Unknown localField "${localField}" in $lookup.`,
          'UNKNOWN_FIELD'
        );
      }
      if (foreignField !== undefined && !destFields.has(foreignField)) {
        throw validationError(
          `Unknown foreignField "${foreignField}" on collection "${from}" in $lookup.`,
          'UNKNOWN_FIELD'
        );
      }

      const sanitizedLookup = { ...stageVal };
      if (nestedPipeline !== undefined) {
        const nestedVars = new Set(extraVars);
        if (letVars && typeof letVars === 'object') {
          for (const [varKey, varExpr] of Object.entries(letVars)) {
            validateExpression(varExpr, dbFields, computedFields, extraVars);
            nestedVars.add(varKey);
          }
        }
        sanitizedLookup.pipeline = validatePipeline(
          nestedPipeline,
          from,
          schemaMap,
          nestedVars,
          false
        );
      }

      computedFields.add(as.trim());
      sanitizedPipeline.push({ $lookup: sanitizedLookup });
    }
  }

  const lastStage = sanitizedPipeline[sanitizedPipeline.length - 1];
  const endsWithLimit = lastStage && Object.prototype.hasOwnProperty.call(lastStage, '$limit');
  if (enforceDefaultLimit && !endsWithLimit) {
    sanitizedPipeline.push({ $limit: MAX_RESULT_LIMIT });
  }

  return sanitizedPipeline;
}

/**
 * Validates a structured MongoDB query object against schema metadata and strict security rules.
 * @param {object} query - Structured query { collection, operation, filter, projection, sort, limit, pipeline }
 * @param {Array<{ collection: string, fields: Array<{ name: string, types: string[] }> }>} schemaSummary
 */
export function validateQuery(query, schemaSummary) {
  if (!query || typeof query !== 'object' || Array.isArray(query)) {
    throw validationError('Query payload must be an object.', 'INVALID_QUERY');
  }

  const { collection, operation, filter, projection, sort, limit, pipeline } = query;

  if (!operation || typeof operation !== 'string' || !ALLOWED_OPERATIONS.has(operation)) {
    throw validationError(
      `Unsupported or forbidden operation "${operation}". Only find, countDocuments, and aggregate are allowed.`,
      'FORBIDDEN_OPERATION'
    );
  }

  const schemaMap = new Map(schemaSummary.map((s) => [s.collection, s]));
  if (!collection || typeof collection !== 'string' || !schemaMap.has(collection)) {
    throw validationError(
      `Unknown or unauthorized collection "${collection}".`,
      'INVALID_COLLECTION'
    );
  }

  const colSchema = schemaMap.get(collection);
  const dbFields = new Set(colSchema.fields.map((f) => f.name));
  const fieldTypesMap = new Map(colSchema.fields.map((f) => [f.name, f.types || []]));

  if (operation === 'find') {
    return {
      collection,
      operation,
      filter: validateFilter(filter, dbFields, fieldTypesMap),
      projection: validateProjection(projection, dbFields),
      sort: validateSort(sort, dbFields),
      limit: validateLimit(limit, MAX_RESULT_LIMIT),
      pipeline: null,
    };
  }

  if (operation === 'countDocuments') {
    return {
      collection,
      operation,
      filter: validateFilter(filter, dbFields, fieldTypesMap),
      projection: null,
      sort: null,
      limit: null,
      pipeline: null,
    };
  }

  // operation === 'aggregate'
  return {
    collection,
    operation,
    filter: null,
    projection: null,
    sort: null,
    limit: MAX_RESULT_LIMIT,
    pipeline: validatePipeline(pipeline, collection, schemaMap, new Set(), true),
  };
}
