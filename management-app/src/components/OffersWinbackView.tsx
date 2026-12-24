import React, { useMemo, useState } from 'react';
import {
  Gift,
  Plus,
  Pencil,
  Trash2,
  MessageCircle,
  Sparkles,
  UserCheck,
  ShieldCheck,
  Clock,
  CheckCircle2,
  X,
  RefreshCw,
  Save,
  Eye,
  BellRing,
  Info,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatINR, formatTimeAgo } from '../lib/supabase';
import type { Offer, OfferDisplayStyle, RestaurantCustomer } from '../types';

const DISPLAY_STYLE_META: Record<OfferDisplayStyle, { label: string; desc: string }> = {
  corner_toast: { label: 'Subtle Corner Card', desc: 'Small dismissible chip in the corner — never blocks the menu.' },
  banner: { label: 'Slim Top Banner', desc: 'Clean strip above Today’s Specials with coupon copy tap.' },
  popup: { label: 'Gentle Popup', desc: 'Shown once per visit with a clear close button.' },
  menu_card: { label: 'Menu Highlight Card', desc: 'Inline promo card tucked neatly between menu sections.' },
};

const EMPTY_OFFER = {
  id: undefined as string | undefined,
  title: '',
  description: '',
  coupon_code: 'BOCCA15',
  discount_percent: 15,
  min_order_amount: 250,
  display_style: 'corner_toast' as OfferDisplayStyle,
  banner_color: '#5C3A21',
  text_color: '#FFFFFF',
  whatsapp_message_template:
    'Hi {name}! Enjoy {discount}% off your next visit at {cafe} — {offer}. Use code {code} on orders above ₹{min_order}. See you soon!',
  show_on_customer_web: true,
  active: true,
  valid_until: '' as string,
};

