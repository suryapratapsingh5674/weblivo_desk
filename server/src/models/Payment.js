import mongoose from 'mongoose';
import { PAYMENT_METHODS } from '../utils/constants.js';

const paymentSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    clientName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    relatedProject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    totalProjectAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentAmount: {
      type: Number,
      required: true,
      min: 0.01,
    },
    paymentDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      required: true,
      default: 'UPI',
    },
    transactionReference: {
      type: String,
      trim: true,
      default: '',
      maxlength: 160,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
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

paymentSchema.index({ owner: 1, paymentDate: -1 });
paymentSchema.index({ owner: 1, relatedProject: 1, paymentDate: -1 });
paymentSchema.index({ owner: 1, clientName: 1 });

export const Payment = mongoose.model('Payment', paymentSchema);
