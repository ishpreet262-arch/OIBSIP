import { Request, Response } from 'express';
import { Pizza } from '../models/Pizza';
import { Ingredient } from '../models/Ingredient';

export async function getMenuPizzas(req: Request, res: Response) {
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

  const filter: Record<string, unknown> = { isAvailable: true };
  if (category && category !== 'All') {
    filter.category = category;
  }
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ name: regex }, { description: regex }, { category: regex }];
  }

  const pizzas = await Pizza.find(filter)
    .populate('defaultIngredients.baseId', 'name stockQuantity isAvailable')
    .populate('defaultIngredients.sauceId', 'name stockQuantity isAvailable')
    .populate('defaultIngredients.cheeseId', 'name stockQuantity isAvailable')
    .populate('defaultIngredients.vegetableIds', 'name stockQuantity isAvailable')
    .sort({ isFeatured: -1, createdAt: 1 })
    .lean();

  const enriched = pizzas.map((pizza) => {
    const base = pizza.defaultIngredients?.baseId as { stockQuantity?: number; isAvailable?: boolean } | null;
    const sauce = pizza.defaultIngredients?.sauceId as { stockQuantity?: number; isAvailable?: boolean } | null;
    const cheese = pizza.defaultIngredients?.cheeseId as { stockQuantity?: number; isAvailable?: boolean } | null;
    const veggies = (pizza.defaultIngredients?.vegetableIds || []) as Array<{
      stockQuantity?: number;
      isAvailable?: boolean;
    }>;

    const deps = [base, sauce, cheese, ...veggies].filter(Boolean);
    const inStock = deps.every((d) => d && d.isAvailable !== false && (d.stockQuantity ?? 0) > 0);

    return {
      ...pizza,
      inStock,
    };
  });

  return res.json({ pizzas: enriched });
}

export async function getBuilderIngredients(_req: Request, res: Response) {
  const ingredients = await Ingredient.find({ isAvailable: true })
    .sort({ category: 1, price: 1, name: 1 })
    .lean();

  const grouped = {
    bases: ingredients.filter((i) => i.category === 'base'),
    sauces: ingredients.filter((i) => i.category === 'sauce'),
    cheeses: ingredients.filter((i) => i.category === 'cheese'),
    vegetables: ingredients.filter((i) => i.category === 'vegetable'),
  };

  return res.json({ ingredients, grouped });
}
