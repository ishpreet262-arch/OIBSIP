import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, Trash2, ShoppingBag, AlertTriangle, ArrowRight } from 'lucide-react';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getApiErrorMessage } from '../services/api';

export default function CartPage() {
  const { items, summary, stockStatus, loading, updateQuantity, removeItem } = useCart();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleQtyChange = async (itemId: string, nextQty: number) => {
    if (nextQty < 1 || nextQty > 20) return;
    try {
      await updateQuantity(itemId, nextQty);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not update quantity.'), 'error');
    }
  };

  const handleRemove = async (itemId: string, name: string) => {
    try {
      await removeItem(itemId);
      showToast(`${name} removed from cart.`, 'info');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not remove item.'), 'error');
    }
  };

  const handleProceed = () => {
    if (!user || user.role !== 'user') {
      showToast('Please sign in to confirm your order.', 'info');
      navigate('/login', { state: { from: '/checkout' } });
      return;
    }
    navigate('/checkout');
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="pb-6 border-b border-[#E7E5E4] flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917]">Your Cart</h1>
          <p className="text-sm text-[#57534E] mt-1">
            Review items, adjust quantities, and verify stock before checkout.
          </p>
        </div>
        <Link
          to="/menu"
          className="text-sm font-semibold text-[#C83222] hover:underline whitespace-nowrap shrink-0"
        >
          Add More Pizzas
        </Link>
      </div>

      {loading ? (
        <div className="h-64 bg-white border border-[#E7E5E4] rounded-xl mt-8 animate-pulse" />
      ) : items.length === 0 ? (
        <div className="bg-white border border-[#E7E5E4] rounded-xl p-12 text-center mt-8">
          <ShoppingBag className="w-10 h-10 text-[#78716C] mx-auto mb-3" aria-hidden="true" />
          <h2 className="font-display text-2xl font-semibold text-[#1C1917]">Your cart is empty</h2>
          <p className="text-sm text-[#57534E] mt-1.5 max-w-md mx-auto">
            Browse our wood-fired signature pizzas or create a custom pie from scratch.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
            <Link
              to="/menu"
              className="px-5 py-2.5 rounded-lg bg-[#1C1917] text-white text-sm font-semibold"
            >
              Browse Menu
            </Link>
            <Link
              to="/build-pizza"
              className="px-5 py-2.5 rounded-lg bg-[#C83222] text-white text-sm font-semibold"
            >
              Build Custom Pizza
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-8 items-start">
          <section className="lg:col-span-8 space-y-4">
            {!stockStatus.valid && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3 text-sm text-[#991B1B]">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Insufficient ingredient stock for current quantities</p>
                  <p className="text-xs mt-1">
                    {stockStatus.insufficient
                      .map((i) => `${i.name} (need ${i.required}, available ${i.available})`)
                      .join(' · ')}
                  </p>
                </div>
              </div>
            )}

            {items.map((item) => (
              <article
                key={item._id}
                className="bg-white border border-[#E7E5E4] rounded-xl p-5 flex flex-col sm:flex-row gap-5 items-start sm:items-center justify-between"
              >
                <div className="flex items-start gap-4 flex-1 min-w-0">
                  <img
                    src={item.imageUrl || '/src/assets/images/hero_artisan_pizza_1795954100732.jpg'}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 rounded-lg object-cover bg-[#F5F2EC] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-[#78716C]">
                      <span>{item.itemType === 'custom' ? 'Custom Creation' : 'Signature Menu'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">₹{item.unitPrice} each</span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#1C1917] mt-0.5 truncate">
                      {item.name}
                    </h3>

                    {item.itemType === 'custom' && item.customIngredients?.base && (
                      <div className="text-xs text-[#57534E] mt-1.5 space-y-0.5">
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
                </div>

                <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
                  <div className="inline-flex items-center border border-[#E7E5E4] rounded-lg bg-[#FAF8F5]">
                    <button
                      type="button"
                      aria-label={`Decrease quantity of ${item.name}`}
                      onClick={() => handleQtyChange(item._id, item.quantity - 1)}
                      disabled={item.quantity <= 1}
                      className="p-2 text-[#1C1917] disabled:opacity-40 hover:bg-[#F5F2EC] rounded-l-lg cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <span className="px-3 font-mono-num text-sm font-semibold text-[#1C1917]">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase quantity of ${item.name}`}
                      onClick={() => handleQtyChange(item._id, item.quantity + 1)}
                      disabled={item.quantity >= 20}
                      className="p-2 text-[#1C1917] disabled:opacity-40 hover:bg-[#F5F2EC] rounded-r-lg cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <span className="font-mono-num text-base font-bold text-[#1C1917] min-w-[70px] text-right">
                    ₹{(item.unitPrice * item.quantity).toFixed(2)}
                  </span>

                  <button
                    type="button"
                    aria-label={`Remove ${item.name} from cart`}
                    onClick={() => handleRemove(item._id, item.name)}
                    className="p-2 text-[#78716C] hover:text-[#B91C1C] rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </section>

          <aside className="lg:col-span-4 bg-white border border-[#E7E5E4] rounded-xl p-6 sticky top-24">
            <h2 className="font-display text-xl font-bold text-[#1C1917]">Order Summary</h2>

            <dl className="space-y-3 text-sm mt-5 pt-4 border-t border-[#E7E5E4]">
              <div className="flex items-center justify-between">
                <dt className="text-[#57534E]">Subtotal</dt>
                <dd className="font-mono-num font-medium text-[#1C1917]">
                  ₹{summary.subtotal.toFixed(2)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#57534E]">GST (5%)</dt>
                <dd className="font-mono-num font-medium text-[#1C1917]">
                  ₹{summary.taxAmount.toFixed(2)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#57534E]">Delivery Fee</dt>
                <dd className="font-mono-num font-medium text-[#1C1917]">
                  {summary.deliveryFee === 0 ? (
                    <span className="text-emerald-700 font-semibold">Free</span>
                  ) : (
                    `₹${summary.deliveryFee.toFixed(2)}`
                  )}
                </dd>
              </div>
            </dl>

            {summary.subtotal > 0 && summary.subtotal < 499 && (
              <p className="text-xs text-[#78716C] mt-3">
                Add ₹{(499 - summary.subtotal).toFixed(0)} more for free delivery.
              </p>
            )}

            <div className="mt-5 pt-4 border-t border-[#E7E5E4] flex items-center justify-between">
              <span className="text-base font-bold text-[#1C1917]">Payable Total</span>
              <span className="font-mono-num text-2xl font-bold text-[#C83222]">
                ₹{summary.totalAmount.toFixed(2)}
              </span>
            </div>

            <button
              type="button"
              disabled={!stockStatus.valid}
              onClick={handleProceed}
              className="w-full mt-6 py-3 px-4 rounded-lg bg-[#C83222] hover:bg-[#A62618] disabled:bg-[#D6D3D1] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Proceed to Order Confirmation</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </aside>
        </div>
      )}
    </main>
  );
}
