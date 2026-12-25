import { useMemo, useState } from 'react';
import { Plus, Check, X, Printer, RotateCcw } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { getT } from '../lib/i18n';
import { fmtUsd, statusColorClass, statusLabel } from '../lib/format';
import type { SaleType, SalesInvoice } from '../types/erp';
import { EmptyState, inputCls, labelCls, Modal, primaryBtnCls, secondaryBtnCls } from '../components/UI';

type Tab = 'invoices' | 'approvals' | 'returns';

export function SalesView() {
  const {
    dataset, lang, selectedBranchId, isManager,
    createSale, approveInvoice, createSalesReturn, approveSalesReturn, toast,
  } = useERP();
  const t = getT(lang);

  const [tab, setTab] = useState<Tab>('invoices');
  const [saleModal, setSaleModal] = useState(false);
  const [branchId, setBranchId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [pickedRolls, setPickedRolls] = useState<string[]>([]);
  const [discountUsd, setDiscountUsd] = useState(0);
  const [saleType, setSaleType] = useState<SaleType>('cash');
  const [paidUsd, setPaidUsd] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'bank' | 'mobile_money'>('cash');
  const [notes, setNotes] = useState('');

  const [receipt, setReceipt] = useState<SalesInvoice | null>(null);
  const [returnTarget, setReturnTarget] = useState<SalesInvoice | null>(null);
  const [returnReason, setReturnReason] = useState('');

  const matchBranch = (bId: string) => selectedBranchId === 'all' || bId === selectedBranchId;

  const availableRolls = useMemo(
    () => dataset.rolls.filter((r) => r.status === 'available' && (!branchId || r.branchId === branchId)),
    [dataset.rolls, branchId],
  );

  const subtotal = pickedRolls.reduce(
    (s, id) => s + (dataset.rolls.find((r) => r.id === id)?.sellingPriceUsd || 0),
    0,
  );
  const total = Math.max(0, subtotal - discountUsd);
  const discPct = subtotal > 0 ? (discountUsd / subtotal) * 100 : 0;
  const maxDisc = dataset.settings.maxDiscountPercent ?? 10;
  const selectedCust = dataset.customers.find((c) => c.id === customerId);
  const pendingInvoices = dataset.salesInvoices.filter((i) => i.status === 'pending_approval');

  const openSale = () => {
    setBranchId(selectedBranchId !== 'all' ? selectedBranchId : dataset.branches[0]?.id || '');
    setCustomerId(dataset.customers[0]?.id || '');
    setPickedRolls([]);
    setDiscountUsd(0);
    setSaleType('cash');
    setPaidUsd(0);
    setNotes('');
    setSaleModal(true);
  };

  const toggleRoll = (id: string) => {
    setPickedRolls((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const submitSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchId || !customerId || pickedRolls.length === 0) {
      toast(lang === 'so' ? 'Fadlan dooro laanta, macmiilka, iyo ugu yaraan hal roll.' : 'Select branch, customer, and at least one whole roll.', 'error');
      return;
    }
    try {
      const inv = await createSale({
        branchId, customerId, rollIds: pickedRolls, discountUsd,
        saleType, paidUsd: saleType === 'cash' ? total : saleType === 'credit' ? 0 : paidUsd,
        paymentMethod, notes,
      });
      setSaleModal(false);
      if (inv.status === 'confirmed') setReceipt(inv);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Sale failed', 'error');
    }
  };

  const submitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget || !returnReason.trim()) { toast(t.common.required, 'error'); return; }
    await createSalesReturn({ invoiceId: returnTarget.id, rollIds: returnTarget.rollIds, reason: returnReason });
    setReturnTarget(null);
    setReturnReason('');
  };

  const invoices = dataset.salesInvoices.filter((i) => matchBranch(i.branchId));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1535] dark:text-white">{t.nav.sales}</h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {lang === 'so'
              ? 'Iibka jumlada oo keliya — Roll dhan oo diyaar ah. Xisaabaadka COGS iyo Revenue si toos ah ayaa loo post-gareeyaa.'
              : 'Whole-roll wholesale invoicing with automatic credit validation and double-entry COGS posting.'}
          </p>
        </div>
        <button
          onClick={openSale}
          className={primaryBtnCls}
          disabled={dataset.branches.length === 0 || dataset.customers.length === 0}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{lang === 'so' ? 'Iib Cusub (Invoice)' : 'New Wholesale Sale'}</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-[#111C44] w-fit">
        {([
          ['invoices', `Invoices (${invoices.length})`],
          ['approvals', `${t.kpi.pendingApprovals} (${pendingInvoices.length})`],
          ['returns', `${lang === 'so' ? 'Soo Celinta' : 'Returns'} (${dataset.salesReturns.length})`],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
              tab === key ? 'bg-[#172554] text-white dark:bg-[#C6A15B] dark:text-[#0B1535]' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'invoices' && (
        invoices.length === 0 ? (
          <EmptyState
            title={lang === 'so' ? 'Weli invoice lama samayn' : 'No wholesale invoices yet'}
            description={lang === 'so' ? 'Abuur laan, macmiil, iyo rolls diyaar ah ka dibna samee iibkii ugu horreeyey.' : 'Ensure a branch, customer, and available rolls exist to create your first invoice.'}
          />
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C44] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="px-4 py-3 font-medium">Invoice #</th>
                    <th className="px-4 py-3 font-medium">{lang === 'so' ? 'Macmiil' : 'Customer'}</th>
                    <th className="px-4 py-3 font-medium text-right">{t.common.rolls}</th>
                    <th className="px-4 py-3 font-medium text-right">{t.common.total}</th>
                    <th className="px-4 py-3 font-medium text-right">{lang === 'so' ? 'Harsan' : 'Due'}</th>
                    <th className="px-4 py-3 font-medium">{t.common.status}</th>
                    <th className="px-4 py-3 font-medium text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-mono font-medium">
                        <div>{inv.invoiceNumber}</div>
                        <div className="text-[11px] text-slate-400">{inv.date}</div>
                      </td>
                      <td className="px-4 py-2.5">{inv.customerName}</td>
                      <td className="px-4 py-2.5 font-mono text-right tabular-nums">{inv.rollCount}</td>
                      <td className="px-4 py-2.5 font-mono text-right tabular-nums font-medium">{fmtUsd(inv.totalUsd)}</td>
                      <td className="px-4 py-2.5 font-mono text-right tabular-nums text-amber-700 dark:text-amber-400">{fmtUsd(inv.outstandingUsd)}</td>
                      <td className={`px-4 py-2.5 font-medium ${statusColorClass(inv.status)}`}>
                        {statusLabel(inv.status, lang)}
                        <div className="text-[11px] text-slate-400">{statusLabel(inv.paymentStatus, lang)}</div>
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <button onClick={() => setReceipt(inv)} className="text-[#B08B43] hover:underline mr-3 cursor-pointer">
                          <Printer className="h-3.5 w-3.5 inline" />
                        </button>
                        {inv.status === 'confirmed' && (
                          <button onClick={() => setReturnTarget(inv)} className="text-slate-500 hover:text-red-600 cursor-pointer" title="Sales Return">
                            <RotateCcw className="h-3.5 w-3.5 inline" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {tab === 'approvals' && (
        pendingInvoices.length === 0 ? (
          <EmptyState
            title={lang === 'so' ? 'Ma jiraan invoices sugaya ansixin' : 'No pending sales approvals'}
            description={lang === 'so' ? 'Invoices-ka dhaafa xadka qiimo-dhimista ama deynta halkan ayay ku soo muuqdaan.' : 'Invoices exceeding discount or customer credit limits appear here for manager approval.'}
          />
        ) : (
          <div className="space-y-3">
            {pendingInvoices.map((inv) => (
              <div key={inv.id} className="rounded-xl border border-amber-300/60 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 dark:border-amber-700/50 dark:bg-[#111C44]">
                <div>
                  <div className="font-mono text-xs text-slate-500">{inv.invoiceNumber} · {inv.date}</div>
                  <div className="mt-1 text-sm font-semibold text-[#0B1535] dark:text-white">
                    {inv.customerName} — {fmtUsd(inv.totalUsd)} ({inv.rollCount} {t.common.rolls})
                  </div>
                  <div className="mt-1 text-xs text-amber-700 dark:text-amber-400">{inv.approvalReason}</div>
                </div>
                {isManager && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button onClick={() => approveInvoice(inv.id, false)} className="inline-flex items-center gap-1 rounded-lg border border-red-300 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 cursor-pointer">
                      <X className="h-3.5 w-3.5" /> {t.common.reject}
                    </button>
                    <button onClick={() => approveInvoice(inv.id, true)} className={primaryBtnCls}>
                      <Check className="h-3.5 w-3.5" /> {t.common.approve}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'returns' && (
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C44] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="px-4 py-3 font-medium">Return #</th>
                  <th className="px-4 py-3 font-medium">Invoice</th>
                  <th className="px-4 py-3 font-medium">{lang === 'so' ? 'Macmiil' : 'Customer'}</th>
                  <th className="px-4 py-3 font-medium text-right">USD</th>
                  <th className="px-4 py-3 font-medium">{t.common.status}</th>
                  <th className="px-4 py-3 font-medium text-right">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {dataset.salesReturns.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-400">{t.common.empty}</td></tr>
                ) : (
                  dataset.salesReturns.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-2.5 font-mono">{r.returnNumber}</td>
                      <td className="px-4 py-2.5 font-mono">{r.invoiceNumber}</td>
                      <td className="px-4 py-2.5">{r.customerName}</td>
                      <td className="px-4 py-2.5 font-mono text-right tabular-nums">{fmtUsd(r.refundAmountUsd)}</td>
                      <td className={`px-4 py-2.5 font-medium ${statusColorClass(r.status)}`}>{statusLabel(r.status, lang)}</td>
                      <td className="px-4 py-2.5 text-right">
                        {r.status === 'pending' && isManager && (
                          <div className="inline-flex gap-2">
                            <button onClick={() => approveSalesReturn(r.id, true)} className="text-emerald-700 hover:underline cursor-pointer">{t.common.approve}</button>
                            <button onClick={() => approveSalesReturn(r.id, false)} className="text-red-600 hover:underline cursor-pointer">{t.common.reject}</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New Wholesale Sale Modal */}
      <Modal open={saleModal} onClose={() => setSaleModal(false)} title={lang === 'so' ? 'Iib Jumlo Cusub (Whole Roll Only)' : 'New Whole-Roll Wholesale Sale'} size="xl">
        <form onSubmit={submitSale} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>{t.common.branch} *</label>
              <select className={inputCls} value={branchId} onChange={(e) => { setBranchId(e.target.value); setPickedRolls([]); }}>
                {dataset.branches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.city})</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'so' ? 'Macmiil' : 'Customer'} *</label>
              <select className={inputCls} value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                {dataset.customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} — {lang === 'so' ? 'Deyn' : 'Bal'}: {fmtUsd(c.currentBalanceUsd)}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {lang === 'so' ? 'Dooro Rolls Diyaar ah' : 'Select Available Whole Rolls'} ({pickedRolls.length})
              </label>
              <span className="text-[11px] text-slate-400">{availableRolls.length} {statusLabel('available', lang)}</span>
            </div>
            <div className="max-h-52 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800">
              {availableRolls.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">
                  {lang === 'so' ? 'Laantan ma hayso rolls diyaar ah.' : 'No available rolls in this branch.'}
                </div>
              ) : (
                availableRolls.map((r) => {
                  const checked = pickedRolls.includes(r.id);
                  return (
                    <label
                      key={r.id}
                      className={`flex items-center justify-between px-4 py-2.5 text-xs cursor-pointer transition-colors ${
                        checked ? 'bg-[#F5F0E6]/80 dark:bg-[#172554]' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input type="checkbox" checked={checked} onChange={() => toggleRoll(r.id)} className="accent-[#172554]" />
                        <div>
                          <div className="font-mono font-medium text-[#0B1535] dark:text-white">{r.rollCode}</div>
                          <div className="text-[11px] text-slate-500">{r.productName} · {r.category}</div>
                        </div>
                      </div>
                      <span className="font-mono font-semibold tabular-nums">{fmtUsd(r.sellingPriceUsd)}</span>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className={labelCls}>{lang === 'so' ? 'Nooca Iibka' : 'Payment Type'}</label>
              <select className={inputCls} value={saleType} onChange={(e) => setSaleType(e.target.value as SaleType)}>
                <option value="cash">{statusLabel('cash', lang)}</option>
                <option value="credit">{statusLabel('credit', lang)}</option>
                <option value="partial">{statusLabel('partial', lang)}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'so' ? 'Qiimo-dhimis ($)' : 'Discount ($)'}</label>
              <input type="number" step="0.01" min="0" className={inputCls} value={discountUsd} onChange={(e) => setDiscountUsd(Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'so' ? 'Habka Lacagta' : 'Method'}</label>
              <select className={inputCls} value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as 'cash' | 'bank' | 'mobile_money')}>
                <option value="cash">{statusLabel('cash', lang)}</option>
                <option value="bank">{statusLabel('bank', lang)}</option>
                <option value="mobile_money">Mobile Money</option>
              </select>
            </div>
          </div>

          {saleType === 'partial' && (
            <div className="max-w-xs">
              <label className={labelCls}>{lang === 'so' ? 'Lacagta Hadda La Bixiyey ($)' : 'Paid Amount ($)'}</label>
              <input type="number" step="0.01" min="0" max={total} className={inputCls} value={paidUsd} onChange={(e) => setPaidUsd(Number(e.target.value))} />
            </div>
          )}

          {/* Live summary & threshold notice */}
          <div className="rounded-xl border border-slate-200 bg-[#F5F0E6]/60 p-4 dark:border-slate-700 dark:bg-[#0B1535] space-y-1.5 text-xs">
            <div className="flex justify-between"><span>Subtotal ({pickedRolls.length} rolls)</span><span className="font-mono tabular-nums">{fmtUsd(subtotal)}</span></div>
            <div className="flex justify-between"><span>Discount ({discPct.toFixed(1)}%)</span><span className="font-mono tabular-nums">-{fmtUsd(discountUsd)}</span></div>
            <div className="flex justify-between text-sm font-semibold pt-2 border-t border-slate-300/60 dark:border-slate-700">
              <span>{t.common.total}</span><span className="font-mono tabular-nums">{fmtUsd(total)}</span>
            </div>
            {(discPct > maxDisc || (selectedCust && saleType !== 'cash' && selectedCust.currentBalanceUsd + (total - (saleType === 'partial' ? paidUsd : 0)) > selectedCust.creditLimitUsd)) && (
              <p className="pt-2 text-amber-700 dark:text-amber-400 font-medium">
                {lang === 'so'
                  ? 'Digniin: Invoice-kani wuxuu u gudbi doonaa ansixinta maamulka.'
                  : 'Notice: This invoice exceeds policy thresholds and will be routed for manager approval.'}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSaleModal(false)} className={secondaryBtnCls}>{t.common.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.common.confirm}</button>
          </div>
        </form>
      </Modal>

      {/* Receipt Print Modal */}
      <Modal open={!!receipt} onClose={() => setReceipt(null)} title={receipt?.invoiceNumber || 'Receipt'} size="md">
        {receipt && (
          <div className="space-y-4">
            <div className="border-b border-slate-200 pb-3 dark:border-slate-800">
              <div className="font-display text-lg font-bold">{dataset.settings.companyName}</div>
              <div className="text-xs text-slate-500">{dataset.settings.phone} · {dataset.settings.address}</div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div><span className="text-slate-500">Invoice:</span> <span className="font-mono">{receipt.invoiceNumber}</span></div>
              <div className="text-right"><span className="text-slate-500">{t.common.date}:</span> <span className="font-mono">{receipt.date}</span></div>
              <div><span className="text-slate-500">{lang === 'so' ? 'Macmiil' : 'Customer'}:</span> {receipt.customerName}</div>
              <div className="text-right"><span className="text-slate-500">{t.common.rolls}:</span> <span className="font-mono">{receipt.rollCount}</span></div>
            </div>
            <div className="rounded-lg border border-slate-200 p-3 text-xs space-y-1.5 dark:border-slate-800">
              <div className="flex justify-between"><span>Subtotal</span><span className="font-mono tabular-nums">{fmtUsd(receipt.subtotalUsd)}</span></div>
              <div className="flex justify-between"><span>Discount</span><span className="font-mono tabular-nums">-{fmtUsd(receipt.discountUsd)}</span></div>
              <div className="flex justify-between font-semibold text-sm pt-1.5 border-t border-slate-200 dark:border-slate-800"><span>{t.common.total}</span><span className="font-mono tabular-nums">{fmtUsd(receipt.totalUsd)}</span></div>
              <div className="flex justify-between"><span>{statusLabel('paid', lang)}</span><span className="font-mono tabular-nums">{fmtUsd(receipt.paidUsd)}</span></div>
              <div className="flex justify-between text-amber-700 dark:text-amber-400"><span>{lang === 'so' ? 'Harsan' : 'Outstanding'}</span><span className="font-mono tabular-nums">{fmtUsd(receipt.outstandingUsd)}</span></div>
            </div>
            <div className="flex justify-end gap-2 no-print">
              <button onClick={() => setReceipt(null)} className={secondaryBtnCls}>{t.common.close}</button>
              <button onClick={() => window.print()} className={primaryBtnCls}><Printer className="h-3.5 w-3.5" /> {t.common.print}</button>
            </div>
          </div>
        )}
      </Modal>

      {/* Sales Return Modal */}
      <Modal open={!!returnTarget} onClose={() => setReturnTarget(null)} title={lang === 'so' ? 'Codsi Soo-celin Alaab' : 'Request Sales Return'} size="sm">
        <form onSubmit={submitReturn} className="space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Invoice: <span className="font-mono font-medium">{returnTarget?.invoiceNumber}</span> ({returnTarget?.rollCount} rolls)
          </p>
          <div>
            <label className={labelCls}>{lang === 'so' ? 'Sababta soo-celinta' : 'Return Reason'} *</label>
            <textarea className={inputCls} rows={3} value={returnReason} onChange={(e) => setReturnReason(e.target.value)} required />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReturnTarget(null)} className={secondaryBtnCls}>{t.common.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.common.confirm}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
