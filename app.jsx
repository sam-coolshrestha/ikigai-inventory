import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Plus, Trash2, Pencil, X, Package, Receipt, HeartHandshake, LayoutDashboard, ImagePlus, Search, Check, AlertTriangle } from 'lucide-react';

// ---------- Storage helpers ----------
const KEYS = { products: 'ikigai:products', sales: 'ikigai:sales', donations: 'ikigai:donations' };

async function loadList(key) {
  try {
    const res = await window.storage.get(key);
    return res ? JSON.parse(res.value) : [];
  } catch {
    return [];
  }
}
async function saveList(key, list) {
  try {
    await window.storage.set(key, JSON.stringify(list));
  } catch (e) {
    console.error('Storage save failed', e);
  }
}

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const fmtMoney = (n) => {
  const v = Number(n) || 0;
  return v.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
};
const fmtDate = (iso) => new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
const todayISO = () => new Date().toISOString().slice(0, 10);

const TENURES = [
  { id: '1m', label: '1 month', months: 1 },
  { id: '2m', label: '2 months', months: 2 },
  { id: '3m', label: '3 months', months: 3 },
  { id: '6m', label: '6 months', months: 6 },
  { id: '1y', label: '1 year', months: 12 },
  { id: '2y', label: '2 years', months: 24 },
  { id: 'all', label: 'All time', months: null },
  { id: 'custom', label: 'Custom range', months: null },
];

function withinTenure(dateStr, tenureId, customFrom, customTo) {
  const d = new Date(dateStr);
  if (tenureId === 'all') return true;
  if (tenureId === 'custom') {
    if (customFrom && d < new Date(customFrom)) return false;
    if (customTo && d > new Date(customTo + 'T23:59:59')) return false;
    return true;
  }
  const t = TENURES.find((t) => t.id === tenureId);
  if (!t || !t.months) return true;
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - t.months);
  return d >= cutoff;
}

// ---------- Image compression ----------
function compressImage(file, maxDim = 480, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > height && width > maxDim) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else if (height > maxDim) {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ---------- Small UI atoms ----------
function IconButton({ onClick, title, variant = 'ghost', children }) {
  const base = 'inline-flex items-center justify-center w-8 h-8 rounded-lg transition-colors';
  const variants = {
    ghost: 'text-[var(--ink-soft)] hover:bg-[var(--hairline)] hover:text-[var(--ink)]',
    danger: 'text-[var(--ink-soft)] hover:bg-[#F3E3DC] hover:text-[var(--clay)]',
  };
  return (
    <button onClick={onClick} title={title} className={`${base} ${variants[variant]}`}>
      {children}
    </button>
  );
}

function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="block text-[11px] uppercase tracking-[0.08em] text-[var(--ink-soft)] mb-1.5 font-medium">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-[var(--ink-faint)] mt-1">{hint}</span>}
    </label>
  );
}

const inputCls =
  'w-full rounded-lg border border-[var(--hairline)] bg-[var(--paper)] px-3 py-2 text-[14px] text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:outline-none focus:ring-2 focus:ring-[var(--sage)] focus:border-transparent transition-shadow';

function ConfirmBar({ message, onConfirm, onCancel }) {
  return (
    <div className="flex items-center gap-2 text-[13px]">
      <AlertTriangle size={14} className="text-[var(--clay)] shrink-0" />
      <span className="text-[var(--ink)]">{message}</span>
      <button onClick={onConfirm} className="ml-1 px-2.5 py-1 rounded-md bg-[var(--clay)] text-white text-[12px] font-medium hover:opacity-90">
        Delete
      </button>
      <button onClick={onCancel} className="px-2.5 py-1 rounded-md border border-[var(--hairline)] text-[12px] font-medium hover:bg-[var(--hairline)]">
        Cancel
      </button>
    </div>
  );
}

