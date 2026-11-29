import bcrypt from 'bcryptjs';
import { Ingredient } from '../models/Ingredient';
import { Pizza } from '../models/Pizza';
import { User } from '../models/User';
import { connectDatabase } from '../config/db';
import { env } from '../config/env';

const SEED_INGREDIENTS = [
  // 5 Pizza Bases
  {
    name: 'Classic Hand-Tossed',
    slug: 'base-classic-hand-tossed',
    category: 'base',
    description: '48-hour cold-fermented artisan dough stretched by hand for an airy, blistered rim.',
    price: 120,
    stockQuantity: 45,
    unit: 'pcs',
    minThreshold: 10,
    imageKey: 'base_classic',
  },
  {
    name: 'Thin Artisan Crust',
    slug: 'base-thin-artisan',
    category: 'base',
    description: 'Crisp Roman-style thin crust baked directly on volcanic stone.',
    price: 110,
    stockQuantity: 40,
    unit: 'pcs',
    minThreshold: 10,
    imageKey: 'base_thin',
  },
  {
    name: '100% Whole Wheat',
    slug: 'base-whole-wheat',
    category: 'base',
    description: 'Nutty stone-ground whole grain dough with toasted wheat germ.',
    price: 135,
    stockQuantity: 30,
    unit: 'pcs',
    minThreshold: 8,
    imageKey: 'base_wheat',
  },
  {
    name: 'Stuffed Cheese Burst',
    slug: 'base-cheese-burst',
    category: 'base',
    description: 'Golden crust rim filled with warm aged cheddar and mozzarella.',
    price: 175,
    stockQuantity: 25,
    unit: 'pcs',
    minThreshold: 8,
    imageKey: 'base_burst',
  },
  {
    name: 'Gluten-Free Millet',
    slug: 'base-gluten-free-millet',
    category: 'base',
    description: 'Light, crisp crust crafted with organic millet, tapioca, and olive oil.',
    price: 165,
    stockQuantity: 18,
    unit: 'pcs',
    minThreshold: 6,
    imageKey: 'base_gf',
  },

  // 5 Sauces
  {
    name: 'San Marzano Marinara',
    slug: 'sauce-san-marzano',
    category: 'sauce',
    description: 'Crushed vine-ripened San Marzano tomatoes, sea salt, and fresh sweet basil.',
    price: 45,
    stockQuantity: 60,
    unit: 'ladles',
    minThreshold: 12,
    imageKey: 'sauce_marinara',
  },
  {
    name: 'Roasted Garlic Alfredo',
    slug: 'sauce-garlic-alfredo',
    category: 'sauce',
    description: 'Velvety cream reduction infused with slow-roasted garlic and nutmeg.',
    price: 55,
    stockQuantity: 40,
    unit: 'ladles',
    minThreshold: 10,
    imageKey: 'sauce_alfredo',
  },
  {
    name: 'Genovese Basil Pesto',
    slug: 'sauce-basil-pesto',
    category: 'sauce',
    description: 'Cold-pressed extra virgin olive oil, fresh basil, pine nuts, and aged pecorino.',
    price: 65,
    stockQuantity: 35,
    unit: 'ladles',
    minThreshold: 8,
    imageKey: 'sauce_pesto',
  },
  {
    name: 'Smoky Hickory BBQ',
    slug: 'sauce-smoky-bbq',
    category: 'sauce',
    description: 'Slow-simmered molasses, smoked paprika, cider vinegar, and black pepper.',
    price: 50,
    stockQuantity: 42,
    unit: 'ladles',
    minThreshold: 10,
    imageKey: 'sauce_bbq',
  },
  {
    name: 'Spicy Calabrian Arrabbiata',
    slug: 'sauce-calabrian-arrabbiata',
    category: 'sauce',
    description: 'Fiery Calabrian chili crushed tomato sauce finished with oregano.',
    price: 55,
    stockQuantity: 32,
    unit: 'ladles',
    minThreshold: 8,
    imageKey: 'sauce_arrabbiata',
  },

  // 4 Cheeses
  {
    name: 'Fior di Latte Mozzarella',
    slug: 'cheese-fior-di-latte',
    category: 'cheese',
    description: 'Fresh creamy buffalo-style mozzarella pulled daily.',
    price: 75,
    stockQuantity: 55,
    unit: 'portions',
    minThreshold: 12,
    imageKey: 'cheese_mozzarella',
  },
  {
    name: 'Aged Sharp Cheddar',
    slug: 'cheese-aged-cheddar',
    category: 'cheese',
    description: '12-month cave-aged cheddar for rich, nutty browning.',
    price: 80,
    stockQuantity: 38,
    unit: 'portions',
    minThreshold: 10,
    imageKey: 'cheese_cheddar',
  },
  {
    name: 'Parmigiano & Fontina Blend',
    slug: 'cheese-parmigiano-fontina',
    category: 'cheese',
    description: 'Alpine melting fontina paired with 24-month Parmigiano Reggiano.',
    price: 95,
    stockQuantity: 28,
    unit: 'portions',
    minThreshold: 8,
    imageKey: 'cheese_fontina',
  },
  {
    name: 'Plant-Based Cashew Mozzarella',
    slug: 'cheese-vegan-cashew',
    category: 'cheese',
    description: 'Dairy-free cultured cashew mozzarella that melts smooth and golden.',
    price: 90,
    stockQuantity: 22,
    unit: 'portions',
    minThreshold: 6,
    imageKey: 'cheese_vegan',
  },

  // 7 Vegetables
  {
    name: 'Charred Bell Peppers',
    slug: 'veg-bell-peppers',
    category: 'vegetable',
    description: 'Sweet red and yellow peppers blistered over oak flame.',
    price: 35,
    stockQuantity: 50,
    unit: 'portions',
    minThreshold: 10,
    imageKey: 'veg_peppers',
  },
  {
    name: 'Roasted Cremini Mushrooms',
    slug: 'veg-cremini-mushrooms',
    category: 'vegetable',
    description: 'Thyme-roasted cremini and wild shiitake slices.',
    price: 45,
    stockQuantity: 44,
    unit: 'portions',
    minThreshold: 10,
    imageKey: 'veg_mushrooms',
  },
  {
    name: 'Kalamata Black Olives',
    slug: 'veg-kalamata-olives',
    category: 'vegetable',
    description: 'Briny whole pitted Greek Kalamata olives.',
    price: 40,
    stockQuantity: 48,
    unit: 'portions',
    minThreshold: 10,
    imageKey: 'veg_olives',
  },
  {
    name: 'Pickled Jalapeños',
    slug: 'veg-jalapenos',
    category: 'vegetable',
    description: 'Crisp house-brined green jalapeño rings.',
    price: 30,
    stockQuantity: 52,
    unit: 'portions',
    minThreshold: 10,
    imageKey: 'veg_jalapenos',
  },
  {
    name: 'Caramelized Red Onions',
    slug: 'veg-red-onions',
    category: 'vegetable',
    description: 'Thinly shaved sweet red onions with balsamic glaze.',
    price: 30,
    stockQuantity: 55,
    unit: 'portions',
    minThreshold: 10,
    imageKey: 'veg_onions',
  },
  {
    name: 'Baby Spinach Leaves',
    slug: 'veg-baby-spinach',
    category: 'vegetable',
    description: 'Tender organic baby spinach wilted lightly in the oven.',
    price: 35,
    stockQuantity: 36,
    unit: 'portions',
    minThreshold: 8,
    imageKey: 'veg_spinach',
  },
  {
    name: 'Wood-Fired Sweet Corn',
    slug: 'veg-sweet-corn',
    category: 'vegetable',
    description: 'Golden sweet corn kernels charred with sea salt.',
    price: 30,
    stockQuantity: 45,
    unit: 'portions',
    minThreshold: 10,
    imageKey: 'veg_corn',
  },
];

