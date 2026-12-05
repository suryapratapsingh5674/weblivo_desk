import { z } from 'zod';
import { PAYMENT_METHODS } from '../utils/constants.js';
import { objectIdSchema } from './leadValidator.js';

export const createPaymentSchema = {
  body: z.object({
    relatedProject: objectIdSchema,
    clientName: z.string().trim().max(160).optional(),
    paymentAmount: z.coerce.number().positive('Payment amount must be greater than 0'),
    paymentDate: z.coerce.date().optional().default(() => new Date()),
    paymentMethod: z.enum(PAYMENT_METHODS).default('UPI'),
    transactionReference: z.string().trim().max(160).optional().default(''),
    notes: z.string().trim().max(2000).optional().default(''),
  }),
};

export const updatePaymentSchema = {
  params: z.object({ id: objectIdSchema }),
  body: z
    .object({
      clientName: z.string().trim().min(1).max(160),
      paymentAmount: z.coerce.number().positive('Payment amount must be greater than 0'),
      paymentDate: z.coerce.date(),
      paymentMethod: z.enum(PAYMENT_METHODS),
      transactionReference: z.string().trim().max(160),
      notes: z.string().trim().max(2000),
    })
    .partial()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update',
    }),
};

export const listPaymentsSchema = {
  query: z.object({
    client: z.string().trim().optional().default(''),
    projectId: z.string().trim().optional().default(''),
    method: z.string().trim().optional().default(''),
    fromDate: z.string().trim().optional().default(''),
    toDate: z.string().trim().optional().default(''),
  }),
};

export const paymentIdParamSchema = {
  params: z.object({ id: objectIdSchema }),
};
