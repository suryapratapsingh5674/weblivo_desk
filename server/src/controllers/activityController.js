import * as activityService from '../services/activityService.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listLeadActivities = asyncHandler(async (req, res) => {
  const activities = await activityService.listLeadActivities(req.user._id, req.params.id);
  return sendSuccess(res, 200, { activities });
});

export const createLeadActivity = asyncHandler(async (req, res) => {
  const activity = await activityService.createLeadActivity(req.user._id, req.params.id, req.body);
  return sendSuccess(res, 201, { activity }, 'Activity logged');
});

export const deleteLeadActivity = asyncHandler(async (req, res) => {
  await activityService.deleteLeadActivity(req.user._id, req.params.id, req.params.activityId);
  return sendSuccess(res, 200, null, 'Activity removed');
});