function cleanWhatsAppDigits(num: string): string {
  const digits = num.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function interpolateTemplate(
  tpl: string,
  vars: { name: string; cafe: string; offer: string; code: string; discount: number; min_order: number }
): string {
  return tpl
    .replace(/\{name\}/gi, vars.name)
    .replace(/\{cafe\}/gi, vars.cafe)
    .replace(/\{offer\}/gi, vars.offer)
    .replace(/\{code\}/gi, vars.code)
    .replace(/\{discount\}/gi, String(vars.discount))
    .replace(/\{min_order\}/gi, String(vars.min_order));
}

export const OffersWinbackView: React.FC = () => {
  const {
    restaurant,
    offers,
    dispatches,
    customers,
    privacyPolicy,
    saveOffer,
    deleteOffer,
    toggleOfferActive,
    logOfferDispatch,
    savePrivacyPolicy,
    refreshCustomers,
  } = useApp();

  const [subTab, setSubTab] = useState<'offers' | 'winback' | 'privacy'>('offers');
  const [editing, setEditing] = useState<typeof EMPTY_OFFER | null>(null);
  const [sendOfferTarget, setSendOfferTarget] = useState<Offer | null>(null);
  const [bulkQueue, setBulkQueue] = useState<{
    mode: 'offer' | 'winback_reminder';
    offer: Offer | null;
    customers: RestaurantCustomer[];
    index: number;
    copiedAll: boolean;
  } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Win-back filter controls (default: regular customers inactive 3–5 days)
  const [minDays, setMinDays] = useState(3);
  const [maxDays, setMaxDays] = useState(5);
  const [minVisits, setMinVisits] = useState(2);
  const [winbackCoupon, setWinbackCoupon] = useState('MISSYOU10');
  const [winbackDiscount, setWinbackDiscount] = useState(10);
  const [winbackTemplate, setWinbackTemplate] = useState(
    'Hi {name}, we missed seeing you at {cafe}! It has been a few days since your last visit. Here is a warm {discount}% off coupon ({code}) for your next coffee & bite with us. Hope to welcome you back soon!'
  );

  // Privacy policy editor state
  const [polTitle, setPolTitle] = useState(privacyPolicy.title);
  const [polVersion, setPolVersion] = useState(privacyPolicy.version);
  const [polDate, setPolDate] = useState(privacyPolicy.effective_date);
  const [polContent, setPolContent] = useState(privacyPolicy.content_markdown);
  const [polSaved, setPolSaved] = useState(false);

  const lapsedRegulars = useMemo(
    () =>
      customers.filter(
        (c) =>
          c.visit_count >= minVisits &&
          c.days_since_last_visit >= minDays &&
          c.days_since_last_visit <= maxDays
      ),
    [customers, minVisits, minDays, maxDays]
  );

  const defaultAlertCount = useMemo(
    () =>
      customers.filter(
        (c) => c.visit_count >= 2 && c.days_since_last_visit >= 3 && c.days_since_last_visit <= 5
      ).length,
    [customers]
  );

  const generateCode = () => {
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `BOCCA${suffix}`;
  };

  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setFormError(null);
    if (!editing.title.trim()) {
      setFormError('Enter an offer title before saving.');
      return;
    }
    if (!editing.coupon_code.trim()) {
      setFormError('Enter a coupon code (or tap Auto-Generate).');
      return;
    }
    await saveOffer({
      id: editing.id,
      title: editing.title.trim(),
      description: editing.description.trim(),
      coupon_code: editing.coupon_code.trim().toUpperCase(),
      discount_percent: Number(editing.discount_percent),
      min_order_amount: Number(editing.min_order_amount),
      display_style: editing.display_style,
      banner_color: editing.banner_color,
      text_color: editing.text_color,
      whatsapp_message_template: editing.whatsapp_message_template,
      show_on_customer_web: editing.show_on_customer_web,
      active: editing.active,
      valid_until: editing.valid_until ? new Date(editing.valid_until).toISOString() : null,
    });
    setEditing(null);
  };

  const launchWhatsAppOffer = async (offer: Offer, customer: RestaurantCustomer) => {
    if (!customer.whatsapp_number) return;
    const message = interpolateTemplate(offer.whatsapp_message_template, {
      name: customer.name.split(' ')[0] || 'Friend',
      cafe: restaurant.name,
      offer: offer.title,
      code: offer.coupon_code,
      discount: offer.discount_percent,
      min_order: offer.min_order_amount,
    });
    const waUrl = `https://wa.me/${cleanWhatsAppDigits(customer.whatsapp_number)}?text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    await logOfferDispatch({
      offer_id: offer.id,
      customer_id: customer.customer_id,
      whatsapp_number: customer.whatsapp_number,
      dispatch_type: 'offer',
      coupon_code: offer.coupon_code,
      message_text: message,
    });
  };

  const launchWinbackReminder = async (customer: RestaurantCustomer) => {
    if (!customer.whatsapp_number) return;
    const message = interpolateTemplate(winbackTemplate, {
      name: customer.name.split(' ')[0] || 'Friend',
      cafe: restaurant.name,
      offer: `Welcome Back ${winbackDiscount}% Off`,
      code: winbackCoupon.trim().toUpperCase(),
      discount: winbackDiscount,
      min_order: 0,
    });
    const waUrl = `https://wa.me/${cleanWhatsAppDigits(customer.whatsapp_number)}?text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    await logOfferDispatch({
      offer_id: null,
      customer_id: customer.customer_id,
      whatsapp_number: customer.whatsapp_number,
      dispatch_type: 'winback_reminder',
      coupon_code: winbackCoupon.trim().toUpperCase(),
      message_text: message,
    });
  };

  const startSendAllQueue = (
    mode: 'offer' | 'winback_reminder',
    list: RestaurantCustomer[],
    offer: Offer | null
  ) => {
    const eligible = list.filter((c) => c.whatsapp_number && c.whatsapp_marketing_opt_in);
    if (eligible.length === 0) return;
    setBulkQueue({ mode, offer, customers: eligible, index: 0, copiedAll: false });
    // Immediately open the FIRST chat directly from this user click gesture
    if (mode === 'offer' && offer) {
      void launchWhatsAppOffer(offer, eligible[0]);
    } else {
      void launchWinbackReminder(eligible[0]);
    }
  };

  const advanceSendAllQueue = () => {
    if (!bulkQueue) return;
    const nextIdx = bulkQueue.index + 1;
    if (nextIdx >= bulkQueue.customers.length) {
      setBulkQueue(null);
      return;
    }
    const nextCustomer = bulkQueue.customers[nextIdx];
    setBulkQueue({ ...bulkQueue, index: nextIdx });
    if (bulkQueue.mode === 'offer' && bulkQueue.offer) {
      void launchWhatsAppOffer(bulkQueue.offer, nextCustomer);
    } else {
      void launchWinbackReminder(nextCustomer);
    }
  };

  const copyAllRecipients = async () => {
    if (!bulkQueue) return;
    const lines = bulkQueue.customers.map((c) => `${c.name} (${c.whatsapp_number})`);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
    } catch {
      // Ignore clipboard failures
    }
    setBulkQueue({ ...bulkQueue, copiedAll: true });
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setPolSaved(false);
    await savePrivacyPolicy({
      title: polTitle,
      version: polVersion,
      effective_date: polDate,
      content_markdown: polContent,
    });
    setPolSaved(true);
    setTimeout(() => setPolSaved(false), 3000);
  };

  return (
    <div className="space-y-5">
      {/* Header + Sub-tabs */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-stone-900 flex items-center gap-2">
            <Gift className="w-5 h-5 text-amber-700" />
            Offers, Win-Back Reminders &amp; Privacy Policy
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Customize cafe offers for WhatsApp &amp; Customer Web, alert yourself about regulars away for 3–5 days, and maintain your store privacy policy.
          </p>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSubTab('offers')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap border transition ${
            subTab === 'offers' ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-700 border-stone-200'
          }`}
        >
          <Sparkles className="w-4 h-4" /> Custom Offers ({offers.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('winback')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap border transition ${
            subTab === 'winback' ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-700 border-stone-200'
          }`}
        >
          <BellRing className="w-4 h-4" /> Win-Back (3–5 Days)
          {defaultAlertCount > 0 && (
            <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold">
              {defaultAlertCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('privacy')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap border transition ${
            subTab === 'privacy' ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-700 border-stone-200'
          }`}
        >
          <ShieldCheck className="w-4 h-4" /> Privacy Policy (v{privacyPolicy.version})
        </button>
      </div>

      {/* Info banner about Customer Web untouched scope & WhatsApp delivery */}
      <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-sky-50 border border-sky-200 text-sky-950 text-xs leading-relaxed">
        <Info className="w-4 h-4 mt-0.5 shrink-0 text-sky-700" />
        <span>
          <strong>Customer Web untouched:</strong> Offers and Privacy Policy are saved live in the shared Supabase database (`offers`, `privacy_policies`). Instant WhatsApp sending uses free 1-tap <code className="bg-sky-100 px-1 rounded">wa.me</code> links; automated bulk sending placeholder lives in <code className="bg-sky-100 px-1 rounded">supabase/functions/send-whatsapp</code>.
        </span>
      </div>

      {/* ================================================================= */}
      {/* SUB-TAB 1: CUSTOM OFFERS & POPUP DESIGNER */}
      {/* ================================================================= */}
      {subTab === 'offers' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setEditing({ ...EMPTY_OFFER, coupon_code: generateCode() });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-stone-900 text-white text-sm font-semibold hover:bg-stone-800"
            >
              <Plus className="w-4 h-4" /> Create Offer
            </button>
          </div>

          {offers.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-stone-300 p-10 text-center text-stone-500 text-sm">
              No offers created yet. Tap <strong>Create Offer</strong> to design a non-intrusive popup/banner and send it on WhatsApp.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {offers.map((offer) => (
                <div
                  key={offer.id}
                  className={`bg-white rounded-2xl border-2 p-4 space-y-3 transition ${
                    offer.active ? 'border-stone-200' : 'border-stone-200 opacity-65'
                  }`}
                >
                  {/* Live mini preview badge */}
                  <div
                    className="rounded-xl p-3 flex items-center justify-between gap-3"
                    style={{ backgroundColor: offer.banner_color, color: offer.text_color }}
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-wider opacity-85 font-semibold">
                        {DISPLAY_STYLE_META[offer.display_style].label} Preview
                      </div>
                      <div className="font-bold text-sm truncate">{offer.title}</div>
                      <div className="text-xs opacity-90 line-clamp-1">{offer.description}</div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-lg font-extrabold">{offer.discount_percent}% OFF</div>
                      <div className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-black/20">
                        {offer.coupon_code}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
                    <span>
                      Min order: <strong>{formatINR(offer.min_order_amount)}</strong>
                      {offer.valid_until ? ` · Until ${new Date(offer.valid_until).toLocaleDateString('en-IN')}` : ' · No expiry'}
                    </span>
                    <span className={offer.show_on_customer_web ? 'text-emerald-700 font-semibold' : 'text-stone-400'}>
                      {offer.show_on_customer_web ? 'Shown on Customer Web' : 'WhatsApp Only'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setSendOfferTarget(offer)}
                      className="flex-1 min-w-[160px] py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <MessageCircle className="w-4 h-4" /> Send on WhatsApp
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleOfferActive(offer.id)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold border ${
                        offer.active
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-stone-100 border-stone-200 text-stone-600'
                      }`}
                    >
                      {offer.active ? 'Active' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFormError(null);
                        setEditing({
                          id: offer.id,
                          title: offer.title,
                          description: offer.description,
                          coupon_code: offer.coupon_code,
                          discount_percent: offer.discount_percent,
                          min_order_amount: offer.min_order_amount,
                          display_style: offer.display_style,
                          banner_color: offer.banner_color,
                          text_color: offer.text_color,
                          whatsapp_message_template: offer.whatsapp_message_template,
                          show_on_customer_web: offer.show_on_customer_web,
                          active: offer.active,
                          valid_until: offer.valid_until ? offer.valid_until.slice(0, 10) : '',
                        });
                      }}
                      className="p-2 rounded-xl border border-stone-200 hover:bg-stone-50"
                      title="Edit offer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteOffer(offer.id)}
                      className="p-2 rounded-xl border border-stone-200 hover:bg-red-50 hover:text-red-700"
                      title="Delete offer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Recent WhatsApp Dispatch Audit Log */}
          {dispatches.length > 0 && (
            <section className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-stone-900">Recent WhatsApp Dispatches</h3>
              <div className="divide-y divide-stone-100">
                {dispatches.slice(0, 8).map((d) => (
                  <div key={d.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-semibold text-stone-900 capitalize">
                        {d.dispatch_type.replace('_', ' ')}
                      </span>{' '}
                      · <span className="font-mono text-stone-600">{d.whatsapp_number}</span>
                      {d.coupon_code && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-mono text-[10px]">
                          {d.coupon_code}
                        </span>
                      )}
                    </div>
                    <span className="text-stone-500 shrink-0">{formatTimeAgo(d.created_at)}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 2: REGULAR CUSTOMER WIN-BACK ALERTS (3–5 DAYS INACTIVE) */}
      {/* ================================================================= */}
      {subTab === 'winback' && (
        <div className="space-y-4">
          {/* Prominent Owner Alert Banner */}
          <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <BellRing className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-sm text-amber-950">
                  {lapsedRegulars.length} regular customer{lapsedRegulars.length === 1 ? '' : 's'} inactive for {minDays}–{maxDays} days
                </div>
                <p className="text-xs text-amber-900 mt-0.5">
                  Send a polite WhatsApp reminder with a discount coupon to invite them back without spamming.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {lapsedRegulars.some((c) => c.whatsapp_number && c.whatsapp_marketing_opt_in) && (
                <button
                  type="button"
                  onClick={() => startSendAllQueue('winback_reminder', lapsedRegulars, null)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Send All ({lapsedRegulars.filter((c) => c.whatsapp_number && c.whatsapp_marketing_opt_in).length})
                </button>
              )}
              <button
                type="button"
                onClick={() => void refreshCustomers()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-amber-300 text-amber-950 text-xs font-semibold hover:bg-amber-100"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh List
              </button>
            </div>
          </div>

          {/* Filter & Reminder Coupon Customization */}
          <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-stone-600">Min Days Away</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={minDays}
                  onChange={(e) => setMinDays(Number(e.target.value))}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-stone-600">Max Days Away</label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={maxDays}
                  onChange={(e) => setMaxDays(Number(e.target.value))}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-stone-600">Min Visits</label>
                <select
                  value={minVisits}
                  onChange={(e) => setMinVisits(Number(e.target.value))}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white"
                >
                  <option value={2}>Regulars (2+)</option>
                  <option value={1}>All (1+)</option>
                  <option value={3}>VIP (3+)</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-stone-600">Coupon Code</label>
                <input
                  type="text"
                  value={winbackCoupon}
                  onChange={(e) => setWinbackCoupon(e.target.value.toUpperCase())}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-stone-300 text-sm font-mono uppercase"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-stone-600">Discount %</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={winbackDiscount}
                  onChange={(e) => setWinbackDiscount(Number(e.target.value))}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-stone-600">
                Polite WhatsApp Reminder Message <span className="font-normal text-stone-400">({' {name}, {cafe}, {discount}, {code} '})</span>
              </label>
              <textarea
                rows={2}
                value={winbackTemplate}
                onChange={(e) => setWinbackTemplate(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-xl border border-stone-300 text-xs"
              />
            </div>
          </div>

          {/* Lapsed Regulars List */}
          {lapsedRegulars.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">
              No regular customers match the {minDays}–{maxDays} day window right now. Try expanding the day range or selecting &ldquo;All (1+)&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {lapsedRegulars.map((c) => (
                <div
                  key={c.customer_id}
                  className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-stone-900 flex items-center gap-1.5">
                        <UserCheck className="w-4 h-4 text-amber-700" />
                        {c.name}
                      </div>
                      <div className="text-xs text-stone-500 mt-0.5">
                        {c.visit_count} visits · {formatINR(c.total_spent)} spent
                      </div>
                      <div className="text-xs text-stone-600 font-mono mt-0.5">
                        {c.whatsapp_number ? `WhatsApp: ${c.whatsapp_number}` : 'No WhatsApp number shared'}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold flex items-center gap-1 shrink-0">
                      <Clock className="w-3 h-3" /> {c.days_since_last_visit}d ago
                    </span>
                  </div>

                  {c.last_reminder_sent_at && (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-lg">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Reminder sent {formatTimeAgo(c.last_reminder_sent_at)}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={!c.whatsapp_number || !c.whatsapp_marketing_opt_in}
                    onClick={() => void launchWinbackReminder(c)}
                    className="w-full py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-stone-300 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <MessageCircle className="w-4 h-4" />
                    {!c.whatsapp_number
                      ? 'Customer Has No WhatsApp'
                      : !c.whatsapp_marketing_opt_in
                        ? 'Customer Opted Out of Offers'
                        : `Send Polite Reminder + ${winbackCoupon}`}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 3: PRIVACY POLICY & REGISTRATION CHECKBOX PREVIEW */}
      {/* ================================================================= */}
      {subTab === 'privacy' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form onSubmit={handleSavePolicy} className="bg-white rounded-3xl border border-stone-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-stone-900">Edit Store Privacy Policy</h3>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-stone-100 text-stone-700">
                v{polVersion}
              </span>
            </div>

            {polSaved && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                Privacy Policy saved live to Supabase (`privacy_policies`)!
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">Policy Title</label>
              <input
                type="text"
                value={polTitle}
                onChange={(e) => setPolTitle(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Version</label>
                <input
                  type="text"
                  value={polVersion}
                  onChange={(e) => setPolVersion(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Effective Date</label>
                <input
                  type="date"
                  value={polDate}
                  onChange={(e) => setPolDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Policy Content (Markdown)
              </label>
              <textarea
                rows={14}
                value={polContent}
                onChange={(e) => setPolContent(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-xs font-mono leading-relaxed"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-semibold text-sm flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" /> Save Privacy Policy
            </button>
          </form>

          <div className="space-y-4">
            <div className="bg-white rounded-3xl border border-stone-200 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
                <Eye className="w-4 h-4 text-amber-700" />
                Registration Checkbox Preview (For Customer Web)
              </div>
              <p className="text-xs text-stone-500">
                Stored in <code className="bg-stone-100 px-1 rounded">customers.privacy_policy_accepted_at</code>, <code className="bg-stone-100 px-1 rounded">privacy_policy_version</code>, and <code className="bg-stone-100 px-1 rounded">whatsapp_marketing_opt_in</code>. Ready to wire into <code className="bg-stone-100 px-1 rounded">customer-website/</code> whenever approved.
              </p>
              <div className="p-4 rounded-2xl bg-[#FAF5EE] border border-[#E8DDCF] space-y-2 text-xs text-stone-800">
                <label className="flex items-start gap-2.5">
                  <input type="checkbox" readOnly checked className="mt-0.5 accent-[#5C3A21]" />
                  <span>
                    <strong>Required:</strong> I agree to the{' '}
                    <span className="underline font-semibold">{polTitle} (v{polVersion})</span>, including receiving special cafe offers and polite visit reminders on WhatsApp (opt out anytime by replying <strong>STOP</strong>).
                  </span>
                </label>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-stone-200 p-5 space-y-2">
              <h4 className="text-sm font-bold text-stone-900">Rendered Policy Preview</h4>
              <div className="max-h-96 overflow-y-auto pr-1 text-xs text-stone-700 whitespace-pre-wrap leading-relaxed">
                {polContent}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL: CREATE / EDIT OFFER WITH LIVE POPUP PREVIEW */}
      {/* ================================================================= */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveOffer}
            className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-3.5 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-stone-900">
                {editing.id ? 'Edit Custom Offer' : 'Create Custom Offer'}
              </h3>
              <button type="button" onClick={() => setEditing(null)} className="p-1 text-stone-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">
                {formError}
              </div>
            )}

            {/* Live Non-Intrusive Customer Web Preview */}
            <div
              className="rounded-2xl p-3.5 flex items-center justify-between gap-3"
              style={{ backgroundColor: editing.banner_color, color: editing.text_color }}
            >
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wider opacity-85 font-semibold">
                  {DISPLAY_STYLE_META[editing.display_style].label}
                </div>
                <div className="font-bold text-sm truncate">
                  {editing.title || 'Your Offer Title'}
                </div>
                <div className="text-xs opacity-90 line-clamp-1">
                  {editing.description || 'Short offer details appear here neatly.'}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-lg font-extrabold">{editing.discount_percent}% OFF</div>
                <div className="text-[10px] font-mono px-2 py-0.5 rounded bg-black/20">
                  {editing.coupon_code || 'CODE'}
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-600">Offer Title</label>
              <input
                type="text"
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                placeholder="e.g. Weekend Pizza Combo"
                className="w-full mt-1 px-3 py-2.5 rounded-xl border border-stone-300 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-600">Description</label>
              <textarea
                rows={2}
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                placeholder="Short friendly copy for customers..."
                className="w-full mt-1 px-3 py-2.5 rounded-xl border border-stone-300 text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="text-xs font-semibold text-stone-600">Coupon Code</label>
                <div className="flex gap-1 mt-1">
                  <input
                    type="text"
                    value={editing.coupon_code}
                    onChange={(e) => setEditing({ ...editing, coupon_code: e.target.value.toUpperCase() })}
                    className="w-full px-2.5 py-2 rounded-xl border border-stone-300 text-xs font-mono uppercase"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-stone-600">Discount %</label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={editing.discount_percent}
                  onChange={(e) => setEditing({ ...editing, discount_percent: Number(e.target.value) })}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-stone-600">Min Order (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={editing.min_order_amount}
                  onChange={(e) => setEditing({ ...editing, min_order_amount: Number(e.target.value) })}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-600">
                Customer Web Display Style (Non-Intrusive)
              </label>
              <select
                value={editing.display_style}
                onChange={(e) => setEditing({ ...editing, display_style: e.target.value as OfferDisplayStyle })}
                className="w-full mt-1 px-3 py-2.5 rounded-xl border border-stone-300 text-sm bg-white"
              >
                {Object.entries(DISPLAY_STYLE_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label} — {meta.desc}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-3 items-center">
              <label className="flex items-center gap-2 text-xs font-semibold text-stone-700">
                <input
                  type="color"
                  value={editing.banner_color}
                  onChange={(e) => setEditing({ ...editing, banner_color: e.target.value })}
                  className="w-8 h-8 rounded border-0 cursor-pointer"
                />
                Background
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-stone-700">
                <input
                  type="color"
                  value={editing.text_color}
                  onChange={(e) => setEditing({ ...editing, text_color: e.target.value })}
                  className="w-8 h-8 rounded border-0 cursor-pointer"
                />
                Text Colour
              </label>
              <div>
                <label className="block text-[10px] font-semibold text-stone-500">Valid Until</label>
                <input
                  type="date"
                  value={editing.valid_until}
                  onChange={(e) => setEditing({ ...editing, valid_until: e.target.value })}
                  className="w-full px-2 py-1.5 rounded-lg border border-stone-300 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-600">
                WhatsApp Message Template
              </label>
              <textarea
                rows={2}
                value={editing.whatsapp_message_template}
                onChange={(e) => setEditing({ ...editing, whatsapp_message_template: e.target.value })}
                className="w-full mt-1 px-3 py-2 rounded-xl border border-stone-300 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-4 text-xs font-medium">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={editing.show_on_customer_web}
                  onChange={(e) => setEditing({ ...editing, show_on_customer_web: e.target.checked })}
                />
                Show on Customer Website
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={editing.active}
                  onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
                />
                Active Immediately
              </label>
            </div>

            <div className="flex gap-2 pt-2">
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-stone-900 text-white font-semibold text-sm">
                Save Offer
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

      {/* ================================================================= */}
      {/* MODAL: SEND OFFER TO CUSTOMER WHATSAPP */}
      {/* ================================================================= */}
      {sendOfferTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-stone-900">Send Offer on WhatsApp</h3>
                <p className="text-xs text-stone-500">
                  {sendOfferTarget.title} · Code <strong>{sendOfferTarget.coupon_code}</strong>
                </p>
              </div>
              <button onClick={() => setSendOfferTarget(null)} className="p-1 text-stone-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            {customers.filter((c) => c.whatsapp_number && c.whatsapp_marketing_opt_in).length === 0 ? (
              <div className="p-6 text-center text-sm text-stone-500 bg-stone-50 rounded-2xl">
                No customers with opted-in WhatsApp numbers yet. Once customers register with a WhatsApp number, they will appear here.
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    const target = sendOfferTarget;
                    setSendOfferTarget(null);
                    startSendAllQueue('offer', customers, target);
                  }}
                  className="w-full py-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm"
                >
                  <MessageCircle className="w-4 h-4" />
                  Send All ({customers.filter((c) => c.whatsapp_number && c.whatsapp_marketing_opt_in).length} Customers)
                </button>
                <p className="text-[11px] text-stone-500 text-center">
                  Opens each WhatsApp chat one-by-one (browser-safe, no popup blocks) and logs every send.
                </p>
                <div className="space-y-2">
                {customers
                  .filter((c) => c.whatsapp_number && c.whatsapp_marketing_opt_in)
                  .map((c) => (
                    <div
                      key={c.customer_id}
                      className="flex items-center justify-between gap-2 p-3 rounded-2xl border border-stone-200"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-stone-900 truncate">{c.name}</div>
                        <div className="text-[11px] text-stone-500 font-mono">
                          {c.whatsapp_number} · {c.visit_count} visits
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void launchWhatsAppOffer(sendOfferTarget, c)}
                        className="shrink-0 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> Send
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL: GUIDED "SEND ALL" MULTI-WHATSAPP QUEUE */}
      {/* ================================================================= */}
      {bulkQueue && (
        <div className="fixed inset-0 z-[60] bg-black/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-stone-900">Send All WhatsApp Queue</h3>
                <p className="text-xs text-stone-500">
                  Sent {bulkQueue.index + 1} of {bulkQueue.customers.length} customers
                </p>
              </div>
              <button onClick={() => setBulkQueue(null)} className="p-1 text-stone-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="h-2.5 bg-stone-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-600 transition-all"
                style={{ width: `${Math.round(((bulkQueue.index + 1) / bulkQueue.customers.length) * 100)}%` }}
              />
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 space-y-1">
              <div className="font-bold">
                Current chat opened: {bulkQueue.customers[bulkQueue.index]?.name}
              </div>
              <div className="font-mono text-emerald-800">
                {bulkQueue.customers[bulkQueue.index]?.whatsapp_number}
              </div>
              <p className="text-emerald-900 pt-1">
                Press Send inside WhatsApp, then return here and tap <strong>Next Customer</strong> to continue automatically.
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={advanceSendAllQueue}
                className="flex-1 py-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm"
              >
                {bulkQueue.index + 1 < bulkQueue.customers.length
                  ? `Next Customer (${bulkQueue.index + 2}/${bulkQueue.customers.length})`
                  : 'Finish Queue'}
              </button>
              <button
                type="button"
                onClick={() => void copyAllRecipients()}
                className="py-3 px-3.5 rounded-2xl border border-stone-300 text-xs font-bold text-stone-700 hover:bg-stone-50"
              >
                {bulkQueue.copiedAll ? 'Copied!' : 'Copy List'}
              </button>
            </div>
            <p className="text-[10px] text-stone-500 text-center">
              Tip: Plug Meta WhatsApp Cloud API keys into <code>supabase/functions/send-whatsapp</code> later for 100% background bulk delivery without opening tabs.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
