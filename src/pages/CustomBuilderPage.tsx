import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, ShoppingBag } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { useCart } from '../contexts/CartContext';
import { useToast } from '../contexts/ToastContext';
import { CustomPizzaPreview, IngredientIcon } from '../components/IngredientVisual';
import type { Ingredient } from '../types';

const STEPS = [
  { number: 1, title: 'Choose Pizza Base', key: 'bases' as const, subtitle: 'Select 1 freshly proofed crust' },
  { number: 2, title: 'Choose Sauce', key: 'sauces' as const, subtitle: 'Select 1 signature house sauce' },
  { number: 3, title: 'Choose Cheese', key: 'cheeses' as const, subtitle: 'Select 1 artisan cheese blend' },
  { number: 4, title: 'Choose Vegetables', key: 'vegetables' as const, subtitle: 'Pick as many toppings as you like' },
];

export default function CustomBuilderPage() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [bases, setBases] = useState<Ingredient[]>([]);
  const [sauces, setSauces] = useState<Ingredient[]>([]);
  const [cheeses, setCheeses] = useState<Ingredient[]>([]);
  const [vegetables, setVegetables] = useState<Ingredient[]>([]);

  const [selectedBaseId, setSelectedBaseId] = useState<string>('');
  const [selectedSauceId, setSelectedSauceId] = useState<string>('');
  const [selectedCheeseId, setSelectedCheeseId] = useState<string>('');
  const [selectedVegIds, setSelectedVegIds] = useState<string[]>([]);
  const [customName, setCustomName] = useState('');

  const { addCustomPizza } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    api
      .get('/menu/ingredients')
      .then((res) => {
        const g = res.data.grouped || {};
        const b: Ingredient[] = g.bases || [];
        const s: Ingredient[] = g.sauces || [];
        const c: Ingredient[] = g.cheeses || [];
        const v: Ingredient[] = g.vegetables || [];
        setBases(b);
        setSauces(s);
        setCheeses(c);
        setVegetables(v);

        const firstBase = b.find((i) => i.stockQuantity > 0);
        const firstSauce = s.find((i) => i.stockQuantity > 0);
        const firstCheese = c.find((i) => i.stockQuantity > 0);
        if (firstBase) setSelectedBaseId(firstBase._id);
        if (firstSauce) setSelectedSauceId(firstSauce._id);
        if (firstCheese) setSelectedCheeseId(firstCheese._id);
      })
      .catch((err) => showToast(getApiErrorMessage(err, 'Failed to load ingredients.'), 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  const selectedBase = useMemo(
    () => bases.find((b) => b._id === selectedBaseId) || null,
    [bases, selectedBaseId]
  );
  const selectedSauce = useMemo(
    () => sauces.find((s) => s._id === selectedSauceId) || null,
    [sauces, selectedSauceId]
  );
  const selectedCheese = useMemo(
    () => cheeses.find((c) => c._id === selectedCheeseId) || null,
    [cheeses, selectedCheeseId]
  );
  const selectedVeggies = useMemo(
    () => vegetables.filter((v) => selectedVegIds.includes(v._id)),
    [vegetables, selectedVegIds]
  );

  const totalPrice = useMemo(() => {
    const baseP = selectedBase?.price || 0;
    const sauceP = selectedSauce?.price || 0;
    const cheeseP = selectedCheese?.price || 0;
    const vegP = selectedVeggies.reduce((sum, v) => sum + v.price, 0);
    return baseP + sauceP + cheeseP + vegP;
  }, [selectedBase, selectedSauce, selectedCheese, selectedVeggies]);

  const toggleVegetable = (id: string) => {
    setSelectedVegIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const canProceedCurrentStep = () => {
    if (step === 1) return Boolean(selectedBase && selectedBase.stockQuantity > 0);
    if (step === 2) return Boolean(selectedSauce && selectedSauce.stockQuantity > 0);
    if (step === 3) return Boolean(selectedCheese && selectedCheese.stockQuantity > 0);
    return Boolean(selectedBase && selectedSauce && selectedCheese);
  };

  const handleAddToCart = async () => {
    if (!selectedBase || !selectedSauce || !selectedCheese) {
      showToast('Please select a base, sauce, and cheese before adding to cart.', 'error');
      return;
    }

    const outOfStock = [selectedBase, selectedSauce, selectedCheese, ...selectedVeggies].filter(
      (i) => i.stockQuantity <= 0
    );
    if (outOfStock.length > 0) {
      showToast(`Out of stock: ${outOfStock.map((i) => i.name).join(', ')}`, 'error');
      return;
    }

    setSubmitting(true);
    try {
      const name = customName.trim() || `Custom ${selectedBase.name}`;
      await addCustomPizza({
        name,
        baseId: selectedBase._id,
        sauceId: selectedSauce._id,
        cheeseId: selectedCheese._id,
        vegetableIds: selectedVeggies.map((v) => v._id),
        quantity: 1,
        previewItem: {
          itemType: 'custom',
          name,
          imageUrl: '/src/assets/images/hero_artisan_pizza_1795954100732.jpg',
          quantity: 1,
          unitPrice: totalPrice,
          customIngredients: {
            base: { ingredientId: selectedBase._id, name: selectedBase.name, price: selectedBase.price },
            sauce: { ingredientId: selectedSauce._id, name: selectedSauce.name, price: selectedSauce.price },
            cheese: { ingredientId: selectedCheese._id, name: selectedCheese.name, price: selectedCheese.price },
            vegetables: selectedVeggies.map((v) => ({
              ingredientId: v._id,
              name: v.name,
              price: v.price,
            })),
          },
          ingredientIds: [
            selectedBase._id,
            selectedSauce._id,
            selectedCheese._id,
            ...selectedVeggies.map((v) => v._id),
          ],
        },
      });
      showToast(`${name} added to your cart!`, 'success');
      navigate('/cart');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Unable to add custom pizza to cart.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const currentStepMeta = STEPS[step - 1];
  const currentOptions =
    step === 1 ? bases : step === 2 ? sauces : step === 3 ? cheeses : vegetables;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="pb-6 border-b border-[#E7E5E4]">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917]">
          Custom Pizza Builder
        </h1>
        <p className="text-sm sm:text-base text-[#57534E] mt-1.5">
          Craft your pie in 4 steps with live kitchen inventory validation.
        </p>
      </div>

      {/* Step Navigation Bar */}
      <nav aria-label="Pizza builder steps" className="grid grid-cols-2 lg:grid-cols-4 gap-3 my-8">
        {STEPS.map((s) => {
          const isCurrent = step === s.number;
          const isCompleted =
            (s.number === 1 && Boolean(selectedBase)) ||
            (s.number === 2 && Boolean(selectedSauce)) ||
            (s.number === 3 && Boolean(selectedCheese)) ||
            (s.number === 4 && selectedVeggies.length > 0);
          return (
            <button
              key={s.number}
              type="button"
              onClick={() => setStep(s.number)}
              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                isCurrent
                  ? 'bg-[#1C1917] text-[#FAF8F5] border-[#1C1917]'
                  : 'bg-white text-[#1C1917] border-[#E7E5E4] hover:bg-[#F5F2EC]'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-medium">
                <span className={isCurrent ? 'text-amber-400' : 'text-[#78716C]'}>
                  Step 0{s.number}
                </span>
                {isCompleted && !isCurrent && (
                  <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                )}
              </div>
              <p className="font-semibold text-sm mt-1 truncate">{s.title}</p>
            </button>
          );
        })}
      </nav>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 h-96 bg-white border border-[#E7E5E4] rounded-xl animate-pulse" />
          <div className="lg:col-span-4 h-96 bg-white border border-[#E7E5E4] rounded-xl animate-pulse" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Current Step Ingredient Selection */}
          <section className="lg:col-span-8 bg-white border border-[#E7E5E4] rounded-xl p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-5 border-b border-[#E7E5E4]">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#1C1917]">
                  {currentStepMeta.title}
                </h2>
                <p className="text-sm text-[#57534E] mt-0.5">{currentStepMeta.subtitle}</p>
              </div>
              <span className="font-mono-num text-xs text-[#78716C]">
                {currentOptions.length} options
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
              {currentOptions.map((item) => {
                const isSelected =
                  step === 1
                    ? selectedBaseId === item._id
                    : step === 2
                    ? selectedSauceId === item._id
                    : step === 3
                    ? selectedCheeseId === item._id
                    : selectedVegIds.includes(item._id);
                const outOfStock = item.stockQuantity <= 0;

                return (
                  <button
                    key={item._id}
                    type="button"
                    disabled={outOfStock}
                    onClick={() => {
                      if (step === 1) setSelectedBaseId(item._id);
                      else if (step === 2) setSelectedSauceId(item._id);
                      else if (step === 3) setSelectedCheeseId(item._id);
                      else toggleVegetable(item._id);
                    }}
                    className={`text-left p-4 rounded-xl border transition-all flex items-start gap-4 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      isSelected
                        ? 'border-[#C83222] bg-[#C83222]/5 ring-1 ring-[#C83222]'
                        : 'border-[#E7E5E4] bg-[#FAF8F5]/50 hover:bg-[#F5F2EC]'
                    }`}
                  >
                    <IngredientIcon imageKey={item.imageKey} category={item.category} />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-sm text-[#1C1917] leading-snug">
                          {item.name}
                        </span>
                        <span className="font-mono-num text-sm font-bold text-[#1C1917] shrink-0">
                          ₹{item.price}
                        </span>
                      </div>
                      <p className="text-xs text-[#57534E] mt-1 line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>
                      <div className="flex items-center justify-between mt-2.5 text-xs">
                        {outOfStock ? (
                          <span className="text-[#B91C1C] font-medium">Out of stock</span>
                        ) : (
                          <span className="text-[#78716C] font-mono-num">
                            {item.stockQuantity} {item.unit} in kitchen
                          </span>
                        )}
                        {isSelected && (
                          <span className="inline-flex items-center gap-1 text-[#C83222] font-semibold">
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            Selected
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Previous / Next Controls */}
            <div className="flex items-center justify-between gap-4 mt-8 pt-6 border-t border-[#E7E5E4]">
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#E7E5E4] bg-white hover:bg-[#F5F2EC] disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold text-[#1C1917] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                <span>Previous</span>
              </button>

              {step < 4 ? (
                <button
                  type="button"
                  disabled={!canProceedCurrentStep()}
                  onClick={() => setStep((s) => Math.min(4, s + 1))}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#1C1917] hover:bg-[#C83222] disabled:bg-[#D6D3D1] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <span>Next Step</span>
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting || !canProceedCurrentStep()}
                  onClick={handleAddToCart}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#C83222] hover:bg-[#A62618] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                  <span>{submitting ? 'Adding to Cart...' : 'Add Custom Pizza to Cart'}</span>
                </button>
              )}
            </div>
          </section>

          {/* Right Column: Live Order Summary & Visual Preview */}
          <aside className="lg:col-span-4 bg-white border border-[#E7E5E4] rounded-xl p-6 sticky top-24">
            <h2 className="font-display text-xl font-bold text-[#1C1917]">Live Pizza Summary</h2>

            <CustomPizzaPreview
              base={selectedBase}
              sauce={selectedSauce}
              cheese={selectedCheese}
              vegetables={selectedVeggies}
            />

            <div className="mb-4">
              <label htmlFor="custom-pizza-name" className="block text-xs font-medium text-[#57534E] mb-1">
                Name your creation (optional)
              </label>
              <input
                id="custom-pizza-name"
                type="text"
                maxLength={60}
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="e.g. Sunday Fire Feast"
                className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] text-sm text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#C83222]"
              />
            </div>

            <dl className="space-y-3 text-sm border-t border-[#E7E5E4] pt-4">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#57534E]">Base</dt>
                <dd className="font-medium text-[#1C1917] text-right">
                  {selectedBase ? (
                    <span>
                      {selectedBase.name}{' '}
                      <span className="font-mono-num text-[#57534E]">₹{selectedBase.price}</span>
                    </span>
                  ) : (
                    <span className="text-[#78716C]">Not selected</span>
                  )}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#57534E]">Sauce</dt>
                <dd className="font-medium text-[#1C1917] text-right">
                  {selectedSauce ? (
                    <span>
                      {selectedSauce.name}{' '}
                      <span className="font-mono-num text-[#57534E]">₹{selectedSauce.price}</span>
                    </span>
                  ) : (
                    <span className="text-[#78716C]">Not selected</span>
                  )}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#57534E]">Cheese</dt>
                <dd className="font-medium text-[#1C1917] text-right">
                  {selectedCheese ? (
                    <span>
                      {selectedCheese.name}{' '}
                      <span className="font-mono-num text-[#57534E]">₹{selectedCheese.price}</span>
                    </span>
                  ) : (
                    <span className="text-[#78716C]">Not selected</span>
                  )}
                </dd>
              </div>

              <div className="pt-2 border-t border-[#E7E5E4]">
                <dt className="text-[#57534E] mb-1.5">Vegetables ({selectedVeggies.length})</dt>
                {selectedVeggies.length === 0 ? (
                  <dd className="text-xs text-[#78716C]">None selected (optional)</dd>
                ) : (
                  <dd className="space-y-1">
                    {selectedVeggies.map((v) => (
                      <div key={v._id} className="flex items-center justify-between text-xs">
                        <span className="text-[#1C1917]">{v.name}</span>
                        <span className="font-mono-num text-[#57534E]">₹{v.price}</span>
                      </div>
                    ))}
                  </dd>
                )}
              </div>
            </dl>

            <div className="mt-5 pt-4 border-t border-[#E7E5E4] flex items-center justify-between">
              <span className="text-sm font-semibold text-[#1C1917]">Pizza Total</span>
              <span className="font-mono-num text-2xl font-bold text-[#C83222]">₹{totalPrice}</span>
            </div>

            <button
              type="button"
              disabled={submitting || !selectedBase || !selectedSauce || !selectedCheese}
              onClick={handleAddToCart}
              className="w-full mt-5 py-3 px-4 rounded-lg bg-[#C83222] hover:bg-[#A62618] disabled:bg-[#D6D3D1] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              <span>{submitting ? 'Adding...' : 'Add Custom Pizza to Cart'}</span>
            </button>
          </aside>
        </div>
      )}
    </main>
  );
}
