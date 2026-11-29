import { Response } from 'express';
import { z } from 'zod';
import { Cart } from '../models/Cart';
import { Pizza } from '../models/Pizza';
import { Ingredient } from '../models/Ingredient';
import { AuthenticatedRequest } from '../middleware/auth';
import {
  calculateCustomPizzaUnitPrice,
  calculateOrderTotals,
} from '../utils/pricing';
import { validateStockAvailability } from '../services/inventoryService';

const addStandardSchema = z.object({
  itemType: z.literal('standard'),
  pizzaId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  quantity: z.number().int().min(1).max(20).default(1),
});

const addCustomSchema = z.object({
  itemType: z.literal('custom'),
  name: z.string().trim().min(2).max(80).optional(),
  baseId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  sauceId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  cheeseId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  vegetableIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/)).max(10).default([]),
  quantity: z.number().int().min(1).max(20).default(1),
});

const updateQtySchema = z.object({
  quantity: z.number().int().min(1).max(20),
});

async function buildCartResponse(userId: string) {
  const cart = await Cart.findOne({ userId }).lean();
  const items = cart?.items || [];
  const totals = calculateOrderTotals(
    items.map((item: { unitPrice: number; quantity: number }) => ({
      unitPrice: item.unitPrice,
      quantity: item.quantity,
    }))
  );
  const stockCheck = await validateStockAvailability(
    items.map((item: { ingredientIds: Array<string>; quantity: number }) => ({
      ingredientIds: item.ingredientIds || [],
      quantity: item.quantity,
    }))
  );

  return {
    items,
    summary: totals,
    stockStatus: stockCheck,
  };
}

export async function getCart(req: AuthenticatedRequest, res: Response) {
  const payload = await buildCartResponse(req.user!.userId);
  return res.json(payload);
}

export async function addToCart(req: AuthenticatedRequest, res: Response) {
  const userId = req.user!.userId;
  let cart = await Cart.findOne({ userId });
  if (!cart) {
    cart = await Cart.create({ userId, items: [] });
  }

  if (req.body?.itemType === 'standard') {
    const parsed = addStandardSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid pizza selection.' });
    }

    const pizza = await Pizza.findById(parsed.data.pizzaId).lean();
    if (!pizza || !pizza.isAvailable) {
      return res.status(404).json({ error: 'Pizza not found or currently unavailable.' });
    }

    const ingredientIds = [
      pizza.defaultIngredients.baseId,
      pizza.defaultIngredients.sauceId,
      pizza.defaultIngredients.cheeseId,
      ...(pizza.defaultIngredients.vegetableIds || []),
    ].filter(Boolean);

    const existingItem = cart.items.find(
      (i: { itemType: string; pizzaId?: unknown }) =>
        i.itemType === 'standard' && String(i.pizzaId) === String(pizza._id)
    );

    const nextQty = (existingItem?.quantity || 0) + parsed.data.quantity;
    const stockCheck = await validateStockAvailability([
      ...cart.items
        .filter((i: { _id?: unknown }) => String(i._id) !== String(existingItem?._id || ''))
        .map((i: { ingredientIds: string[]; quantity: number }) => ({
          ingredientIds: i.ingredientIds,
          quantity: i.quantity,
        })),
      { ingredientIds: ingredientIds.map(String), quantity: nextQty },
    ]);

    if (!stockCheck.valid) {
      return res.status(409).json({
        error: `Insufficient ingredient stock: ${stockCheck.insufficient.map((x) => x.name).join(', ')}`,
        insufficient: stockCheck.insufficient,
      });
    }

    if (existingItem) {
      existingItem.quantity = Math.min(20, nextQty);
    } else {
      cart.items.push({
        itemType: 'standard',
        pizzaId: pizza._id,
        name: pizza.name,
        imageUrl: pizza.imageUrl,
        quantity: parsed.data.quantity,
        unitPrice: pizza.price,
        ingredientIds,
      });
    }

    await cart.save();
    return res.status(201).json(await buildCartResponse(userId));
  }

  if (req.body?.itemType === 'custom') {
    const parsed = addCustomSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please select a base, sauce, and cheese for your custom pizza.' });
    }

    const uniqueVegIds = Array.from(new Set(parsed.data.vegetableIds));
    const [base, sauce, cheese, vegetables] = await Promise.all([
      Ingredient.findOne({ _id: parsed.data.baseId, category: 'base', isAvailable: true }).lean(),
      Ingredient.findOne({ _id: parsed.data.sauceId, category: 'sauce', isAvailable: true }).lean(),
      Ingredient.findOne({ _id: parsed.data.cheeseId, category: 'cheese', isAvailable: true }).lean(),
      uniqueVegIds.length > 0
        ? Ingredient.find({ _id: { $in: uniqueVegIds }, category: 'vegetable', isAvailable: true }).lean()
        : Promise.resolve([]),
    ]);

    if (!base || !sauce || !cheese || vegetables.length !== uniqueVegIds.length) {
      return res.status(400).json({ error: 'One or more selected ingredients are invalid or unavailable.' });
    }

    const ingredientIds = [base._id, sauce._id, cheese._id, ...vegetables.map((v) => v._id)];
    const stockCheck = await validateStockAvailability([
      ...cart.items.map((i: { ingredientIds: string[]; quantity: number }) => ({
        ingredientIds: i.ingredientIds,
        quantity: i.quantity,
      })),
      { ingredientIds: ingredientIds.map(String), quantity: parsed.data.quantity },
    ]);

    if (!stockCheck.valid) {
      return res.status(409).json({
        error: `Insufficient ingredient stock: ${stockCheck.insufficient.map((x) => x.name).join(', ')}`,
        insufficient: stockCheck.insufficient,
      });
    }

    const unitPrice = calculateCustomPizzaUnitPrice({
      basePrice: base.price,
      saucePrice: sauce.price,
      cheesePrice: cheese.price,
      vegetablePrices: vegetables.map((v) => v.price),
    });

    cart.items.push({
      itemType: 'custom',
      name: parsed.data.name || `Custom ${base.name} Pizza`,
      imageUrl: '/src/assets/images/hero_artisan_pizza_1795954100732.jpg',
      quantity: parsed.data.quantity,
      unitPrice,
      customIngredients: {
        base: { ingredientId: base._id, name: base.name, price: base.price },
        sauce: { ingredientId: sauce._id, name: sauce.name, price: sauce.price },
        cheese: { ingredientId: cheese._id, name: cheese.name, price: cheese.price },
        vegetables: vegetables.map((v) => ({ ingredientId: v._id, name: v.name, price: v.price })),
      },
      ingredientIds,
    });

    await cart.save();
    return res.status(201).json(await buildCartResponse(userId));
  }

  return res.status(400).json({ error: 'Unsupported itemType.' });
}

