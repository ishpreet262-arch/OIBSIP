import { Router } from 'express';
import {
  getCart,
  addToCart,
  updateCartItemQuantity,
  removeCartItem,
  clearCart,
} from '../controllers/cartController';
import { authenticate, asyncHandler } from '../middleware/auth';

const router = Router();

router.use(authenticate);
router.get('/', asyncHandler(getCart));
router.post('/items', asyncHandler(addToCart));
router.patch('/items/:itemId', asyncHandler(updateCartItemQuantity));
router.delete('/items/:itemId', asyncHandler(removeCartItem));
router.delete('/', asyncHandler(clearCart));

export default router;
