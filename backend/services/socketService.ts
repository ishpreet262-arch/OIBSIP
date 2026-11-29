import { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { Order } from '../models/Order';

let io: SocketIOServer | null = null;

interface TokenPayload {
  userId: string;
  role: 'user' | 'admin';
  email: string;
}

function parseCookies(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

export function initSocketIO(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: true,
      credentials: true,
    },
    path: '/socket.io',
  });

  io.use((socket: Socket, next) => {
    try {
      const authToken = socket.handshake.auth?.token as string | undefined;
      const cookies = parseCookies(socket.handshake.headers.cookie);
      const token = authToken || cookies.fornace_token;
      if (token) {
        const decoded = jwt.verify(token, env.jwtSecret) as TokenPayload;
        socket.data.user = decoded;
      }
      next();
    } catch {
      next();
    }
  });

  io.on('connection', (socket: Socket) => {
    const user = socket.data.user as TokenPayload | undefined;
    if (user?.userId) {
      socket.join(`user:${user.userId}`);
      if (user.role === 'admin') {
        socket.join('admin:room');
      }
    }

    socket.on('join_order', async (orderId: string) => {
      if (!user?.userId || typeof orderId !== 'string' || !/^[0-9a-fA-F]{24}$/.test(orderId)) {
        return;
      }
      if (user.role === 'admin') {
        socket.join(`order:${orderId}`);
        return;
      }
      const order = await Order.findOne({ _id: orderId, userId: user.userId }).select('_id').lean();
      if (order) {
        socket.join(`order:${orderId}`);
      }
    });

    socket.on('leave_order', (orderId: string) => {
      if (typeof orderId === 'string') {
        socket.leave(`order:${orderId}`);
      }
    });
  });

  return io;
}

export function getIO(): SocketIOServer | null {
  return io;
}

export function emitOrderUpdate(order: {
  _id: unknown;
  userId: unknown;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  updatedAt?: Date;
  statusHistory?: Array<{ status: string; updatedAt: Date; note?: string }>;
}) {
  if (!io) return;
  const orderIdStr = String(order._id);
  const userIdStr = String(order.userId);
  const payload = {
    orderId: orderIdStr,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    updatedAt: order.updatedAt || new Date(),
    statusHistory: order.statusHistory || [],
  };

  io.to(`order:${orderIdStr}`).emit('order:status_updated', payload);
  io.to(`user:${userIdStr}`).emit('order:status_updated', payload);
  io.to('admin:room').emit('order:status_updated', payload);
}

export function emitNewOrderToAdmin(order: unknown) {
  if (!io) return;
  io.to('admin:room').emit('order:created', order);
}

export function emitInventoryAlertToAdmin(payload: unknown) {
  if (!io) return;
  io.to('admin:room').emit('inventory:low_stock', payload);
}