export async function updateCartItemQuantity(req: AuthenticatedRequest, res: Response) {
  const parsed = updateQtySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Quantity must be between 1 and 20.' });
  }

  const userId = req.user!.userId;
  const cart = await Cart.findOne({ userId });
  if (!cart) {
    return res.status(404).json({ error: 'Cart not found.' });
  }

  const item = cart.items.find((i: { _id?: unknown }) => String(i._id) === req.params.itemId);
  if (!item) {
    return res.status(404).json({ error: 'Cart item not found.' });
  }

  const stockCheck = await validateStockAvailability(
    cart.items.map((i: { _id?: unknown; ingredientIds: string[]; quantity: number }) => ({
      ingredientIds: i.ingredientIds,
      quantity: String(i._id) === req.params.itemId ? parsed.data.quantity : i.quantity,
    }))
  );

  if (!stockCheck.valid) {
    return res.status(409).json({
      error: `Insufficient stock for ${stockCheck.insufficient.map((x) => x.name).join(', ')}`,
      insufficient: stockCheck.insufficient,
    });
  }

  item.quantity = parsed.data.quantity;
  await cart.save();
  return res.json(await buildCartResponse(userId));
}

export async function removeCartItem(req: AuthenticatedRequest, res: Response) {
  const userId = req.user!.userId;
  const cart = await Cart.findOne({ userId });
  if (!cart) {
    return res.json(await buildCartResponse(userId));
  }

  cart.items = cart.items.filter((i: { _id?: unknown }) => String(i._id) !== req.params.itemId);
  await cart.save();
  return res.json(await buildCartResponse(userId));
}

export async function clearCart(req: AuthenticatedRequest, res: Response) {
  const userId = req.user!.userId;
  await Cart.updateOne({ userId }, { $set: { items: [] } });
  return res.json(await buildCartResponse(userId));
}
