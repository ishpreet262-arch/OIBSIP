import { Response } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { Cart } from '../models/Cart';
import { Order } from '../models/Order';
import { Payment } from '../models/Payment';
import { Pizza } from '../models/Pizza';
import { Ingredient } from '../models/Ingredient';
import { User } from '../models/User';
import { AuthenticatedRequest } from '../middleware/auth';
import { calculateCustomPizzaUnitPrice, calculateOrderTotals } from '../utils/pricing';
import {
  deductInventoryForOrder,
  restoreInventoryForOrder,
  validateStockAvailability,
} from '../services/inventoryService';
import {
  createRazorpayOrder,
  generateSandboxSignature,
  verifyRazorpaySignature,
} from '../services/razorpayService';
import { emitNewOrderToAdmin, emitOrderUpdate } from '../services/socketService';

const checkoutSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(100),
  phone: z.string().trim().regex(/^[+\d\s()-]{7,20}$/, 'Valid phone number is required.'),
  deliveryAddress: z.string().trim().min(8, 'Complete delivery address is required.').max(300),
  notes: z.string().trim().max(240).optional().default(''),
  idempotencyKey: z.string().trim().min(8).max(80).optional(),
});

const verifyPaymentSchema = z.object({
  orderId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  razorpayOrderId: z.string().min(4),
  razorpayPaymentId: z.string().min(4),
  razorpaySignature: z.string().min(8),
});

const failPaymentSchema = z.object({
  orderId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  reason: z.string().trim().max(200).optional().default('Payment cancelled by user'),
});

