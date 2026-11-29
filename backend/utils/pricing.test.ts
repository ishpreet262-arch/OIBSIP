import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCustomPizzaUnitPrice,
  calculateOrderTotals,
  aggregateIngredientDemand,
  validatePasswordStrength,
  STANDARD_DELIVERY_FEE,
} from './pricing';

test('calculateCustomPizzaUnitPrice sums base, sauce, cheese, and vegetables accurately', () => {
  const price = calculateCustomPizzaUnitPrice({
    basePrice: 140,
    saucePrice: 40,
    cheesePrice: 65,
    vegetablePrices: [25, 30, 20],
  });
  assert.equal(price, 320);
});

test('calculateOrderTotals applies 5% tax and delivery fee below threshold', () => {
  const summary = calculateOrderTotals([{ unitPrice: 300, quantity: 1 }]);
  assert.equal(summary.subtotal, 300);
  assert.equal(summary.taxAmount, 15);
  assert.equal(summary.deliveryFee, STANDARD_DELIVERY_FEE);
  assert.equal(summary.totalAmount, 355);
  assert.equal(summary.amountInPaise, 35500);
});

test('calculateOrderTotals waives delivery fee at or above 499 threshold', () => {
  const summary = calculateOrderTotals([{ unitPrice: 250, quantity: 2 }]);
  assert.equal(summary.subtotal, 500);
  assert.equal(summary.taxAmount, 25);
  assert.equal(summary.deliveryFee, 0);
  assert.equal(summary.totalAmount, 525);
  assert.equal(summary.amountInPaise, 52500);
});

test('aggregateIngredientDemand multiplies ingredient quantities by pizza item quantity', () => {
  const demand = aggregateIngredientDemand([
    { ingredientIds: ['base-1', 'sauce-1', 'cheese-1', 'veg-1'], quantity: 2 },
    { ingredientIds: ['base-1', 'sauce-2', 'veg-2'], quantity: 3 },
  ]);
  assert.equal(demand.get('base-1'), 5);
  assert.equal(demand.get('sauce-1'), 2);
  assert.equal(demand.get('sauce-2'), 3);
  assert.equal(demand.get('veg-1'), 2);
  assert.equal(demand.get('veg-2'), 3);
});

test('validatePasswordStrength enforces >= 8 chars and >= 1 digit', () => {
  assert.equal(validatePasswordStrength('short1').valid, false);
  assert.equal(validatePasswordStrength('nodigitsatall').valid, false);
  assert.equal(validatePasswordStrength('Pizza2026').valid, true);
});
