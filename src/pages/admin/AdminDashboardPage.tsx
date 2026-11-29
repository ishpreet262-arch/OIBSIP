import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BellRing, RefreshCw } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useSocket } from '../../hooks/useSocket';
import { useToast } from '../../contexts/ToastContext';
import AdminLayout from '../../components/AdminLayout';
import type { AlertLog, Ingredient, Order } from '../../types';

interface OverviewResponse {
  metrics: {
    totalOrders: number;
    pendingOrders: number;
    completedOrders: number;
    totalSales: number;
    lowStockCount: number;
  };
  lowStockItems: Ingredient[];
  recentOrders: Order[];
  alertLogs: AlertLog[];
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkingAlerts, setCheckingAlerts] = useState(false);

  const { socket } = useSocket();
  const { showToast } = useToast();

  const fetchOverview = useCallback(() => {
    api
      .get('/admin/overview')
      .then((res) => setData(res.data))
      .catch((err) => showToast(getApiErrorMessage(err, 'Failed to load dashboard.'), 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  useEffect(() => {
    if (!socket) return;
    const onNewOrder = () => {
      showToast('New paid order received in kitchen!', 'info');
      fetchOverview();
    };
    const onStatusUpdate = () => fetchOverview();
    const onLowStock = () => {
      showToast('Low-stock alert triggered for kitchen ingredients.', 'error');
      fetchOverview();
    };

    socket.on('order:created', onNewOrder);
    socket.on('order:status_updated', onStatusUpdate);
    socket.on('inventory:low_stock', onLowStock);

    return () => {
      socket.off('order:created', onNewOrder);
      socket.off('order:status_updated', onStatusUpdate);
      socket.off('inventory:low_stock', onLowStock);
    };
  }, [socket, fetchOverview, showToast]);

  const handleRunLowStockCheck = async () => {
    setCheckingAlerts(true);
    try {
      const res = await api.post('/admin/inventory/check-alerts');
      showToast(res.data.message, res.data.alertedCount > 0 ? 'info' : 'success');
      fetchOverview();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to run low-stock check.'), 'error');
    } finally {
      setCheckingAlerts(false);
    }
  };

  return (
    <AdminLayout
      title="Operations Overview"
      breadcrumb="Admin / Overview"
      actions={
        <button
          type="button"
          onClick={handleRunLowStockCheck}
          disabled={checkingAlerts}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1C1917] hover:bg-[#C83222] disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${checkingAlerts ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{checkingAlerts ? 'Checking...' : 'Check Low Stock Alerts'}</span>
        </button>
      }
    >
      {loading || !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="h-28 bg-white border border-[#E7E5E4] rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          {/* 5 KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white border border-[#E7E5E4] rounded-xl p-5">
              <p className="text-xs font-medium text-[#78716C]">Total Orders</p>
              <p className="font-mono-num text-3xl font-bold text-[#1C1917] mt-2">
                {data.metrics.totalOrders}
              </p>
            </div>
            <div className="bg-white border border-[#E7E5E4] rounded-xl p-5">
              <p className="text-xs font-medium text-[#78716C]">Pending Kitchen</p>
              <p className="font-mono-num text-3xl font-bold text-amber-700 mt-2">
                {data.metrics.pendingOrders}
              </p>
            </div>
            <div className="bg-white border border-[#E7E5E4] rounded-xl p-5">
              <p className="text-xs font-medium text-[#78716C]">Completed</p>
              <p className="font-mono-num text-3xl font-bold text-emerald-700 mt-2">
                {data.metrics.completedOrders}
              </p>
            </div>
            <div className="bg-white border border-[#E7E5E4] rounded-xl p-5">
              <p className="text-xs font-medium text-[#78716C]">Total Sales</p>
              <p className="font-mono-num text-2xl sm:text-3xl font-bold text-[#1C1917] mt-2">
                ₹{data.metrics.totalSales.toFixed(2)}
              </p>
            </div>
            <div className="bg-white border border-[#E7E5E4] rounded-xl p-5">
              <p className="text-xs font-medium text-[#78716C]">Low-Stock Alerts</p>
              <p
                className={`font-mono-num text-3xl font-bold mt-2 ${
                  data.metrics.lowStockCount > 0 ? 'text-[#B91C1C]' : 'text-emerald-700'
                }`}
              >
                {data.metrics.lowStockCount}
              </p>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Recent Orders */}
            <section className="lg:col-span-7 bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E7E5E4] flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-[#1C1917]">Recent Orders</h2>
                <Link to="/admin/orders" className="text-xs font-semibold text-[#C83222] hover:underline">
                  Manage All Orders
                </Link>
              </div>
              {data.recentOrders.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#78716C]">No orders placed yet.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#F5F2EC] border-b border-[#E7E5E4] text-xs text-[#57534E]">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">Order #</th>
                        <th className="py-2.5 px-4 font-semibold">Customer</th>
                        <th className="py-2.5 px-4 font-semibold">Status</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7E5E4]">
                      {data.recentOrders.map((order) => (
                        <tr key={order._id} className="hover:bg-[#FAF8F5]">
                          <td className="py-3 px-4 font-mono-num font-semibold">{order.orderNumber}</td>
                          <td className="py-3 px-4 text-[#57534E]">{order.customerSnapshot.fullName}</td>
                          <td className="py-3 px-4 font-medium">{order.status}</td>
                          <td className="py-3 px-4 text-right font-mono-num font-semibold">
                            ₹{order.totalAmount.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Low Stock Warnings & Alert Logs */}
            <section className="lg:col-span-5 space-y-6">
              <div className="bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E7E5E4] flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-[#1C1917]">
                    Low-Stock Ingredients
                  </h2>
                  <Link
                    to="/admin/inventory"
                    className="text-xs font-semibold text-[#C83222] hover:underline"
                  >
                    Restock
                  </Link>
                </div>
                {data.lowStockItems.length === 0 ? (
                  <div className="p-6 text-sm text-emerald-700 font-medium">
                    All ingredients are safely above minimum stock thresholds.
                  </div>
                ) : (
                  <ul className="divide-y divide-[#E7E5E4]">
                    {data.lowStockItems.map((item) => (
                      <li key={item._id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#1C1917] truncate">{item.name}</p>
                            <p className="text-xs text-[#78716C] capitalize">
                              {item.category} · Min {item.minThreshold} {item.unit}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono-num text-sm font-bold text-[#B91C1C] shrink-0">
                          {item.stockQuantity} {item.unit}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E7E5E4] flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-[#C83222]" aria-hidden="true" />
                  <h2 className="font-display text-lg font-bold text-[#1C1917]">
                    Automated Alert Dispatches
                  </h2>
                </div>
                {data.alertLogs.length === 0 ? (
                  <div className="p-6 text-sm text-[#78716C]">
                    No automated low-stock email alerts triggered yet.
                  </div>
                ) : (
                  <ul className="divide-y divide-[#E7E5E4] text-xs">
                    {data.alertLogs.slice(0, 5).map((log) => (
                      <li key={log._id} className="px-5 py-3 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-[#1C1917]">{log.ingredientName}</p>
                          <p className="text-[#78716C]">
                            Stock {log.stockAtAlert} (threshold {log.threshold}) · {log.recipientEmail}
                          </p>
                        </div>
                        <span className="font-mono-num text-[#78716C] shrink-0">
                          {new Date(log.sentAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
