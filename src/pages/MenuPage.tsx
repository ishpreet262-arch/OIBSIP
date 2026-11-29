import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, SlidersHorizontal } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { useCart } from '../contexts/CartContext';
import { useToast } from '../contexts/ToastContext';
import PizzaCard from '../components/PizzaCard';
import type { Pizza } from '../types';

const CATEGORIES = ['All', 'Classic', 'Gourmet', 'Vegetarian', 'Meat', 'Spicy'];

export default function MenuPage() {
  const [pizzas, setPizzas] = useState<Pizza[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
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
        if (active) showToast(getApiErrorMessage(err, 'Failed to fetch menu.'), 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [category, search, showToast]);

  const visiblePizzas = vegOnly ? pizzas.filter((p) => p.isVegetarian) : pizzas;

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
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E7E5E4]">
        <div>
          <h1 className="font-display text-4xl font-bold text-[#1C1917]">Artisan Pizza Menu</h1>
          <p className="text-base text-[#57534E] mt-2">
            Every pie is stretched by hand and baked to order on stone.
          </p>
        </div>

        <Link
          to="/build-pizza"
          className="inline-flex items-center px-5 py-2.5 rounded-lg bg-[#C83222] hover:bg-[#A62618] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          Build Custom Pizza
        </Link>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 py-6">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-[#1C1917] text-[#FAF8F5]'
                  : 'bg-white border border-[#E7E5E4] text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setVegOnly((v) => !v)}
            aria-pressed={vegOnly}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              vegOnly
                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                : 'border-[#E7E5E4] bg-white text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            <span>Vegetarian Only</span>
          </button>

          <div className="relative w-full sm:w-64">
            <label htmlFor="menu-search-input" className="sr-only">
              Search menu
            </label>
            <Search
              className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="menu-search-input"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search pizzas..."
              className="w-full pl-10 pr-4 py-2 rounded-lg bg-white border border-[#E7E5E4] text-sm text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#C83222]"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="bg-white border border-[#E7E5E4] rounded-xl h-96 animate-pulse" />
          ))}
        </div>
      ) : visiblePizzas.length === 0 ? (
        <div className="bg-white border border-[#E7E5E4] rounded-xl p-12 text-center">
          <p className="font-display text-xl text-[#1C1917]">No matching pizzas found</p>
          <p className="text-sm text-[#57534E] mt-1">Adjust your category or search query.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visiblePizzas.map((pizza) => (
            <PizzaCard
              key={pizza._id}
              pizza={pizza}
              onAdd={handleAddPizza}
              adding={addingId === pizza._id}
            />
          ))}
        </div>
      )}
    </main>
  );
}
