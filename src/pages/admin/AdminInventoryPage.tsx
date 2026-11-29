import React, { useEffect, useState, useCallback } from 'react';
import { Plus, AlertTriangle, Trash2, Edit3, X } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import AdminLayout from '../../components/AdminLayout';
import type { Ingredient, IngredientCategory, InventoryTransaction } from '../../types';

const CATEGORIES: Array<{ key: 'all' | IngredientCategory; label: string }> = [
  { key: 'all', label: 'All Items' },
  { key: 'base', label: 'Pizza Bases' },
  { key: 'sauce', label: 'Sauces' },
  { key: 'cheese', label: 'Cheeses' },
  { key: 'vegetable', label: 'Vegetables' },
];

export default function AdminInventoryPage() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [transactions, setTransactions] = useState<InventoryTransaction[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<'all' | IngredientCategory>('all');
  const [loading, setLoading] = useState(true);

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState<Ingredient | null>(null);

  // Add / Edit form states
  const [name, setName] = useState('');
  const [category, setCategory] = useState<IngredientCategory>('vegetable');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('40');
  const [stockQuantity, setStockQuantity] = useState('30');
  const [unit, setUnit] = useState('portions');
  const [minThreshold, setMinThreshold] = useState('10');
  const [saving, setSaving] = useState(false);

  const { showToast } = useToast();

  const fetchInventory = useCallback(() => {
    api
      .get('/admin/inventory')
      .then((res) => {
        setIngredients(res.data.ingredients || []);
        setTransactions(res.data.transactions || []);
      })
      .catch((err) => showToast(getApiErrorMessage(err, 'Failed to load inventory.'), 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  const openAddModal = () => {
    setName('');
    setCategory('vegetable');
    setDescription('');
    setPrice('40');
    setStockQuantity('30');
    setUnit('portions');
    setMinThreshold('10');
    setShowAddModal(true);
  };

  const openEditModal = (item: Ingredient) => {
    setEditingItem(item);
    setName(item.name);
    setDescription(item.description);
    setPrice(String(item.price));
    setStockQuantity(String(item.stockQuantity));
    setUnit(item.unit);
    setMinThreshold(String(item.minThreshold));
  };

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/admin/inventory', {
        name,
        category,
        description,
        price: Number(price),
        stockQuantity: Number(stockQuantity),
        unit,
        minThreshold: Number(minThreshold),
      });
      showToast(`${name} added to inventory.`, 'success');
      setShowAddModal(false);
      fetchInventory();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to create inventory item.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setSaving(true);
    try {
      await api.patch(`/admin/inventory/${editingItem._id}`, {
        name,
        description,
        price: Number(price),
        stockQuantity: Number(stockQuantity),
        unit,
        minThreshold: Number(minThreshold),
        reason: 'Updated via Admin Inventory Console',
      });
      showToast(`${name} updated.`, 'success');
      setEditingItem(null);
      fetchInventory();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to update inventory item.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteItem = async (item: Ingredient) => {
    try {
      await api.delete(`/admin/inventory/${item._id}`);
      showToast(`${item.name} deleted.`, 'info');
      fetchInventory();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Cannot delete item.'), 'error');
    }
  };

  const visibleItems =
    categoryFilter === 'all'
      ? ingredients
      : ingredients.filter((i) => i.category === categoryFilter);

  return (
    <AdminLayout
      title="Inventory Management"
      breadcrumb="Admin / Inventory"
      actions={
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C83222] hover:bg-[#A62618] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add Ingredient</span>
        </button>
      }
    >
      <div className="flex items-center gap-2 overflow-x-auto pb-4">
        {CATEGORIES.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setCategoryFilter(c.key)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              categoryFilter === c.key
                ? 'bg-[#1C1917] text-white'
                : 'bg-white border border-[#E7E5E4] text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
        {loading ? (
          <div className="h-64 animate-pulse" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F5F2EC] border-b border-[#E7E5E4] text-xs text-[#57534E]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Item Name</th>
                  <th className="py-3 px-4 font-semibold">Category</th>
                  <th className="py-3 px-4 font-semibold text-right">Price</th>
                  <th className="py-3 px-4 font-semibold text-right">Available</th>
                  <th className="py-3 px-4 font-semibold text-right">Min Threshold</th>
                  <th className="py-3 px-4 font-semibold">Last Updated</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E5E4]">
                {visibleItems.map((item) => {
                  const isLow = item.stockQuantity <= item.minThreshold;
                  return (
                    <tr key={item._id} className="hover:bg-[#FAF8F5]">
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#1C1917]">{item.name}</p>
                        {isLow && (
                          <p className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] mt-0.5">
                            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Low stock warning</span>
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 capitalize text-[#57534E]">{item.category}</td>
                      <td className="py-3.5 px-4 text-right font-mono-num">₹{item.price}</td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono-num font-bold ${
                          isLow ? 'text-[#B91C1C]' : 'text-[#1C1917]'
                        }`}
                      >
                        {item.stockQuantity} {item.unit}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num text-[#57534E]">
                        {item.minThreshold} {item.unit}
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-xs text-[#78716C]">
                        {new Date(item.updatedAt).toLocaleDateString()}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            aria-label={`Edit ${item.name}`}
                            className="p-1.5 rounded-lg border border-[#E7E5E4] hover:bg-[#F5F2EC] text-[#1C1917] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item)}
                            aria-label={`Delete ${item.name}`}
                            className="p-1.5 rounded-lg border border-[#E7E5E4] hover:bg-red-50 text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inventory Transaction Audit History */}
      <section className="mt-8 bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E7E5E4]">
          <h2 className="font-display text-lg font-bold text-[#1C1917]">
            Inventory Transaction Ledger
          </h2>
        </div>
        {transactions.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#78716C]">
            Inventory deductions, restorations, and restocks will be recorded here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F2EC] border-b border-[#E7E5E4] text-[#57534E]">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Timestamp</th>
                  <th className="py-2.5 px-4 font-semibold">Ingredient</th>
                  <th className="py-2.5 px-4 font-semibold">Type</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Delta</th>
                  <th className="py-2.5 px-4 font-semibold text-right">New Stock</th>
                  <th className="py-2.5 px-4 font-semibold">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E5E4]">
                {transactions.slice(0, 20).map((tx) => (
                  <tr key={tx._id}>
                    <td className="py-2.5 px-4 font-mono-num text-[#78716C]">
                      {new Date(tx.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-[#1C1917]">{tx.ingredientName}</td>
                    <td className="py-2.5 px-4 capitalize font-medium">{tx.changeType}</td>
                    <td
                      className={`py-2.5 px-4 text-right font-mono-num font-bold ${
                        tx.quantityDelta < 0 ? 'text-[#B91C1C]' : 'text-emerald-700'
                      }`}
                    >
                      {tx.quantityDelta > 0 ? `+${tx.quantityDelta}` : tx.quantityDelta}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-num">{tx.newStock}</td>
                    <td className="py-2.5 px-4 text-[#57534E]">{tx.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add / Edit Modal */}
      {(showAddModal || editingItem) && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="bg-white rounded-xl border border-[#E7E5E4] max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E7E5E4]">
              <h2 className="font-display text-xl font-bold text-[#1C1917]">
                {editingItem ? `Edit ${editingItem.name}` : 'Add New Ingredient'}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => {
                  setShowAddModal(false);
                  setEditingItem(null);
                }}
                className="p-1.5 rounded-lg hover:bg-[#F5F2EC]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={editingItem ? handleUpdateItem : handleCreateItem}
              className="space-y-4 mt-5"
            >
              <div>
                <label htmlFor="inv-name" className="block text-xs font-medium text-[#1C1917] mb-1">
                  Ingredient Name
                </label>
                <input
                  id="inv-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] text-sm"
                />
              </div>

              {!editingItem && (
                <div>
                  <label htmlFor="inv-cat" className="block text-xs font-medium text-[#1C1917] mb-1">
                    Category
                  </label>
                  <select
                    id="inv-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as IngredientCategory)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] text-sm bg-white"
                  >
                    <option value="base">Pizza Base</option>
                    <option value="sauce">Sauce</option>
                    <option value="cheese">Cheese</option>
                    <option value="vegetable">Vegetable</option>
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="inv-price" className="block text-xs font-medium text-[#1C1917] mb-1">
                    Price (₹)
                  </label>
                  <input
                    id="inv-price"
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label htmlFor="inv-unit" className="block text-xs font-medium text-[#1C1917] mb-1">
                    Unit
                  </label>
                  <input
                    id="inv-unit"
                    type="text"
                    required
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="inv-stock" className="block text-xs font-medium text-[#1C1917] mb-1">
                    Stock Quantity
                  </label>
                  <input
                    id="inv-stock"
                    type="number"
                    min="0"
                    required
                    value={stockQuantity}
                    onChange={(e) => setStockQuantity(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label htmlFor="inv-thresh" className="block text-xs font-medium text-[#1C1917] mb-1">
                    Min Threshold
                  </label>
                  <input
                    id="inv-thresh"
                    type="number"
                    min="0"
                    required
                    value={minThreshold}
                    onChange={(e) => setMinThreshold(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] text-sm font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="inv-desc" className="block text-xs font-medium text-[#1C1917] mb-1">
                  Description
                </label>
                <input
                  id="inv-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 px-4 rounded-lg bg-[#C83222] hover:bg-[#A62618] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
              >
                {saving ? 'Saving...' : editingItem ? 'Save Changes' : 'Create Ingredient'}
              </button>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