// ---------- App ----------
export default function App() {
  const [tab, setTab] = useState('dashboard');
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [donations, setDonations] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      const [p, s, d] = await Promise.all([loadList(KEYS.products), loadList(KEYS.sales), loadList(KEYS.donations)]);
      setProducts(p);
      setSales(s);
      setDonations(d);
      setLoaded(true);
    })();
  }, []);

  useEffect(() => { if (loaded) saveList(KEYS.products, products); }, [products, loaded]);
  useEffect(() => { if (loaded) saveList(KEYS.sales, sales); }, [sales, loaded]);
  useEffect(() => { if (loaded) saveList(KEYS.donations, donations); }, [donations, loaded]);

  const nav = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'sales', label: 'Sales', icon: Receipt },
    { id: 'donations', label: 'Donations', icon: HeartHandshake },
  ];

  return (
    <div
      className="min-h-screen w-full flex flex-col md:flex-row"
      style={{
        '--paper': '#F7F5F1',
        '--surface': '#FFFFFF',
        '--ink': '#23271F',
        '--ink-soft': '#5C6259',
        '--ink-faint': '#9CA196',
        '--hairline': '#E7E2D8',
        '--sage': '#7C9885',
        '--sage-deep': '#5E7A68',
        '--clay': '#C2714B',
        '--clay-deep': '#A65A38',
        background: 'var(--paper)',
        color: 'var(--ink)',
        fontFamily: "'Inter', system-ui, sans-serif",
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=Inter:wght@400;500;600;700&display=swap');
        .font-serif-display { font-family: 'Fraunces', serif; font-optical-sizing: auto; }
        ::selection { background: var(--sage); color: white; }
      `}</style>

      {/* Sidebar */}
      <aside className="md:w-60 w-full shrink-0 border-b md:border-b-0 md:border-r border-[var(--hairline)] bg-[var(--surface)] flex md:flex-col">
        <div className="px-5 py-5 hidden md:block">
          <div className="font-serif-display text-[22px] font-semibold tracking-tight">Ikigai</div>
          <div className="text-[11px] uppercase tracking-[0.12em] text-[var(--ink-faint)] mt-0.5">Inventory Ledger</div>
        </div>
        <nav className="flex md:flex-col flex-1 md:px-3 md:py-2 overflow-x-auto md:overflow-visible">
          {nav.map((n) => {
            const Icon = n.icon;
            const active = tab === n.id;
            return (
              <button
                key={n.id}
                onClick={() => setTab(n.id)}
                className={`flex items-center gap-2.5 px-4 md:px-3 py-3 md:py-2.5 md:rounded-lg text-[13.5px] font-medium whitespace-nowrap transition-colors ${
                  active ? 'text-[var(--sage-deep)] md:bg-[#EEF2EC]' : 'text-[var(--ink-soft)] hover:text-[var(--ink)] hover:bg-[var(--paper)]'
                } border-b-2 md:border-b-0 ${active ? 'border-[var(--sage)]' : 'border-transparent'}`}
              >
                <Icon size={16} strokeWidth={2} />
                {n.label}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main */}
      <main className="flex-1 min-w-0 px-4 sm:px-8 py-6 sm:py-8 max-w-5xl mx-auto w-full">
        {!loaded ? (
          <div className="text-[var(--ink-faint)] text-sm">Loading your ledger…</div>
        ) : (
          <>
            {tab === 'dashboard' && <Dashboard sales={sales} donations={donations} products={products} />}
            {tab === 'products' && <Products products={products} setProducts={setProducts} sales={sales} />}
            {tab === 'sales' && <Sales sales={sales} setSales={setSales} products={products} />}
            {tab === 'donations' && <Donations donations={donations} setDonations={setDonations} />}
          </>
        )}
      </main>
    </div>
  );
}

// ---------- Dashboard ----------
function Dashboard({ sales, donations, products }) {
  const [tenure, setTenure] = useState('1m');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const filteredSales = useMemo(
    () => sales.filter((s) => withinTenure(s.date, tenure, customFrom, customTo)),
    [sales, tenure, customFrom, customTo]
  );
  const filteredDonations = useMemo(
    () => donations.filter((d) => withinTenure(d.date, tenure, customFrom, customTo)),
    [donations, tenure, customFrom, customTo]
  );

  const totalProfit = filteredSales.reduce((sum, s) => sum + s.profit, 0);
  const totalDonated = filteredDonations.reduce((sum, d) => sum + Number(d.amount), 0);
  const pureProfit = totalProfit - totalDonated;
  const allTimeProfit = sales.reduce((sum, s) => sum + s.profit, 0);

  // Monthly trend (last 12 months from now, regardless of tenure, for the chart)
  const monthlyData = useMemo(() => {
    const months = [];
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString(undefined, { month: 'short' }), profit: 0, donations: 0 });
    }
    const idx = Object.fromEntries(months.map((m, i) => [m.key, i]));
    sales.forEach((s) => {
      const d = new Date(s.date);
      const k = `${d.getFullYear()}-${d.getMonth()}`;
      if (k in idx) months[idx[k]].profit += s.profit;
    });
    donations.forEach((d0) => {
      const d = new Date(d0.date);
      const k = `${d.getFullYear()}-${d.getMonth()}`;
      if (k in idx) months[idx[k]].donations += Number(d0.amount);
    });
    return months;
  }, [sales, donations]);

  const maxVal = Math.max(1, ...monthlyData.map((m) => Math.max(m.profit, m.donations)));

  return (
    <div className="space-y-7">
      <header>
        <h1 className="font-serif-display text-[26px] font-semibold">Dashboard</h1>
        <p className="text-[13.5px] text-[var(--ink-soft)] mt-0.5">Your business, at a glance.</p>
      </header>

      {/* Tenure selector */}
      <div className="flex flex-wrap gap-1.5">
        {TENURES.map((t) => (
          <button
            key={t.id}
            onClick={() => setTenure(t.id)}
            className={`px-3 py-1.5 rounded-full text-[12.5px] font-medium border transition-colors ${
              tenure === t.id
                ? 'bg-[var(--ink)] text-white border-[var(--ink)]'
                : 'bg-[var(--surface)] text-[var(--ink-soft)] border-[var(--hairline)] hover:border-[var(--ink-faint)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tenure === 'custom' && (
        <div className="flex flex-wrap items-end gap-3 -mt-3">
          <Field label="From">
            <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className={inputCls + ' w-40'} />
          </Field>
          <Field label="To">
            <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className={inputCls + ' w-40'} />
          </Field>
        </div>
      )}

      {/* Pure profit hero */}
      <div className="rounded-2xl bg-[var(--surface)] border border-[var(--hairline)] p-6 sm:p-8">
        <div className="text-[11px] uppercase tracking-[0.1em] text-[var(--ink-faint)] font-medium mb-2">
          Pure profit · {TENURES.find((t) => t.id === tenure)?.label}
        </div>
        <div className={`font-serif-display text-[44px] sm:text-[56px] leading-none font-semibold ${pureProfit < 0 ? 'text-[var(--clay-deep)]' : 'text-[var(--sage-deep)]'}`}>
          ₹{fmtMoney(pureProfit)}
        </div>
        <div className="flex items-center gap-4 mt-5 pt-5 border-t border-[var(--hairline)] flex-wrap">
          <div className="flex items-baseline gap-2">
            <span className="text-[13px] text-[var(--ink-soft)]">Profit earned</span>
            <span className="font-serif-display text-[18px] font-medium text-[var(--ink)]">₹{fmtMoney(totalProfit)}</span>
          </div>
          <span className="text-[var(--ink-faint)]">−</span>
          <div className="flex items-baseline gap-2">
            <span className="text-[13px] text-[var(--ink-soft)]">Donations given</span>
            <span className="font-serif-display text-[18px] font-medium text-[var(--clay-deep)]">₹{fmtMoney(totalDonated)}</span>
          </div>
        </div>
      </div>

      {/* Secondary stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard label="All-time profit" value={`₹${fmtMoney(allTimeProfit)}`} />
        <StatCard label="Sales in period" value={filteredSales.length} />
        <StatCard label="Donations in period" value={filteredDonations.length} />
        <StatCard label="Active products" value={products.length} />
      </div>

      {/* Trend chart */}
      <div className="rounded-2xl bg-[var(--surface)] border border-[var(--hairline)] p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-[14px] font-semibold">Monthly trend</h2>
          <div className="flex items-center gap-4 text-[11.5px] text-[var(--ink-soft)]">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[var(--sage)]"></span>Profit</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[var(--clay)]"></span>Donations</span>
          </div>
        </div>
        <div className="flex items-end gap-2 sm:gap-3 h-40">
          {monthlyData.map((m) => (
            <div key={m.key} className="flex-1 flex flex-col items-center gap-1.5 group">
              <div className="w-full flex items-end justify-center gap-1 h-32">
                <div
                  className="w-2.5 sm:w-3 rounded-t-sm bg-[var(--sage)] transition-all"
                  style={{ height: `${Math.max(2, (m.profit / maxVal) * 100)}%` }}
                  title={`Profit: ₹${fmtMoney(m.profit)}`}
                />
                <div
                  className="w-2.5 sm:w-3 rounded-t-sm bg-[var(--clay)] transition-all"
                  style={{ height: `${Math.max(m.donations > 0 ? 2 : 0, (m.donations / maxVal) * 100)}%` }}
                  title={`Donations: ₹${fmtMoney(m.donations)}`}
                />
              </div>
              <span className="text-[10.5px] text-[var(--ink-faint)]">{m.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="rounded-xl bg-[var(--surface)] border border-[var(--hairline)] px-4 py-3.5">
      <div className="text-[11px] uppercase tracking-[0.08em] text-[var(--ink-faint)] font-medium mb-1">{label}</div>
      <div className="font-serif-display text-[20px] font-semibold">{value}</div>
    </div>
  );
}

// ---------- Products ----------
function Products({ products, setProducts, sales }) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [query, setQuery] = useState('');
  const [confirmId, setConfirmId] = useState(null);

  const filtered = products.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()));

  const saveProduct = (data) => {
    if (editing) {
      setProducts((prev) => prev.map((p) => (p.id === editing.id ? { ...p, ...data } : p)));
    } else {
      setProducts((prev) => [{ id: uid(), createdAt: new Date().toISOString(), ...data }, ...prev]);
    }
    setShowForm(false);
    setEditing(null);
  };

  const deleteProduct = (id) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
    setConfirmId(null);
  };

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-serif-display text-[26px] font-semibold">Products</h1>
          <p className="text-[13.5px] text-[var(--ink-soft)] mt-0.5">{products.length} item{products.length !== 1 ? 's' : ''} in your catalog.</p>
        </div>
        <button
          onClick={() => { setEditing(null); setShowForm(true); }}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[var(--ink)] text-white text-[13.5px] font-medium hover:opacity-90 transition-opacity"
        >
          <Plus size={15} /> Add product
        </button>
      </header>

      {products.length > 0 && (
        <div className="relative max-w-xs">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-faint)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products…"
            className={inputCls + ' pl-9'}
          />
        </div>
      )}

      {products.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No products yet"
          body="Add your first product to start tracking cost prices and stock."
          actionLabel="Add product"
          onAction={() => setShowForm(true)}
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtered.map((p) => (
            <div key={p.id} className="rounded-xl bg-[var(--surface)] border border-[var(--hairline)] overflow-hidden group">
              <div className="aspect-square bg-[var(--paper)] flex items-center justify-center overflow-hidden">
                {p.image ? (
                  <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                ) : (
                  <ImagePlus size={22} className="text-[var(--ink-faint)]" />
                )}
              </div>
              <div className="p-3">
                <div className="text-[13.5px] font-medium truncate">{p.name}</div>
                {p.category && <div className="text-[11px] text-[var(--ink-faint)] mt-0.5">{p.category}</div>}
                <div className="flex items-baseline justify-between mt-2">
                  <span className="font-serif-display text-[15px] font-medium">₹{fmtMoney(p.costPrice)}</span>
                  {p.stock !== '' && p.stock !== undefined && (
                    <span className="text-[11px] text-[var(--ink-soft)]">{p.stock} in stock</span>
                  )}
                </div>
                {confirmId === p.id ? (
                  <div className="mt-2.5 pt-2.5 border-t border-[var(--hairline)]">
                    <ConfirmBar message="Delete this?" onConfirm={() => deleteProduct(p.id)} onCancel={() => setConfirmId(null)} />
                  </div>
                ) : (
                  <div className="flex items-center gap-1 mt-2.5 pt-2.5 border-t border-[var(--hairline)]">
                    <IconButton title="Edit" onClick={() => { setEditing(p); setShowForm(true); }}>
                      <Pencil size={14} />
                    </IconButton>
                    <IconButton title="Delete" variant="danger" onClick={() => setConfirmId(p.id)}>
                      <Trash2 size={14} />
                    </IconButton>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <ProductFormModal
          initial={editing}
          onClose={() => { setShowForm(false); setEditing(null); }}
          onSave={saveProduct}
        />
      )}
    </div>
  );
}

function ProductFormModal({ initial, onClose, onSave }) {
  const [name, setName] = useState(initial?.name || '');
  const [costPrice, setCostPrice] = useState(initial?.costPrice ?? '');
  const [stock, setStock] = useState(initial?.stock ?? '');
  const [category, setCategory] = useState(initial?.category || '');
  const [image, setImage] = useState(initial?.image || '');
  const [imageLoading, setImageLoading] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageLoading(true);
    try {
      const dataUrl = await compressImage(file);
      setImage(dataUrl);
    } catch {
      setError('Could not load image.');
    } finally {
      setImageLoading(false);
    }
  };

  const submit = () => {
    if (!name.trim()) { setError('Product name is required.'); return; }
    if (costPrice === '' || isNaN(Number(costPrice)) || Number(costPrice) < 0) { setError('Enter a valid cost price.'); return; }
    onSave({
      name: name.trim(),
      costPrice: Number(costPrice),
      stock: stock === '' ? '' : Number(stock),
      category: category.trim(),
      image,
    });
  };

  return (
    <Modal onClose={onClose} title={initial ? 'Edit product' : 'Add product'}>
      <div className="space-y-4">
        <Field label="Image">
          <div className="flex items-center gap-3">
            <div className="w-20 h-20 rounded-lg bg-[var(--paper)] border border-[var(--hairline)] overflow-hidden flex items-center justify-center shrink-0">
              {imageLoading ? (
                <span className="text-[10px] text-[var(--ink-faint)]">Loading…</span>
              ) : image ? (
                <img src={image} alt="" className="w-full h-full object-cover" />
              ) : (
                <ImagePlus size={20} className="text-[var(--ink-faint)]" />
              )}
            </div>
            <label className="cursor-pointer px-3 py-2 rounded-lg border border-[var(--hairline)] text-[13px] font-medium hover:bg-[var(--paper)] transition-colors">
              {image ? 'Change image' : 'Upload image'}
              <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
            </label>
          </div>
        </Field>

        <Field label="Product name">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ceramic mug" className={inputCls} autoFocus />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Cost price (supplier)" hint="What you pay per unit">
            <input type="number" min="0" step="0.01" value={costPrice} onChange={(e) => setCostPrice(e.target.value)} placeholder="0.00" className={inputCls} />
          </Field>
          <Field label="Stock" hint="Optional">
            <input type="number" min="0" value={stock} onChange={(e) => setStock(e.target.value)} placeholder="—" className={inputCls} />
          </Field>
        </div>

        <Field label="Category" hint="Optional">
          <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Tableware" className={inputCls} />
        </Field>

        {error && <p className="text-[12.5px] text-[var(--clay-deep)]">{error}</p>}

        <div className="flex gap-2 pt-2">
          <button onClick={submit} className="flex-1 px-4 py-2.5 rounded-lg bg-[var(--ink)] text-white text-[13.5px] font-medium hover:opacity-90">
            {initial ? 'Save changes' : 'Add product'}
          </button>
          <button onClick={onClose} className="px-4 py-2.5 rounded-lg border border-[var(--hairline)] text-[13.5px] font-medium hover:bg-[var(--paper)]">
            Cancel
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ---------- Sales ----------
function Sales({ sales, setSales, products }) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirmId, setConfirmId] = useState(null);

  const sorted = [...sales].sort((a, b) => new Date(b.date) - new Date(a.date));

  const saveSale = (data) => {
    const product = products.find((p) => p.id === data.productId);
    const costPrice = product ? product.costPrice : 0;
    const profit = (Number(data.sellingPrice) - costPrice) * Number(data.quantity);
    if (editing) {
      setSales((prev) => prev.map((s) => (s.id === editing.id ? { ...s, ...data, costPriceAtSale: costPrice, profit } : s)));
    } else {
      setSales((prev) => [{ id: uid(), costPriceAtSale: costPrice, profit, ...data }, ...prev]);
    }
    setShowForm(false);
    setEditing(null);
  };

  const deleteSale = (id) => {
    setSales((prev) => prev.filter((s) => s.id !== id));
    setConfirmId(null);
  };

  const productName = (id) => products.find((p) => p.id === id)?.name || 'Deleted product';

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-serif-display text-[26px] font-semibold">Sales</h1>
          <p className="text-[13.5px] text-[var(--ink-soft)] mt-0.5">{sales.length} sale{sales.length !== 1 ? 's' : ''} logged.</p>
        </div>
        <button
          onClick={() => { setEditing(null); setShowForm(true); }}
          disabled={products.length === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[var(--ink)] text-white text-[13.5px] font-medium hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
        >
          <Plus size={15} /> Log sale
        </button>
      </header>

      {products.length === 0 ? (
        <EmptyState icon={Receipt} title="Add a product first" body="You need at least one product before you can log a sale." />
      ) : sales.length === 0 ? (
        <EmptyState icon={Receipt} title="No sales yet" body="When you sell something, log it here to track profit." actionLabel="Log sale" onAction={() => setShowForm(true)} />
      ) : (
        <div className="rounded-xl bg-[var(--surface)] border border-[var(--hairline)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-[var(--hairline)] text-left text-[11px] uppercase tracking-[0.06em] text-[var(--ink-faint)]">
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium text-right">Qty</th>
                  <th className="px-4 py-3 font-medium text-right">Cost</th>
                  <th className="px-4 py-3 font-medium text-right">Sold for</th>
                  <th className="px-4 py-3 font-medium text-right">Profit</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((s) => (
                  <tr key={s.id} className="border-b border-[var(--hairline)] last:border-0 hover:bg-[var(--paper)]/50">
                    <td className="px-4 py-3 text-[var(--ink-soft)] whitespace-nowrap">{fmtDate(s.date)}</td>
                    <td className="px-4 py-3 font-medium whitespace-nowrap">{productName(s.productId)}</td>
                    <td className="px-4 py-3 text-right">{s.quantity}</td>
                    <td className="px-4 py-3 text-right text-[var(--ink-soft)]">₹{fmtMoney(s.costPriceAtSale)}</td>
                    <td className="px-4 py-3 text-right">₹{fmtMoney(s.sellingPrice)}</td>
                    <td className={`px-4 py-3 text-right font-medium ${s.profit < 0 ? 'text-[var(--clay-deep)]' : 'text-[var(--sage-deep)]'}`}>
                      ₹{fmtMoney(s.profit)}
                    </td>
                    <td className="px-4 py-3">
                      {confirmId === s.id ? (
                        <ConfirmBar message="Delete?" onConfirm={() => deleteSale(s.id)} onCancel={() => setConfirmId(null)} />
                      ) : (
                        <div className="flex items-center justify-end gap-1">
                          <IconButton title="Edit" onClick={() => { setEditing(s); setShowForm(true); }}>
                            <Pencil size={14} />
                          </IconButton>
                          <IconButton title="Delete" variant="danger" onClick={() => setConfirmId(s.id)}>
                            <Trash2 size={14} />
                          </IconButton>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showForm && (
        <SaleFormModal
          initial={editing}
          products={products}
          onClose={() => { setShowForm(false); setEditing(null); }}
          onSave={saveSale}
        />
      )}
    </div>
  );
}

function SaleFormModal({ initial, products, onClose, onSave }) {
  const [productId, setProductId] = useState(initial?.productId || products[0]?.id || '');
  const [sellingPrice, setSellingPrice] = useState(initial?.sellingPrice ?? '');
  const [quantity, setQuantity] = useState(initial?.quantity ?? 1);
  const [date, setDate] = useState(initial?.date || todayISO());
  const [error, setError] = useState('');

  const product = products.find((p) => p.id === productId);
  const previewProfit = product && sellingPrice !== '' ? (Number(sellingPrice) - product.costPrice) * Number(quantity || 0) : null;

  const submit = () => {
    if (!productId) { setError('Select a product.'); return; }
    if (sellingPrice === '' || isNaN(Number(sellingPrice)) || Number(sellingPrice) < 0) { setError('Enter a valid selling price.'); return; }
    if (!quantity || Number(quantity) <= 0) { setError('Quantity must be at least 1.'); return; }
    onSave({ productId, sellingPrice: Number(sellingPrice), quantity: Number(quantity), date });
  };

  return (
    <Modal onClose={onClose} title={initial ? 'Edit sale' : 'Log a sale'}>
      <div className="space-y-4">
        <Field label="Product">
          <select value={productId} onChange={(e) => setProductId(e.target.value)} className={inputCls}>
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Selling price" hint="Per unit">
            <input type="number" min="0" step="0.01" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} placeholder="0.00" className={inputCls} autoFocus />
          </Field>
          <Field label="Quantity">
            <input type="number" min="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} className={inputCls} />
          </Field>
        </div>

        <Field label="Date of sale">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} max={todayISO()} />
        </Field>

        {previewProfit !== null && (
          <div className="rounded-lg bg-[var(--paper)] px-3 py-2.5 flex items-center justify-between">
            <span className="text-[12.5px] text-[var(--ink-soft)]">Profit on this sale</span>
            <span className={`font-serif-display text-[16px] font-medium ${previewProfit < 0 ? 'text-[var(--clay-deep)]' : 'text-[var(--sage-deep)]'}`}>
              ₹{fmtMoney(previewProfit)}
            </span>
          </div>
        )}

        {error && <p className="text-[12.5px] text-[var(--clay-deep)]">{error}</p>}

        <div className="flex gap-2 pt-2">
          <button onClick={submit} className="flex-1 px-4 py-2.5 rounded-lg bg-[var(--ink)] text-white text-[13.5px] font-medium hover:opacity-90">
            {initial ? 'Save changes' : 'Log sale'}
          </button>
          <button onClick={onClose} className="px-4 py-2.5 rounded-lg border border-[var(--hairline)] text-[13.5px] font-medium hover:bg-[var(--paper)]">
            Cancel
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ---------- Donations ----------
function Donations({ donations, setDonations }) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirmId, setConfirmId] = useState(null);

  const sorted = [...donations].sort((a, b) => new Date(b.date) - new Date(a.date));
  const total = donations.reduce((sum, d) => sum + Number(d.amount), 0);

  const saveDonation = (data) => {
    if (editing) {
      setDonations((prev) => prev.map((d) => (d.id === editing.id ? { ...d, ...data } : d)));
    } else {
      setDonations((prev) => [{ id: uid(), ...data }, ...prev]);
    }
    setShowForm(false);
    setEditing(null);
  };

  const deleteDonation = (id) => {
    setDonations((prev) => prev.filter((d) => d.id !== id));
    setConfirmId(null);
  };

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-serif-display text-[26px] font-semibold">Donations</h1>
          <p className="text-[13.5px] text-[var(--ink-soft)] mt-0.5">₹{fmtMoney(total)} given across {donations.length} entr{donations.length !== 1 ? 'ies' : 'y'}.</p>
        </div>
        <button
          onClick={() => { setEditing(null); setShowForm(true); }}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[var(--ink)] text-white text-[13.5px] font-medium hover:opacity-90 transition-opacity"
        >
          <Plus size={15} /> Add donation
        </button>
      </header>

      {donations.length === 0 ? (
        <EmptyState icon={HeartHandshake} title="No donations logged" body="Record any donations your business makes to track pure profit accurately." actionLabel="Add donation" onAction={() => setShowForm(true)} />
      ) : (
        <div className="rounded-xl bg-[var(--surface)] border border-[var(--hairline)] divide-y divide-[var(--hairline)]">
          {sorted.map((d) => (
            <div key={d.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
              <div className="min-w-0">
                <div className="text-[13.5px] font-medium truncate">{d.cause || 'Donation'}</div>
                <div className="text-[12px] text-[var(--ink-faint)] mt-0.5">{fmtDate(d.date)}</div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-serif-display text-[16px] font-medium text-[var(--clay-deep)]">₹{fmtMoney(d.amount)}</span>
                {confirmId === d.id ? (
                  <ConfirmBar message="Delete?" onConfirm={() => deleteDonation(d.id)} onCancel={() => setConfirmId(null)} />
                ) : (
                  <div className="flex items-center gap-1">
                    <IconButton title="Edit" onClick={() => { setEditing(d); setShowForm(true); }}>
                      <Pencil size={14} />
                    </IconButton>
                    <IconButton title="Delete" variant="danger" onClick={() => setConfirmId(d.id)}>
                      <Trash2 size={14} />
                    </IconButton>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <DonationFormModal
          initial={editing}
          onClose={() => { setShowForm(false); setEditing(null); }}
          onSave={saveDonation}
        />
      )}
    </div>
  );
}

function DonationFormModal({ initial, onClose, onSave }) {
  const [amount, setAmount] = useState(initial?.amount ?? '');
  const [date, setDate] = useState(initial?.date || todayISO());
  const [cause, setCause] = useState(initial?.cause || '');
  const [error, setError] = useState('');

  const submit = () => {
    if (amount === '' || isNaN(Number(amount)) || Number(amount) <= 0) { setError('Enter a valid amount.'); return; }
    onSave({ amount: Number(amount), date, cause: cause.trim() });
  };

  return (
    <Modal onClose={onClose} title={initial ? 'Edit donation' : 'Add donation'}>
      <div className="space-y-4">
        <Field label="Amount">
          <input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" className={inputCls} autoFocus />
        </Field>
        <Field label="Date">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} max={todayISO()} />
        </Field>
        <Field label="Recipient / cause" hint="Optional">
          <input value={cause} onChange={(e) => setCause(e.target.value)} placeholder="e.g. Local animal shelter" className={inputCls} />
        </Field>
        {error && <p className="text-[12.5px] text-[var(--clay-deep)]">{error}</p>}
        <div className="flex gap-2 pt-2">
          <button onClick={submit} className="flex-1 px-4 py-2.5 rounded-lg bg-[var(--ink)] text-white text-[13.5px] font-medium hover:opacity-90">
            {initial ? 'Save changes' : 'Add donation'}
          </button>
          <button onClick={onClose} className="px-4 py-2.5 rounded-lg border border-[var(--hairline)] text-[13.5px] font-medium hover:bg-[var(--paper)]">
            Cancel
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ---------- Shared: Modal & Empty state ----------
function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/30 backdrop-blur-[2px]" onClick={onClose}>
      <div
        className="w-full sm:max-w-md bg-[var(--surface)] rounded-t-2xl sm:rounded-2xl border border-[var(--hairline)] shadow-xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--hairline)] sticky top-0 bg-[var(--surface)]">
          <h2 className="font-serif-display text-[17px] font-semibold">{title}</h2>
          <IconButton onClick={onClose} title="Close"><X size={16} /></IconButton>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function EmptyState({ icon: Icon, title, body, actionLabel, onAction }) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--hairline)] py-14 px-6 flex flex-col items-center text-center">
      <div className="w-11 h-11 rounded-full bg-[var(--paper)] flex items-center justify-center mb-3">
        <Icon size={18} className="text-[var(--ink-faint)]" />
      </div>
      <h3 className="font-serif-display text-[16px] font-semibold">{title}</h3>
      <p className="text-[13px] text-[var(--ink-soft)] mt-1 max-w-xs">{body}</p>
      {actionLabel && (
        <button onClick={onAction} className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--ink)] text-white text-[13px] font-medium hover:opacity-90">
          <Plus size={14} /> {actionLabel}
        </button>
      )}
    </div>
  );
}
