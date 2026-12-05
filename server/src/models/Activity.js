import mongoose from 'mongoose';
import { ALL_ACTIVITY_TYPES } from '../utils/constants.js';

const activitySchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    lead: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      default: null,
      index: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      default: null,
      index: true,
    },
    payment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      default: null,
    },
    category: {
      type: String,
      enum: ['manual', 'system'],
      default: 'manual',
    },
    type: {
      type: String,
      enum: ALL_ACTIVITY_TYPES,
      required: true,
    },
    occurredAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

activitySchema.index({ owner: 1, occurredAt: -1 });
activitySchema.index({ owner: 1, lead: 1, occurredAt: -1 });

export const Activity = mongoose.model('Activity', activitySchema);
