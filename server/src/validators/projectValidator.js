import { z } from 'zod';
import { PAYMENT_METHODS, PROJECT_STATUSES, PROJECT_TYPES } from '../utils/constants.js';
import { objectIdSchema } from './leadValidator.js';

const optionalDateOrNull = z.preprocess(
  (val) => (val === '' || val === undefined || val === null ? null : val),
  z.coerce.date().nullable()
);

const optionalUrlOrEmpty = z
  .string()
  .trim()
  .max(300)
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const normalized = /^https?:\/\//i.test(val) ? val : `https://${val}`;
        new URL(normalized);
        return true;
      } catch {
        return false;
      }
    },
    { message: 'Enter a valid URL' }
  );

export const createProjectSchema = {
  body: z.object({
    projectName: z.string().trim().min(1, 'Project name is required').max(160),
    clientName: z.string().trim().min(1, 'Client name is required').max(160),
    relatedLead: z.preprocess(
      (v) => (v === '' || v === undefined ? null : v),
      objectIdSchema.nullable()
    ),
    projectDescription: z.string().trim().max(4000).optional().default(''),
    projectType: z.enum(PROJECT_TYPES).default('Business Website'),
    agreedPrice: z.coerce.number().min(0, 'Agreed price cannot be negative').default(0),
    advanceReceived: z.coerce.number().min(0, 'Advance cannot be negative').optional().default(0),
    initialPaymentMethod: z.enum(PAYMENT_METHODS).optional().default('UPI'),
    startDate: optionalDateOrNull.optional().default(null),
    deadline: optionalDateOrNull.optional().default(null),
    projectStatus: z.enum(PROJECT_STATUSES).default('Not Started'),
    liveWebsiteUrl: optionalUrlOrEmpty.optional().default(''),
    githubRepoUrl: optionalUrlOrEmpty.optional().default(''),
    hostingProvider: z.string().trim().max(120).optional().default(''),
    internalNotes: z.string().trim().max(5000).optional().default(''),
  }),
};

export const convertLeadSchema = {
  params: z.object({ leadId: objectIdSchema }),
  body: z.object({
    projectName: z.string().trim().min(1, 'Project name is required').max(160),
    clientName: z.string().trim().min(1, 'Client name is required').max(160),
    projectDescription: z.string().trim().max(4000).optional().default(''),
    projectType: z.enum(PROJECT_TYPES).default('Business Website'),
    agreedPrice: z.coerce.number().min(0).default(0),
    advanceReceived: z.coerce.number().min(0).optional().default(0),
    initialPaymentMethod: z.enum(PAYMENT_METHODS).optional().default('UPI'),
    startDate: optionalDateOrNull.optional().default(null),
    deadline: optionalDateOrNull.optional().default(null),
    projectStatus: z.enum(PROJECT_STATUSES).default('Not Started'),
    liveWebsiteUrl: optionalUrlOrEmpty.optional().default(''),
    githubRepoUrl: optionalUrlOrEmpty.optional().default(''),
    hostingProvider: z.string().trim().max(120).optional().default(''),
    internalNotes: z.string().trim().max(5000).optional().default(''),
  }),
};

export const updateProjectSchema = {
  params: z.object({ id: objectIdSchema }),
  body: z
    .object({
      projectName: z.string().trim().min(1, 'Project name is required').max(160),
      clientName: z.string().trim().min(1, 'Client name is required').max(160),
      projectDescription: z.string().trim().max(4000),
      projectType: z.enum(PROJECT_TYPES),
      agreedPrice: z.coerce.number().min(0, 'Agreed price cannot be negative'),
      startDate: optionalDateOrNull,
      deadline: optionalDateOrNull,
      projectStatus: z.enum(PROJECT_STATUSES),
      liveWebsiteUrl: optionalUrlOrEmpty,
      githubRepoUrl: optionalUrlOrEmpty,
      hostingProvider: z.string().trim().max(120),
      internalNotes: z.string().trim().max(5000),
    })
    .partial()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update',
    }),
};

export const listProjectsSchema = {
  query: z.object({
    search: z.string().trim().optional().default(''),
    status: z.string().trim().optional().default(''),
    projectType: z.string().trim().optional().default(''),
    paymentStatus: z.string().trim().optional().default(''),
    sortBy: z
      .enum(['createdAt', 'projectName', 'agreedPrice', 'deadline', 'projectStatus'])
      .optional()
      .default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  }),
};

export const projectIdParamSchema = {
  params: z.object({ id: objectIdSchema }),
};
