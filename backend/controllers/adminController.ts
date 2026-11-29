import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User';
import { Order } from '../models/Order';
import { Ingredient } from '../models/Ingredient';
import { InventoryTransaction } from '../models/InventoryTransaction';
import { AlertLog } from '../models/AlertLog';
import { validatePasswordStrength } from '../utils/pricing';
import { attachAuthCookie, serializeUser, signJwtToken } from './authController';
import { AuthenticatedRequest } from '../middleware/auth';
import { emitOrderUpdate } from '../services/socketService';
import { checkLowStockAndNotify, restoreInventoryForOrder } from '../services/inventoryService';

const adminLoginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

const adminBootstrapSchema = z.object({
  fullName: z.string().trim().min(2).max(100).default('Kitchen Administrator'),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().regex(/^[+\d\s()-]{7,20}$/).default('+91 9876543210'),
  password: z.string(),
  confirmPassword: z.string(),
});

const updateStatusSchema = z.object({
  status: z.enum(['Order Received', 'In Kitchen', 'Sent to Delivery', 'Delivered', 'Cancelled']),
  note: z.string().trim().max(200).optional(),
});

const createIngredientSchema = z.object({
  name: z.string().trim().min(2).max(80),
  category: z.enum(['base', 'sauce', 'cheese', 'vegetable']),
  description: z.string().trim().max(240).optional().default(''),
  price: z.number().min(0),
  stockQuantity: z.number().min(0),
  unit: z.string().trim().min(1).max(20),
  minThreshold: z.number().min(0),
  isAvailable: z.boolean().optional().default(true),
});

const updateIngredientSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(240).optional(),
  price: z.number().min(0).optional(),
  stockQuantity: z.number().min(0).optional(),
  unit: z.string().trim().min(1).max(20).optional(),
  minThreshold: z.number().min(0).optional(),
  isAvailable: z.boolean().optional(),
  reason: z.string().trim().max(150).optional(),
});

export async function getBootstrapStatus(_req: Request, res: Response) {
  const adminCount = await User.countDocuments({ role: 'admin' });
  return res.json({ needsSetup: adminCount === 0 });
}

export async function bootstrapAdmin(req: Request, res: Response) {
  const adminCount = await User.countDocuments({ role: 'admin' });
  if (adminCount > 0) {
    return res.status(403).json({ error: 'Administrator account already initialized. Use admin login.' });
  }

  const parsed = adminBootstrapSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid setup fields.' });
  }

  const { fullName, email, phone, password, confirmPassword } = parsed.data;
  if (password !== confirmPassword) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }

  const strength = validatePasswordStrength(password);
  if (!strength.valid) {
    return res.status(400).json({ error: strength.message });
  }

  const existingEmail = await User.findOne({ email }).lean();
  if (existingEmail) {
    return res.status(409).json({ error: 'This email is already registered as a customer account.' });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const admin = await User.create({
    fullName,
    email,
    phone,
    passwordHash,
    role: 'admin',
    isVerified: true,
  });

  const token = signJwtToken(admin);
  attachAuthCookie(req, res, token);

  return res.status(201).json({
    accessToken: token,
    user: serializeUser(admin),
    message: 'Administrator account initialized.',
  });
}

export async function adminLogin(req: Request, res: Response) {
  const parsed = adminLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Valid email and password are required.' });
  }

  const admin = await User.findOne({ email: parsed.data.email }).select('+passwordHash');
  if (!admin || admin.role !== 'admin') {
    return res.status(401).json({ error: 'Invalid administrator credentials.' });
  }

  const valid = await bcrypt.compare(parsed.data.password, admin.passwordHash);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid administrator credentials.' });
  }

  const token = signJwtToken(admin);
  attachAuthCookie(req, res, token);

  return res.json({
    accessToken: token,
    user: serializeUser(admin),
  });
}

export async function getAdminOverview(_req: AuthenticatedRequest, res: Response) {
  const [totalOrders, pendingOrders, completedOrders, paidOrders, lowStockItems, recentOrders, alertLogs] =
    await Promise.all([
      Order.countDocuments({}),
      Order.countDocuments({ status: { $in: ['Order Received', 'In Kitchen', 'Sent to Delivery'] } }),
      Order.countDocuments({ status: 'Delivered' }),
      Order.find({ paymentStatus: 'paid' }).select('totalAmount').lean(),
      Ingredient.find({ $expr: { $lte: ['$stockQuantity', '$minThreshold'] } })
        .sort({ stockQuantity: 1 })
        .lean(),
      Order.find({}).sort({ createdAt: -1 }).limit(8).lean(),
      AlertLog.find({}).sort({ sentAt: -1 }).limit(10).lean(),
    ]);

  const totalSales = paidOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);

  return res.json({
    metrics: {
      totalOrders,
      pendingOrders,
      completedOrders,
      totalSales: Math.round(totalSales * 100) / 100,
      lowStockCount: lowStockItems.length,
    },
    lowStockItems,
    recentOrders,
    alertLogs,
  });
}

export async function getAllOrders(req: AuthenticatedRequest, res: Response) {
  const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

  const filter: Record<string, unknown> = {};
  if (status && status !== 'All') {
    filter.status = status;
  }
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [
      { orderNumber: regex },
      { 'customerSnapshot.fullName': regex },
      { 'customerSnapshot.email': regex },
      { 'customerSnapshot.phone': regex },
    ];
  }

  const orders = await Order.find(filter).sort({ createdAt: -1 }).lean();
  return res.json({ orders });
}

