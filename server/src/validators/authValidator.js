import { z } from 'zod';
import { CURRENCIES } from '../utils/constants.js';

export const loginSchema = {
  body: z.object({
    email: z.string().trim().email('Enter a valid email address').toLowerCase(),
    password: z.string().min(1, 'Password is required'),
  }),
};

export const updateProfileSchema = {
  body: z.object({
    name: z.string().trim().min(1, 'Name is required').max(120),
    agencyName: z.string().trim().min(1, 'Agency name is required').max(120),
    currency: z.enum(CURRENCIES),
  }),
};

export const changePasswordSchema = {
  body: z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(128, 'Password is too long'),
  }),
};
