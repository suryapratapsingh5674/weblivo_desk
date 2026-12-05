import { Activity } from '../models/Activity.js';
import { FollowUp } from '../models/FollowUp.js';
import { Lead } from '../models/Lead.js';
import { ApiError } from '../utils/ApiError.js';
import { recordSystemActivity } from './activityService.js';

export function getDayBounds(localDateStr) {
  // Use YYYY-MM-DD when provided by client so Today/Overdue aligns with user's local calendar day
  let targetStr = localDateStr;
  if (!targetStr || !/^\d{4}-\d{2}-\d{2}$/.test(targetStr)) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    targetStr = `${y}-${m}-${d}`;
  }
  const startOfToday = new Date(`${targetStr}T00:00:00.000Z`);
  const endOfToday = new Date(`${targetStr}T23:59:59.999Z`);
  return { startOfToday, endOfToday, todayStr: targetStr };
}

export function normalizeDateKey(dateValue) {
  if (!dateValue) return null;
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

export async function syncLeadNextFollowUp(owner, leadId) {
  const earliest = await FollowUp.findOne({
    owner,
    lead: leadId,
    status: 'Pending',
  }).sort({ dueDate: 1 });

  await Lead.updateOne(
    { _id: leadId, owner },
    { nextFollowUpDate: earliest ? earliest.dueDate : null }
  );

  return earliest ? earliest.dueDate : null;
}

export async function syncLeadDateToFollowUp(owner, leadId, nextFollowUpDate) {
  const pending = await FollowUp.find({
    owner,
    lead: leadId,
    status: 'Pending',
  }).sort({ dueDate: 1 });

  if (!nextFollowUpDate) {
    if (pending.length > 0) {
      await FollowUp.deleteMany({ owner, lead: leadId, status: 'Pending' });
    }
    return;
  }

  const targetDate = new Date(nextFollowUpDate);
  if (pending.length === 0) {
    await FollowUp.create({
      owner,
      lead: leadId,
      dueDate: targetDate,
      note: 'Scheduled follow-up',
      status: 'Pending',
    });
  } else {
    const first = pending[0];
    if (normalizeDateKey(first.dueDate) !== normalizeDateKey(targetDate)) {
      first.dueDate = targetDate;
      await first.save();
    }
  }
}

async function attachLastInteractions(owner, followUps) {
  const leadIds = [...new Set(followUps.map((f) => String(f.lead?._id || f.lead)).filter(Boolean))];
  if (leadIds.length === 0) return followUps;

  const latestActivities = await Activity.aggregate([
    {
      $match: {
        owner,
        lead: { $in: followUps.map((f) => f.lead?._id).filter(Boolean) },
      },
    },
    { $sort: { occurredAt: -1, createdAt: -1 } },
    {
      $group: {
        _id: '$lead',
        type: { $first: '$type' },
        description: { $first: '$description' },
        occurredAt: { $first: '$occurredAt' },
      },
    },
  ]);

  const map = new Map(latestActivities.map((a) => [String(a._id), a]));

  return followUps.map((item) => {
    const obj = item.toJSON ? item.toJSON() : { ...item };
    const leadId = String(obj.lead?._id || obj.lead);
    obj.lastInteraction = map.get(leadId) || null;
    return obj;
  });
}

export async function listFollowUps(owner, localDateStr) {
  const { todayStr } = getDayBounds(localDateStr);

  const all = await FollowUp.find({ owner })
    .populate(
      'lead',
      'businessName contactPerson phoneNumber email leadStatus priority businessCategory lastInteractionAt estimatedProjectValue'
    )
    .sort({ dueDate: 1, createdAt: -1 });

  const valid = all.filter((f) => Boolean(f.lead));
  const enriched = await attachLastInteractions(owner, valid);

  const overdue = [];
  const today = [];
  const upcoming = [];
  const completed = [];

  for (const item of enriched) {
    if (item.status === 'Completed') {
      completed.push(item);
      continue;
    }

    const dueKey = normalizeDateKey(item.dueDate);
    if (!dueKey) continue;

    if (dueKey < todayStr) {
      overdue.push(item);
    } else if (dueKey === todayStr) {
      today.push(item);
    } else {
      upcoming.push(item);
    }
  }

  completed.sort((a, b) => new Date(b.completedAt || b.updatedAt) - new Date(a.completedAt || a.updatedAt));

  return {
    todayStr,
    counts: {
      overdue: overdue.length,
      today: today.length,
      upcoming: upcoming.length,
      completed: completed.length,
      dueNow: overdue.length + today.length,
    },
    overdue,
    today,
    upcoming,
    completed,
  };
}

export async function createFollowUp(owner, { leadId, dueDate, note }) {
  const lead = await Lead.findOne({ _id: leadId, owner });
  if (!lead) {
    throw new ApiError(404, 'Lead not found');
  }

  const followUp = await FollowUp.create({
    owner,
    lead: lead._id,
    dueDate: new Date(dueDate),
    note: note || '',
    status: 'Pending',
  });

  await syncLeadNextFollowUp(owner, lead._id);

  return FollowUp.findById(followUp._id).populate(
    'lead',
    'businessName contactPerson phoneNumber email leadStatus priority businessCategory lastInteractionAt estimatedProjectValue'
  );
}

export async function rescheduleFollowUp(owner, id, { dueDate, note }) {
  const followUp = await FollowUp.findOne({ _id: id, owner });
  if (!followUp) {
    throw new ApiError(404, 'Follow-up not found');
  }

  followUp.dueDate = new Date(dueDate);
  if (note !== undefined) {
    followUp.note = note;
  }
  if (followUp.status === 'Completed') {
    followUp.status = 'Pending';
    followUp.completedAt = null;
  }
  await followUp.save();

  await syncLeadNextFollowUp(owner, followUp.lead);

  return FollowUp.findById(followUp._id).populate(
    'lead',
    'businessName contactPerson phoneNumber email leadStatus priority businessCategory lastInteractionAt estimatedProjectValue'
  );
}

export async function completeFollowUp(
  owner,
  id,
  { completionNote, nextFollowUpDate, nextFollowUpNote }
) {
  const followUp = await FollowUp.findOne({ _id: id, owner }).populate('lead', 'businessName');
  if (!followUp) {
    throw new ApiError(404, 'Follow-up not found');
  }

  if (followUp.status === 'Completed') {
    throw new ApiError(400, 'Follow-up is already completed');
  }

  const now = new Date();
  followUp.status = 'Completed';
  followUp.completedAt = now;
  followUp.completionNote = completionNote || '';
  await followUp.save();

  const leadName = followUp.lead?.businessName || 'Lead';
  const descParts = [`Follow-up completed for ${leadName}`];
  if (completionNote) descParts.push(`Note: ${completionNote}`);
  else if (followUp.note) descParts.push(`Topic: ${followUp.note}`);

  await recordSystemActivity({
    owner,
    lead: followUp.lead?._id || followUp.lead,
    type: 'Follow-up Completed',
    description: descParts.join(' — '),
    occurredAt: now,
  });

  await Lead.updateOne(
    { _id: followUp.lead?._id || followUp.lead, owner },
    { lastInteractionAt: now }
  );

  if (nextFollowUpDate) {
    await FollowUp.create({
      owner,
      lead: followUp.lead?._id || followUp.lead,
      dueDate: new Date(nextFollowUpDate),
      note: nextFollowUpNote || 'Next follow-up',
      status: 'Pending',
    });
  }

  await syncLeadNextFollowUp(owner, followUp.lead?._id || followUp.lead);

  return followUp;
}

export async function deleteFollowUp(owner, id) {
  const followUp = await FollowUp.findOneAndDelete({ _id: id, owner });
  if (!followUp) {
    throw new ApiError(404, 'Follow-up not found');
  }
  await syncLeadNextFollowUp(owner, followUp.lead);
  return followUp;
}
