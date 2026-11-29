import { Router } from 'express';
import { getMenuPizzas, getBuilderIngredients } from '../controllers/menuController';

import { asyncHandler } from '../middleware/auth';

const router = Router();

router.get('/pizzas', asyncHandler(getMenuPizzas));
router.get('/ingredients', asyncHandler(getBuilderIngredients));

export default router;
