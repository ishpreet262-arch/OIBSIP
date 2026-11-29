import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ShieldCheck, MapPin, AlertCircle } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import { useToast } from '../contexts/ToastContext';
import RazorpayModal from '../components/RazorpayModal';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (res: unknown) => void) => void;
    };
  }
}

export default function CheckoutPage() {
  const { user } = useAuth();
  const { items, summary, stockStatus, refreshCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [deliveryAddress, setDeliveryAddress] = useState(() => {
    if (user?.address?.street) {
      return [user.address.street, user.address.city, user.address.postalCode]
        .filter(Boolean)
        .join(', ');
    }
    return '';
  });
  const [notes, setNotes] = useState(user?.address?.instructions || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [sandboxPayment, setSandboxPayment] = useState<{
    orderId: string;
    orderNumber: string;
    razorpayOrderId: string;
    amountPaise: number;
  } | null>(null);

  useEffect(() => {
    if (user) {
      if (!fullName) setFullName(user.fullName);
      if (!phone) setPhone(user.phone);
      if (!deliveryAddress && user.address?.street) {
        setDeliveryAddress(
          [user.address.street, user.address.city, user.address.postalCode].filter(Boolean).join(', ')
        );
      }
    }
  }, [user, fullName, phone, deliveryAddress]);

  const loadRazorpaySdk = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleConfirmAndPay = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const idempotencyKey = `chk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const res = await api.post('/orders/checkout', {
        fullName,
        phone,
        deliveryAddress,
        notes,
        idempotencyKey,
      });

      const { order, razorpay } = res.data;

      if (razorpay.mode === 'razorpay_live_test' && razorpay.publicKeyId) {
        const sdkReady = await loadRazorpaySdk();
        if (sdkReady && window.Razorpay) {
          const rzp = new window.Razorpay({
            key: razorpay.publicKeyId,
            amount: razorpay.amountPaise,
            currency: razorpay.currency,
            name: 'Fornace Artisan Pizza',
            description: `Order ${order.orderNumber}`,
            order_id: razorpay.razorpayOrderId,
            prefill: {
              name: fullName,
              email: user?.email || '',
              contact: phone,
            },
            theme: { color: '#C83222' },
            handler: async (response: {
              razorpay_order_id: string;
              razorpay_payment_id: string;
              razorpay_signature: string;
            }) => {
              try {
                await api.post('/orders/verify-payment', {
                  orderId: order._id,
                  razorpayOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                });
                await refreshCart();
                showToast('Payment verified! Your pizza is heading to the oven.', 'success');
                navigate(`/orders/${order._id}`);
              } catch (verifyErr) {
                showToast(getApiErrorMessage(verifyErr, 'Payment verification failed.'), 'error');
              }
            },
            modal: {
              ondismiss: async () => {
                await api.post('/orders/payment-failed', {
                  orderId: order._id,
                  reason: 'Razorpay checkout dismissed by user',
                });
                showToast('Payment cancelled and reserved stock restored.', 'info');
              },
            },
          });

          rzp.on('payment.failed', async () => {
            await api.post('/orders/payment-failed', {
              orderId: order._id,
              reason: 'Razorpay payment failed',
            });
            showToast('Payment failed. Reserved stock has been restored.', 'error');
          });

          rzp.open();
          setSubmitting(false);
          return;
        }
      }

      // Open Razorpay Test Mode Simulator modal when live test keys aren't set
      setSandboxPayment({
        orderId: order._id,
        orderNumber: order.orderNumber,
        razorpayOrderId: razorpay.razorpayOrderId,
        amountPaise: razorpay.amountPaise,
      });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Checkout failed. Please review your details.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0 && !sandboxPayment) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-bold text-[#1C1917]">No items to check out</h1>
        <p className="text-sm text-[#57534E] mt-2">Add pizzas to your cart before proceeding to payment.</p>
        <Link
          to="/menu"
          className="inline-block mt-6 px-6 py-3 rounded-lg bg-[#C83222] text-white text-sm font-semibold"
        >
          Return to Menu
        </Link>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="pb-6 border-b border-[#E7E5E4]">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917]">
          Order Confirmation & Payment
        </h1>
        <p className="text-sm text-[#57534E] mt-1">
          Verify your delivery details and complete payment securely in Razorpay Test Mode.
        </p>
      </div>

      <form onSubmit={handleConfirmAndPay} className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-8 items-start">
        <section className="lg:col-span-7 bg-white border border-[#E7E5E4] rounded-xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2 text-lg font-display font-bold text-[#1C1917]">
            <MapPin className="w-5 h-5 text-[#C83222]" aria-hidden="true" />
            <h2>Delivery Details</h2>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 rounded-lg bg-red-50 border border-red-200 p-3.5 text-sm text-[#991B1B]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="checkout-name" className="block text-sm font-medium text-[#1C1917] mb-1.5">
                Recipient Full Name
              </label>
              <input
                id="checkout-name"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E5E4] text-sm focus:outline-none focus:ring-2 focus:ring-[#C83222]"
              />
            </div>

            <div>
              <label htmlFor="checkout-phone" className="block text-sm font-medium text-[#1C1917] mb-1.5">
                Contact Phone
              </label>
              <input
                id="checkout-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E5E4] text-sm focus:outline-none focus:ring-2 focus:ring-[#C83222]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="checkout-address" className="block text-sm font-medium text-[#1C1917] mb-1.5">
              Complete Delivery Address
            </label>
            <textarea
              id="checkout-address"
              required
              minLength={8}
              rows={3}
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              placeholder="House/Flat No, Street, Landmark, City, PIN Code"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E5E4] text-sm focus:outline-none focus:ring-2 focus:ring-[#C83222]"
            />
          </div>

          <div>
            <label htmlFor="checkout-notes" className="block text-sm font-medium text-[#1C1917] mb-1.5">
              Kitchen or Delivery Instructions (optional)
            </label>
            <input
              id="checkout-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Ring bell twice, extra chili flakes"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E5E4] text-sm focus:outline-none focus:ring-2 focus:ring-[#C83222]"
            />
          </div>
        </section>

        <aside className="lg:col-span-5 bg-white border border-[#E7E5E4] rounded-xl p-6 sm:p-8 sticky top-24">
          <h2 className="font-display text-xl font-bold text-[#1C1917]">Order Confirmation</h2>

          <ul className="divide-y divide-[#E7E5E4] mt-4">
            {items.map((item) => (
              <li key={item._id} className="py-3 flex items-start justify-between gap-3 text-sm">
                <div>
                  <p className="font-medium text-[#1C1917]">
                    <span className="font-mono-num">{item.quantity}×</span> {item.name}
                  </p>
                  {item.itemType === 'custom' && item.customIngredients?.base && (
                    <p className="text-xs text-[#78716C] mt-0.5">
                      {item.customIngredients.base.name}, {item.customIngredients.sauce?.name},{' '}
                      {item.customIngredients.cheese?.name}
                      {(item.customIngredients.vegetables?.length || 0) > 0 &&
                        `, ${item.customIngredients.vegetables.map((v) => v.name).join(', ')}`}
                    </p>
                  )}
                </div>
                <span className="font-mono-num font-semibold text-[#1C1917] shrink-0">
                  ₹{(item.unitPrice * item.quantity).toFixed(2)}
                </span>
              </li>
            ))}
          </ul>

          <dl className="space-y-2.5 text-sm mt-4 pt-4 border-t border-[#E7E5E4]">
            <div className="flex justify-between text-[#57534E]">
              <dt>Subtotal</dt>
              <dd className="font-mono-num">₹{summary.subtotal.toFixed(2)}</dd>
            </div>
            <div className="flex justify-between text-[#57534E]">
              <dt>GST (5%)</dt>
              <dd className="font-mono-num">₹{summary.taxAmount.toFixed(2)}</dd>
            </div>
            <div className="flex justify-between text-[#57534E]">
              <dt>Delivery Fee</dt>
              <dd className="font-mono-num">
                {summary.deliveryFee === 0 ? 'Free' : `₹${summary.deliveryFee.toFixed(2)}`}
              </dd>
            </div>
          </dl>

          <div className="mt-4 pt-4 border-t border-[#E7E5E4] flex items-center justify-between">
            <span className="font-bold text-[#1C1917]">Total Payable</span>
            <span className="font-mono-num text-2xl font-bold text-[#C83222]">
              ₹{summary.totalAmount.toFixed(2)}
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting || !stockStatus.valid}
            className="w-full mt-6 py-3.5 px-4 rounded-lg bg-[#C83222] hover:bg-[#A62618] disabled:bg-[#D6D3D1] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {submitting
              ? 'Creating Secure Order...'
              : `Pay ₹${summary.totalAmount.toFixed(2)} via Razorpay (Test Mode)`}
          </button>

          <p className="flex items-center justify-center gap-1.5 text-xs text-[#78716C] mt-3">
            <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            <span>Server-calculated amount & signature verification</span>
          </p>
        </aside>
      </form>

      {sandboxPayment && (
        <RazorpayModal
          orderId={sandboxPayment.orderId}
          orderNumber={sandboxPayment.orderNumber}
          razorpayOrderId={sandboxPayment.razorpayOrderId}
          amountPaise={sandboxPayment.amountPaise}
          customerName={fullName}
          customerEmail={user?.email || ''}
          onSuccess={async (verifiedOrderId) => {
            setSandboxPayment(null);
            await refreshCart();
            showToast('Payment verified and order confirmed!', 'success');
            navigate(`/orders/${verifiedOrderId}`);
          }}
          onFailure={(msg) => {
            setSandboxPayment(null);
            showToast(msg, 'error');
          }}
          onClose={() => {
            setSandboxPayment(null);
            showToast('Payment cancelled. Reserved stock restored.', 'info');
          }}
        />
      )}
    </main>
  );
}
