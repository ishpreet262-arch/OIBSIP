import mongoose, { ClientSession } from 'mongoose';
import { Ingredient } from '../models/Ingredient';
import { InventoryTransaction } from '../models/InventoryTransaction';
import { Order, IOrder } from '../models/Order';
import { AlertLog } from '../models/AlertLog';
import { isTransactionsSupported } from '../config/db';
import { env } from '../config/env';
import { aggregateIngredientDemand } from '../utils/pricing';
import { sendLowStockAlertEmail } from './emailService';
import { emitInventoryAlertToAdmin } from './socketService';

const ALERT_COOLDOWN_MS = 60 * 60 * 1000; // 1 hour cooldown per ingredient

export interface StockValidationResult {
  valid: boolean;
  insufficient: Array<{
    ingredientId: string;
    name: string;
    available: number;
    required: number;
  }>;
}

export async function validateStockAvailability(
  items: Array<{ ingredientIds: Array<string | mongoose.Types.ObjectId>; quantity: number }>
): Promise<StockValidationResult> {
  const normalized = items.map((item) => ({
    ingredientIds: item.ingredientIds.map((id) => String(id)),
    quantity: item.quantity,
  }));

  const demand = aggregateIngredientDemand(normalized);
  if (demand.size === 0) {
    return { valid: true, insufficient: [] };
  }

  const ids = Array.from(demand.keys());
  const ingredients = await Ingredient.find({ _id: { $in: ids } }).lean();
  const byId = new Map(ingredients.map((ing) => [String(ing._id), ing]));

  const insufficient: StockValidationResult['insufficient'] = [];
  for (const [id, required] of demand.entries()) {
    const ing = byId.get(id);
    if (!ing || !ing.isAvailable || ing.stockQuantity < required) {
      insufficient.push({
        ingredientId: id,
        name: ing?.name || 'Unknown ingredient',
        available: ing?.stockQuantity ?? 0,
        required,
      });
    }
  }

  return { valid: insufficient.length === 0, insufficient };
}

async function runWithOptionalTransaction<T>(fn: (session?: ClientSession) => Promise<T>): Promise<T> {
  if (!isTransactionsSupported()) {
    return fn(undefined);
  }
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

export async function deductInventoryForOrder(orderId: string): Promise<{ deducted: boolean; reason?: string }> {
  const touchedIngredientIds: string[] = [];

  const outcome = await runWithOptionalTransaction(async (session) => {
    const order = await Order.findOneAndUpdate(
      { _id: orderId, inventoryDeducted: false },
      { $set: { inventoryDeducted: true } },
      { new: false, session }
    );

    if (!order) {
      const existing = await Order.findById(orderId).session(session || null).lean<IOrder | null>();
      if (!existing) {
        throw new Error('Order not found during inventory deduction.');
      }
      return { deducted: false, reason: 'already_deducted' };
    }

    const demand = aggregateIngredientDemand(
      order.items.map((item: { ingredientIds: mongoose.Types.ObjectId[]; quantity: number }) => ({
        ingredientIds: item.ingredientIds.map((id) => String(id)),
        quantity: item.quantity,
      }))
    );

    for (const [ingredientId, qty] of demand.entries()) {
      const updated = await Ingredient.findOneAndUpdate(
        { _id: ingredientId, stockQuantity: { $gte: qty } },
        { $inc: { stockQuantity: -qty } },
        { new: true, session }
      );

      if (!updated) {
        const current = await Ingredient.findById(ingredientId).session(session || null).lean();
        throw new Error(
          `Insufficient stock for ${current?.name || ingredientId} (needed ${qty}, available ${current?.stockQuantity ?? 0}).`
        );
      }

      touchedIngredientIds.push(ingredientId);
      const previousStock = updated.stockQuantity + qty;

      await InventoryTransaction.create(
        [
          {
            ingredientId: updated._id,
            ingredientName: updated.name,
            category: updated.category,
            orderId: order._id,
            changeType: 'deduct',
            quantityDelta: -qty,
            previousStock,
            newStock: updated.stockQuantity,
            reason: `Order ${order.orderNumber} paid`,
          },
        ],
        { session }
      );
    }

    return { deducted: true };
  });

  if (outcome.deducted && touchedIngredientIds.length > 0) {
    // Check low-stock threshold asynchronously without blocking payment verification response
    checkLowStockAndNotify(touchedIngredientIds).catch((err) => {
      console.error('[Inventory] Low-stock notification error:', err);
    });
  }

  return outcome;
}

export async function restoreInventoryForOrder(orderId: string, reason: string): Promise<{ restored: boolean }> {
  return runWithOptionalTransaction(async (session) => {
    const order = await Order.findOneAndUpdate(
      { _id: orderId, inventoryDeducted: true, inventoryRestored: false },
      { $set: { inventoryRestored: true } },
      { new: false, session }
    );

    if (!order) {
      return { restored: false };
    }

    const demand = aggregateIngredientDemand(
      order.items.map((item: { ingredientIds: mongoose.Types.ObjectId[]; quantity: number }) => ({
        ingredientIds: item.ingredientIds.map((id) => String(id)),
        quantity: item.quantity,
      }))
    );

    for (const [ingredientId, qty] of demand.entries()) {
      const updated = await Ingredient.findOneAndUpdate(
        { _id: ingredientId },
        { $inc: { stockQuantity: qty } },
        { new: true, session }
      );
      if (!updated) continue;

      const previousStock = updated.stockQuantity - qty;
      await InventoryTransaction.create(
        [
          {
            ingredientId: updated._id,
            ingredientName: updated.name,
            category: updated.category,
            orderId: order._id,
            changeType: 'restore',
            quantityDelta: qty,
            previousStock,
            newStock: updated.stockQuantity,
            reason,
          },
        ],
        { session }
      );
    }

    return { restored: true };
  });
}

export async function checkLowStockAndNotify(specificIngredientIds?: string[]): Promise<number> {
  const filter: Record<string, unknown> = {
    $expr: { $lte: ['$stockQuantity', '$minThreshold'] },
  };
  if (specificIngredientIds && specificIngredientIds.length > 0) {
    filter._id = { $in: specificIngredientIds };
  }

  const lowStockItems = await Ingredient.find(filter);
  const now = new Date();
  const toNotify = lowStockItems.filter((item) => {
    if (!item.lastLowStockAlertAt) return true;
    return now.getTime() - new Date(item.lastLowStockAlertAt).getTime() >= ALERT_COOLDOWN_MS;
  });

  if (toNotify.length === 0) {
    return 0;
  }

  const mailResult = await sendLowStockAlertEmail(
    env.adminEmail,
    toNotify.map((item) => ({
      name: item.name,
      category: item.category,
      stockQuantity: item.stockQuantity,
      minThreshold: item.minThreshold,
      unit: item.unit,
    }))
  );

  for (const item of toNotify) {
    item.lastLowStockAlertAt = now;
    await item.save();

    await AlertLog.create({
      ingredientId: item._id,
      ingredientName: item.name,
      category: item.category,
      stockAtAlert: item.stockQuantity,
      threshold: item.minThreshold,
      recipientEmail: env.adminEmail,
      deliveryStatus: mailResult.status,
      previewUrl: mailResult.previewUrl,
      sentAt: now,
    });
  }

  emitInventoryAlertToAdmin({
    count: toNotify.length,
    items: toNotify.map((i) => ({
      _id: i._id,
      name: i.name,
      category: i.category,
      stockQuantity: i.stockQuantity,
      minThreshold: i.minThreshold,
      unit: i.unit,
    })),
    sentAt: now,
  });

  return toNotify.length;
}
