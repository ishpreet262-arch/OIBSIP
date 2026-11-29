import { useEffect, useState, useCallback } from 'react';
import { Search, Eye, X } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useSocket } from '../../hooks/useSocket';
import { useToast } from '../../contexts/ToastContext';
import AdminLayout from '../../components/AdminLayout';
import type { Order, OrderStatus } from '../../types';

const STATUS_OPTIONS: Array<'All' | OrderStatus> = [
  'All',
  'Order Received',
  'In Kitchen',
  'Sent to Delivery',
  'Delivered',
  'Cancelled',
];

const MUTABLE_STATUSES: OrderStatus[] = [
  'Order Received',
  'In Kitchen',
  'Sent to Delivery',
  'Delivered',
  'Cancelled',
];

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const { socket } = useSocket();
  const { showToast } = useToast();

  const fetchOrders = useCallback(() => {
    api
      .get('/admin/orders', { params: { status: statusFilter, search } })
      .then((res) => setOrders(res.data.orders || []))
      .catch((err) => showToast(getApiErrorMessage(err, 'Failed to fetch orders.'), 'error'))
      .finally(() => setLoading(false));
  }, [statusFilter, search, showToast]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    if (!socket) return;
    const onOrderChange = () => fetchOrders();
    socket.on('order:created', onOrderChange);
    socket.on('order:status_updated', onOrderChange);
    return () => {
      socket.off('order:created', onOrderChange);
      socket.off('order:status_updated', onOrderChange);
    };
  }, [socket, fetchOrders]);

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingId(orderId);
    try {
      const res = await api.patch(`/admin/orders/${orderId}/status`, { status: nextStatus });
      const updated = res.data.order as Order;
      setOrders((prev) => prev.map((o) => (o._id === orderId ? updated : o)));
      if (selectedOrder?._id === orderId) {
        setSelectedOrder(updated);
      }
      showToast(`Order ${updated.orderNumber} updated to "${nextStatus}".`, 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not update order status.'), 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <AdminLayout title="Order Management" breadcrumb="Admin / Orders">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {STATUS_OPTIONS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#1C1917] text-white'
                  : 'bg-white border border-[#E7E5E4] text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <label htmlFor="admin-order-search" className="sr-only">
            Search orders
          </label>
          <Search
            className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="admin-order-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Order #, name, email..."
            className="w-full pl-10 pr-4 py-2 rounded-lg bg-white border border-[#E7E5E4] text-sm focus:outline-none focus:ring-2 focus:ring-[#C83222]"
          />
        </div>
      </div>

      <div className="bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
        {loading ? (
          <div className="h-64 animate-pulse" />
        ) : orders.length === 0 ? (
          <div className="p-12 text-center text-sm text-[#78716C]">
            No orders match the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F5F2EC] border-b border-[#E7E5E4] text-xs text-[#57534E]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Order #</th>
                  <th className="py-3 px-4 font-semibold">Customer</th>
                  <th className="py-3 px-4 font-semibold">Items</th>
                  <th className="py-3 px-4 font-semibold">Payment</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Total</th>
                  <th className="py-3 px-4 font-semibold text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E5E4]">
                {orders.map((order) => (
                  <tr key={order._id} className="hover:bg-[#FAF8F5]">
                    <td className="py-3.5 px-4 font-mono-num font-semibold text-[#1C1917]">
                      {order.orderNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#1C1917]">{order.customerSnapshot.fullName}</p>
                      <p className="text-xs text-[#78716C]">{order.customerSnapshot.phone}</p>
                    </td>
                    <td className="py-3.5 px-4 max-w-xs truncate text-[#57534E]">
                      {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                    </td>
                    <td className="py-3.5 px-4 capitalize text-xs font-semibold">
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
                    <td className="py-3.5 px-4">
                      <label htmlFor={`status-${order._id}`} className="sr-only">
                        Order status for {order.orderNumber}
                      </label>
                      <select
                        id={`status-${order._id}`}
                        disabled={updatingId === order._id}
                        value={order.status}
                        onChange={(e) => handleStatusChange(order._id, e.target.value as OrderStatus)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#E7E5E4] bg-white text-xs font-medium text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#C83222]"
                      >
                        {MUTABLE_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-semibold">
                      ₹{order.totalAmount.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(order)}
                        aria-label={`View details for ${order.orderNumber}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#C83222] hover:underline cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Inspect</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Details Modal */}
      {selectedOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="bg-white rounded-xl border border-[#E7E5E4] max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E7E5E4]">
              <div>
                <p className="text-xs font-mono-num text-[#78716C]">{selectedOrder.orderNumber}</p>
                <h2 id="order-detail-title" className="font-display text-2xl font-bold text-[#1C1917]">
                  Order Details
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close order details"
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 rounded-lg hover:bg-[#F5F2EC]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-sm space-y-1">
              <p className="font-semibold text-[#1C1917]">{selectedOrder.customerSnapshot.fullName}</p>
              <p className="text-[#57534E]">
                {selectedOrder.customerSnapshot.email} · {selectedOrder.customerSnapshot.phone}
              </p>
              <p className="text-[#1C1917] pt-1">{selectedOrder.customerSnapshot.deliveryAddress}</p>
              {selectedOrder.customerSnapshot.notes && (
                <p className="text-xs text-[#78716C] italic">
                  Note: {selectedOrder.customerSnapshot.notes}
                </p>
              )}
            </div>

            <div className="border-t border-[#E7E5E4] pt-4 space-y-3">
              <h3 className="text-sm font-semibold text-[#1C1917]">Pizzas & Custom Ingredients</h3>
              {selectedOrder.items.map((item, idx) => (
                <div key={idx} className="bg-[#FAF8F5] rounded-lg p-3 text-sm">
                  <div className="flex justify-between font-semibold">
                    <span>
                      {item.quantity}× {item.name}
                    </span>
                    <span className="font-mono-num">
                      ₹{(item.unitPrice * item.quantity).toFixed(2)}
                    </span>
                  </div>
                  {item.itemType === 'custom' && item.customIngredients?.base && (
                    <div className="text-xs text-[#57534E] mt-1.5 space-y-0.5">
                      <p>Base: {item.customIngredients.base.name}</p>
                      <p>Sauce: {item.customIngredients.sauce?.name}</p>
                      <p>Cheese: {item.customIngredients.cheese?.name}</p>
                      <p>
                        Vegetables:{' '}
                        {(item.customIngredients.vegetables?.length || 0) > 0
                          ? item.customIngredients.vegetables.map((v) => v.name).join(', ')
                          : 'None'}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="border-t border-[#E7E5E4] pt-4 flex items-center justify-between text-sm">
              <span className="text-[#57534E] capitalize">
                Payment: <strong className="text-[#1C1917]">{selectedOrder.paymentStatus}</strong>
                {selectedOrder.razorpayPaymentId && (
                  <span className="font-mono-num text-xs ml-2">({selectedOrder.razorpayPaymentId})</span>
                )}
              </span>
              <span className="font-mono-num text-lg font-bold text-[#C83222]">
                ₹{selectedOrder.totalAmount.toFixed(2)}
              </span>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
