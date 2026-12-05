import { Router } from 'express';
import * as activityController from '../controllers/activityController.js';
import * as leadController from '../controllers/leadController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import {
  createActivitySchema,
  deleteActivitySchema,
} from '../validators/activityValidator.js';
import {
  bulkDeleteLeadsSchema,
  createLeadSchema,
  leadIdParamSchema,
  listLeadsSchema,
  updateLeadSchema,
  updateLeadStatusSchema,
} from '../validators/leadValidator.js';

const router = Router();

router.use(protect);

router.get('/', validate(listLeadsSchema), leadController.listLeads);
router.get('/pipeline', leadController.getPipeline);
router.post('/', validate(createLeadSchema), leadController.createLead);
router.post('/bulk-delete', validate(bulkDeleteLeadsSchema), leadController.bulkDeleteLeads);

router.get('/:id', validate(leadIdParamSchema), leadController.getLeadById);
router.patch('/:id', validate(updateLeadSchema), leadController.updateLead);
router.patch('/:id/status', validate(updateLeadStatusSchema), leadController.updateLeadStatus);
router.delete('/:id', validate(leadIdParamSchema), leadController.deleteLead);

router.get('/:id/activities', validate(leadIdParamSchema), activityController.listLeadActivities);
router.post('/:id/activities', validate(createActivitySchema), activityController.createLeadActivity);
router.delete(
  '/:id/activities/:activityId',
  validate(deleteActivitySchema),
  activityController.deleteLeadActivity
);

export default router;
