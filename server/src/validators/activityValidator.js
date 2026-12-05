import { z } from 'zod';
import { MANUAL_ACTIVITY_TYPES } from '../utils/constants.js';
import { objectIdSchema } from './leadValidator.js';

export const createActivitySchema = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    type: z.enum(MANUAL_ACTIVITY_TYPES),
    occurredAt: z.coerce.date().optional().default(() => new Date()),
    description: z.string().trim().min(1, 'Activity description is required').max(2000),
  }),
};

export const deleteActivitySchema = {
  params: z.object({
    id: objectIdSchema,
    activityId: objectIdSchema,
  }),
};
