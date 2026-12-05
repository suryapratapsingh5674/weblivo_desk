import mongoose from 'mongoose';
import { PROJECT_STATUSES, PROJECT_TYPES } from '../utils/constants.js';

const projectSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    projectName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    clientName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    relatedLead: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      default: null,
    },
    projectDescription: {
      type: String,
      trim: true,
      default: '',
      maxlength: 4000,
    },
    projectType: {
      type: String,
      enum: PROJECT_TYPES,
      required: true,
      default: 'Business Website',
    },
    agreedPrice: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    advanceReceived: {
      type: Number,
      min: 0,
      default: 0,
    },
    remainingAmount: {
      type: Number,
      min: 0,
      default: 0,
    },
    startDate: {
      type: Date,
      default: null,
    },
    deadline: {
      type: Date,
      default: null,
    },
    projectStatus: {
      type: String,
      enum: PROJECT_STATUSES,
      required: true,
      default: 'Not Started',
    },
    liveWebsiteUrl: {
      type: String,
      trim: true,
      default: '',
      maxlength: 300,
    },
    githubRepoUrl: {
      type: String,
      trim: true,
      default: '',
      maxlength: 300,
    },
    hostingProvider: {
      type: String,
      trim: true,
      default: '',
      maxlength: 120,
    },
    internalNotes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 5000,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

projectSchema.virtual('paymentStatus').get(function getPaymentStatus() {
  if (this.agreedPrice <= 0) {
    return this.advanceReceived > 0 ? 'Paid' : 'Unpaid';
  }
  if (this.advanceReceived >= this.agreedPrice) return 'Paid';
  if (this.advanceReceived > 0) return 'Partial';
  return 'Unpaid';
});

projectSchema.index({ owner: 1, createdAt: -1 });
projectSchema.index({ owner: 1, projectStatus: 1 });
projectSchema.index({ owner: 1, deadline: 1 });
projectSchema.index(
  { owner: 1, relatedLead: 1 },
  {
    unique: true,
    partialFilterExpression: { relatedLead: { $type: 'objectId' } },
  }
);

export const Project = mongoose.model('Project', projectSchema);
