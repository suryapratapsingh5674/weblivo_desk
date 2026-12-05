import { z } from 'zod';
import {
  LEAD_PRIORITIES,
  LEAD_SOURCES,
  LEAD_STATUSES,
  WEBSITE_STATUSES,
} from '../utils/constants.js';

export const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier format');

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

const optionalEmailOrEmpty = z
  .string()
  .trim()
  .max(200)
  .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
    message: 'Enter a valid email address',
  });

const optionalDateOrNull = z.preprocess(
  (val) => (val === '' || val === undefined || val === null ? null : val),
  z.coerce.date().nullable()
);

const leadBodyObject = z.object({
  businessName: z.string().trim().min(1, 'Business name is required').max(160),
  businessCategory: z.string().trim().min(1, 'Business category is required').max(100),
  contactPerson: z.string().trim().max(120).optional().default(''),
  phoneNumber: z.string().trim().max(40).optional().default(''),
  email: optionalEmailOrEmpty.optional().default(''),
  instagramUrl: z.string().trim().max(300).optional().default(''),
  websiteUrl: optionalUrlOrEmpty.optional().default(''),
  location: z.string().trim().max(160).optional().default(''),
  leadSource: z.enum(LEAD_SOURCES).default('Google Maps'),
  websiteStatus: z.enum(WEBSITE_STATUSES).default('No Website'),
  estimatedProjectValue: z.coerce.number().min(0, 'Estimated value cannot be negative').default(0),
  leadStatus: z.enum(LEAD_STATUSES).default('New'),
  priority: z.enum(LEAD_PRIORITIES).default('Medium'),
  nextFollowUpDate: optionalDateOrNull.optional().default(null),
  notes: z.string().trim().max(5000).optional().default(''),
});

export const createLeadSchema = {
  body: leadBodyObject,
};

export const updateLeadSchema = {
  params: z.object({ id: objectIdSchema }),
  body: leadBodyObject.partial().refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  }),
};

export const updateLeadStatusSchema = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    leadStatus: z.enum(LEAD_STATUSES),
  }),
};

export const bulkDeleteLeadsSchema = {
  body: z.object({
    ids: z.array(objectIdSchema).min(1, 'Select at least one lead to delete').max(200),
  }),
};

export const listLeadsSchema = {
  query: z.object({
    search: z.string().trim().optional().default(''),
    status: z.string().trim().optional().default(''),
    category: z.string().trim().optional().default(''),
    source: z.string().trim().optional().default(''),
    priority: z.string().trim().optional().default(''),
    sortBy: z
      .enum([
        'createdAt',
        'businessName',
        'estimatedProjectValue',
        'nextFollowUpDate',
        'priority',
        'leadStatus',
      ])
      .optional()
      .default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(200).optional().default(15),
  }),
};

export const leadIdParamSchema = {
  params: z.object({ id: objectIdSchema }),
};
