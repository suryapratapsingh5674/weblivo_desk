import { Activity } from '../models/Activity.js';
import { FollowUp } from '../models/FollowUp.js';
import { Lead } from '../models/Lead.js';
import { Payment } from '../models/Payment.js';
import { Project } from '../models/Project.js';
import { ACTIVE_PROJECT_STATUSES } from '../utils/constants.js';
import { getDayBounds, normalizeDateKey } from './followUpService.js';

export async function getDashboardOverview(owner, localDateStr) {
  const { todayStr } = getDayBounds(localDateStr);

  const [
    totalLeads,
    interestedLeads,
    activePipelineLeads,
    activeProjectsCount,
    paymentStats,
    projectStats,
    recentLeads,
    activeProjects,
    recentActivity,
    pendingFollowUps,
  ] = await Promise.all([
    Lead.countDocuments({ owner }),
    Lead.countDocuments({ owner, leadStatus: 'Interested' }),
    Lead.countDocuments({
      owner,
      leadStatus: { $in: ['Interested', 'Meeting Scheduled', 'Proposal Sent'] },
    }),
    Project.countDocuments({ owner, projectStatus: { $in: ACTIVE_PROJECT_STATUSES } }),
    Payment.aggregate([
      { $match: { owner } },
      { $group: { _id: null, totalRevenue: { $sum: '$paymentAmount' } } },
    ]),
    Project.aggregate([
      { $match: { owner } },
      {
        $group: {
          _id: null,
          pendingPayments: { $sum: '$remainingAmount' },
          totalContractedValue: { $sum: '$agreedPrice' },
        },
      },
    ]),
    Lead.find({ owner })
      .sort({ createdAt: -1 })
      .limit(6)
      .select('businessName businessCategory leadStatus priority estimatedProjectValue nextFollowUpDate createdAt'),
    Project.find({ owner, projectStatus: { $in: ACTIVE_PROJECT_STATUSES } })
      .sort({ deadline: 1, createdAt: -1 })
      .limit(6),
    Activity.find({ owner })
      .populate('lead', 'businessName')
      .populate('project', 'projectName')
      .sort({ occurredAt: -1, createdAt: -1 })
      .limit(10),
    FollowUp.find({ owner, status: 'Pending' })
      .populate(
        'lead',
        'businessName contactPerson phoneNumber leadStatus priority lastInteractionAt'
      )
      .sort({ dueDate: 1 }),
  ]);

  const followUpsDue = pendingFollowUps
    .filter((f) => {
      if (!f.lead) return false;
      const key = normalizeDateKey(f.dueDate);
      return key && key <= todayStr;
    })
    .map((f) => {
      const obj = f.toJSON();
      const key = normalizeDateKey(f.dueDate);
      obj.isOverdue = Boolean(key && key < todayStr);
      return obj;
    });

  const totalRevenue = paymentStats[0]?.totalRevenue || 0;
  const pendingPayments = projectStats[0]?.pendingPayments || 0;
  const totalContractedValue = projectStats[0]?.totalContractedValue || 0;

  return {
    metrics: {
      totalLeads,
      interestedLeads,
      activePipelineLeads,
      activeProjects: activeProjectsCount,
      totalRevenue,
      pendingPayments,
      totalContractedValue,
    },
    followUpsDue,
    recentActivity,
    recentLeads,
    activeProjects,
  };
}
