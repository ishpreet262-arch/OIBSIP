import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Package } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../hooks/useSocket';
import { useToast } from '../contexts/ToastContext';
import type { Order } from '../types';

export default function UserDashboardPage() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const { showToast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchOrders = useCallback(() => {
    api
      .get('/orders')
      .then((res) => setOrders(res.data.orders || []))
      .catch((err) => showToast(getApiErrorMessage(err, 'Could not load orders.'), 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    if (!socket) return;
    const handleStatusUpdate = (payload: {
      orderId: string;
      status: Order['status'];
      paymentStatus: Order['paymentStatus'];
      statusHistory?: Order['statusHistory'];
    }) => {
      setOrders((prev) =>
        prev.map((o) =>
          o._id === payload.orderId
            ? {
                ...o,
                status: payload.status,
                paymentStatus: payload.paymentStatus,
                statusHistory: payload.statusHistory || o.statusHistory,
              }
            : o
        )
      );
      showToast(`Order updated: ${payload.status}`, 'info');
    };

    socket.on('order:status_updated', handleStatusUpdate);
    return () => {
      socket.off('order:status_updated', handleStatusUpdate);
    };
  }, [socket, showToast]);

  const activeOrders = orders.filter(
    (o) => o.paymentStatus === 'paid' && !['Delivered', 'Cancelled'].includes(o.status)
  );

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E7E5E4]">
        <div>
          <p className="text-xs font-medium text-[#78716C]">
            Customer Dashboard · {user?.isVerified ? 'Email Verified' : 'Email Pending Verification'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917] mt-1">
            Welcome back, {user?.fullName}
          </h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/menu"
            className="px-4 py-2.5 rounded-lg border border-[#E7E5E4] bg-white hover:bg-[#F5F2EC] text-sm font-semibold text-[#1C1917] whitespace-nowrap shrink-0"
          >
            Order Pizza
          </Link>
          <Link
            to="/build-pizza"
            className="px-4 py-2.5 rounded-lg bg-[#C83222] hover:bg-[#A62618] text-white text-sm font-semibold whitespace-nowrap shrink-0"
          >
            Build Custom Pizza
          </Link>
        </div>
      </div>

      {/* Active Orders Section */}
      {activeOrders.length > 0 && (
        <section className="mt-8">
          <h2 className="font-display text-xl font-bold text-[#1C1917] mb-4">
            Active Kitchen Orders
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeOrders.map((order) => (
              <div
                key={order._id}
                className="bg-white border border-[#E7E5E4] rounded-xl p-5 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#78716C]">
                    <span className="font-mono-num font-semibold text-[#1C1917]">
                      {order.orderNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{order.items.reduce((s, i) => s + i.quantity, 0)} pizza(s)</span>
                  </div>
                  <p className="font-display text-lg font-bold text-[#C83222] mt-1">{order.status}</p>
                  <p className="font-mono-num text-sm text-[#57534E] mt-0.5">
                    ₹{order.totalAmount.toFixed(2)}
                  </p>
                </div>

                <Link
                  to={`/orders/${order._id}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1C1917] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  <span>Track Live</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Full Order History */}
      <section className="mt-10">
        <h2 className="font-display text-xl font-bold text-[#1C1917] mb-4">Order History</h2>

        {loading ? (
          <div className="h-48 bg-white border border-[#E7E5E4] rounded-xl animate-pulse" />
        ) : orders.length === 0 ? (
          <div className="bg-white border border-[#E7E5E4] rounded-xl p-12 text-center">
            <Package className="w-10 h-10 text-[#78716C] mx-auto mb-3" aria-hidden="true" />
            <h3 className="font-display text-xl font-semibold text-[#1C1917]">No orders yet</h3>
            <p className="text-sm text-[#57534E] mt-1">
              Your completed and active orders will appear here with real-time tracking.
            </p>
            <Link
              to="/menu"
              className="inline-block mt-5 px-5 py-2.5 rounded-lg bg-[#C83222] text-white text-sm font-semibold"
            >
              Explore Signature Pizzas
            </Link>
          </div>
        ) : (
          <div className="bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F5F2EC] border-b border-[#E7E5E4] text-xs text-[#57534E]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Order</th>
                    <th className="py-3 px-4 font-semibold">Date</th>
                    <th className="py-3 px-4 font-semibold">Items</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Payment</th>
                    <th className="py-3 px-4 font-semibold text-right">Total</th>
                    <th className="py-3 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E5E4]">
                  {orders.map((order) => (
                    <tr key={order._id} className="hover:bg-[#FAF8F5]">
                      <td className="py-3.5 px-4 font-mono-num font-semibold text-[#1C1917]">
                        {order.orderNumber}
                      </td>
                      <td className="py-3.5 px-4 text-[#57534E] font-mono-num text-xs">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          {new Date(order.createdAt).toLocaleDateString()}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-[#1C1917] max-w-xs truncate">
                        {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-[#1C1917]">{order.status}</td>
                      <td className="py-3.5 px-4 capitalize text-xs font-medium">
                        <span
                          className={
                            order.paymentStatus === 'paid'
                              ? 'text-emerald-700'
                              : order.paymentStatus === 'failed'
                              ? 'text-[#B91C1C]'
                              : 'text-amber-700'
                          }
                        >
                          {order.paymentStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[#1C1917]">
                        ₹{order.totalAmount.toFixed(2)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <Link
                          to={`/orders/${order._id}`}
                          className="text-xs font-semibold text-[#C83222] hover:underline"
                        >
                          View Details
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
