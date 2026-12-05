import { Lead } from '../models/Lead.js';
import { Payment } from '../models/Payment.js';
import { Project } from '../models/Project.js';
import { ApiError } from '../utils/ApiError.js';
import { recordSystemActivity } from './activityService.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function recalculateProjectPayments(owner, projectId) {
  const project = await Project.findOne({ _id: projectId, owner });
  if (!project) return null;

  const agg = await Payment.aggregate([
    { $match: { owner: project.owner, relatedProject: project._id } },
    { $group: { _id: '$relatedProject', totalPaid: { $sum: '$paymentAmount' } } },
  ]);

  const totalPaid = agg[0]?.totalPaid || 0;
  project.advanceReceived = totalPaid;
  project.remainingAmount = Math.max(0, Number(project.agreedPrice || 0) - totalPaid);
  await project.save();

  // Keep snapshot of totalProjectAmount aligned on project payments
  await Payment.updateMany(
    { owner, relatedProject: project._id },
    { $set: { totalProjectAmount: project.agreedPrice } }
  );

  return project;
}

export async function listProjects(owner, query) {
  const {
    search,
    status,
    projectType,
    paymentStatus,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = query;

  const filter = { owner };

  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { projectName: safeRegex },
      { clientName: safeRegex },
      { hostingProvider: safeRegex },
    ];
  }

  if (status) filter.projectStatus = status;
  if (projectType) filter.projectType = projectType;

  const sortDirection = sortOrder === 'asc' ? 1 : -1;
  const projects = await Project.find(filter)
    .populate('relatedLead', 'businessName contactPerson leadStatus')
    .sort({ [sortBy]: sortDirection, _id: sortDirection });

  const items = paymentStatus
    ? projects.filter((p) => p.paymentStatus === paymentStatus)
    : projects;

  return items;
}

async function createProjectInternal(owner, payload, linkedLead = null) {
  const agreedPrice = Number(payload.agreedPrice || 0);
  const initialAdvance = Number(payload.advanceReceived || 0);

  if (linkedLead) {
    const existingForLead = await Project.findOne({ owner, relatedLead: linkedLead._id });
    if (existingForLead) {
      throw new ApiError(409, 'A project already exists for this lead');
    }
  }

  const project = await Project.create({
    owner,
    projectName: payload.projectName,
    clientName: payload.clientName,
    relatedLead: linkedLead ? linkedLead._id : null,
    projectDescription: payload.projectDescription || '',
    projectType: payload.projectType || 'Business Website',
    agreedPrice,
    advanceReceived: 0,
    remainingAmount: agreedPrice,
    startDate: payload.startDate || null,
    deadline: payload.deadline || null,
    projectStatus: payload.projectStatus || 'Not Started',
    liveWebsiteUrl: payload.liveWebsiteUrl || '',
    githubRepoUrl: payload.githubRepoUrl || '',
    hostingProvider: payload.hostingProvider || '',
    internalNotes: payload.internalNotes || '',
  });

  if (linkedLead) {
    linkedLead.convertedProject = project._id;
    await linkedLead.save();
  }

  await recordSystemActivity({
    owner,
    lead: linkedLead ? linkedLead._id : null,
    project: project._id,
    type: 'Project Created',
    description: `Project "${project.projectName}" created for ${project.clientName}`,
  });

  if (initialAdvance > 0) {
    const payment = await Payment.create({
      owner,
      clientName: project.clientName,
      relatedProject: project._id,
      totalProjectAmount: agreedPrice,
      paymentAmount: initialAdvance,
      paymentDate: payload.startDate || new Date(),
      paymentMethod: payload.initialPaymentMethod || 'UPI',
      notes: 'Initial advance received on project creation',
    });

    await recalculateProjectPayments(owner, project._id);

    await recordSystemActivity({
      owner,
      lead: linkedLead ? linkedLead._id : null,
      project: project._id,
      payment: payment._id,
      type: 'Payment Received',
      description: `Advance payment of ${initialAdvance} recorded for ${project.projectName}`,
    });
  }

  return Project.findById(project._id).populate(
    'relatedLead',
    'businessName contactPerson phoneNumber email leadStatus'
  );
}

export async function createProject(owner, payload) {
  let linkedLead = null;
  if (payload.relatedLead) {
    linkedLead = await Lead.findOne({ _id: payload.relatedLead, owner });
    if (!linkedLead) {
      throw new ApiError(404, 'Related lead not found');
    }
  }
  return createProjectInternal(owner, payload, linkedLead);
}

export async function convertLeadToProject(owner, leadId, payload) {
  const lead = await Lead.findOne({ _id: leadId, owner });
  if (!lead) {
    throw new ApiError(404, 'Lead not found');
  }

  if (lead.leadStatus !== 'Won') {
    throw new ApiError(400, 'Only leads marked as Won can be converted to a project');
  }

  if (lead.convertedProject) {
    const existing = await Project.findOne({ _id: lead.convertedProject, owner });
    if (existing) {
      throw new ApiError(409, 'This lead has already been converted to a project');
    }
  }

  return createProjectInternal(owner, payload, lead);
}

export async function getProjectById(owner, id) {
  const project = await Project.findOne({ _id: id, owner }).populate(
    'relatedLead',
    'businessName contactPerson phoneNumber email location websiteUrl instagramUrl leadStatus'
  );

  if (!project) {
    throw new ApiError(404, 'Project not found');
  }

  const payments = await Payment.find({ owner, relatedProject: project._id }).sort({
    paymentDate: -1,
    createdAt: -1,
  });

  return {
    project,
    payments,
  };
}

export async function updateProject(owner, id, payload) {
  const project = await Project.findOne({ _id: id, owner });
  if (!project) {
    throw new ApiError(404, 'Project not found');
  }

  const safeFields = [
    'projectName',
    'clientName',
    'projectDescription',
    'projectType',
    'agreedPrice',
    'startDate',
    'deadline',
    'projectStatus',
    'liveWebsiteUrl',
    'githubRepoUrl',
    'hostingProvider',
    'internalNotes',
  ];

  for (const field of safeFields) {
    if (Object.prototype.hasOwnProperty.call(payload, field)) {
      project[field] = payload[field];
    }
  }

  await project.save();
  await recalculateProjectPayments(owner, project._id);

  return Project.findById(project._id).populate(
    'relatedLead',
    'businessName contactPerson phoneNumber email leadStatus'
  );
}

export async function deleteProject(owner, id) {
  const project = await Project.findOneAndDelete({ _id: id, owner });
  if (!project) {
    throw new ApiError(404, 'Project not found');
  }

  await Promise.all([
    Payment.deleteMany({ owner, relatedProject: project._id }),
    Lead.updateMany({ owner, convertedProject: project._id }, { $set: { convertedProject: null } }),
  ]);

  return project;
}