export async function checkoutOrder(req: AuthenticatedRequest, res: Response) {
  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid checkout details.' });
  }

  const userId = req.user!.userId;
  const { fullName, phone, deliveryAddress, notes, idempotencyKey } = parsed.data;

  if (idempotencyKey) {
    const existingOrder = await Order.findOne({ userId, idempotencyKey }).lean();
    if (existingOrder) {
      const existingPayment = await Payment.findOne({ orderId: existingOrder._id }).lean();
      return res.status(200).json({
        order: existingOrder,
        payment: existingPayment,
        razorpay: {
          razorpayOrderId: existingOrder.razorpayOrderId,
          amountPaise: existingPayment?.amountPaise || Math.round(existingOrder.totalAmount * 100),
          currency: 'INR',
          mode: existingPayment?.mode || 'razorpay_test_simulator',
        },
      });
    }
  }

  const [cart, user] = await Promise.all([
    Cart.findOne({ userId }),
    User.findById(userId).lean(),
  ]);

  if (!cart || cart.items.length === 0) {
    return res.status(400).json({ error: 'Your cart is empty.' });
  }

  // Re-verify authoritative prices and ingredients from MongoDB on the server
  const verifiedItems = [];
  for (const cartItem of cart.items) {
    if (cartItem.itemType === 'standard' && cartItem.pizzaId) {
      const pizza = await Pizza.findById(cartItem.pizzaId).lean();
      if (!pizza || !pizza.isAvailable) {
        return res.status(409).json({ error: `${cartItem.name} is no longer available.` });
      }
      const ingredientIds = [
        pizza.defaultIngredients.baseId,
        pizza.defaultIngredients.sauceId,
        pizza.defaultIngredients.cheeseId,
        ...(pizza.defaultIngredients.vegetableIds || []),
      ].filter(Boolean);

      verifiedItems.push({
        itemType: 'standard' as const,
        pizzaId: pizza._id,
        name: pizza.name,
        imageUrl: pizza.imageUrl,
        quantity: cartItem.quantity,
        unitPrice: pizza.price,
        ingredientIds,
      });
    } else if (cartItem.itemType === 'custom' && cartItem.customIngredients) {
      const ci = cartItem.customIngredients;
      const vegIds = (ci.vegetables || []).map((v: { ingredientId: unknown }) => v.ingredientId);
      const [base, sauce, cheese, veggies] = await Promise.all([
        Ingredient.findById(ci.base.ingredientId).lean(),
        Ingredient.findById(ci.sauce.ingredientId).lean(),
        Ingredient.findById(ci.cheese.ingredientId).lean(),
        vegIds.length > 0 ? Ingredient.find({ _id: { $in: vegIds } }).lean() : Promise.resolve([]),
      ]);
      if (!base || !sauce || !cheese || veggies.length !== vegIds.length) {
        return res.status(409).json({ error: `Custom pizza "${cartItem.name}" contains unavailable ingredients.` });
      }
      const unitPrice = calculateCustomPizzaUnitPrice({
        basePrice: base.price,
        saucePrice: sauce.price,
        cheesePrice: cheese.price,
        vegetablePrices: veggies.map((v) => v.price),
      });

      verifiedItems.push({
        itemType: 'custom' as const,
        name: cartItem.name,
        imageUrl: cartItem.imageUrl,
        quantity: cartItem.quantity,
        unitPrice,
        customIngredients: {
          base: { ingredientId: base._id, name: base.name, price: base.price },
          sauce: { ingredientId: sauce._id, name: sauce.name, price: sauce.price },
          cheese: { ingredientId: cheese._id, name: cheese.name, price: cheese.price },
          vegetables: veggies.map((v) => ({ ingredientId: v._id, name: v.name, price: v.price })),
        },
        ingredientIds: [base._id, sauce._id, cheese._id, ...veggies.map((v) => v._id)],
      });
    }
  }

  const stockCheck = await validateStockAvailability(
    verifiedItems.map((i) => ({ ingredientIds: i.ingredientIds, quantity: i.quantity }))
  );

  if (!stockCheck.valid) {
    return res.status(409).json({
      error: `Out of stock: ${stockCheck.insufficient.map((x) => `${x.name} (need ${x.required}, left ${x.available})`).join('; ')}`,
      insufficient: stockCheck.insufficient,
    });
  }

  const totals = calculateOrderTotals(
    verifiedItems.map((i) => ({ unitPrice: i.unitPrice, quantity: i.quantity }))
  );

  const orderNumber = `FRN-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;
  const rzp = await createRazorpayOrder({
    amountPaise: totals.amountInPaise,
    receipt: orderNumber,
  });

  const order = await Order.create({
    orderNumber,
    userId,
    customerSnapshot: {
      fullName,
      email: user?.email || req.user!.email,
      phone,
      deliveryAddress,
      notes,
    },
    items: verifiedItems,
    subtotal: totals.subtotal,
    taxRate: totals.taxRate,
    taxAmount: totals.taxAmount,
    deliveryFee: totals.deliveryFee,
    totalAmount: totals.totalAmount,
    status: 'Order Received',
    paymentStatus: 'pending',
    inventoryDeducted: false,
    inventoryRestored: false,
    razorpayOrderId: rzp.razorpayOrderId,
    ...(idempotencyKey ? { idempotencyKey } : {}),
    statusHistory: [{ status: 'Order Received', updatedAt: new Date(), note: 'Order initiated' }],
  });

  try {
    // Reserve & deduct inventory atomically on order creation to prevent overselling
    await deductInventoryForOrder(String(order._id));
  } catch (stockErr) {
    await Order.deleteOne({ _id: order._id });
    return res.status(409).json({
      error: stockErr instanceof Error ? stockErr.message : 'Insufficient inventory stock.',
    });
  }

  const payment = await Payment.create({
    orderId: order._id,
    userId,
    razorpayOrderId: rzp.razorpayOrderId,
    amountPaise: rzp.amountPaise,
    currency: rzp.currency,
    status: 'created',
    mode: rzp.mode,
  });

  return res.status(201).json({
    order,
    payment,
    razorpay: {
      razorpayOrderId: rzp.razorpayOrderId,
      amountPaise: rzp.amountPaise,
      currency: rzp.currency,
      mode: rzp.mode,
      publicKeyId: rzp.publicKeyId,
    },
  });
}

export async function authorizeSandboxPayment(req: AuthenticatedRequest, res: Response) {
  const orderId = req.params.orderId;
  const order = await Order.findOne({ _id: orderId, userId: req.user!.userId });
  if (!order) {
    return res.status(404).json({ error: 'Order not found.' });
  }
  if (order.paymentStatus === 'paid') {
    return res.status(409).json({ error: 'Order has already been paid.' });
  }
  const payment = await Payment.findOne({ orderId: order._id });
  if (!payment || payment.mode !== 'razorpay_test_simulator') {
    return res.status(400).json({ error: 'Sandbox authorization is only available in test simulator mode.' });
  }

  const razorpayPaymentId = `pay_test_${crypto.randomBytes(6).toString('hex')}`;
  const razorpaySignature = generateSandboxSignature(payment.razorpayOrderId, razorpayPaymentId);

  return res.json({
    razorpayOrderId: payment.razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
  });
}

export async function verifyPayment(req: AuthenticatedRequest, res: Response) {
  const parsed = verifyPaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payment verification payload.' });
  }

  const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = parsed.data;
  const userId = req.user!.userId;

  const order = await Order.findOne({ _id: orderId, userId });
  if (!order) {
    return res.status(404).json({ error: 'Order not found.' });
  }

  // Prevent duplicate payment processing
  if (order.paymentStatus === 'paid') {
    return res.json({ order, message: 'Payment already verified.' });
  }

  const payment = await Payment.findOne({ orderId: order._id, razorpayOrderId });
  if (!payment) {
    return res.status(404).json({ error: 'Payment record not found.' });
  }

  const isSignatureValid = verifyRazorpaySignature({
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    mode: payment.mode,
  });

  if (!isSignatureValid) {
    payment.status = 'failed';
    payment.failureReason = 'Invalid Razorpay signature';
    await payment.save();

    order.paymentStatus = 'failed';
    order.status = 'Cancelled';
    order.statusHistory.push({
      status: 'Cancelled',
      updatedAt: new Date(),
      note: 'Payment signature verification failed',
    });
    await order.save();
    const { restored } = await restoreInventoryForOrder(String(order._id), 'Payment signature verification failed');
    if (restored) {
      order.inventoryRestored = true;
    }

    return res.status(400).json({ error: 'Payment signature verification failed.' });
  }

  // Ensure inventory was deducted (idempotent guard)
  if (!order.inventoryDeducted) {
    await deductInventoryForOrder(String(order._id));
  }

  payment.razorpayPaymentId = razorpayPaymentId;
  payment.razorpaySignature = razorpaySignature;
  payment.status = 'captured';
  payment.verifiedAt = new Date();
  await payment.save();

  order.paymentStatus = 'paid';
  order.razorpayPaymentId = razorpayPaymentId;
  order.statusHistory.push({
    status: 'Order Received',
    updatedAt: new Date(),
    note: `Payment verified (${razorpayPaymentId})`,
  });
  await order.save();

  // Clear user cart after verified payment
  await Cart.updateOne({ userId }, { $set: { items: [] } });

  emitNewOrderToAdmin(order);
  emitOrderUpdate(order);

  return res.json({
    order,
    payment,
    message: 'Payment verified and order confirmed!',
  });
}

export async function handlePaymentFailed(req: AuthenticatedRequest, res: Response) {
  const parsed = failPaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid failure report.' });
  }

  const order = await Order.findOne({ _id: parsed.data.orderId, userId: req.user!.userId });
  if (!order) {
    return res.status(404).json({ error: 'Order not found.' });
  }

  if (order.paymentStatus === 'paid') {
    return res.status(409).json({ error: 'Cannot cancel a paid order via payment-failed endpoint.' });
  }

  if (order.paymentStatus !== 'failed') {
    order.paymentStatus = 'failed';
    order.status = 'Cancelled';
    order.statusHistory.push({
      status: 'Cancelled',
      updatedAt: new Date(),
      note: parsed.data.reason,
    });
    await order.save();

    await Payment.updateOne(
      { orderId: order._id },
      { $set: { status: 'failed', failureReason: parsed.data.reason } }
    );

    const { restored } = await restoreInventoryForOrder(String(order._id), parsed.data.reason);
    if (restored) {
      order.inventoryRestored = true;
    }
    emitOrderUpdate(order);
  }

  return res.json({ order, message: 'Order cancelled and reserved stock restored.' });
}

export async function getMyOrders(req: AuthenticatedRequest, res: Response) {
  const orders = await Order.find({ userId: req.user!.userId })
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ orders });
}

export async function getOrderById(req: AuthenticatedRequest, res: Response) {
  const order = await Order.findOne({
    _id: req.params.id,
    userId: req.user!.userId,
  }).lean();

  if (!order) {
    return res.status(404).json({ error: 'Order not found.' });
  }

  const payment = await Payment.findOne({ orderId: order._id }).lean();
  return res.json({ order, payment });
}
