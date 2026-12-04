import { Router } from 'express';
import {
  getDatabaseStatus,
  connectDatabase,
  disconnectDatabase,
} from '../controllers/connectionController.js';

const router = Router();

router.get('/status', getDatabaseStatus);
router.post('/connect', connectDatabase);
router.post('/disconnect', disconnectDatabase);

export default router;
