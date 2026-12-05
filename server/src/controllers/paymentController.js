import * as paymentService from '../services/paymentService.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listPayments = asyncHandler(async (req, res) => {
  const data = await paymentService.listPayments(req.user._id, req.query);
  return sendSuccess(res, 200, data);
});

export const createPayment = asyncHandler(async (req, res) => {
  const payment = await paymentService.createPayment(req.user._id, req.body);
  return sendSuccess(res, 201, { payment }, 'Payment recorded');
});

export const updatePayment = asyncHandler(async (req, res) => {
  const payment = await paymentService.updatePayment(req.user._id, req.params.id, req.body);
  return sendSuccess(res, 200, { payment }, 'Payment updated');
});

export const deletePayment = asyncHandler(async (req, res) => {
  await paymentService.deletePayment(req.user._id, req.params.id);
  return sendSuccess(res, 200, null, 'Payment deleted');
});
