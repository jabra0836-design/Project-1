import { useMemo, useState } from 'react';
import { Plus, Search, QrCode, Layers } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { getT } from '../lib/i18n';
import { CATEGORY_IMAGES, fmtUsd, makeBarcode, statusColorClass, statusLabel } from '../lib/format';
import type { Product, Roll, TextileCategory } from '../types/erp';
import { BarcodeSVG, EmptyState, inputCls, labelCls, Modal, primaryBtnCls, secondaryBtnCls } from '../components/UI';

type Tab = 'rolls' | 'products' | 'movements';

export function InventoryView() {
  const { dataset, lang, selectedBranchId, saveProduct, addRollsBatch, updateRollStatus, toast } = useERP();
  const t = getT(lang);

  const [tab, setTab] = useState<Tab>('rolls');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | TextileCategory>('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [prodModal, setProdModal] = useState(false);
  const [prodForm, setProdForm] = useState({
    sku: '',
    barcode: '',
    name: '',
    category: 'Baariga' as TextileCategory,
    fabricType: '',
    color: '',
    pattern: '',
    purchasePriceUsd: 50,
    wholesalePriceUsd: 95,
    minSellingPriceUsd: 80,
    reorderLevel: 8,
    status: 'active' as 'active' | 'inactive',
  });

  const [batchModal, setBatchModal] = useState(false);
  const [batchForm, setBatchForm] = useState({
    productId: '',
    branchId: '',
    warehouseId: '',
    qty: 5,
    landedCostUsd: 65,
    batchNumber: '',
  });

  const [inspectRoll, setInspectRoll] = useState<Roll | null>(null);
  const [newRollStatus, setNewRollStatus] = useState<Roll['status']>('available');
  const [statusNote, setStatusNote] = useState('');

  const matchBranch = (bId: string) => selectedBranchId === 'all' || bId === selectedBranchId;

  const filteredRolls = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dataset.rolls.filter((r) => {
      if (!matchBranch(r.branchId)) return false;
      if (catFilter !== 'all' && r.category !== catFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q && !(`${r.rollCode} ${r.barcode} ${r.productName}`.toLowerCase().includes(q))) return false;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataset.rolls, selectedBranchId, catFilter, statusFilter, search]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dataset.products.filter((p) => {
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (q && !(`${p.name} ${p.sku} ${p.barcode}`.toLowerCase().includes(q))) return false;
      return true;
    });
  }, [dataset.products, catFilter, search]);

  const submitProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodForm.name.trim() || !prodForm.sku.trim()) {
      toast(t.common.required, 'error');
      return;
    }
    await saveProduct({
      ...prodForm,
      barcode: prodForm.barcode || makeBarcode(prodForm.sku),
      imageUrl: CATEGORY_IMAGES[prodForm.category],
    });
    setProdModal(false);
  };

  const submitBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchForm.productId || !batchForm.branchId) {
      toast(t.common.required, 'error');
      return;
    }
    await addRollsBatch(batchForm);
    setBatchModal(false);
  };

  const openInspect = (r: Roll) => {
    setInspectRoll(r);
    setNewRollStatus(r.status);
    setStatusNote(r.notes || '');
  };

  const saveRollUpdate = async () => {
    if (!inspectRoll) return;
    await updateRollStatus(inspectRoll.id, newRollStatus, statusNote);
    setInspectRoll(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1535] dark:text-white">{t.nav.inventory}</h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {lang === 'so'
              ? 'Roll kasta si gaar ah ayaa loogu raad-raacaa Roll ID & Barcode. Roll dhan oo keliya ayaa la iibin karaa.'
              : 'Every whole roll carries a unique Roll ID and barcode. Rolls are never split.'}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => {
              const p = dataset.products[0];
              setBatchForm({
                productId: p?.id || '',
                branchId: dataset.branches[0]?.id || '',
                warehouseId: dataset.warehouses[0]?.id || '',
                qty: 5,
                landedCostUsd: p?.purchasePriceUsd || 55,
                batchNumber: '',
              });
              setBatchModal(true);
            }}
            className={secondaryBtnCls}
            disabled={dataset.products.length === 0 || dataset.branches.length === 0}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>{lang === 'so' ? 'Diiwaangeli Rolls' : 'Register Rolls'}</span>
          </button>
          <button
            onClick={() => {
              const sku = `TXT-${String(dataset.products.length + 1).padStart(3, '0')}`;
              setProdForm({
                sku,
                barcode: makeBarcode(sku),
                name: '',
                category: 'Baariga',
                fabricType: '',
                color: '',
                pattern: '',
                purchasePriceUsd: 55,
                wholesalePriceUsd: 105,
                minSellingPriceUsd: 90,
                reorderLevel: 8,
                status: 'active',
              });
              setProdModal(true);
            }}
            className={primaryBtnCls}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{lang === 'so' ? 'Alaab Cusub' : 'New Product'}</span>
          </button>
        </div>
      </div>

      {/* Category Photo Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {(['Baariga', 'Karbasarka', 'Gorgorad'] as const).map((cat) => {
          const catRolls = dataset.rolls.filter((r) => r.category === cat && matchBranch(r.branchId));
          const avail = catRolls.filter((r) => r.status === 'available').length;
          const sold = catRolls.filter((r) => r.status === 'sold').length;
          return (
            <button
              key={cat}
              onClick={() => setCatFilter(catFilter === cat ? 'all' : cat)}
              className={`group flex items-center gap-4 rounded-xl border bg-white p-3 text-left transition-colors dark:bg-[#111C44] cursor-pointer ${
                catFilter === cat ? 'border-[#C6A15B]' : 'border-slate-200 dark:border-slate-800 hover:border-[#C6A15B]/60'
              }`}
            >
              <div className="h-16 w-20 rounded-lg overflow-hidden bg-[#F5F0E6] dark:bg-[#172554] shrink-0">
                <img
                  src={CATEGORY_IMAGES[cat]}
                  alt={cat}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#0B1535] dark:text-white">{cat}</div>
                <div className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {avail} {statusLabel('available', lang)} · {sold} {statusLabel('sold', lang)}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Tabs + Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-[#111C44] w-fit">
          {([
            ['rolls', lang === 'so' ? 'Rolls-ka Shaqsi' : 'Individual Rolls'],
            ['products', lang === 'so' ? 'Katalogga Alaabta' : 'Products'],
            ['movements', lang === 'so' ? 'Dhaqdhaqaaqa' : 'Movements'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                tab === key
                  ? 'bg-[#172554] text-white dark:bg-[#C6A15B] dark:text-[#0B1535]'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.common.search}
              className="rounded-lg border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#C6A15B] focus:outline-none dark:border-slate-700 dark:bg-[#111C44] dark:text-slate-100"
            />
          </div>
          {tab === 'rolls' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-[#C6A15B] focus:outline-none dark:border-slate-700 dark:bg-[#111C44] dark:text-slate-200"
            >
              <option value="all">{t.common.all}</option>
              <option value="available">{statusLabel('available', lang)}</option>
              <option value="sold">{statusLabel('sold', lang)}</option>
              <option value="returned">{statusLabel('returned', lang)}</option>
              <option value="damaged">{statusLabel('damaged', lang)}</option>
              <option value="in_transit">{statusLabel('in_transit', lang)}</option>
            </select>
          )}
        </div>
      </div>

      {/* Tab Content */}
      {tab === 'rolls' && (
        filteredRolls.length === 0 ? (
          <EmptyState
            title={lang === 'so' ? 'Weli rolls lama diiwaangelin' : 'No rolls match your filters'}
            description={lang === 'so' ? 'Ku dar alaab cusub ka dibna diiwaangeli rolls ama guddoon shipment China ka yimid.' : 'Add a product and register rolls or receive a China import shipment.'}
          />
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C44] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="px-4 py-3 font-medium">Roll ID</th>
                    <th className="px-4 py-3 font-medium">Barcode</th>
                    <th className="px-4 py-3 font-medium">{t.common.name}</th>
                    <th className="px-4 py-3 font-medium">{t.common.branch}</th>
                    <th className="px-4 py-3 font-medium text-right">Landed</th>
                    <th className="px-4 py-3 font-medium text-right">{lang === 'so' ? 'Iibka' : 'Price'}</th>
                    <th className="px-4 py-3 font-medium">{t.common.status}</th>
                    <th className="px-4 py-3 font-medium text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredRolls.slice(0, 80).map((r) => {
                    const br = dataset.branches.find((b) => b.id === r.branchId);
                    return (
                      <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-2.5 font-mono font-medium text-[#0B1535] dark:text-white">{r.rollCode}</td>
                        <td className="px-4 py-2.5 font-mono text-slate-500 dark:text-slate-400">{r.barcode}</td>
                        <td className="px-4 py-2.5 text-slate-700 dark:text-slate-200">
                          <div>{r.productName}</div>
                          <div className="text-[11px] text-slate-400">{r.category} · {r.batchNumber || '—'}</div>
                        </td>
                        <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{br?.city || br?.name || '—'}</td>
                        <td className="px-4 py-2.5 font-mono text-right tabular-nums text-slate-600 dark:text-slate-300">{fmtUsd(r.landedCostUsd)}</td>
                        <td className="px-4 py-2.5 font-mono text-right tabular-nums text-[#0B1535] dark:text-white">{fmtUsd(r.sellingPriceUsd)}</td>
                        <td className={`px-4 py-2.5 font-medium ${statusColorClass(r.status)}`}>{statusLabel(r.status, lang)}</td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            onClick={() => openInspect(r)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#B08B43] hover:underline cursor-pointer"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            <span>{lang === 'so' ? 'Barcode / Faahfaahin' : 'Inspect'}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {tab === 'products' && (
        filteredProducts.length === 0 ? (
          <EmptyState
            title={lang === 'so' ? 'Weli alaab lama gelin' : 'No products found'}
            description={lang === 'so' ? 'Ku dar alaabtaada Baariga, Karbasarka, ama Gorgorad.' : 'Add Baariga, Karbasarka, or Gorgorad wholesale textile SKUs.'}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredProducts.map((p: Product) => {
              const avail = dataset.rolls.filter((r) => r.productId === p.id && r.status === 'available').length;
              return (
                <div key={p.id} className="rounded-xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-[#111C44]">
                  <div className="h-36 bg-[#F5F0E6] dark:bg-[#172554] overflow-hidden">
                    <img
                      src={p.imageUrl || CATEGORY_IMAGES[p.category]}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-4">
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {p.sku} · {p.category}
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-[#0B1535] dark:text-white">{p.name}</h3>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {p.fabricType || 'Textile'} · {p.color || 'Mixed'}
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">{lang === 'so' ? 'Iibka Jumlada' : 'Wholesale'}</div>
                        <div className="font-mono font-semibold text-[#0B1535] dark:text-white tabular-nums">{fmtUsd(p.wholesalePriceUsd)}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-slate-500 dark:text-slate-400">{statusLabel('available', lang)}</div>
                        <div className="font-mono font-semibold text-[#C6A15B] tabular-nums">{avail} {t.common.rolls}</div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {tab === 'movements' && (
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C44] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-4 py-3 font-medium">{t.common.date}</th>
                  <th className="px-4 py-3 font-medium">Roll ID</th>
                  <th className="px-4 py-3 font-medium">{lang === 'so' ? 'Nooca' : 'Type'}</th>
                  <th className="px-4 py-3 font-medium">{lang === 'so' ? 'Isbeddelka' : 'Transition'}</th>
                  <th className="px-4 py-3 font-medium">{t.common.notes}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {dataset.inventoryMovements.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-400">{t.common.empty}</td>
                  </tr>
                ) : (
                  dataset.inventoryMovements.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-2.5 font-mono text-slate-500">{m.createdAt || '—'}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-800 dark:text-slate-200">{m.rollCode}</td>
                      <td className="px-4 py-2.5 capitalize">{m.type}</td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                        {m.fromStatus ? `${statusLabel(m.fromStatus, lang)} → ` : ''}{statusLabel(m.toStatus, lang)}
                      </td>
                      <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400">{m.notes || m.referenceId || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New Product Modal */}
      <Modal open={prodModal} onClose={() => setProdModal(false)} title={lang === 'so' ? 'Ku dar Alaab Cusub' : 'New Textile Product'}>
        <form onSubmit={submitProduct} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>SKU *</label>
              <input className={inputCls} value={prodForm.sku} onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })} required />
            </div>
            <div>
              <label className={labelCls}>{t.common.category} *</label>
              <select
                className={inputCls}
                value={prodForm.category}
                onChange={(e) => setProdForm({ ...prodForm, category: e.target.value as TextileCategory })}
              >
                <option value="Baariga">Baariga</option>
                <option value="Karbasarka">Karbasarka</option>
                <option value="Gorgorad">Gorgorad</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>{t.common.name} *</label>
            <input className={inputCls} value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} required />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>{lang === 'so' ? 'Nooca Dharka' : 'Fabric'}</label>
              <input className={inputCls} value={prodForm.fabricType} onChange={(e) => setProdForm({ ...prodForm, fabricType: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'so' ? 'Midabka' : 'Color'}</label>
              <input className={inputCls} value={prodForm.color} onChange={(e) => setProdForm({ ...prodForm, color: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'so' ? 'Naqshad' : 'Pattern'}</label>
              <input className={inputCls} value={prodForm.pattern} onChange={(e) => setProdForm({ ...prodForm, pattern: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>{lang === 'so' ? 'Qiimaha Iibsiga (USD)' : 'Purchase ($)'}</label>
              <input type="number" step="0.01" min="0" className={inputCls} value={prodForm.purchasePriceUsd} onChange={(e) => setProdForm({ ...prodForm, purchasePriceUsd: Number(e.target.value) })} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'so' ? 'Qiimaha Jumlada ($)' : 'Wholesale ($)'}</label>
              <input type="number" step="0.01" min="0" className={inputCls} value={prodForm.wholesalePriceUsd} onChange={(e) => setProdForm({ ...prodForm, wholesalePriceUsd: Number(e.target.value) })} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'so' ? 'Ugu yaraan ($)' : 'Min Price ($)'}</label>
              <input type="number" step="0.01" min="0" className={inputCls} value={prodForm.minSellingPriceUsd} onChange={(e) => setProdForm({ ...prodForm, minSellingPriceUsd: Number(e.target.value) })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setProdModal(false)} className={secondaryBtnCls}>{t.common.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.common.save}</button>
          </div>
        </form>
      </Modal>

      {/* Register Rolls Batch Modal */}
      <Modal open={batchModal} onClose={() => setBatchModal(false)} title={lang === 'so' ? 'Diiwaangeli Rolls Cusub' : 'Register Whole Rolls'} size="md">
        <form onSubmit={submitBatch} className="space-y-4">
          <div>
            <label className={labelCls}>{lang === 'so' ? 'Alaabta' : 'Product'} *</label>
            <select
              className={inputCls}
              value={batchForm.productId}
              onChange={(e) => {
                const p = dataset.products.find((x) => x.id === e.target.value);
                setBatchForm({ ...batchForm, productId: e.target.value, landedCostUsd: p?.purchasePriceUsd || 50 });
              }}
            >
              {dataset.products.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.category})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>{t.common.branch} *</label>
              <select className={inputCls} value={batchForm.branchId} onChange={(e) => setBatchForm({ ...batchForm, branchId: e.target.value })}>
                {dataset.branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t.common.warehouse}</label>
              <select className={inputCls} value={batchForm.warehouseId} onChange={(e) => setBatchForm({ ...batchForm, warehouseId: e.target.value })}>
                <option value="">—</option>
                {dataset.warehouses.filter((w) => w.branchId === batchForm.branchId).map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>{lang === 'so' ? 'Tirada Rolls (1-50)' : 'Roll Quantity (1-50)'}</label>
              <input type="number" min="1" max="50" className={inputCls} value={batchForm.qty} onChange={(e) => setBatchForm({ ...batchForm, qty: Number(e.target.value) })} />
            </div>
            <div>
              <label className={labelCls}>Landed Cost / Roll ($)</label>
              <input type="number" step="0.01" min="0" className={inputCls} value={batchForm.landedCostUsd} onChange={(e) => setBatchForm({ ...batchForm, landedCostUsd: Number(e.target.value) })} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Batch Number</label>
            <input className={inputCls} value={batchForm.batchNumber} onChange={(e) => setBatchForm({ ...batchForm, batchNumber: e.target.value })} placeholder="BATCH-2026-12" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setBatchModal(false)} className={secondaryBtnCls}>{t.common.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.common.save}</button>
          </div>
        </form>
      </Modal>

      {/* Inspect Roll + Barcode Modal */}
      <Modal open={!!inspectRoll} onClose={() => setInspectRoll(null)} title={inspectRoll?.rollCode || ''} size="md">
        {inspectRoll && (
          <div className="space-y-5">
            <div className="flex flex-col items-center justify-center rounded-xl bg-[#F5F0E6]/60 p-5 dark:bg-[#0B1535]">
              <BarcodeSVG value={inspectRoll.barcode} />
              <div className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                {inspectRoll.productName} · {inspectRoll.category}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div className="text-slate-500">Purchase</div>
                <div className="mt-1 font-mono font-semibold tabular-nums">{fmtUsd(inspectRoll.purchaseCostUsd)}</div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div className="text-slate-500">Landed Cost</div>
                <div className="mt-1 font-mono font-semibold tabular-nums">{fmtUsd(inspectRoll.landedCostUsd)}</div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div className="text-slate-500">Wholesale</div>
                <div className="mt-1 font-mono font-semibold tabular-nums">{fmtUsd(inspectRoll.sellingPriceUsd)}</div>
              </div>
            </div>
            {inspectRoll.status !== 'sold' && (
              <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <div>
                  <label className={labelCls}>{lang === 'so' ? 'Beddel Xaaladda Roll-ka' : 'Update Roll Status'}</label>
                  <select className={inputCls} value={newRollStatus} onChange={(e) => setNewRollStatus(e.target.value as Roll['status'])}>
                    <option value="available">{statusLabel('available', lang)}</option>
                    <option value="reserved">{statusLabel('reserved', lang)}</option>
                    <option value="damaged">{statusLabel('damaged', lang)}</option>
                    <option value="returned">{statusLabel('returned', lang)}</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>{t.common.notes}</label>
                  <input className={inputCls} value={statusNote} onChange={(e) => setStatusNote(e.target.value)} />
                </div>
                <div className="flex justify-end gap-2">
                  <button onClick={() => window.print()} className={secondaryBtnCls}>{t.common.print}</button>
                  <button onClick={saveRollUpdate} className={primaryBtnCls}>{t.common.save}</button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
