import { Router } from 'express';
import {
  generateQuery,
  validateQueryEndpoint,
  executeQueryEndpoint,
  listQueryHistory,
  getQueryHistoryItem,
} from '../controllers/queryController.js';
import { queryRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.post('/generate', queryRateLimiter, generateQuery);
router.post('/validate', queryRateLimiter, validateQueryEndpoint);
router.post('/execute', queryRateLimiter, executeQueryEndpoint);
router.get('/history', listQueryHistory);
router.get('/history/:id', getQueryHistoryItem);

export default router;
