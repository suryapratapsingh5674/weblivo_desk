import { Payment } from '../models/Payment.js';
import { Project } from '../models/Project.js';
import { ApiError } from '../utils/ApiError.js';
import { recordSystemActivity } from './activityService.js';
import { recalculateProjectPayments } from './projectService.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listPayments(owner, query) {
  const { client, projectId, method, fromDate, toDate } = query;

  const filter = { owner };

  if (client) {
    filter.clientName = new RegExp(escapeRegex(client), 'i');
  }

  if (projectId) {
    filter.relatedProject = projectId;
  }

  if (method) {
    filter.paymentMethod = method;
  }

  if (fromDate || toDate) {
    filter.paymentDate = {};
    if (fromDate) {
      filter.paymentDate.$gte = new Date(`${fromDate}T00:00:00.000Z`);
    }
    if (toDate) {
      filter.paymentDate.$lte = new Date(`${toDate}T23:59:59.999Z`);
    }
  }

  const [payments, projectTotalsAgg, paymentTotalsAgg] = await Promise.all([
    Payment.find(filter)
      .populate('relatedProject', 'projectName clientName agreedPrice advanceReceived remainingAmount projectStatus')
      .sort({ paymentDate: -1, createdAt: -1 }),
    Project.aggregate([
      { $match: { owner } },
      {
        $group: {
          _id: null,
          totalProjectValue: { $sum: '$agreedPrice' },
          totalOutstandingAmount: { $sum: '$remainingAmount' },
        },
      },
    ]),
    Payment.aggregate([
      { $match: { owner } },
      {
        $group: {
          _id: null,
          totalRevenueCollected: { $sum: '$paymentAmount' },
          paymentCount: { $sum: 1 },
        },
      },
    ]),
  ]);

  const filteredTotal = payments.reduce((sum, p) => sum + Number(p.paymentAmount || 0), 0);

  return {
    items: payments,
    summary: {
      totalRevenueCollected: paymentTotalsAgg[0]?.totalRevenueCollected || 0,
      totalOutstandingAmount: projectTotalsAgg[0]?.totalOutstandingAmount || 0,
      totalProjectValue: projectTotalsAgg[0]?.totalProjectValue || 0,
      paymentCount: paymentTotalsAgg[0]?.paymentCount || 0,
      filteredTotal,
    },
  };
}

export async function createPayment(owner, payload) {
  const project = await Project.findOne({ _id: payload.relatedProject, owner });
  if (!project) {
    throw new ApiError(404, 'Related project not found');
  }

  const payment = await Payment.create({
    owner,
    clientName: payload.clientName?.trim() || project.clientName,
    relatedProject: project._id,
    totalProjectAmount: project.agreedPrice,
    paymentAmount: payload.paymentAmount,
    paymentDate: payload.paymentDate || new Date(),
    paymentMethod: payload.paymentMethod || 'UPI',
    transactionReference: payload.transactionReference || '',
    notes: payload.notes || '',
  });

  await recalculateProjectPayments(owner, project._id);

  await recordSystemActivity({
    owner,
    lead: project.relatedLead || null,
    project: project._id,
    payment: payment._id,
    type: 'Payment Received',
    description: `Payment of ${payment.paymentAmount} received from ${payment.clientName} (${project.projectName}) via ${payment.paymentMethod}`,
    occurredAt: payment.paymentDate,
  });

  return Payment.findById(payment._id).populate(
    'relatedProject',
    'projectName clientName agreedPrice advanceReceived remainingAmount projectStatus'
  );
}

export async function updatePayment(owner, id, payload) {
  const payment = await Payment.findOne({ _id: id, owner });
  if (!payment) {
    throw new ApiError(404, 'Payment not found');
  }

  const editable = [
    'clientName',
    'paymentAmount',
    'paymentDate',
    'paymentMethod',
    'transactionReference',
    'notes',
  ];

  for (const field of editable) {
    if (Object.prototype.hasOwnProperty.call(payload, field)) {
      payment[field] = payload[field];
    }
  }

  await payment.save();
  await recalculateProjectPayments(owner, payment.relatedProject);

  return Payment.findById(payment._id).populate(
    'relatedProject',
    'projectName clientName agreedPrice advanceReceived remainingAmount projectStatus'
  );
}

export async function deletePayment(owner, id) {
  const payment = await Payment.findOneAndDelete({ _id: id, owner });
  if (!payment) {
    throw new ApiError(404, 'Payment not found');
  }

  await recalculateProjectPayments(owner, payment.relatedProject);
  return payment;
}
