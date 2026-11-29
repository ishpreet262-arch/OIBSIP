import mongoose, { Schema, Document, Types } from 'mongoose';

export type OrderStatus =
  | 'Order Received'
  | 'In Kitchen'
  | 'Sent to Delivery'
  | 'Delivered'
  | 'Cancelled';

export type OrderPaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export interface IOrderItem {
  itemType: 'standard' | 'custom';
  pizzaId?: Types.ObjectId;
  name: string;
  imageUrl?: string;
  quantity: number;
  unitPrice: number;
  customIngredients?: {
    base: { ingredientId: Types.ObjectId; name: string; price: number };
    sauce: { ingredientId: Types.ObjectId; name: string; price: number };
    cheese: { ingredientId: Types.ObjectId; name: string; price: number };
    vegetables: Array<{ ingredientId: Types.ObjectId; name: string; price: number }>;
  };
  ingredientIds: Types.ObjectId[];
}

export interface IOrder extends Document {
  orderNumber: string;
  userId: Types.ObjectId;
  customerSnapshot: {
    fullName: string;
    email: string;
    phone: string;
    deliveryAddress: string;
    notes?: string;
  };
  items: IOrderItem[];
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  deliveryFee: number;
  totalAmount: number;
  status: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  inventoryDeducted: boolean;
  inventoryRestored: boolean;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  idempotencyKey?: string;
  statusHistory: Array<{
    status: OrderStatus;
    updatedAt: Date;
    note?: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const ingredientSnapshotSchema = new Schema(
  {
    ingredientId: { type: Schema.Types.ObjectId, ref: 'Ingredient', required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true },
  },
  { _id: false }
);

const orderCustomIngredientsSchema = new Schema(
  {
    base: ingredientSnapshotSchema,
    sauce: ingredientSnapshotSchema,
    cheese: ingredientSnapshotSchema,
    vegetables: [ingredientSnapshotSchema],
  },
  { _id: false }
);

const orderItemSchema = new Schema<IOrderItem>(
  {
    itemType: { type: String, enum: ['standard', 'custom'], required: true },
    pizzaId: { type: Schema.Types.ObjectId, ref: 'Pizza' },
    name: { type: String, required: true },
    imageUrl: { type: String, default: '' },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    customIngredients: { type: orderCustomIngredientsSchema, default: undefined },
    ingredientIds: [{ type: Schema.Types.ObjectId, ref: 'Ingredient' }],
  },
  { _id: false }
);

const orderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    customerSnapshot: {
      fullName: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, required: true },
      deliveryAddress: { type: String, required: true },
      notes: { type: String, default: '' },
    },
    items: { type: [orderItemSchema], required: true, validate: (v: IOrderItem[]) => v.length > 0 },
    subtotal: { type: Number, required: true, min: 0 },
    taxRate: { type: Number, required: true, default: 0.05 },
    taxAmount: { type: Number, required: true, min: 0 },
    deliveryFee: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['Order Received', 'In Kitchen', 'Sent to Delivery', 'Delivered', 'Cancelled'],
      default: 'Order Received',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
      index: true,
    },
    inventoryDeducted: { type: Boolean, default: false },
    inventoryRestored: { type: Boolean, default: false },
    razorpayOrderId: { type: String, index: true },
    razorpayPaymentId: { type: String, sparse: true },
    idempotencyKey: { type: String, sparse: true },
    statusHistory: [
      {
        status: {
          type: String,
          enum: ['Order Received', 'In Kitchen', 'Sent to Delivery', 'Delivered', 'Cancelled'],
          required: true,
        },
        updatedAt: { type: Date, default: Date.now },
        note: { type: String, default: '' },
      },
    ],
  },
  { timestamps: true }
);

orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const Order = mongoose.models.Order || mongoose.model<IOrder>('Order', orderSchema);
