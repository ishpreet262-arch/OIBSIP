import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, ChefHat, Truck, Home, Clock, ShieldCheck, XCircle } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { useSocket } from '../hooks/useSocket';
import { useToast } from '../contexts/ToastContext';
import type { Order, OrderStatus } from '../types';

const PIPELINE_STEPS: Array<{ status: OrderStatus; label: string; icon: typeof Clock }> = [
  { status: 'Order Received', label: 'Order Received', icon: Clock },
  { status: 'In Kitchen', label: 'In Kitchen', icon: ChefHat },
  { status: 'Sent to Delivery', label: 'Sent to Delivery', icon: Truck },
  { status: 'Delivered', label: 'Delivered', icon: Home },
];

export default function OrderTrackingPage() {
  const { id } = useParams<{ id: string }>();
  const { socket } = useSocket();
  const { showToast } = useToast();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOrder = useCallback(() => {
    if (!id) return;
    api
      .get(`/orders/${id}`)
      .then((res) => setOrder(res.data.order))
      .catch((err) => setError(getApiErrorMessage(err, 'Order not found.')))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  // Real-time Socket.IO subscription + polling fallback every 15s
  useEffect(() => {
    if (!id) return;
    if (socket) {
      socket.emit('join_order', id);
      const onUpdate = (payload: {
        orderId: string;
        status: OrderStatus;
        paymentStatus: Order['paymentStatus'];
        statusHistory?: Order['statusHistory'];
      }) => {
        if (payload.orderId === id) {
          setOrder((prev) =>
            prev
              ? {
                  ...prev,
                  status: payload.status,
                  paymentStatus: payload.paymentStatus,
                  statusHistory: payload.statusHistory || prev.statusHistory,
                }
              : prev
          );
          showToast(`Live update: Order is now ${payload.status}`, 'info');
        }
      };
      socket.on('order:status_updated', onUpdate);

      const poll = setInterval(loadOrder, 15000);
      return () => {
        socket.emit('leave_order', id);
        socket.off('order:status_updated', onUpdate);
        clearInterval(poll);
      };
    }

    const poll = setInterval(loadOrder, 15000);
    return () => clearInterval(poll);
  }, [id, socket, loadOrder, showToast]);

  if (loading) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-12">
        <div className="h-72 bg-white border border-[#E7E5E4] rounded-xl animate-pulse" />
      </main>
    );
  }

  if (error || !order) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-bold text-[#1C1917]">Order Not Found</h1>
        <p className="text-sm text-[#57534E] mt-2">{error}</p>
        <Link
          to="/dashboard"
          className="inline-block mt-6 px-5 py-2.5 rounded-lg bg-[#1C1917] text-white text-sm font-semibold"
        >
          Back to My Orders
        </Link>
      </main>
    );
  }

  const currentIdx = PIPELINE_STEPS.findIndex((s) => s.status === order.status);
  const isCancelled = order.status === 'Cancelled';

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E7E5E4]">
        <div>
          <p className="text-xs text-[#78716C] font-mono-num">
            Order #{order.orderNumber} · Placed {new Date(order.createdAt).toLocaleString()}
          </p>
          <h1 className="font-display text-3xl font-bold text-[#1C1917] mt-1">
            {isCancelled ? 'Order Cancelled' : order.status}
          </h1>
        </div>
        <Link
          to="/dashboard"
          className="text-sm font-semibold text-[#C83222] hover:underline whitespace-nowrap shrink-0"
        >
          All Orders
        </Link>
      </div>

      {/* Visual Order Progress Bar */}
      <section className="bg-white border border-[#E7E5E4] rounded-xl p-6 sm:p-8">
        {isCancelled ? (
          <div className="flex items-center gap-3 text-[#B91C1C]">
            <XCircle className="w-6 h-6 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold text-base">This order has been cancelled</p>
              <p className="text-sm text-[#57534E] mt-0.5">
                Any reserved ingredients have been returned to kitchen inventory.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            {PIPELINE_STEPS.map((step, index) => {
              const Icon = step.icon;
              const isCompleted = currentIdx > index || order.status === 'Delivered';
              const isActive = currentIdx === index;

              return (
                <div
                  key={step.status}
                  className={`p-4 rounded-xl border ${
                    isActive
                      ? 'border-[#C83222] bg-[#C83222]/5'
                      : isCompleted
                      ? 'border-emerald-200 bg-emerald-50/50'
                      : 'border-[#E7E5E4] bg-[#FAF8F5]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Icon
                      className={`w-5 h-5 ${
                        isActive
                          ? 'text-[#C83222]'
                          : isCompleted
                          ? 'text-emerald-700'
                          : 'text-[#78716C]'
                      }`}
                      aria-hidden="true"
                    />
                    {isCompleted && !isActive && (
                      <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    )}
                  </div>
                  <p className="text-sm font-semibold text-[#1C1917] mt-3">{step.label}</p>
                  <p className="text-xs text-[#78716C] mt-0.5">
                    {isActive ? 'Current stage' : isCompleted ? 'Completed' : 'Upcoming'}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-7 bg-white border border-[#E7E5E4] rounded-xl p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#1C1917]">Order Items</h2>
          <ul className="divide-y divide-[#E7E5E4]">
            {order.items.map((item, idx) => (
              <li key={idx} className="py-4 flex items-start justify-between gap-4">
                <div>
                  <p className="font-semibold text-sm text-[#1C1917]">
                    <span className="font-mono-num">{item.quantity}×</span> {item.name}
                  </p>
                  {item.itemType === 'custom' && item.customIngredients?.base && (
                    <div className="text-xs text-[#57534E] mt-1 space-y-0.5">
                      <p>
                        Base: {item.customIngredients.base.name} · Sauce:{' '}
                        {item.customIngredients.sauce?.name} · Cheese:{' '}
                        {item.customIngredients.cheese?.name}
                      </p>
                      {(item.customIngredients.vegetables?.length || 0) > 0 && (
                        <p>
                          Veggies:{' '}
                          {item.customIngredients.vegetables.map((v) => v.name).join(', ')}
                        </p>
                      )}
                    </div>
                  )}
                </div>
                <span className="font-mono-num text-sm font-semibold text-[#1C1917]">
                  ₹{(item.unitPrice * item.quantity).toFixed(2)}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <aside className="lg:col-span-5 bg-white border border-[#E7E5E4] rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-xl font-bold text-[#1C1917]">Receipt & Delivery</h2>
            <p className="text-sm text-[#57534E] mt-2">{order.customerSnapshot.fullName}</p>
            <p className="text-xs text-[#78716C]">{order.customerSnapshot.phone}</p>
            <p className="text-sm text-[#1C1917] mt-2">{order.customerSnapshot.deliveryAddress}</p>
          </div>

          <dl className="space-y-2 text-sm pt-4 border-t border-[#E7E5E4]">
            <div className="flex justify-between text-[#57534E]">
              <dt>Subtotal</dt>
              <dd className="font-mono-num">₹{order.subtotal.toFixed(2)}</dd>
            </div>
            <div className="flex justify-between text-[#57534E]">
              <dt>GST (5%)</dt>
              <dd className="font-mono-num">₹{order.taxAmount.toFixed(2)}</dd>
            </div>
            <div className="flex justify-between text-[#57534E]">
              <dt>Delivery Fee</dt>
              <dd className="font-mono-num">
                {order.deliveryFee === 0 ? 'Free' : `₹${order.deliveryFee.toFixed(2)}`}
              </dd>
            </div>
            <div className="flex justify-between font-bold text-base text-[#1C1917] pt-2 border-t border-[#E7E5E4]">
              <dt>Total Paid</dt>
              <dd className="font-mono-num text-[#C83222]">₹{order.totalAmount.toFixed(2)}</dd>
            </div>
          </dl>

          <div className="pt-3 border-t border-[#E7E5E4] text-xs text-[#57534E] space-y-1">
            <div className="flex items-center gap-1.5 font-medium text-[#1C1917]">
              <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              <span className="capitalize">Payment Status: {order.paymentStatus}</span>
            </div>
            {order.razorpayPaymentId && (
              <p className="font-mono-num text-[#78716C]">
                Payment ID: {order.razorpayPaymentId}
              </p>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