export async function updateOrderStatus(req: AuthenticatedRequest, res: Response) {
  const parsed = updateStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid status value.' });
  }

  const order = await Order.findById(req.params.id);
  if (!order) {
    return res.status(404).json({ error: 'Order not found.' });
  }

  const { status, note } = parsed.data;
  if (order.status === 'Delivered' && status === 'Cancelled') {
    return res.status(400).json({ error: 'Delivered orders cannot be cancelled.' });
  }

  order.status = status;
  order.statusHistory.push({
    status,
    updatedAt: new Date(),
    note: note || `Status updated to ${status} by administrator`,
  });

  if (status === 'Cancelled' && order.inventoryDeducted && !order.inventoryRestored) {
    await restoreInventoryForOrder(String(order._id), 'Cancelled by administrator');
    order.inventoryRestored = true;
    if (order.paymentStatus === 'paid') {
      order.paymentStatus = 'refunded';
    }
  }

  await order.save();
  emitOrderUpdate(order);

  return res.json({ order });
}

export async function getAllInventory(_req: AuthenticatedRequest, res: Response) {
  const [ingredients, transactions, alertLogs] = await Promise.all([
    Ingredient.find({}).sort({ category: 1, name: 1 }).lean(),
    InventoryTransaction.find({}).sort({ createdAt: -1 }).limit(50).lean(),
    AlertLog.find({}).sort({ sentAt: -1 }).limit(20).lean(),
  ]);

  return res.json({ ingredients, transactions, alertLogs });
}

export async function createInventoryItem(req: AuthenticatedRequest, res: Response) {
  const parsed = createIngredientSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid ingredient fields.' });
  }

  const slug = `${parsed.data.category}-${parsed.data.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}`;

  const existing = await Ingredient.findOne({ slug }).lean();
  if (existing) {
    return res.status(409).json({ error: 'An ingredient with a matching name already exists.' });
  }

  const created = await Ingredient.create({
    ...parsed.data,
    slug,
    imageKey: `${parsed.data.category}_custom`,
  });

  await InventoryTransaction.create({
    ingredientId: created._id,
    ingredientName: created.name,
    category: created.category,
    changeType: 'restock',
    quantityDelta: created.stockQuantity,
    previousStock: 0,
    newStock: created.stockQuantity,
    reason: 'Initial inventory item created by admin',
    performedBy: req.user!.userId,
  });

  return res.status(201).json({ ingredient: created });
}

export async function updateInventoryItem(req: AuthenticatedRequest, res: Response) {
  const parsed = updateIngredientSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update payload.' });
  }

  const ingredient = await Ingredient.findById(req.params.id);
  if (!ingredient) {
    return res.status(404).json({ error: 'Ingredient not found.' });
  }

  const previousStock = ingredient.stockQuantity;
  const { reason, ...updates } = parsed.data;

  Object.assign(ingredient, updates);
  // Clear alert cooldown if restocked above threshold
  if (ingredient.stockQuantity > ingredient.minThreshold) {
    ingredient.lastLowStockAlertAt = null;
  }
  await ingredient.save();

  if (typeof updates.stockQuantity === 'number' && updates.stockQuantity !== previousStock) {
    const delta = updates.stockQuantity - previousStock;
    await InventoryTransaction.create({
      ingredientId: ingredient._id,
      ingredientName: ingredient.name,
      category: ingredient.category,
      changeType: delta > 0 ? 'restock' : 'adjust',
      quantityDelta: delta,
      previousStock,
      newStock: updates.stockQuantity,
      reason: reason || 'Manual stock adjustment by admin',
      performedBy: req.user!.userId,
    });
  }

  if (ingredient.stockQuantity <= ingredient.minThreshold) {
    checkLowStockAndNotify([String(ingredient._id)]).catch(() => {});
  }

  return res.json({ ingredient });
}

export async function deleteInventoryItem(req: AuthenticatedRequest, res: Response) {
  const ingredient = await Ingredient.findById(req.params.id);
  if (!ingredient) {
    return res.status(404).json({ error: 'Ingredient not found.' });
  }

  // Prevent unsafe deletion if active orders or signature pizzas reference this ingredient
  const { Pizza } = await import('../models/Pizza');
  const referencedInPizza = await Pizza.exists({
    $or: [
      { 'defaultIngredients.baseId': ingredient._id },
      { 'defaultIngredients.sauceId': ingredient._id },
      { 'defaultIngredients.cheeseId': ingredient._id },
      { 'defaultIngredients.vegetableIds': ingredient._id },
    ],
  });

  if (referencedInPizza) {
    return res.status(409).json({
      error: 'Cannot delete an ingredient linked to a signature menu pizza. Set it unavailable instead.',
    });
  }

  await Ingredient.deleteOne({ _id: ingredient._id });
  return res.json({ message: `${ingredient.name} removed from inventory.` });
}

export async function triggerLowStockCheck(_req: AuthenticatedRequest, res: Response) {
  const alerted = await checkLowStockAndNotify();
  return res.json({
    alertedCount: alerted,
    message:
      alerted > 0
        ? `Dispatched ${alerted} low-stock email alert(s).`
        : 'All ingredients are above threshold or already alerted within the cooldown window.',
  });
}
