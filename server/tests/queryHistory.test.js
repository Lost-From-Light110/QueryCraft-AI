import test from 'node:test';
import assert from 'node:assert/strict';
import {
  recordQueryHistory,
  getQueryHistory,
  getQueryHistoryById,
} from '../models/queryHistoryModel.js';

test('Query history is strictly isolated per sessionId', async () => {
  const sessionA = 'session-a-test-id';
  const sessionB = 'session-b-test-id';

  const recordedA = await recordQueryHistory({
    sessionId: sessionA,
    prompt: 'Show secret A users',
    generatedQuery: { collection: 'users', operation: 'find', filter: {} },
    status: 'success',
    executionTimeMs: 12.5,
    returnedCount: 5,
    databaseName: 'db_a',
  });

  const recordedB = await recordQueryHistory({
    sessionId: sessionB,
    prompt: 'Show secret B orders',
    generatedQuery: { collection: 'orders', operation: 'countDocuments', filter: {} },
    status: 'success',
    executionTimeMs: 4.2,
    returnedCount: 1,
    databaseName: 'db_b',
  });

  const historyA = await getQueryHistory(sessionA);
  const historyB = await getQueryHistory(sessionB);

  assert.equal(historyA.items.length, 1);
  assert.equal(historyA.items[0].prompt, 'Show secret A users');
  assert.equal(historyA.items[0].sessionId, undefined);

  assert.equal(historyB.items.length, 1);
  assert.equal(historyB.items[0].prompt, 'Show secret B orders');

  // Cross-session lookup by ID must return null
  const crossFetch = await getQueryHistoryById(sessionB, recordedA._id);
  assert.equal(crossFetch, null);

  const ownFetch = await getQueryHistoryById(sessionA, recordedA._id);
  assert.equal(ownFetch.prompt, 'Show secret A users');
  assert.equal(recordedB.prompt, 'Show secret B orders');
});
