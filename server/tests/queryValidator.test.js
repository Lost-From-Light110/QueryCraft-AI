import test from 'node:test';
import assert from 'node:assert/strict';
import { validateQuery, validateLimit } from '../services/queryValidator.js';
import { executeValidatedQuery } from '../services/queryExecutor.js';

const SAMPLE_SCHEMA = [
  {
    collection: 'users',
    fields: [
      { name: '_id', types: ['objectId'] },
      { name: 'name', types: ['string'] },
      { name: 'email', types: ['string'] },
      { name: 'age', types: ['number'] },
      { name: 'city', types: ['string'] },
      { name: 'registrationDate', types: ['date'] },
    ],
  },
  {
    collection: 'orders',
    fields: [
      { name: '_id', types: ['objectId'] },
      { name: 'userId', types: ['objectId'] },
      { name: 'productName', types: ['string'] },
      { name: 'amount', types: ['number'] },
      { name: 'orderDate', types: ['date'] },
      { name: 'status', types: ['string'] },
    ],
  },
  {
    collection: 'products',
    fields: [
      { name: '_id', types: ['objectId'] },
      { name: 'name', types: ['string'] },
      { name: 'category', types: ['string'] },
      { name: 'price', types: ['number'] },
      { name: 'stock', types: ['number'] },
    ],
  },
];

test('1. Valid find query passes validation and coerces ISO date', () => {
  const result = validateQuery(
    {
      collection: 'users',
      operation: 'find',
      filter: {
        age: { $gt: 25 },
        registrationDate: { $gte: '2026-11-01T00:00:00.000Z' },
      },
      projection: { name: 1, email: 1, age: 1 },
      sort: { age: -1 },
      limit: 50,
    },
    SAMPLE_SCHEMA
  );

  assert.equal(result.collection, 'users');
  assert.equal(result.operation, 'find');
  assert.equal(result.limit, 50);
  assert.ok(result.filter.registrationDate.$gte instanceof Date);
});

test('2. Valid countDocuments query passes validation', () => {
  const result = validateQuery(
    {
      collection: 'orders',
      operation: 'countDocuments',
      filter: { status: 'delivered', amount: { $gte: 1000 } },
    },
    SAMPLE_SCHEMA
  );

  assert.equal(result.collection, 'orders');
  assert.equal(result.operation, 'countDocuments');
  assert.deepEqual(result.filter, { status: 'delivered', amount: { $gte: 1000 } });
});

test('3. Valid aggregation pipeline with computed fields and $lookup passes', () => {
  const result = validateQuery(
    {
      collection: 'orders',
      operation: 'aggregate',
      pipeline: [
        { $match: { status: 'delivered' } },
        { $group: { _id: '$userId', totalSpent: { $sum: '$amount' } } },
        { $match: { totalSpent: { $gt: 10000 } } },
        {
          $lookup: {
            from: 'users',
            localField: '_id',
            foreignField: '_id',
            as: 'customer',
            pipeline: [{ $project: { name: 1, city: 1 } }, { $limit: 1 }],
          },
        },
        { $sort: { totalSpent: -1 } },
      ],
    },
    SAMPLE_SCHEMA
  );

  assert.equal(result.operation, 'aggregate');
  // Automatically appends $limit: 100 since top-level pipeline had no $limit
  const lastStage = result.pipeline[result.pipeline.length - 1];
  assert.deepEqual(lastStage, { $limit: 100 });
});

test('4. Rejects invalid collection names', () => {
  assert.throws(
    () =>
      validateQuery(
        { collection: 'nonexistent_collection', operation: 'find', filter: {} },
        SAMPLE_SCHEMA
      ),
    (err) => err.code === 'INVALID_COLLECTION' && err.statusCode === 400
  );
});

test('5. Rejects unknown fields in filter, sort, and $lookup', () => {
  assert.throws(
    () =>
      validateQuery(
        { collection: 'users', operation: 'find', filter: { secretToken: 'abc' } },
        SAMPLE_SCHEMA
      ),
    (err) => err.code === 'UNKNOWN_FIELD'
  );

  assert.throws(
    () =>
      validateQuery(
        { collection: 'users', operation: 'find', filter: {}, sort: { nonExistent: 1 } },
        SAMPLE_SCHEMA
      ),
    (err) => err.code === 'UNKNOWN_FIELD'
  );

  assert.throws(
    () =>
      validateQuery(
        {
          collection: 'orders',
          operation: 'aggregate',
          pipeline: [
            {
              $lookup: {
                from: 'users',
                localField: 'userId',
                foreignField: 'missingField',
                as: 'u',
              },
            },
          ],
        },
        SAMPLE_SCHEMA
      ),
    (err) => err.code === 'UNKNOWN_FIELD'
  );
});

