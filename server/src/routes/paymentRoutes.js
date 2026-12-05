import { Router } from 'express';
import * as paymentController from '../controllers/paymentController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import {
  createPaymentSchema,
  listPaymentsSchema,
  paymentIdParamSchema,
  updatePaymentSchema,
} from '../validators/paymentValidator.js';

const router = Router();

router.use(protect);

router.get('/', validate(listPaymentsSchema), paymentController.listPayments);
router.post('/', validate(createPaymentSchema), paymentController.createPayment);
router.patch('/:id', validate(updatePaymentSchema), paymentController.updatePayment);
router.delete('/:id', validate(paymentIdParamSchema), paymentController.deletePayment);

export default router;
