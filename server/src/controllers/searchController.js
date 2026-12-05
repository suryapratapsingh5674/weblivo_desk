import * as searchService from '../services/searchService.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const search = asyncHandler(async (req, res) => {
  const results = await searchService.globalSearch(req.user._id, req.query.q);
  return sendSuccess(res, 200, results);
});
