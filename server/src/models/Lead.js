import mongoose from 'mongoose';
import {
  LEAD_PRIORITIES,
  LEAD_SOURCES,
  LEAD_STATUSES,
  WEBSITE_STATUSES,
} from '../utils/constants.js';

const leadSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    businessName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    businessCategory: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    contactPerson: {
      type: String,
      trim: true,
      default: '',
      maxlength: 120,
    },
    phoneNumber: {
      type: String,
      trim: true,
      default: '',
      maxlength: 40,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
      maxlength: 200,
    },
    instagramUrl: {
      type: String,
      trim: true,
      default: '',
      maxlength: 300,
    },
    websiteUrl: {
      type: String,
      trim: true,
      default: '',
      maxlength: 300,
    },
    location: {
      type: String,
      trim: true,
      default: '',
      maxlength: 160,
    },
    leadSource: {
      type: String,
      enum: LEAD_SOURCES,
      required: true,
      default: 'Google Maps',
    },
    websiteStatus: {
      type: String,
      enum: WEBSITE_STATUSES,
      required: true,
      default: 'No Website',
    },
    estimatedProjectValue: {
      type: Number,
      min: 0,
      default: 0,
    },
    leadStatus: {
      type: String,
      enum: LEAD_STATUSES,
      required: true,
      default: 'New',
    },
    priority: {
      type: String,
      enum: LEAD_PRIORITIES,
      required: true,
      default: 'Medium',
    },
    nextFollowUpDate: {
      type: Date,
      default: null,
    },
    lastInteractionAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 5000,
    },
    convertedProject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      default: null,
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

leadSchema.index({ owner: 1, createdAt: -1 });
leadSchema.index({ owner: 1, leadStatus: 1 });
leadSchema.index({ owner: 1, priority: 1 });
leadSchema.index({ owner: 1, leadSource: 1 });
leadSchema.index({ owner: 1, businessCategory: 1 });
leadSchema.index({ owner: 1, nextFollowUpDate: 1 });

export const Lead = mongoose.model('Lead', leadSchema);
