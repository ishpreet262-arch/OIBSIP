import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ICartIngredientRef {
  ingredientId: Types.ObjectId;
  name: string;
  price: number;
}

export interface ICartItem {
  _id?: Types.ObjectId;
  itemType: 'standard' | 'custom';
  pizzaId?: Types.ObjectId;
  name: string;
  imageUrl?: string;
  quantity: number;
  unitPrice: number;
  customIngredients?: {
    base: ICartIngredientRef;
    sauce: ICartIngredientRef;
    cheese: ICartIngredientRef;
    vegetables: ICartIngredientRef[];
  };
  ingredientIds: Types.ObjectId[];
}

export interface ICart extends Document {
  userId: Types.ObjectId;
  items: ICartItem[];
  updatedAt: Date;
  createdAt: Date;
}

const ingredientRefSchema = new Schema<ICartIngredientRef>(
  {
    ingredientId: { type: Schema.Types.ObjectId, ref: 'Ingredient', required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const customIngredientsSchema = new Schema(
  {
    base: { type: ingredientRefSchema },
    sauce: { type: ingredientRefSchema },
    cheese: { type: ingredientRefSchema },
    vegetables: [ingredientRefSchema],
  },
  { _id: false }
);

const cartItemSchema = new Schema<ICartItem>({
  itemType: { type: String, enum: ['standard', 'custom'], required: true },
  pizzaId: { type: Schema.Types.ObjectId, ref: 'Pizza' },
  name: { type: String, required: true, trim: true },
  imageUrl: { type: String, default: '' },
  quantity: { type: Number, required: true, min: 1, max: 20, default: 1 },
  unitPrice: { type: Number, required: true, min: 0 },
  customIngredients: { type: customIngredientsSchema, default: undefined },
  ingredientIds: [{ type: Schema.Types.ObjectId, ref: 'Ingredient' }],
});

const cartSchema = new Schema<ICart>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    items: [cartItemSchema],
  },
  { timestamps: true }
);

export const Cart = mongoose.models.Cart || mongoose.model<ICart>('Cart', cartSchema);
