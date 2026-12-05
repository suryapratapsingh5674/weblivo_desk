import { Router } from 'express';
import * as searchController from '../controllers/searchController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect);
router.get('/', searchController.search);

export default router;
