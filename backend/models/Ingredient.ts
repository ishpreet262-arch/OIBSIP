import mongoose, { Schema, Document } from 'mongoose';

export type IngredientCategory = 'base' | 'sauce' | 'cheese' | 'vegetable';

export interface IIngredient extends Document {
  name: string;
  slug: string;
  category: IngredientCategory;
  description: string;
  price: number;
  stockQuantity: number;
  unit: string;
  minThreshold: number;
  imageKey: string;
  isAvailable: boolean;
  lastLowStockAlertAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const ingredientSchema = new Schema<IIngredient>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    category: {
      type: String,
      enum: ['base', 'sauce', 'cheese', 'vegetable'],
      required: true,
      index: true,
    },
    description: { type: String, default: '', trim: true, maxlength: 240 },
    price: { type: Number, required: true, min: 0 },
    stockQuantity: { type: Number, required: true, min: 0, default: 0 },
    unit: { type: String, required: true, default: 'portions', trim: true },
    minThreshold: { type: Number, required: true, min: 0, default: 10 },
    imageKey: { type: String, default: 'default', trim: true },
    isAvailable: { type: Boolean, default: true },
    lastLowStockAlertAt: { type: Date, default: null },
  },
  { timestamps: true }
);

ingredientSchema.index({ category: 1, isAvailable: 1 });
ingredientSchema.index({ stockQuantity: 1, minThreshold: 1 });

export const Ingredient =
  mongoose.models.Ingredient || mongoose.model<IIngredient>('Ingredient', ingredientSchema);
