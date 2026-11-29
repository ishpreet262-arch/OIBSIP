import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';
import { useAuth } from './AuthContext';
import type { CartItem, OrderTotals, StockValidationResult } from '../types';

const TAX_RATE = 0.05;
const FREE_DELIVERY_THRESHOLD = 499;
const STANDARD_DELIVERY_FEE = 40;

function computeLocalSummary(items: CartItem[]): OrderTotals {
  const subtotal = Math.round(
    items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0) * 100
  ) / 100;
  const taxAmount = Math.round(subtotal * TAX_RATE * 100) / 100;
  const deliveryFee =
    subtotal === 0 || subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : STANDARD_DELIVERY_FEE;
  const totalAmount = Math.round((subtotal + taxAmount + deliveryFee) * 100) / 100;
  return {
    subtotal,
    taxRate: TAX_RATE,
    taxAmount,
    deliveryFee,
    totalAmount,
    amountInPaise: Math.round(totalAmount * 100),
  };
}

interface AddCustomPayload {
  name?: string;
  baseId: string;
  sauceId: string;
  cheeseId: string;
  vegetableIds: string[];
  quantity?: number;
  previewItem?: Omit<CartItem, '_id'>;
}

interface CartContextValue {
  items: CartItem[];
  summary: OrderTotals;
  stockStatus: StockValidationResult;
  loading: boolean;
  totalCount: number;
  refreshCart: () => Promise<void>;
  addStandardPizza: (pizzaId: string, previewItem?: Omit<CartItem, '_id'>) => Promise<void>;
  addCustomPizza: (payload: AddCustomPayload) => Promise<void>;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const [summary, setSummary] = useState<OrderTotals>(computeLocalSummary([]));
  const [stockStatus, setStockStatus] = useState<StockValidationResult>({
    valid: true,
    insufficient: [],
  });
  const [loading, setLoading] = useState(false);

  const syncGuestItemsToServer = useCallback(async (guestItems: CartItem[]) => {
    for (const item of guestItems) {
      try {
        if (item.itemType === 'standard' && item.pizzaId) {
          await api.post('/cart/items', {
            itemType: 'standard',
            pizzaId: item.pizzaId,
            quantity: item.quantity,
          });
        } else if (item.itemType === 'custom' && item.customIngredients) {
          await api.post('/cart/items', {
            itemType: 'custom',
            name: item.name,
            baseId: item.customIngredients.base.ingredientId,
            sauceId: item.customIngredients.sauce.ingredientId,
            cheeseId: item.customIngredients.cheese.ingredientId,
            vegetableIds: item.customIngredients.vegetables.map((v) => v.ingredientId),
            quantity: item.quantity,
          });
        }
      } catch {
        // Ignore individual stock failure during guest merge
      }
    }
  }, []);

  const refreshCart = useCallback(async () => {
    if (!user || user.role !== 'user') {
      return;
    }
    setLoading(true);
    try {
      const res = await api.get('/cart');
      setItems(res.data.items || []);
      setSummary(res.data.summary || computeLocalSummary(res.data.items || []));
      setStockStatus(res.data.stockStatus || { valid: true, insufficient: [] });
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authLoading) return;
    if (user && user.role === 'user') {
      const pendingGuest = items.filter((i) => i._id.startsWith('guest-'));
      if (pendingGuest.length > 0) {
        syncGuestItemsToServer(pendingGuest).then(() => refreshCart());
      } else {
        refreshCart();
      }
    } else if (!user) {
      setItems((prev) => {
        const guestOnly = prev.filter((i) => i._id.startsWith('guest-'));
        setSummary(computeLocalSummary(guestOnly));
        return guestOnly;
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading]);

  const addStandardPizza = useCallback(
    async (pizzaId: string, previewItem?: Omit<CartItem, '_id'>) => {
      if (user && user.role === 'user') {
        const res = await api.post('/cart/items', {
          itemType: 'standard',
          pizzaId,
          quantity: 1,
        });
        setItems(res.data.items);
        setSummary(res.data.summary);
        setStockStatus(res.data.stockStatus);
        return;
      }

      if (previewItem) {
        setItems((prev) => {
          const existing = prev.find(
            (i) => i.itemType === 'standard' && i.pizzaId === pizzaId
          );
          const next = existing
            ? prev.map((i) =>
                i._id === existing._id ? { ...i, quantity: Math.min(20, i.quantity + 1) } : i
              )
            : [...prev, { ...previewItem, _id: `guest-${Date.now()}` }];
          setSummary(computeLocalSummary(next));
          return next;
        });
      }
    },
    [user]
  );

  const addCustomPizza = useCallback(
    async (payload: AddCustomPayload) => {
      if (user && user.role === 'user') {
        const res = await api.post('/cart/items', {
          itemType: 'custom',
          name: payload.name,
          baseId: payload.baseId,
          sauceId: payload.sauceId,
          cheeseId: payload.cheeseId,
          vegetableIds: payload.vegetableIds,
          quantity: payload.quantity || 1,
        });
        setItems(res.data.items);
        setSummary(res.data.summary);
        setStockStatus(res.data.stockStatus);
        return;
      }

      if (payload.previewItem) {
        const preview = payload.previewItem;
        setItems((prev) => {
          const next = [...prev, { ...preview, _id: `guest-${Date.now()}` }];
          setSummary(computeLocalSummary(next));
          return next;
        });
      }
    },
    [user]
  );

  const updateQuantity = useCallback(
    async (itemId: string, quantity: number) => {
      if (user && user.role === 'user') {
        const res = await api.patch(`/cart/items/${itemId}`, { quantity });
        setItems(res.data.items);
        setSummary(res.data.summary);
        setStockStatus(res.data.stockStatus);
        return;
      }

      setItems((prev) => {
        const next = prev.map((i) => (i._id === itemId ? { ...i, quantity } : i));
        setSummary(computeLocalSummary(next));
        return next;
      });
    },
    [user]
  );

  const removeItem = useCallback(
    async (itemId: string) => {
      if (user && user.role === 'user') {
        const res = await api.delete(`/cart/items/${itemId}`);
        setItems(res.data.items);
        setSummary(res.data.summary);
        setStockStatus(res.data.stockStatus);
        return;
      }

      setItems((prev) => {
        const next = prev.filter((i) => i._id !== itemId);
        setSummary(computeLocalSummary(next));
        return next;
      });
    },
    [user]
  );

  const clearCart = useCallback(async () => {
    if (user && user.role === 'user') {
      const res = await api.delete('/cart');
      setItems(res.data.items || []);
      setSummary(res.data.summary || computeLocalSummary([]));
      setStockStatus({ valid: true, insufficient: [] });
      return;
    }
    setItems([]);
    setSummary(computeLocalSummary([]));
  }, [user]);

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        summary,
        stockStatus,
        loading,
        totalCount,
        refreshCart,
        addStandardPizza,
        addCustomPizza,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
