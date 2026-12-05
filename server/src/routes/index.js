import { Router } from 'express';
import { getHealth } from '../controllers/healthController.js';
import authRoutes from './authRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';
import followUpRoutes from './followUpRoutes.js';
import leadRoutes from './leadRoutes.js';
import paymentRoutes from './paymentRoutes.js';
import projectRoutes from './projectRoutes.js';
import searchRoutes from './searchRoutes.js';

const router = Router();

router.get('/health', getHealth);

router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/leads', leadRoutes);
router.use('/follow-ups', followUpRoutes);
router.use('/projects', projectRoutes);
router.use('/payments', paymentRoutes);
router.use('/search', searchRoutes);

export default router;
