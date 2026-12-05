import { z } from 'zod';
import { objectIdSchema } from './leadValidator.js';

const optionalDateOrNull = z.preprocess(
  (val) => (val === '' || val === undefined || val === null ? null : val),
  z.coerce.date().nullable()
);

export const createFollowUpSchema = {
  body: z.object({
    leadId: objectIdSchema,
    dueDate: z.coerce.date(),
    note: z.string().trim().max(1000).optional().default(''),
  }),
};

export const rescheduleFollowUpSchema = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    dueDate: z.coerce.date(),
    note: z.string().trim().max(1000).optional(),
  }),
};

export const completeFollowUpSchema = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    completionNote: z.string().trim().max(1000).optional().default(''),
    nextFollowUpDate: optionalDateOrNull.optional().default(null),
    nextFollowUpNote: z.string().trim().max(1000).optional().default(''),
  }),
};

export const followUpIdParamSchema = {
  params: z.object({ id: objectIdSchema }),
};
