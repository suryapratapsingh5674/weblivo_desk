import * as followUpService from '../services/followUpService.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listFollowUps = asyncHandler(async (req, res) => {
  const data = await followUpService.listFollowUps(req.user._id, req.query.localDate);
  return sendSuccess(res, 200, data);
});

export const createFollowUp = asyncHandler(async (req, res) => {
  const followUp = await followUpService.createFollowUp(req.user._id, req.body);
  return sendSuccess(res, 201, { followUp }, 'Follow-up scheduled');
});

export const rescheduleFollowUp = asyncHandler(async (req, res) => {
  const followUp = await followUpService.rescheduleFollowUp(req.user._id, req.params.id, req.body);
  return sendSuccess(res, 200, { followUp }, 'Follow-up rescheduled');
});

export const completeFollowUp = asyncHandler(async (req, res) => {
  const followUp = await followUpService.completeFollowUp(req.user._id, req.params.id, req.body);
  return sendSuccess(res, 200, { followUp }, 'Follow-up marked as completed');
});

export const deleteFollowUp = asyncHandler(async (req, res) => {
  await followUpService.deleteFollowUp(req.user._id, req.params.id);
  return sendSuccess(res, 200, null, 'Follow-up deleted');
});
