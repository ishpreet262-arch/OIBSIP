import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { useCart } from '../contexts/CartContext';
import { useToast } from '../contexts/ToastContext';
import PizzaCard from '../components/PizzaCard';
import type { Pizza } from '../types';

const CATEGORIES = ['All', 'Classic', 'Gourmet', 'Vegetarian', 'Meat', 'Spicy'] as const;

export default function HomePage() {
  const [pizzas, setPizzas] = useState<Pizza[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [addingId, setAddingId] = useState<string | null>(null);

  const { addStandardPizza } = useCart();
  const { showToast } = useToast();

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .get('/menu/pizzas', { params: { category, search } })
      .then((res) => {
        if (active) setPizzas(res.data.pizzas || []);
      })
      .catch((err) => {
        if (active) showToast(getApiErrorMessage(err, 'Failed to load menu.'), 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [category, search, showToast]);

  const handleAddPizza = async (pizza: Pizza) => {
    setAddingId(pizza._id);
    try {
      await addStandardPizza(pizza._id, {
        itemType: 'standard',
        pizzaId: pizza._id,
        name: pizza.name,
        imageUrl: pizza.imageUrl,
        quantity: 1,
        unitPrice: pizza.price,
        ingredientIds: [
          pizza.defaultIngredients?.baseId?._id,
          pizza.defaultIngredients?.sauceId?._id,
          pizza.defaultIngredients?.cheeseId?._id,
          ...(pizza.defaultIngredients?.vegetableIds || []).map((v) => v._id),
        ].filter(Boolean),
      });
      showToast(`${pizza.name} added to cart.`, 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not add pizza to cart.'), 'error');
    } finally {
      setAddingId(null);
    }
  };

  return (
    <main>
      {/* Editorial Hero Split */}
      <section className="bg-[#1C1917] text-[#FAF8F5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium tracking-wide text-amber-400">
              Wood-Fired Neapolitan Kitchen · Fresh Daily Dough
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold leading-[1.08] tracking-tight text-balance">
              Crafted in oak fire. Delivered straight to your table.
            </h1>
            <p className="text-base sm:text-lg text-[#D6D3D1] max-w-xl leading-relaxed">
              48-hour cold-fermented sourdough, San Marzano tomatoes, and real-time kitchen
              inventory tracking from our oven to your doorstep.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to="/build-pizza"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#C83222] hover:bg-[#A62618] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <span>Build Custom Pizza</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <a
                href="#signature-menu"
                className="inline-flex items-center px-6 py-3 rounded-lg border border-[#44403C] hover:border-[#78716C] text-[#FAF8F5] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Explore Menu
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-72 sm:h-96 lg:h-full min-h-[320px] rounded-xl overflow-hidden border border-[#292524]">
              <img
                src="/src/assets/images/hero_artisan_pizza_1795954100732.jpg"
                alt="Freshly baked wood-fired artisan Margherita pizza on slate board"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent flex items-end p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#FAF8F5]">
                  <span className="whitespace-nowrap">485°C Stone Hearth</span>
                  <span aria-hidden="true" className="text-[#A8A29E]">·</span>
                  <span className="whitespace-nowrap">Live Order Tracking</span>
                  <span aria-hidden="true" className="text-[#A8A29E]">·</span>
                  <span className="whitespace-nowrap">Free Delivery ₹499+</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Signature Menu Section */}
      <section id="signature-menu" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E7E5E4]">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917] text-balance">
              Signature Pizzas
            </h2>
            <p className="text-sm sm:text-base text-[#57534E] mt-2">
              Prepared fresh to order with real-time kitchen ingredient availability.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <label htmlFor="home-menu-search" className="sr-only">
              Search pizzas
            </label>
            <Search
              className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="home-menu-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search pizzas or toppings..."
              className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white border border-[#E7E5E4] text-sm text-[#1C1917] placeholder:text-[#78716C] focus:outline-none focus:ring-2 focus:ring-[#C83222]"
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto py-5" role="tablist" aria-label="Pizza categories">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              onClick={() => setCategory(cat)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-[#1C1917] text-[#FAF8F5]'
                  : 'bg-white border border-[#E7E5E4] text-[#57534E] hover:text-[#1C1917] hover:bg-[#F5F2EC]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="bg-white border border-[#E7E5E4] rounded-xl h-96 animate-pulse" />
            ))}
          </div>
        ) : pizzas.length === 0 ? (
          <div className="bg-white border border-[#E7E5E4] rounded-xl p-12 text-center mt-4">
            <p className="font-display text-xl text-[#1C1917]">No pizzas match your filter</p>
            <p className="text-sm text-[#57534E] mt-1">
              Try clearing your search or create your own combination in the Custom Builder.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategory('All');
                setSearch('');
              }}
              className="mt-4 px-5 py-2.5 rounded-lg bg-[#1C1917] text-white text-sm font-semibold cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-4">
            {pizzas.map((pizza) => (
              <PizzaCard
                key={pizza._id}
                pizza={pizza}
                onAdd={handleAddPizza}
                adding={addingId === pizza._id}
              />
            ))}
          </div>
        )}
      </section>

      {/* Craftsmanship & Custom Builder Callout */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
        <div className="bg-[#F5F2EC] border border-[#E7E5E4] rounded-xl p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="max-w-2xl space-y-3">
            <h2 className="font-display text-3xl font-bold text-[#1C1917] text-balance">
              Design your own 4-step artisan pie
            </h2>
            <p className="text-base text-[#57534E] leading-relaxed">
              Choose from five freshly proofed dough bases, five signature house sauces, artisanal
              cheeses, and flame-roasted vegetables—with live ingredient stock verification and
              instant price calculation.
            </p>
          </div>
          <Link
            to="/build-pizza"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#C83222] hover:bg-[#A62618] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <span>Open Custom Pizza Builder</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </main>
  );
}
