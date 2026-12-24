import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Star, ArrowUp, ArrowDown, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatINR } from '../lib/supabase';
import type { MenuItem } from '../types';

const EMPTY_FORM = {
  id: undefined as string | undefined,
  name: '',
  price: 180,
  section: 'Snacks',
  section_order: 3,
  sort_order: 1,
  photo_url: '',
  description: '',
  is_veg: true,
  available: true,
  todays_special: false,
};

export const MenuManagerView: React.FC = () => {
  const {
    menuItems,
    saveMenuItem,
    deleteMenuItem,
    toggleItemAvailable,
    toggleItemSpecial,
    moveSectionOrder,
  } = useApp();
  const [editing, setEditing] = useState<typeof EMPTY_FORM | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const groupedSections = useMemo(() => {
    const map = new Map<string, { order: number; items: MenuItem[] }>();
    for (const item of menuItems) {
      const existing = map.get(item.section);
      if (existing) {
        existing.items.push(item);
      } else {
        map.set(item.section, { order: item.section_order, items: [item] });
      }
    }
    return Array.from(map.entries())
      .sort((a, b) => a[1].order - b[1].order)
      .map(([section, data]) => ({
        section,
        order: data.order,
        items: data.items.sort((a, b) => a.sort_order - b.sort_order),
      }));
  }, [menuItems]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setFormError(null);
    if (!editing.name.trim()) {
      setFormError('Enter an item name before saving.');
      return;
    }
    if (Number.isNaN(Number(editing.price)) || Number(editing.price) < 0) {
      setFormError('Enter a valid non-negative price in INR.');
      return;
    }
    if (!editing.section.trim()) {
      setFormError('Enter a menu section (for example: Breakfast, Drinks, Snacks).');
      return;
    }
    const sectionOrderMatch = groupedSections.find(
      (g) => g.section.toLowerCase() === editing.section.trim().toLowerCase()
    );
    await saveMenuItem({
      ...editing,
      name: editing.name.trim(),
      section: editing.section.trim(),
      price: Number(editing.price),
      section_order: sectionOrderMatch ? sectionOrderMatch.order : groupedSections.length + 1,
      photo_url: editing.photo_url.trim() || null,
      description: editing.description.trim(),
    });
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-stone-900">Menu Manager</h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Toggle Sold Out or Today&apos;s Special instantly — changes reflect on the Customer Website right away.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setEditing({ ...EMPTY_FORM });
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-stone-900 text-white text-sm font-semibold hover:bg-stone-800"
        >
          <Plus className="w-4 h-4" /> Add Menu Item
        </button>
      </div>

      <div className="space-y-6">
        {groupedSections.map((group, idx) => (
          <section key={group.section} className="space-y-3">
            <div className="flex items-center justify-between bg-white px-4 py-2.5 rounded-2xl border border-stone-200">
              <div className="font-bold text-stone-900">
                {group.section}{' '}
                <span className="text-xs font-normal text-stone-500">({group.items.length} items)</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => void moveSectionOrder(group.section, 'up')}
                  title="Move section up"
                  className="p-1.5 rounded-lg border border-stone-200 disabled:opacity-30 hover:bg-stone-50"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={idx === groupedSections.length - 1}
                  onClick={() => void moveSectionOrder(group.section, 'down')}
                  title="Move section down"
                  className="p-1.5 rounded-lg border border-stone-200 disabled:opacity-30 hover:bg-stone-50"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {group.items.map((item) => (
                <div
                  key={item.id}
                  className={`flex gap-3 p-3 rounded-2xl bg-white border transition ${
                    item.available ? 'border-stone-200' : 'border-stone-200 opacity-65 bg-stone-50'
                  }`}
                >
                  {item.photo_url ? (
                    <img
                      src={item.photo_url}
                      alt={item.name}
                      className="w-20 h-20 rounded-xl object-cover shrink-0 bg-stone-100"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-xl bg-stone-100 flex items-center justify-center text-xs text-stone-400 shrink-0">
                      No photo
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
                          <span
                            className={`w-2.5 h-2.5 rounded-sm border shrink-0 ${
                              item.is_veg ? 'border-emerald-700 bg-emerald-600' : 'border-red-700 bg-red-600'
                            }`}
                          />
                          <span className="truncate">{item.name}</span>
                        </div>
                        <div className="font-bold text-sm text-amber-800 mt-0.5">{formatINR(item.price)}</div>
                      </div>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setFormError(null);
                            setEditing({
                              id: item.id,
                              name: item.name,
                              price: item.price,
                              section: item.section,
                              section_order: item.section_order,
                              sort_order: item.sort_order,
                              photo_url: item.photo_url || '',
                              description: item.description,
                              is_veg: item.is_veg,
                              available: item.available,
                              todays_special: item.todays_special,
                            });
                          }}
                          className="p-1.5 rounded-lg border border-stone-200 hover:bg-stone-50"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteMenuItem(item.id)}
                          className="p-1.5 rounded-lg border border-stone-200 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-stone-500 line-clamp-1 mt-1">{item.description}</p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      <button
                        type="button"
                        onClick={() => void toggleItemAvailable(item.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                          item.available
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-red-50 border-red-200 text-red-800'
                        }`}
                      >
                        {item.available ? 'In Stock' : 'Sold Out'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleItemSpecial(item.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                          item.todays_special
                            ? 'bg-amber-100 border-amber-300 text-amber-900'
                            : 'bg-stone-50 border-stone-200 text-stone-600'
                        }`}
                      >
                        <Star className={`w-3 h-3 ${item.todays_special ? 'fill-amber-600 text-amber-600' : ''}`} />
                        {item.todays_special ? "Today's Special" : 'Mark Special'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* Add/Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-3.5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-stone-900">
                {editing.id ? 'Edit Menu Item' : 'Add Menu Item'}
              </h3>
              <button type="button" onClick={() => setEditing(null)} className="p-1 text-stone-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">{formError}</div>
            )}

            <div>
              <label className="text-xs font-semibold text-stone-600">Item Name</label>
              <input
                type="text"
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="w-full mt-1 px-3 py-2.5 rounded-xl border border-stone-300 text-sm"
                placeholder="e.g. Truffle Mushroom Pasta"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-stone-600">Price (₹ INR)</label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={editing.price}
                  onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
                  className="w-full mt-1 px-3 py-2.5 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-stone-600">Section</label>
                <input
                  type="text"
                  value={editing.section}
                  onChange={(e) => setEditing({ ...editing, section: e.target.value })}
                  className="w-full mt-1 px-3 py-2.5 rounded-xl border border-stone-300 text-sm"
                  placeholder="Breakfast, Drinks..."
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-600">Photo URL (optional)</label>
              <input
                type="url"
                value={editing.photo_url}
                onChange={(e) => setEditing({ ...editing, photo_url: e.target.value })}
                className="w-full mt-1 px-3 py-2.5 rounded-xl border border-stone-300 text-sm"
                placeholder="https://..."
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-600">Short Description</label>
              <textarea
                rows={2}
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full mt-1 px-3 py-2.5 rounded-xl border border-stone-300 text-sm"
                placeholder="Freshly prepared..."
              />
            </div>

            <div className="flex flex-wrap gap-3 text-xs font-medium">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={editing.is_veg}
                  onChange={(e) => setEditing({ ...editing, is_veg: e.target.checked })}
                />
                Vegetarian
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={editing.available}
                  onChange={(e) => setEditing({ ...editing, available: e.target.checked })}
                />
                In Stock
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={editing.todays_special}
                  onChange={(e) => setEditing({ ...editing, todays_special: e.target.checked })}
                />
                Today&apos;s Special
              </label>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-stone-900 text-white font-semibold text-sm"
              >
                Save Item
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="py-2.5 px-4 rounded-xl border border-stone-300 text-sm font-semibold"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
