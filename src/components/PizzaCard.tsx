import { useState } from 'react';
import { Plus, Flame } from 'lucide-react';
import type { Pizza } from '../types';

interface PizzaCardProps {
  pizza: Pizza;
  onAdd: (pizza: Pizza) => Promise<void>;
  adding?: boolean;
}

export default function PizzaCard({ pizza, onAdd, adding }: PizzaCardProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <article className="group bg-white border border-[#E7E5E4] rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[4/3] bg-[#F5F2EC] overflow-hidden">
        {!imgError && pizza.imageUrl ? (
          <img
            src={pizza.imageUrl}
            alt={pizza.name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F5F2EC] to-[#E7DFD1] text-[#78716C] p-6 text-center">
            <Flame className="w-8 h-8 mb-2 text-[#C83222]" aria-hidden="true" />
            <span className="font-display text-lg text-[#1C1917]">{pizza.name}</span>
          </div>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center gap-2 text-xs text-[#78716C]">
          <span>{pizza.category}</span>
          <span aria-hidden="true">·</span>
          <span>{pizza.isVegetarian ? 'Vegetarian' : 'Artisan Meat'}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num">{pizza.prepTimeMinutes}m</span>
        </div>

        <h3 className="font-display text-xl font-semibold text-[#1C1917] mt-1.5 leading-snug">
          {pizza.name}
        </h3>

        <p className="text-sm text-[#57534E] mt-2 line-clamp-2 flex-1 leading-relaxed">
          {pizza.description}
        </p>

        <div className="mt-5 pt-4 border-t border-[#E7E5E4] flex items-center justify-between gap-3">
          <div>
            <span className="font-mono-num text-lg font-bold text-[#1C1917]">₹{pizza.price}</span>
            {!pizza.inStock && (
              <p className="text-xs font-medium text-[#B91C1C]">Out of stock</p>
            )}
          </div>

          <button
            type="button"
            disabled={!pizza.inStock || adding}
            onClick={() => onAdd(pizza)}
            aria-label={`Add ${pizza.name} to cart`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1C1917] hover:bg-[#C83222] disabled:bg-[#D6D3D1] disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{pizza.inStock ? (adding ? 'Adding...' : 'Add to Cart') : 'Unavailable'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
