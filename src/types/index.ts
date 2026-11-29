export type UserRole = 'user' | 'admin';

export interface UserAddress {
  street: string;
  city: string;
  postalCode: string;
  instructions?: string;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  isVerified: boolean;
  address?: UserAddress;
  createdAt?: string;
}

export type IngredientCategory = 'base' | 'sauce' | 'cheese' | 'vegetable';

export interface Ingredient {
  _id: string;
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
  updatedAt: string;
}

export type PizzaCategory = 'Classic' | 'Gourmet' | 'Meat' | 'Vegetarian' | 'Spicy';

export interface Pizza {
  _id: string;
  name: string;
  slug: string;
  description: string;
  category: PizzaCategory;
  price: number;
  imageUrl: string;
  isVegetarian: boolean;
  isFeatured: boolean;
  isAvailable: boolean;
  inStock: boolean;
  prepTimeMinutes: number;
  defaultIngredients: {
    baseId: { _id: string; name: string; stockQuantity: number };
    sauceId: { _id: string; name: string; stockQuantity: number };
    cheeseId: { _id: string; name: string; stockQuantity: number };
    vegetableIds: Array<{ _id: string; name: string; stockQuantity: number }>;
  };
}

export interface CustomIngredientSnapshot {
  ingredientId: string;
  name: string;
  price: number;
}

export interface CartItem {
  _id: string;
  itemType: 'standard' | 'custom';
  pizzaId?: string;
  name: string;
  imageUrl?: string;
  quantity: number;
  unitPrice: number;
  customIngredients?: {
    base: CustomIngredientSnapshot;
    sauce: CustomIngredientSnapshot;
    cheese: CustomIngredientSnapshot;
    vegetables: CustomIngredientSnapshot[];
  };
  ingredientIds: string[];
}

export interface OrderTotals {
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  deliveryFee: number;
  totalAmount: number;
  amountInPaise: number;
}

export interface StockValidationResult {
  valid: boolean;
  insufficient: Array<{
    ingredientId: string;
    name: string;
    available: number;
    required: number;
  }>;
}

export type OrderStatus =
  | 'Order Received'
  | 'In Kitchen'
  | 'Sent to Delivery'
  | 'Delivered'
  | 'Cancelled';

export type OrderPaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export interface Order {
  _id: string;
  orderNumber: string;
  userId: string;
  customerSnapshot: {
    fullName: string;
    email: string;
    phone: string;
    deliveryAddress: string;
    notes?: string;
  };
  items: CartItem[];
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
  statusHistory: Array<{
    status: OrderStatus;
    updatedAt: string;
    note?: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryTransaction {
  _id: string;
  ingredientId: string;
  ingredientName: string;
  category: string;
  orderId?: string;
  changeType: 'deduct' | 'restore' | 'restock' | 'adjust';
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  createdAt: string;
}

export interface AlertLog {
  _id: string;
  ingredientId: string;
  ingredientName: string;
  category: string;
  stockAtAlert: number;
  threshold: number;
  recipientEmail: string;
  deliveryStatus: 'sent' | 'logged_preview' | 'failed';
  sentAt: string;
}
