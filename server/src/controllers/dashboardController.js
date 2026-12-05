import * as dashboardService from '../services/dashboardService.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getOverview = asyncHandler(async (req, res) => {
  const data = await dashboardService.getDashboardOverview(req.user._id, req.query.localDate);
  return sendSuccess(res, 200, data);
});
