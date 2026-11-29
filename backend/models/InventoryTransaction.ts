import mongoose, { Schema, Document, Types } from 'mongoose';

export type InventoryChangeType = 'deduct' | 'restore' | 'restock' | 'adjust';

export interface IInventoryTransaction extends Document {
  ingredientId: Types.ObjectId;
  ingredientName: string;
  category: string;
  orderId?: Types.ObjectId;
  changeType: InventoryChangeType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  performedBy?: Types.ObjectId;
  createdAt: Date;
}

const inventoryTransactionSchema = new Schema<IInventoryTransaction>(
  {
    ingredientId: { type: Schema.Types.ObjectId, ref: 'Ingredient', required: true, index: true },
    ingredientName: { type: String, required: true },
    category: { type: String, required: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', index: true },
    changeType: {
      type: String,
      enum: ['deduct', 'restore', 'restock', 'adjust'],
      required: true,
    },
    quantityDelta: { type: Number, required: true },
    previousStock: { type: Number, required: true },
    newStock: { type: Number, required: true },
    reason: { type: String, required: true },
    performedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

inventoryTransactionSchema.index({ createdAt: -1 });
inventoryTransactionSchema.index(
  { orderId: 1, ingredientId: 1, changeType: 1 },
  {
    unique: true,
    partialFilterExpression: { orderId: { $exists: true, $ne: null } },
  }
);

export const InventoryTransaction =
  mongoose.models.InventoryTransaction ||
  mongoose.model<IInventoryTransaction>('InventoryTransaction', inventoryTransactionSchema);
