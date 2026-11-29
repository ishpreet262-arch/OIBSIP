export const TAX_RATE = 0.05; // 5% GST for restaurant food delivery
export const FREE_DELIVERY_THRESHOLD = 499;
export const STANDARD_DELIVERY_FEE = 40;

export interface PricedItemInput {
  unitPrice: number;
  quantity: number;
}

export interface OrderPricingSummary {
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  deliveryFee: number;
  totalAmount: number;
  amountInPaise: number;
}

export function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

export function calculateCustomPizzaUnitPrice(params: {
  basePrice: number;
  saucePrice: number;
  cheesePrice: number;
  vegetablePrices: number[];
}): number {
  const vegSum = params.vegetablePrices.reduce((sum, p) => sum + Math.max(0, p), 0);
  return roundCurrency(
    Math.max(0, params.basePrice) +
      Math.max(0, params.saucePrice) +
      Math.max(0, params.cheesePrice) +
      vegSum
  );
}

export function calculateOrderTotals(items: PricedItemInput[]): OrderPricingSummary {
  const subtotal = roundCurrency(
    items.reduce((sum, item) => {
      const qty = Math.max(0, Math.floor(item.quantity));
      const price = Math.max(0, item.unitPrice);
      return sum + price * qty;
    }, 0)
  );

  const taxAmount = roundCurrency(subtotal * TAX_RATE);
  const deliveryFee = subtotal === 0 || subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : STANDARD_DELIVERY_FEE;
  const totalAmount = roundCurrency(subtotal + taxAmount + deliveryFee);
  const amountInPaise = Math.round(totalAmount * 100);

  return {
    subtotal,
    taxRate: TAX_RATE,
    taxAmount,
    deliveryFee,
    totalAmount,
    amountInPaise,
  };
}

export function aggregateIngredientDemand(
  items: Array<{ ingredientIds: string[]; quantity: number }>
): Map<string, number> {
  const demand = new Map<string, number>();
  for (const item of items) {
    const qty = Math.max(1, Math.floor(item.quantity));
    for (const id of item.ingredientIds) {
      if (!id) continue;
      demand.set(id, (demand.get(id) || 0) + qty);
    }
  }
  return demand;
}

export function validatePasswordStrength(password: string): { valid: boolean; message?: string } {
  if (typeof password !== 'string' || password.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters long.' };
  }
  if (!/\d/.test(password)) {
    return { valid: false, message: 'Password must contain at least one number.' };
  }
  return { valid: true };
}
