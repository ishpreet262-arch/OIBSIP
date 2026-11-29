import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IAlertLog extends Document {
  ingredientId: Types.ObjectId;
  ingredientName: string;
  category: string;
  stockAtAlert: number;
  threshold: number;
  recipientEmail: string;
  deliveryStatus: 'sent' | 'logged_preview' | 'failed';
  previewUrl?: string;
  sentAt: Date;
}

const alertLogSchema = new Schema<IAlertLog>(
  {
    ingredientId: { type: Schema.Types.ObjectId, ref: 'Ingredient', required: true, index: true },
    ingredientName: { type: String, required: true },
    category: { type: String, required: true },
    stockAtAlert: { type: Number, required: true },
    threshold: { type: Number, required: true },
    recipientEmail: { type: String, required: true },
    deliveryStatus: {
      type: String,
      enum: ['sent', 'logged_preview', 'failed'],
      default: 'logged_preview',
    },
    previewUrl: { type: String },
    sentAt: { type: Date, default: Date.now, index: -1 },
  },
  { timestamps: false }
);

export const AlertLog =
  mongoose.models.AlertLog || mongoose.model<IAlertLog>('AlertLog', alertLogSchema);
