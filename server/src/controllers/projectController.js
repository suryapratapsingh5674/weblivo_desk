import * as projectService from '../services/projectService.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listProjects = asyncHandler(async (req, res) => {
  const items = await projectService.listProjects(req.user._id, req.query);
  return sendSuccess(res, 200, { items });
});

export const createProject = asyncHandler(async (req, res) => {
  const project = await projectService.createProject(req.user._id, req.body);
  return sendSuccess(res, 201, { project }, 'Project created');
});

export const convertLeadToProject = asyncHandler(async (req, res) => {
  const project = await projectService.convertLeadToProject(
    req.user._id,
    req.params.leadId,
    req.body
  );
  return sendSuccess(res, 201, { project }, 'Lead converted to project');
});

export const getProjectById = asyncHandler(async (req, res) => {
  const data = await projectService.getProjectById(req.user._id, req.params.id);
  return sendSuccess(res, 200, data);
});

export const updateProject = asyncHandler(async (req, res) => {
  const project = await projectService.updateProject(req.user._id, req.params.id, req.body);
  return sendSuccess(res, 200, { project }, 'Project updated');
});

export const deleteProject = asyncHandler(async (req, res) => {
  await projectService.deleteProject(req.user._id, req.params.id);
  return sendSuccess(res, 200, null, 'Project deleted');
});