export async function seedCatalogIfEmpty(): Promise<void> {
  const existingIngredients = await Ingredient.countDocuments();
  if (existingIngredients === 0) {
    await Ingredient.insertMany(SEED_INGREDIENTS);
    console.log(`[Seed] Inserted ${SEED_INGREDIENTS.length} kitchen ingredients.`);
  }

  const allIngs = await Ingredient.find().lean();
  const bySlug = new Map(allIngs.map((i) => [i.slug, i._id]));

  const existingPizzas = await Pizza.countDocuments();
  if (existingPizzas === 0) {
    const pizzas = [
      {
        name: 'Margherita Classica',
        slug: 'margherita-classica',
        description:
          'San Marzano tomato sauce, hand-pulled Fior di Latte mozzarella, sweet basil leaves, and cold-pressed olive oil.',
        category: 'Classic',
        price: 299,
        imageUrl: '/src/assets/images/pizza_margherita_1795954102531.jpg',
        isVegetarian: true,
        isFeatured: true,
        prepTimeMinutes: 16,
        defaultIngredients: {
          baseId: bySlug.get('base-classic-hand-tossed'),
          sauceId: bySlug.get('sauce-san-marzano'),
          cheeseId: bySlug.get('cheese-fior-di-latte'),
          vegetableIds: [],
        },
      },
      {
        name: 'Diavola Pepperoni',
        slug: 'diavola-pepperoni',
        description:
          'Crispy cupped pepperoni, aged mozzarella, crushed black pepper, wild oregano, and San Marzano tomato base.',
        category: 'Meat',
        price: 429,
        imageUrl: '/src/assets/images/pizza_pepperoni_1795954101959.jpg',
        isVegetarian: false,
        isFeatured: true,
        prepTimeMinutes: 18,
        defaultIngredients: {
          baseId: bySlug.get('base-classic-hand-tossed'),
          sauceId: bySlug.get('sauce-san-marzano'),
          cheeseId: bySlug.get('cheese-fior-di-latte'),
          vegetableIds: [],
        },
      },
      {
        name: 'Truffle & Wild Mushroom',
        slug: 'truffle-wild-mushroom',
        description:
          'Roasted cremini & shiitake mushrooms, caramelized shallots, garlic alfredo, fontina, and fresh lemon thyme.',
        category: 'Gourmet',
        price: 469,
        imageUrl: '/src/assets/images/pizza_truffle_mushroom_1795954101916.jpg',
        isVegetarian: true,
        isFeatured: true,
        prepTimeMinutes: 20,
        defaultIngredients: {
          baseId: bySlug.get('base-thin-artisan'),
          sauceId: bySlug.get('sauce-garlic-alfredo'),
          cheeseId: bySlug.get('cheese-parmigiano-fontina'),
          vegetableIds: [bySlug.get('veg-cremini-mushrooms'), bySlug.get('veg-red-onions')],
        },
      },
      {
        name: 'Smoky Hickory BBQ Chicken',
        slug: 'smoky-bbq-chicken',
        description:
          'Flame-roasted chicken, hickory BBQ glaze, shaved red onions, smoked cheddar-mozzarella blend, and fresh cilantro.',
        category: 'Meat',
        price: 449,
        imageUrl: '/src/assets/images/pizza_bbq_chicken_1795954103080.jpg',
        isVegetarian: false,
        isFeatured: true,
        prepTimeMinutes: 20,
        defaultIngredients: {
          baseId: bySlug.get('base-classic-hand-tossed'),
          sauceId: bySlug.get('sauce-smoky-bbq'),
          cheeseId: bySlug.get('cheese-aged-cheddar'),
          vegetableIds: [bySlug.get('veg-red-onions')],
        },
      },
      {
        name: 'Mediterranean Garden',
        slug: 'mediterranean-garden',
        description:
          'Charred red bell peppers, Greek Kalamata olives, baby spinach, marinated artichokes, and tangy feta-mozzarella.',
        category: 'Vegetarian',
        price: 389,
        imageUrl: '/src/assets/images/pizza_mediterranean_veg_1795954104486.jpg',
        isVegetarian: true,
        isFeatured: true,
        prepTimeMinutes: 18,
        defaultIngredients: {
          baseId: bySlug.get('base-whole-wheat'),
          sauceId: bySlug.get('sauce-san-marzano'),
          cheeseId: bySlug.get('cheese-fior-di-latte'),
          vegetableIds: [
            bySlug.get('veg-bell-peppers'),
            bySlug.get('veg-kalamata-olives'),
            bySlug.get('veg-baby-spinach'),
          ],
        },
      },
      {
        name: 'Calabrian Inferno',
        slug: 'calabrian-inferno',
        description:
          'Fiery Calabrian arrabbiata sauce, pickled jalapeños, charred bell peppers, red onions, and aged cheddar.',
        category: 'Spicy',
        price: 379,
        imageUrl: '/src/assets/images/hero_artisan_pizza_1795954100732.jpg',
        isVegetarian: true,
        isFeatured: false,
        prepTimeMinutes: 18,
        defaultIngredients: {
          baseId: bySlug.get('base-thin-artisan'),
          sauceId: bySlug.get('sauce-calabrian-arrabbiata'),
          cheeseId: bySlug.get('cheese-aged-cheddar'),
          vegetableIds: [
            bySlug.get('veg-jalapenos'),
            bySlug.get('veg-bell-peppers'),
            bySlug.get('veg-red-onions'),
          ],
        },
      },
      {
        name: 'Genovese Pesto Verde',
        slug: 'genovese-pesto-verde',
        description:
          'Aromatic basil pesto base, roasted cremini mushrooms, baby spinach, sweet corn, and fresh mozzarella.',
        category: 'Vegetarian',
        price: 399,
        imageUrl: '/src/assets/images/pizza_mediterranean_veg_1795954104486.jpg',
        isVegetarian: true,
        isFeatured: false,
        prepTimeMinutes: 18,
        defaultIngredients: {
          baseId: bySlug.get('base-classic-hand-tossed'),
          sauceId: bySlug.get('sauce-basil-pesto'),
          cheeseId: bySlug.get('cheese-fior-di-latte'),
          vegetableIds: [
            bySlug.get('veg-cremini-mushrooms'),
            bySlug.get('veg-baby-spinach'),
            bySlug.get('veg-sweet-corn'),
          ],
        },
      },
      {
        name: 'Quattro Formaggi Reserve',
        slug: 'quattro-formaggi-reserve',
        description:
          'Velvety garlic alfredo layered with Fior di Latte, Parmigiano Reggiano, fontina, and aged sharp cheddar.',
        category: 'Gourmet',
        price: 439,
        imageUrl: '/src/assets/images/pizza_truffle_mushroom_1795954101916.jpg',
        isVegetarian: true,
        isFeatured: false,
        prepTimeMinutes: 17,
        defaultIngredients: {
          baseId: bySlug.get('base-cheese-burst'),
          sauceId: bySlug.get('sauce-garlic-alfredo'),
          cheeseId: bySlug.get('cheese-parmigiano-fontina'),
          vegetableIds: [],
        },
      },
    ];

    await Pizza.insertMany(pizzas);
    console.log(`[Seed] Inserted ${pizzas.length} signature pizzas.`);
  }

  // Seed initial administrator ONLY if SEED_ADMIN_PASSWORD is explicitly configured in environment
  if (env.seedAdminPassword) {
    const existingAdmin = await User.findOne({ role: 'admin' });
    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash(env.seedAdminPassword, 12);
      await User.create({
        fullName: 'Head Kitchen Administrator',
        email: env.seedAdminEmail.toLowerCase(),
        phone: '+91 9876543210',
        passwordHash,
        role: 'admin',
        isVerified: true,
      });
      console.log(`[Seed] Created initial administrator account (${env.seedAdminEmail}).`);
    }
  }
}

// Allow running directly as CLI seed script: `npx tsx backend/scripts/seed.ts`
const isDirectExecution =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  process.argv[1].endsWith('seed.ts');

if (isDirectExecution) {
  (async () => {
    await connectDatabase();
    await seedCatalogIfEmpty();
    console.log('[Seed] Done.');
    process.exit(0);
  })();
}
