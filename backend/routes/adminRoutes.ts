import { Router } from 'express';
import {
  getBootstrapStatus,
  bootstrapAdmin,
  adminLogin,
  getAdminOverview,
  getAllOrders,
  updateOrderStatus,
  getAllInventory,
  createInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
  triggerLowStockCheck,
} from '../controllers/adminController';
import { authenticate, requireAdmin, asyncHandler } from '../middleware/auth';
import { authRateLimiter } from '../middleware/rateLimit';

const router = Router();

// Public admin auth & first-run bootstrap endpoints
router.get('/bootstrap-status', asyncHandler(getBootstrapStatus));
router.post('/bootstrap', authRateLimiter, asyncHandler(bootstrapAdmin));
router.post('/login', authRateLimiter, asyncHandler(adminLogin));

// Protected administrator routes
router.use(authenticate, requireAdmin);
router.get('/overview', asyncHandler(getAdminOverview));
router.get('/orders', asyncHandler(getAllOrders));
router.patch('/orders/:id/status', asyncHandler(updateOrderStatus));
router.get('/inventory', asyncHandler(getAllInventory));
router.post('/inventory', asyncHandler(createInventoryItem));
router.patch('/inventory/:id', asyncHandler(updateInventoryItem));
router.delete('/inventory/:id', asyncHandler(deleteInventoryItem));
router.post('/inventory/check-alerts', asyncHandler(triggerLowStockCheck));

export default router;
