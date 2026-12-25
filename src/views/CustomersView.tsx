import { useState } from 'react';
import { Plus, DollarSign, FileText } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { getT } from '../lib/i18n';
import { fmtUsd, statusColorClass, statusLabel } from '../lib/format';
import type { Customer } from '../types/erp';
import { EmptyState, inputCls, labelCls, Modal, primaryBtnCls, secondaryBtnCls } from '../components/UI';

export function CustomersView() {
  const { dataset, lang, selectedBranchId, saveCustomer, recordCustomerPayment, toast } = useERP();
  const t = getT(lang);

  const [cusModal, setCusModal] = useState(false);
  const [form, setForm] = useState({
    code: '', name: '', businessName: '', type: 'wholesale' as Customer['type'],
    phone: '', email: '', city: '', address: '', branchId: '',
    creditLimitUsd: 5000, openingBalanceUsd: 0, status: 'active' as 'active' | 'inactive',
  });

  const [payTarget, setPayTarget] = useState<Customer | null>(null);
  const [payForm, setPayForm] = useState({
    amountUsd: 0, invoiceId: '', method: 'bank' as 'cash' | 'bank' | 'mobile_money', reference: '', notes: '',
  });

  const [ledgerTarget, setLedgerTarget] = useState<Customer | null>(null);

  const customers = dataset.customers.filter(
    (c) => selectedBranchId === 'all' || c.branchId === selectedBranchId,
  );

  const submitCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.branchId) { toast(t.common.required, 'error'); return; }
    await saveCustomer({
      ...form,
      currentBalanceUsd: form.openingBalanceUsd,
    });
    setCusModal(false);
  };

  const openPayment = (c: Customer) => {
    setPayTarget(c);
    setPayForm({ amountUsd: c.currentBalanceUsd || 0, invoiceId: '', method: 'bank', reference: '', notes: '' });
  };

  const submitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget || payForm.amountUsd <= 0) { toast(t.common.required, 'error'); return; }
    await recordCustomerPayment({
      customerId: payTarget.id,
      invoiceId: payForm.invoiceId || undefined,
      branchId: payTarget.branchId,
      amountUsd: payForm.amountUsd,
      method: payForm.method,
      reference: payForm.reference,
      notes: payForm.notes,
    });
    setPayTarget(null);
  };

  const ledgerEntries = ledgerTarget
    ? [
        ...(ledgerTarget.openingBalanceUsd > 0
          ? [{ date: ledgerTarget.createdAt || 'Opening', ref: 'OPEN', type: lang === 'so' ? 'Haraaga Hore' : 'Opening Balance', debit: ledgerTarget.openingBalanceUsd, credit: 0 }]
          : []),
        ...dataset.salesInvoices
          .filter((i) => i.customerId === ledgerTarget.id && i.status === 'confirmed')
          .map((i) => ({ date: i.date, ref: i.invoiceNumber, type: 'Invoice', debit: i.totalUsd, credit: 0 })),
        ...dataset.customerPayments
          .filter((p) => p.customerId === ledgerTarget.id)
          .map((p) => ({ date: p.date, ref: p.receiptNumber, type: `Payment (${p.method})`, debit: 0, credit: p.amountUsd })),
      ].sort((a, b) => a.date.localeCompare(b.date))
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1535] dark:text-white">{t.nav.customers}</h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {lang === 'so'
              ? 'Xisaabaadka macaamiisha jumlada, xadka deynta, lacag-bixinta USD, iyo ledger-ka.'
              : 'Wholesale buyer accounts, credit limits, USD payments, and individual customer ledgers.'}
          </p>
        </div>
        <button
          onClick={() => {
            setForm({
              code: `CUS-${String(dataset.customers.length + 1).padStart(3, '0')}`,
              name: '', businessName: '', type: 'wholesale',
              phone: '', email: '', city: '', address: '',
              branchId: dataset.branches[0]?.id || '',
              creditLimitUsd: 5000, openingBalanceUsd: 0, status: 'active',
            });
            setCusModal(true);
          }}
          className={primaryBtnCls}
          disabled={dataset.branches.length === 0}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{lang === 'so' ? 'Macmiil Cusub' : 'New Customer'}</span>
        </button>
      </div>

      {customers.length === 0 ? (
        <EmptyState
          title={lang === 'so' ? 'Weli macmiil lama diiwaangelin' : 'No customers yet'}
          description={lang === 'so' ? 'Ku dar macaamiishaada jumlada si aad ugu samayso invoices iyo xadka deynta.' : 'Add wholesale customers with branch assignments and credit limits.'}
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C44] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-4 py-3 font-medium">{t.common.code}</th>
                  <th className="px-4 py-3 font-medium">{t.common.name}</th>
                  <th className="px-4 py-3 font-medium">{t.common.branch}</th>
                  <th className="px-4 py-3 font-medium text-right">{lang === 'so' ? 'Xadka Deynta' : 'Credit Limit'}</th>
                  <th className="px-4 py-3 font-medium text-right">{lang === 'so' ? 'Haraaga (Deyn)' : 'Balance'}</th>
                  <th className="px-4 py-3 font-medium">{t.common.status}</th>
                  <th className="px-4 py-3 font-medium text-right">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {customers.map((c) => {
                  const br = dataset.branches.find((b) => b.id === c.branchId);
                  const nearLimit = c.creditLimitUsd > 0 && c.currentBalanceUsd / c.creditLimitUsd > 0.8;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-mono">{c.code}</td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-[#0B1535] dark:text-white">{c.name}</div>
                        <div className="text-[11px] text-slate-400">{statusLabel(c.type, lang)} · {c.city || '—'} · {c.phone || '—'}</div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{br?.city || br?.name || '—'}</td>
                      <td className="px-4 py-2.5 font-mono text-right tabular-nums text-slate-500">{fmtUsd(c.creditLimitUsd)}</td>
                      <td className={`px-4 py-2.5 font-mono text-right tabular-nums font-semibold ${nearLimit ? 'text-red-600 dark:text-red-400' : 'text-amber-700 dark:text-amber-400'}`}>
                        {fmtUsd(c.currentBalanceUsd)}
                      </td>
                      <td className={`px-4 py-2.5 font-medium ${statusColorClass(c.status)}`}>{statusLabel(c.status, lang)}</td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <button onClick={() => setLedgerTarget(c)} className="text-slate-600 hover:text-[#B08B43] mr-3 cursor-pointer" title="Ledger">
                          <FileText className="h-3.5 w-3.5 inline" />
                        </button>
                        <button onClick={() => openPayment(c)} className="inline-flex items-center gap-1 text-xs font-medium text-[#B08B43] hover:underline cursor-pointer">
                          <DollarSign className="h-3 w-3" /> {lang === 'so' ? 'Bixi' : 'Pay'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Customer Modal */}
      <Modal open={cusModal} onClose={() => setCusModal(false)} title={lang === 'so' ? 'Macmiil Cusub' : 'New Customer'}>
        <form onSubmit={submitCustomer} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div><label className={labelCls}>{t.common.code}</label><input className={inputCls} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required /></div>
            <div><label className={labelCls}>{lang === 'so' ? 'Nooca Macmiilka' : 'Type'}</label>
              <select className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as Customer['type'] })}>
                <option value="wholesale">{statusLabel('wholesale', lang)}</option>
                <option value="regular">{statusLabel('regular', lang)}</option>
                <option value="vip">VIP</option>
              </select>
            </div>
          </div>
          <div><label className={labelCls}>{t.common.name} *</label><input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className={labelCls}>{t.common.phone}</label><input className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div><label className={labelCls}>{t.common.city}</label><input className={inputCls} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><label className={labelCls}>{t.common.branch} *</label>
              <select className={inputCls} value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
                {dataset.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div><label className={labelCls}>{lang === 'so' ? 'Xadka Deynta ($)' : 'Credit Limit ($)'}</label><input type="number" min="0" className={inputCls} value={form.creditLimitUsd} onChange={(e) => setForm({ ...form, creditLimitUsd: Number(e.target.value) })} /></div>
            <div><label className={labelCls}>{lang === 'so' ? 'Haraaga Hore ($)' : 'Opening Bal ($)'}</label><input type="number" min="0" className={inputCls} value={form.openingBalanceUsd} onChange={(e) => setForm({ ...form, openingBalanceUsd: Number(e.target.value) })} /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCusModal(false)} className={secondaryBtnCls}>{t.common.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.common.save}</button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal open={!!payTarget} onClose={() => setPayTarget(null)} title={`${lang === 'so' ? 'Lacag-bixin' : 'Record Payment'} — ${payTarget?.name || ''}`} size="md">
        <form onSubmit={submitPayment} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>{t.common.amount} *</label>
              <input type="number" step="0.01" min="0.01" className={inputCls} value={payForm.amountUsd} onChange={(e) => setPayForm({ ...payForm, amountUsd: Number(e.target.value) })} required />
            </div>
            <div>
              <label className={labelCls}>{lang === 'so' ? 'Habka' : 'Method'}</label>
              <select className={inputCls} value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value as 'cash' | 'bank' | 'mobile_money' })}>
                <option value="bank">{statusLabel('bank', lang)}</option>
                <option value="cash">{statusLabel('cash', lang)}</option>
                <option value="mobile_money">Mobile Money</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>{lang === 'so' ? 'Invoice ku xiran (ikhtiyaari)' : 'Apply to Invoice (optional)'}</label>
            <select className={inputCls} value={payForm.invoiceId} onChange={(e) => setPayForm({ ...payForm, invoiceId: e.target.value })}>
              <option value="">—</option>
              {dataset.salesInvoices
                .filter((i) => i.customerId === payTarget?.id && i.outstandingUsd > 0)
                .map((i) => (
                  <option key={i.id} value={i.id}>{i.invoiceNumber} — {fmtUsd(i.outstandingUsd)}</option>
                ))}
            </select>
          </div>
          <div><label className={labelCls}>Reference #</label><input className={inputCls} value={payForm.reference} onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })} /></div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayTarget(null)} className={secondaryBtnCls}>{t.common.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.common.confirm}</button>
          </div>
        </form>
      </Modal>

      {/* Customer Ledger Modal */}
      <Modal open={!!ledgerTarget} onClose={() => setLedgerTarget(null)} title={`${lang === 'so' ? 'Ledger-ka Macmiilka' : 'Customer Ledger'} — ${ledgerTarget?.name || ''}`} size="lg">
        {ledgerTarget && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs rounded-lg bg-[#F5F0E6]/60 p-3 dark:bg-[#0B1535]">
              <span>{lang === 'so' ? 'Deynta Hadda' : 'Current Balance'}: <strong className="font-mono text-amber-700 dark:text-amber-400">{fmtUsd(ledgerTarget.currentBalanceUsd)}</strong></span>
              <span>{lang === 'so' ? 'Xadka Deynta' : 'Credit Limit'}: <strong className="font-mono">{fmtUsd(ledgerTarget.creditLimitUsd)}</strong></span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-3 font-medium">{t.common.date}</th>
                    <th className="py-2 pr-3 font-medium">Ref</th>
                    <th className="py-2 pr-3 font-medium">{lang === 'so' ? 'Faahfaahin' : 'Entry'}</th>
                    <th className="py-2 pr-3 font-medium text-right">Debit</th>
                    <th className="py-2 font-medium text-right">Credit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {ledgerEntries.length === 0 ? (
                    <tr><td colSpan={5} className="py-8 text-center text-slate-400">{t.common.empty}</td></tr>
                  ) : (
                    ledgerEntries.map((e, i) => (
                      <tr key={i}>
                        <td className="py-2 pr-3 font-mono">{e.date}</td>
                        <td className="py-2 pr-3 font-mono">{e.ref}</td>
                        <td className="py-2 pr-3">{e.type}</td>
                        <td className="py-2 pr-3 font-mono text-right tabular-nums">{e.debit > 0 ? fmtUsd(e.debit) : '—'}</td>
                        <td className="py-2 font-mono text-right tabular-nums text-emerald-700 dark:text-emerald-400">{e.credit > 0 ? fmtUsd(e.credit) : '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
