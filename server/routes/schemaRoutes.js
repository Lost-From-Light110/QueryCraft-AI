import { Router } from 'express';
import { getCollections, getCollectionSchema } from '../controllers/schemaController.js';

const router = Router();

router.get('/collections', getCollections);
router.get('/schema/:collection', getCollectionSchema);

export default router;
