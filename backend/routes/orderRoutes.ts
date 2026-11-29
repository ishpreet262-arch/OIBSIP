import { Router } from 'express';
import {
  checkoutOrder,
  authorizeSandboxPayment,
  verifyPayment,
  handlePaymentFailed,
  getMyOrders,
  getOrderById,
} from '../controllers/orderController';
import { authenticate, asyncHandler } from '../middleware/auth';

const router = Router();

router.use(authenticate);
router.post('/checkout', asyncHandler(checkoutOrder));
router.post('/:orderId/sandbox-authorize', asyncHandler(authorizeSandboxPayment));
router.post('/verify-payment', asyncHandler(verifyPayment));
router.post('/payment-failed', asyncHandler(handlePaymentFailed));
router.get('/', asyncHandler(getMyOrders));
router.get('/:id', asyncHandler(getOrderById));

export default router;
