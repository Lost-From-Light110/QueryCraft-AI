import { Router } from 'express';
import { generateQuery } from '../controllers/queryController.js';
import { queryRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.post('/generate', queryRateLimiter, generateQuery);

export default router;
