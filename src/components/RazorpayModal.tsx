import { useState } from 'react';
import { ShieldCheck, CreditCard, Smartphone, Building2, X, AlertTriangle } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';

interface RazorpayModalProps {
  orderId: string;
  orderNumber: string;
  razorpayOrderId: string;
  amountPaise: number;
  customerName: string;
  customerEmail: string;
  onSuccess: (orderId: string) => void;
  onFailure: (message: string) => void;
  onClose: () => void;
}

export default function RazorpayModal({
  orderId,
  orderNumber,
  razorpayOrderId,
  amountPaise,
  customerName,
  customerEmail,
  onSuccess,
  onFailure,
  onClose,
}: RazorpayModalProps) {
  const [method, setMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  const amountRupees = (amountPaise / 100).toFixed(2);

  const handleCompleteTestPayment = async () => {
    setProcessing(true);
    setError('');
    try {
      const authRes = await api.post(`/orders/${orderId}/sandbox-authorize`);
      const { razorpayPaymentId, razorpaySignature } = authRes.data;

      await api.post('/orders/verify-payment', {
        orderId,
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
      });

      onSuccess(orderId);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Payment verification failed.');
      setError(msg);
      setProcessing(false);
    }
  };

  const handleSimulateFailure = async () => {
    setProcessing(true);
    try {
      await api.post('/orders/payment-failed', {
        orderId,
        reason: 'Test payment declined (simulated failure)',
      });
      onFailure('Test payment declined. Reserved inventory has been restored.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to process failure state.'));
      setProcessing(false);
    }
  };

  const handleCancel = async () => {
    setProcessing(true);
    try {
      await api.post('/orders/payment-failed', {
        orderId,
        reason: 'Payment cancelled by customer',
      });
    } finally {
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rzp-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
    >
      <div className="bg-white rounded-xl border border-[#E7E5E4] shadow-2xl max-w-md w-full overflow-hidden">
        <div className="bg-[#1C1917] text-[#FAF8F5] px-6 py-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-amber-400 font-medium">Razorpay Test Mode</p>
            <h2 id="rzp-modal-title" className="text-lg font-semibold mt-0.5">
              Fornace Artisan Pizza
            </h2>
          </div>
          <div className="text-right">
            <p className="font-mono-num text-xl font-bold">₹{amountRupees}</p>
            <p className="text-xs text-[#A8A29E] font-mono-num">{orderNumber}</p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-center justify-between text-xs text-[#57534E] pb-3 border-b border-[#E7E5E4]">
            <span>{customerName}</span>
            <span>{customerEmail}</span>
          </div>

          <div>
            <p className="text-xs font-medium text-[#57534E] mb-2">Select Test Payment Method</p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setMethod('upi')}
                className={`flex flex-col items-center gap-1.5 py-3 px-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  method === 'upi'
                    ? 'border-[#C83222] bg-[#C83222]/5 text-[#C83222]'
                    : 'border-[#E7E5E4] text-[#57534E] hover:bg-[#FAF8F5]'
                }`}
              >
                <Smartphone className="w-4 h-4" aria-hidden="true" />
                <span>Test UPI</span>
              </button>
              <button
                type="button"
                onClick={() => setMethod('card')}
                className={`flex flex-col items-center gap-1.5 py-3 px-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  method === 'card'
                    ? 'border-[#C83222] bg-[#C83222]/5 text-[#C83222]'
                    : 'border-[#E7E5E4] text-[#57534E] hover:bg-[#FAF8F5]'
                }`}
              >
                <CreditCard className="w-4 h-4" aria-hidden="true" />
                <span>Test Card</span>
              </button>
              <button
                type="button"
                onClick={() => setMethod('netbanking')}
                className={`flex flex-col items-center gap-1.5 py-3 px-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  method === 'netbanking'
                    ? 'border-[#C83222] bg-[#C83222]/5 text-[#C83222]'
                    : 'border-[#E7E5E4] text-[#57534E] hover:bg-[#FAF8F5]'
                }`}
              >
                <Building2 className="w-4 h-4" aria-hidden="true" />
                <span>Netbanking</span>
              </button>
            </div>
          </div>

          <div className="bg-[#FAF8F5] border border-[#E7E5E4] rounded-lg p-3.5 text-xs text-[#57534E] space-y-1">
            {method === 'upi' && (
              <p>
                Test VPA: <span className="font-mono-num text-[#1C1917] font-medium">success@razorpay</span>
              </p>
            )}
            {method === 'card' && (
              <p>
                Test Visa: <span className="font-mono-num text-[#1C1917] font-medium">4111 1111 1111 1111</span> · Exp{' '}
                <span className="font-mono-num">12/30</span>
              </p>
            )}
            {method === 'netbanking' && (
              <p>
                Bank: <span className="text-[#1C1917] font-medium">Razorpay Test Sandbox Bank</span>
              </p>
            )}
            <p className="flex items-center gap-1.5 text-emerald-700 pt-1">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Verified via server-side HMAC-SHA256 signature</span>
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-[#991B1B]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              disabled={processing}
              onClick={handleCompleteTestPayment}
              className="w-full py-3 px-4 rounded-lg bg-[#C83222] hover:bg-[#A62618] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {processing ? 'Verifying Payment...' : `Pay ₹${amountRupees} (Test Mode)`}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={processing}
                onClick={handleSimulateFailure}
                className="py-2 px-3 rounded-lg border border-red-200 text-[#B91C1C] hover:bg-red-50 text-xs font-medium transition-colors cursor-pointer"
              >
                Simulate Failure
              </button>
              <button
                type="button"
                disabled={processing}
                onClick={handleCancel}
                className="py-2 px-3 rounded-lg border border-[#E7E5E4] text-[#57534E] hover:bg-[#FAF8F5] text-xs font-medium inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cancel Payment</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
