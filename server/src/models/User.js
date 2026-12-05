import mongoose from 'mongoose';
import { CURRENCIES } from '../utils/constants.js';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 200,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['admin', 'member'],
      default: 'admin',
    },
    agencyName: {
      type: String,
      trim: true,
      default: 'Weblivo Studio',
      maxlength: 120,
    },
    currency: {
      type: String,
      enum: CURRENCIES,
      default: 'INR',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const User = mongoose.model('User', userSchema);
