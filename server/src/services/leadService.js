import { Activity } from '../models/Activity.js';
import { FollowUp } from '../models/FollowUp.js';
import { Lead } from '../models/Lead.js';
import { Project } from '../models/Project.js';
import { ApiError } from '../utils/ApiError.js';
import { LEAD_STATUSES } from '../utils/constants.js';
import { recordSystemActivity } from './activityService.js';
import { syncLeadDateToFollowUp } from './followUpService.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getStatusActivityType(status) {
  switch (status) {
    case 'Contacted':
      return 'Lead Contacted';
    case 'Meeting Scheduled':
      return 'Meeting Scheduled';
    case 'Proposal Sent':
      return 'Proposal Sent';
    default:
      return 'Lead Status Updated';
  }
}

export async function listLeads(owner, query) {
  const {
    search,
    status,
    category,
    source,
    priority,
    sortBy = 'createdAt',
    sortOrder = 'desc',
    page = 1,
    limit = 15,
  } = query;

  const filter = { owner };

  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { businessName: safeRegex },
      { businessCategory: safeRegex },
      { contactPerson: safeRegex },
      { email: safeRegex },
      { phoneNumber: safeRegex },
      { location: safeRegex },
    ];
  }

  if (status) filter.leadStatus = status;
  if (category) filter.businessCategory = category;
  if (source) filter.leadSource = source;
  if (priority) filter.priority = priority;

  const sortDirection = sortOrder === 'asc' ? 1 : -1;
  const skip = (page - 1) * limit;

  let items;
  if (sortBy === 'priority') {
    const aggItems = await Lead.aggregate([
      { $match: filter },
      {
        $addFields: {
          priorityRank: {
            $switch: {
              branches: [
                { case: { $eq: ['$priority', 'High'] }, then: 3 },
                { case: { $eq: ['$priority', 'Medium'] }, then: 2 },
                { case: { $eq: ['$priority', 'Low'] }, then: 1 },
              ],
              default: 0,
            },
          },
        },
      },
      { $sort: { priorityRank: sortDirection, createdAt: -1, _id: sortDirection } },
      { $skip: skip },
      { $limit: limit },
      { $project: { priorityRank: 0, __v: 0 } },
    ]);
    items = await Lead.populate(aggItems, {
      path: 'convertedProject',
      select: 'projectName projectStatus',
    });
  } else {
    const sortObj = { [sortBy]: sortDirection, _id: sortDirection };
    items = await Lead.find(filter)
      .populate('convertedProject', 'projectName projectStatus')
      .sort(sortObj)
      .skip(skip)
      .limit(limit);
  }

  const [total, categories] = await Promise.all([
    Lead.countDocuments(filter),
    Lead.distinct('businessCategory', { owner }),
  ]);

  return {
    items,
    categories: categories.filter(Boolean).sort((a, b) => a.localeCompare(b)),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getPipelineBoard(owner) {
  const leads = await Lead.find({ owner })
    .populate('convertedProject', 'projectName projectStatus')
    .sort({ updatedAt: -1, createdAt: -1 });

  const columns = {};
  const stageTotals = {};

  for (const status of LEAD_STATUSES) {
    columns[status] = [];
    stageTotals[status] = { count: 0, value: 0 };
  }

  let totalPipelineValue = 0;

  for (const lead of leads) {
    const status = columns[lead.leadStatus] ? lead.leadStatus : 'New';
    columns[status].push(lead);
    const val = Number(lead.estimatedProjectValue) || 0;
    stageTotals[status].count += 1;
    stageTotals[status].value += val;
    if (status !== 'Lost') {
      totalPipelineValue += val;
    }
  }

  return {
    stages: LEAD_STATUSES,
    columns,
    stageTotals,
    totalPipelineValue,
    totalCount: leads.length,
  };
}

export async function createLead(owner, data) {
  const lead = await Lead.create({
    ...data,
    owner,
  });

  await recordSystemActivity({
    owner,
    lead: lead._id,
    type: 'New Lead Created',
    description: `Lead added for ${lead.businessName} (${lead.businessCategory}) via ${lead.leadSource}`,
    occurredAt: lead.createdAt,
  });

  if (lead.nextFollowUpDate) {
    await syncLeadDateToFollowUp(owner, lead._id, lead.nextFollowUpDate);
  }

  return lead;
}

export async function getLeadById(owner, id) {
  const lead = await Lead.findOne({ _id: id, owner }).populate(
    'convertedProject',
    'projectName projectStatus agreedPrice advanceReceived remainingAmount deadline'
  );

  if (!lead) {
    throw new ApiError(404, 'Lead not found');
  }

  const [activities, followUps] = await Promise.all([
    Activity.find({ owner, lead: lead._id }).sort({ occurredAt: -1, createdAt: -1 }),
    FollowUp.find({ owner, lead: lead._id }).sort({ status: -1, dueDate: 1 }),
  ]);

  return {
    lead,
    activities,
    followUps,
  };
}

export async function updateLead(owner, id, data) {
  const existing = await Lead.findOne({ _id: id, owner });
  if (!existing) {
    throw new ApiError(404, 'Lead not found');
  }

  const previousStatus = existing.leadStatus;
  const hasFollowUpDateInPayload = Object.prototype.hasOwnProperty.call(data, 'nextFollowUpDate');

  Object.assign(existing, data);
  await existing.save();

  if (data.leadStatus && data.leadStatus !== previousStatus) {
    const actType = getStatusActivityType(data.leadStatus);
    await recordSystemActivity({
      owner,
      lead: existing._id,
      type: actType,
      description: `${existing.businessName} moved from ${previousStatus} to ${data.leadStatus}`,
    });
    if (['Contacted', 'Meeting Scheduled', 'Proposal Sent'].includes(data.leadStatus)) {
      existing.lastInteractionAt = new Date();
      await existing.save();
    }
  }

  if (hasFollowUpDateInPayload) {
    await syncLeadDateToFollowUp(owner, existing._id, existing.nextFollowUpDate);
  }

  return Lead.findById(existing._id).populate(
    'convertedProject',
    'projectName projectStatus agreedPrice advanceReceived remainingAmount deadline'
  );
}

export async function updateLeadStatus(owner, id, leadStatus) {
  const lead = await Lead.findOne({ _id: id, owner });
  if (!lead) {
    throw new ApiError(404, 'Lead not found');
  }

  if (lead.leadStatus !== leadStatus) {
    const previousStatus = lead.leadStatus;
    lead.leadStatus = leadStatus;
    if (['Contacted', 'Meeting Scheduled', 'Proposal Sent'].includes(leadStatus)) {
      lead.lastInteractionAt = new Date();
    }
    await lead.save();

    await recordSystemActivity({
      owner,
      lead: lead._id,
      type: getStatusActivityType(leadStatus),
      description: `${lead.businessName} moved from ${previousStatus} to ${leadStatus}`,
    });
  }

  return lead;
}

export async function deleteLead(owner, id) {
  const lead = await Lead.findOneAndDelete({ _id: id, owner });
  if (!lead) {
    throw new ApiError(404, 'Lead not found');
  }

  await Promise.all([
    Activity.deleteMany({ owner, lead: lead._id }),
    FollowUp.deleteMany({ owner, lead: lead._id }),
    Project.updateMany({ owner, relatedLead: lead._id }, { $set: { relatedLead: null } }),
  ]);

  return lead;
}

export async function bulkDeleteLeads(owner, ids) {
  const ownedLeads = await Lead.find({ _id: { $in: ids }, owner }).select('_id');
  const ownedIds = ownedLeads.map((l) => l._id);

  if (ownedIds.length === 0) {
    throw new ApiError(404, 'No matching leads found to delete');
  }

  const result = await Lead.deleteMany({ _id: { $in: ownedIds }, owner });

  await Promise.all([
    Activity.deleteMany({ owner, lead: { $in: ownedIds } }),
    FollowUp.deleteMany({ owner, lead: { $in: ownedIds } }),
    Project.updateMany({ owner, relatedLead: { $in: ownedIds } }, { $set: { relatedLead: null } }),
  ]);

  return { deletedCount: result.deletedCount };
}
