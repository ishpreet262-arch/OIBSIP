import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { env, hasRealRazorpayKeys } from '../config/env';

// Ephemeral server-only HMAC key used strictly for sandbox test mode when Razorpay keys aren't supplied
const sandboxHmacKey = crypto.randomBytes(32).toString('hex');

let razorpayClient: Razorpay | null = null;

function getRazorpayClient(): Razorpay | null {
  if (!hasRealRazorpayKeys()) return null;
  if (!razorpayClient) {
    razorpayClient = new Razorpay({
      key_id: env.razorpayKeyId,
      key_secret: env.razorpayKeySecret,
    });
  }
  return razorpayClient;
}

export async function createRazorpayOrder(params: {
  amountPaise: number;
  receipt: string;
}): Promise<{
  razorpayOrderId: string;
  amountPaise: number;
  currency: string;
  mode: 'razorpay_live_test' | 'razorpay_test_simulator';
  publicKeyId: string;
}> {
  const client = getRazorpayClient();

  if (client) {
    const rzpOrder = await client.orders.create({
      amount: params.amountPaise,
      currency: 'INR',
      receipt: params.receipt,
      payment_capture: true,
    });

    return {
      razorpayOrderId: rzpOrder.id,
      amountPaise: Number(rzpOrder.amount),
      currency: rzpOrder.currency,
      mode: 'razorpay_live_test',
      publicKeyId: env.razorpayKeyId,
    };
  }

  // Test sandbox mode when RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not configured yet
  const suffix = crypto.randomBytes(6).toString('hex');
  return {
    razorpayOrderId: `order_test_${suffix}`,
    amountPaise: params.amountPaise,
    currency: 'INR',
    mode: 'razorpay_test_simulator',
    publicKeyId: 'rzp_test_sandbox',
  };
}

export function generateSandboxSignature(razorpayOrderId: string, razorpayPaymentId: string): string {
  return crypto
    .createHmac('sha256', sandboxHmacKey)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');
}

export function verifyRazorpaySignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  mode: 'razorpay_live_test' | 'razorpay_test_simulator';
}): boolean {
  const secret =
    params.mode === 'razorpay_live_test' ? env.razorpayKeySecret : sandboxHmacKey;

  if (!secret || !params.razorpaySignature) {
    return false;
  }

  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(params.razorpaySignature, 'utf8');
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}
