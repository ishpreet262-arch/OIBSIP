import mongoose, { Schema, Document, Types } from 'mongoose';

export type PizzaCategory = 'Classic' | 'Gourmet' | 'Meat' | 'Vegetarian' | 'Spicy';

export interface IPizza extends Document {
  name: string;
  slug: string;
  description: string;
  category: PizzaCategory;
  price: number;
  imageUrl: string;
  isVegetarian: boolean;
  isFeatured: boolean;
  isAvailable: boolean;
  prepTimeMinutes: number;
  defaultIngredients: {
    baseId: Types.ObjectId;
    sauceId: Types.ObjectId;
    cheeseId: Types.ObjectId;
    vegetableIds: Types.ObjectId[];
  };
  createdAt: Date;
  updatedAt: Date;
}

const pizzaSchema = new Schema<IPizza>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, required: true, trim: true, maxlength: 360 },
    category: {
      type: String,
      enum: ['Classic', 'Gourmet', 'Meat', 'Vegetarian', 'Spicy'],
      required: true,
      index: true,
    },
    price: { type: Number, required: true, min: 0 },
    imageUrl: { type: String, required: true, trim: true },
    isVegetarian: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
    isAvailable: { type: Boolean, default: true },
    prepTimeMinutes: { type: Number, default: 20, min: 5 },
    defaultIngredients: {
      baseId: { type: Schema.Types.ObjectId, ref: 'Ingredient', required: true },
      sauceId: { type: Schema.Types.ObjectId, ref: 'Ingredient', required: true },
      cheeseId: { type: Schema.Types.ObjectId, ref: 'Ingredient', required: true },
      vegetableIds: [{ type: Schema.Types.ObjectId, ref: 'Ingredient' }],
    },
  },
  { timestamps: true }
);

pizzaSchema.index({ category: 1, isAvailable: 1 });

export const Pizza = mongoose.models.Pizza || mongoose.model<IPizza>('Pizza', pizzaSchema);
