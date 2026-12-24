import React, { useState } from 'react';
import { Save, CheckCircle2, Palette } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const SettingsView: React.FC = () => {
  const { restaurant, updateRestaurantSettings } = useApp();
  const [name, setName] = useState(restaurant.name);
  const [logoUrl, setLogoUrl] = useState(restaurant.logo_url || '');
  const [historyText, setHistoryText] = useState(restaurant.history_text);
  const [address, setAddress] = useState(restaurant.address || '');
  const [phone, setPhone] = useState(restaurant.phone || '');
  const [colors, setColors] = useState(restaurant.theme_colors);
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    await updateRestaurantSettings({
      name: name.trim() || restaurant.name,
      logo_url: logoUrl.trim() || null,
      history_text: historyText.trim(),
      address: address.trim() || null,
      phone: phone.trim() || null,
      theme_colors: colors,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h2 className="text-xl font-bold text-stone-900 flex items-center gap-2">
          <Palette className="w-5 h-5 text-amber-700" />
          Appearance & Cafe Settings
        </h2>
        <p className="text-xs text-stone-500 mt-0.5">
          Updates the shared <code className="bg-stone-200 px-1 rounded">restaurants</code> row so the Customer Website reflects your new name, logo, colours, and story right away.
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white rounded-3xl border border-stone-200 p-5 space-y-4">
        {saved && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
            <CheckCircle2 className="w-4 h-4" />
            Settings saved! Customer Website will display these updates immediately.
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-stone-600 mb-1">Restaurant Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-600 mb-1">Logo URL</label>
          <input
            type="url"
            value={logoUrl}
            onChange={(e) => setLogoUrl(e.target.value)}
            placeholder="https://..."
            className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-600 mb-1">Cafe History / Story Paragraph</label>
          <textarea
            rows={3}
            value={historyText}
            onChange={(e) => setHistoryText(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">Phone</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-600 mb-2">Brand Theme Colours</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {(['primary', 'secondary', 'accent', 'background', 'surface', 'text'] as const).map((key) => (
              <label key={key} className="flex items-center gap-2 p-2.5 rounded-xl border border-stone-200 text-xs capitalize">
                <input
                  type="color"
                  value={colors[key]}
                  onChange={(e) => setColors((prev) => ({ ...prev, [key]: e.target.value }))}
                  className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                />
                <div>
                  <div className="font-semibold text-stone-800">{key}</div>
                  <div className="font-mono text-[10px] text-stone-500">{colors[key]}</div>
                </div>
              </label>
            ))}
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-3 rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm"
          style={{ backgroundColor: colors.primary }}
        >
          <Save className="w-4 h-4" /> Save Appearance Settings
        </button>
      </form>
    </div>
  );
};
