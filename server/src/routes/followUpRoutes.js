import { Router } from 'express';
import * as followUpController from '../controllers/followUpController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import {
  completeFollowUpSchema,
  createFollowUpSchema,
  followUpIdParamSchema,
  rescheduleFollowUpSchema,
} from '../validators/followUpValidator.js';

const router = Router();

router.use(protect);

router.get('/', followUpController.listFollowUps);
router.post('/', validate(createFollowUpSchema), followUpController.createFollowUp);
router.patch('/:id/reschedule', validate(rescheduleFollowUpSchema), followUpController.rescheduleFollowUp);
router.patch('/:id/complete', validate(completeFollowUpSchema), followUpController.completeFollowUp);
router.delete('/:id', validate(followUpIdParamSchema), followUpController.deleteFollowUp);

export default router;
