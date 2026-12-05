import * as leadService from '../services/leadService.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listLeads = asyncHandler(async (req, res) => {
  const result = await leadService.listLeads(req.user._id, req.query);
  return sendSuccess(res, 200, { items: result.items, categories: result.categories }, 'Leads fetched', result.pagination);
});

export const getPipeline = asyncHandler(async (req, res) => {
  const board = await leadService.getPipelineBoard(req.user._id);
  return sendSuccess(res, 200, board);
});

export const createLead = asyncHandler(async (req, res) => {
  const lead = await leadService.createLead(req.user._id, req.body);
  return sendSuccess(res, 201, { lead }, 'Lead created');
});

export const getLeadById = asyncHandler(async (req, res) => {
  const data = await leadService.getLeadById(req.user._id, req.params.id);
  return sendSuccess(res, 200, data);
});

export const updateLead = asyncHandler(async (req, res) => {
  const lead = await leadService.updateLead(req.user._id, req.params.id, req.body);
  return sendSuccess(res, 200, { lead }, 'Lead updated');
});

export const updateLeadStatus = asyncHandler(async (req, res) => {
  const lead = await leadService.updateLeadStatus(req.user._id, req.params.id, req.body.leadStatus);
  return sendSuccess(res, 200, { lead }, 'Lead status updated');
});

export const deleteLead = asyncHandler(async (req, res) => {
  await leadService.deleteLead(req.user._id, req.params.id);
  return sendSuccess(res, 200, null, 'Lead deleted');
});

export const bulkDeleteLeads = asyncHandler(async (req, res) => {
  const result = await leadService.bulkDeleteLeads(req.user._id, req.body.ids);
  return sendSuccess(res, 200, result, `${result.deletedCount} lead(s) deleted`);
});