test('6. Rejects unsupported and JavaScript operators ($where, $function, $expr, $badOp)', () => {
  for (const op of ['$where', '$function', '$accumulator', '$expr', '$unknownOp']) {
    assert.throws(
      () =>
        validateQuery(
          { collection: 'users', operation: 'find', filter: { [op]: '1 === 1' } },
          SAMPLE_SCHEMA
        ),
      (err) => err.code === 'UNSUPPORTED_OPERATOR'
    );
  }
});

test('7. Rejects destructive database operations (insert, update, delete, drop)', () => {
  for (const op of ['insertOne', 'insertMany', 'updateOne', 'deleteMany', 'drop']) {
    assert.throws(
      () =>
        validateQuery(
          { collection: 'users', operation: op, filter: {} },
          SAMPLE_SCHEMA
        ),
      (err) => err.code === 'FORBIDDEN_OPERATION'
    );
  }
});

test('8. Rejects dangerous aggregation stages ($out, $merge, $unionWith, and in nested $lookup)', () => {
  for (const stage of ['$out', '$merge', '$unionWith', '$collStats']) {
    assert.throws(
      () =>
        validateQuery(
          {
            collection: 'users',
            operation: 'aggregate',
            pipeline: [{ [stage]: 'hacked' }],
          },
          SAMPLE_SCHEMA
        ),
      (err) => err.code === 'FORBIDDEN_STAGE'
    );
  }

  // Also reject $out inside nested $lookup pipeline
  assert.throws(
    () =>
      validateQuery(
        {
          collection: 'orders',
          operation: 'aggregate',
          pipeline: [
            {
              $lookup: {
                from: 'users',
                localField: 'userId',
                foreignField: '_id',
                as: 'u',
                pipeline: [{ $out: 'stolen_users' }],
              },
            },
          ],
        },
        SAMPLE_SCHEMA
      ),
    (err) => err.code === 'FORBIDDEN_STAGE'
  );

  // Reject invalid $lookup destination collection
  assert.throws(
    () =>
      validateQuery(
        {
          collection: 'orders',
          operation: 'aggregate',
          pipeline: [
            {
              $lookup: {
                from: 'admin_secrets',
                localField: 'userId',
                foreignField: '_id',
                as: 'secrets',
              },
            },
          ],
        },
        SAMPLE_SCHEMA
      ),
    (err) => err.code === 'INVALID_COLLECTION'
  );
});

test('9. Enforces result limit (1..100) and rejects negative/non-numeric/malformed limits', () => {
  // Caps > 100 to 100
  const capped = validateQuery(
    { collection: 'users', operation: 'find', filter: {}, limit: 500 },
    SAMPLE_SCHEMA
  );
  assert.equal(capped.limit, 100);

  // Rejects invalid limits
  for (const badLimit of [-1, 0, 1.5, '50', NaN, Infinity, {}]) {
    assert.throws(
      () => validateLimit(badLimit),
      (err) => err.code === 'INVALID_LIMIT'
    );
  }

  // Caps $limit inside aggregate pipeline AND appends trailing $limit if an expanding stage follows
  const agg = validateQuery(
    {
      collection: 'users',
      operation: 'aggregate',
      pipeline: [{ $match: { age: { $gt: 20 } } }, { $limit: 999 }],
    },
    SAMPLE_SCHEMA
  );
  assert.deepEqual(agg.pipeline[1], { $limit: 100 });
  assert.equal(agg.pipeline.length, 2);

  const expandingAgg = validateQuery(
    {
      collection: 'orders',
      operation: 'aggregate',
      pipeline: [
        { $limit: 50 },
        {
          $lookup: {
            from: 'users',
            localField: 'userId',
            foreignField: '_id',
            as: 'customer',
          },
        },
        { $unwind: '$customer' },
      ],
    },
    SAMPLE_SCHEMA
  );
  assert.deepEqual(expandingAgg.pipeline[expandingAgg.pipeline.length - 1], { $limit: 100 });
});

test('10. Rejects dangerous ReDoS regular expressions', () => {
  assert.throws(
    () =>
      validateQuery(
        {
          collection: 'users',
          operation: 'find',
          filter: { name: { $regex: '(a+)+$', $options: 'i' } },
        },
        SAMPLE_SCHEMA
      ),
    (err) => err.code === 'DANGEROUS_REGEX'
  );

  assert.throws(
    () =>
      validateQuery(
        {
          collection: 'users',
          operation: 'find',
          filter: { name: { $regex: 'abc', $options: 'invalid' } },
        },
        SAMPLE_SCHEMA
      ),
    (err) => err.code === 'INVALID_REGEX'
  );
});

test('11. Pagination cannot bypass maximum result limit of 100', async () => {
  const mockDb = {
    collection: () => ({
      find: () => {
        throw new Error('Should not query DB when skip >= maxAllowed');
      },
      countDocuments: async () => 100,
    }),
  };

  const res = await executeValidatedQuery(
    mockDb,
    { collection: 'users', operation: 'find', filter: {}, limit: 100 },
    { page: 6, pageSize: 20 } // skip = 100 >= 100
  );

  assert.equal(res.returnedCount, 0);
  assert.deepEqual(res.documents, []);
});
