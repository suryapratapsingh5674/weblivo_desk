import { Activity } from '../models/Activity.js';
import { Lead } from '../models/Lead.js';
import { ApiError } from '../utils/ApiError.js';

export async function recordSystemActivity({
  owner,
  lead = null,
  project = null,
  payment = null,
  type,
  description,
  occurredAt = new Date(),
}) {
  return Activity.create({
    owner,
    lead,
    project,
    payment,
    category: 'system',
    type,
    description,
    occurredAt,
  });
}

export async function listLeadActivities(owner, leadId) {
  const lead = await Lead.findOne({ _id: leadId, owner }).select('_id');
  if (!lead) {
    throw new ApiError(404, 'Lead not found');
  }

  return Activity.find({ owner, lead: leadId }).sort({ occurredAt: -1, createdAt: -1 });
}

export async function createLeadActivity(owner, leadId, { type, occurredAt, description }) {
  const lead = await Lead.findOne({ _id: leadId, owner });
  if (!lead) {
    throw new ApiError(404, 'Lead not found');
  }

  const eventDate = occurredAt ? new Date(occurredAt) : new Date();

  const activity = await Activity.create({
    owner,
    lead: lead._id,
    category: 'manual',
    type,
    occurredAt: eventDate,
    description,
  });

  if (!lead.lastInteractionAt || eventDate > lead.lastInteractionAt) {
    lead.lastInteractionAt = eventDate;
    await lead.save();
  }

  return activity;
}

export async function deleteLeadActivity(owner, leadId, activityId) {
  const activity = await Activity.findOneAndDelete({
    _id: activityId,
    owner,
    lead: leadId,
  });

  if (!activity) {
    throw new ApiError(404, 'Activity not found');
  }

  return activity;
}
