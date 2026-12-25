import { useState } from 'react';
import { Plus, RotateCcw, Check, X } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { getT } from '../lib/i18n';
import { fmtUsd, statusColorClass, statusLabel, todayISO } from '../lib/format';
import { DEFAULT_ACCOUNTS } from '../data/demoData';
import { EmptyState, inputCls, labelCls, Modal, primaryBtnCls, secondaryBtnCls } from '../components/UI';

type Tab = 'pnl' | 'ledger' | 'expenses' | 'coa';

const EXPENSE_CATEGORIES = [
  'Rent', 'Transportation', 'Shipping', 'Customs', 'Clearance',
  'Employee Salaries', 'Utilities', 'Marketing', 'Office Expenses', 'Maintenance', 'Other Expenses',
];

export function FinanceView() {
  const {
    dataset, lang, selectedBranchId, isDemo, isManager,
    createExpense, approveExpense, createManualJournal, reverseJournalEntry, seedDefaultAccounts, toast,
  } = useERP();
  const t = getT(lang);

  const [tab, setTab] = useState<Tab>('pnl');
  const [expModal, setExpModal] = useState(false);
  const [expForm, setExpForm] = useState({
    category: 'Rent', description: '', amountUsd: 0, branchId: '', date: todayISO(), paymentMethod: 'bank', reference: '',
  });

  const [jeModal, setJeModal] = useState(false);
  const [jeDesc, setJeDesc] = useState('');
  const [jeDate, setJeDate] = useState(todayISO());
  const [jeLines, setJeLines] = useState([
    { accountCode: '1000', accountName: 'Cash on Hand', debitUsd: 0, creditUsd: 0 },
    { accountCode: '4000', accountName: 'Wholesale Sales Revenue', debitUsd: 0, creditUsd: 0 },
  ]);

  const matchBranch = (bId?: string | null) => selectedBranchId === 'all' || bId === selectedBranchId;

  const revenue = dataset.salesInvoices
    .filter((i) => i.status === 'confirmed' && matchBranch(i.branchId))
    .reduce((s, i) => s + i.totalUsd, 0);
  const cogs = dataset.salesInvoices
    .filter((i) => i.status === 'confirmed' && matchBranch(i.branchId))
    .reduce((s, i) => s + i.cogsUsd, 0);
  const grossProfit = revenue - cogs;
  const operatingExpenses = dataset.expenses
    .filter((e) => e.status === 'approved' && matchBranch(e.branchId))
    .reduce((s, e) => s + e.amountUsd, 0);
  const netProfit = grossProfit - operatingExpenses;

  const sumDr = jeLines.reduce((s, l) => s + Number(l.debitUsd || 0), 0);
  const sumCr = jeLines.reduce((s, l) => s + Number(l.creditUsd || 0), 0);
  const balanced = sumDr > 0 && Number(sumDr.toFixed(2)) === Number(sumCr.toFixed(2));

  const submitExp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expForm.description.trim() || expForm.amountUsd <= 0 || !expForm.branchId) {
      toast(t.common.required, 'error');
      return;
    }
    await createExpense({ ...expForm, status: isManager ? 'approved' : 'pending' });
    setExpModal(false);
  };

  const submitJE = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jeDesc.trim() || !balanced) {
      toast(lang === 'so' ? 'Debits iyo Credits waa inay is le\'ekaadaan!' : 'Debits and Credits must be positive and equal.', 'error');
      return;
    }
    await createManualJournal({ date: jeDate, description: jeDesc, lines: jeLines });
    setJeModal(false);
  };

  const accounts = dataset.accounts.length > 0 ? dataset.accounts : [];
  const coaList = accounts.length > 0 ? accounts : DEFAULT_ACCOUNTS;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1535] dark:text-white">{t.nav.finance}</h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {lang === 'so'
              ? 'Xisaabaad laba-gelin (Double-Entry USD). Diiwaannada la xaqiijiyey lama tirtiro — waxaa lagu saxaa reversal.'
              : 'Double-entry USD accounting separating Revenue, COGS, Gross Profit, and Operating Expenses.'}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => {
              setJeDesc('');
              setJeDate(todayISO());
              setJeLines([
                { accountCode: coaList[0].code, accountName: coaList[0].name, debitUsd: 0, creditUsd: 0 },
                { accountCode: coaList[6].code, accountName: coaList[6].name, debitUsd: 0, creditUsd: 0 },
              ]);
              setJeModal(true);
            }}
            className={secondaryBtnCls}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Journal Entry</span>
          </button>
          <button
            onClick={() => {
              setExpForm({
                category: 'Rent', description: '', amountUsd: 0,
                branchId: dataset.branches[0]?.id || '', date: todayISO(),
                paymentMethod: 'bank', reference: '',
              });
              setExpModal(true);
            }}
            className={primaryBtnCls}
            disabled={dataset.branches.length === 0}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{lang === 'so' ? 'Kharash Cusub' : 'New Expense'}</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-[#111C44] w-fit overflow-x-auto">
        {([
          ['pnl', lang === 'so' ? 'Faa\'iido & Khasaare' : 'Profit & Loss'],
          ['ledger', 'General Ledger'],
          ['expenses', lang === 'so' ? 'Kharashaadka' : 'Expenses'],
          ['coa', 'Chart of Accounts'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
              tab === key ? 'bg-[#172554] text-white dark:bg-[#C6A15B] dark:text-[#0B1535]' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'pnl' && (
        <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111C44] space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
            <h2 className="text-base font-semibold text-[#0B1535] dark:text-white">
              {lang === 'so' ? 'Warbixinta Faa\'iidada & Khasaaraha (P&L)' : 'Income Statement (Profit & Loss)'}
            </h2>
            <span className="font-mono text-xs text-slate-500">USD</span>
          </div>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-300">{t.kpi.revenue}</span>
              <span className="font-mono font-medium tabular-nums">{fmtUsd(revenue)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-300">Cost of Goods Sold (COGS)</span>
              <span className="font-mono font-medium tabular-nums text-slate-600 dark:text-slate-300">({fmtUsd(cogs)})</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-3 font-semibold dark:border-slate-800">
              <span>{t.kpi.grossProfit}</span>
              <span className="font-mono tabular-nums">{fmtUsd(grossProfit)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-300">{t.kpi.expenses}</span>
              <span className="font-mono font-medium tabular-nums text-red-600 dark:text-red-400">({fmtUsd(operatingExpenses)})</span>
            </div>
            <div className="flex justify-between border-t-2 border-[#C6A15B]/60 pt-3 text-base font-bold text-[#0B1535] dark:text-white">
              <span>{t.kpi.netProfit}</span>
              <span className={`font-mono tabular-nums ${netProfit >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                {fmtUsd(netProfit)}
              </span>
            </div>
          </div>
        </div>
      )}

      {tab === 'ledger' && (
        dataset.journalEntries.length === 0 ? (
          <EmptyState title="General Ledger is empty" description={lang === 'so' ? 'Iibka, lacag-bixinta, ama kharashka la xaqiijiyey si toos ah ayay halkan ugu soo dhacaan.' : 'Confirmed sales, receipts, goods receiving, and expenses automatically post balanced entries here.'} />
        ) : (
          <div className="space-y-3">
            {dataset.journalEntries.map((je) => (
              <div key={je.id} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111C44]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <div>
                    <div className="font-mono text-xs text-slate-500">
                      {je.entryNumber} · {je.date} · {je.referenceType}{je.isReversal ? ' · Reversal' : ''}
                    </div>
                    <div className="mt-0.5 text-sm font-semibold text-[#0B1535] dark:text-white">{je.description}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-semibold tabular-nums">{fmtUsd(je.totalDebitUsd)}</span>
                    {!je.isReversal && isManager && (
                      <button
                        onClick={() => reverseJournalEntry(je.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-amber-500 hover:text-amber-700 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" /> {t.common.reverse}
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-xs">
                    <tbody className="divide-y divide-slate-50 dark:divide-slate-800/50">
                      {je.lines.map((l, idx) => (
                        <tr key={idx}>
                          <td className="py-1.5 font-mono text-slate-400 w-16">{l.accountCode}</td>
                          <td className="py-1.5 text-slate-700 dark:text-slate-200">{l.accountName}</td>
                          <td className="py-1.5 font-mono text-right tabular-nums w-28">{l.debitUsd > 0 ? fmtUsd(l.debitUsd) : '—'}</td>
                          <td className="py-1.5 font-mono text-right tabular-nums w-28">{l.creditUsd > 0 ? fmtUsd(l.creditUsd) : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'expenses' && (
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C44] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="px-4 py-3 font-medium">ID</th>
                  <th className="px-4 py-3 font-medium">{t.common.category}</th>
                  <th className="px-4 py-3 font-medium">{lang === 'so' ? 'Faahfaahin' : 'Description'}</th>
                  <th className="px-4 py-3 font-medium text-right">USD</th>
                  <th className="px-4 py-3 font-medium">{t.common.status}</th>
                  <th className="px-4 py-3 font-medium text-right">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {dataset.expenses.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-400">{t.common.empty}</td></tr>
                ) : (
                  dataset.expenses.map((ex) => (
                    <tr key={ex.id}>
                      <td className="px-4 py-2.5 font-mono">{ex.expenseNumber}</td>
                      <td className="px-4 py-2.5">{ex.category}</td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{ex.description}</td>
                      <td className="px-4 py-2.5 font-mono text-right tabular-nums">{fmtUsd(ex.amountUsd)}</td>
                      <td className={`px-4 py-2.5 font-medium ${statusColorClass(ex.status)}`}>{statusLabel(ex.status, lang)}</td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        {ex.status === 'pending' && isManager && (
                          <div className="inline-flex gap-2">
                            <button onClick={() => approveExpense(ex.id, true)} className="text-emerald-700 hover:underline cursor-pointer"><Check className="h-3.5 w-3.5 inline" /></button>
                            <button onClick={() => approveExpense(ex.id, false)} className="text-red-600 hover:underline cursor-pointer"><X className="h-3.5 w-3.5 inline" /></button>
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

      {tab === 'coa' && (
        <div className="space-y-4">
          {!isDemo && dataset.accounts.length === 0 && (
            <div className="flex items-center justify-between rounded-xl border border-[#C6A15B]/40 bg-[#F5F0E6]/60 px-5 py-4 dark:bg-[#172554]/40">
              <span className="text-xs text-slate-700 dark:text-slate-200">
                {lang === 'so' ? 'Diyaari Chart of Accounts-ka caadiga ah (USD).' : 'Initialize the standard double-entry Chart of Accounts.'}
              </span>
              <button onClick={seedDefaultAccounts} className={primaryBtnCls}>
                {lang === 'so' ? 'Diyaari' : 'Initialize Accounts'}
              </button>
            </div>
          )}
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C44] overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="px-4 py-3 font-medium">{t.common.code}</th>
                  <th className="px-4 py-3 font-medium">{t.common.name}</th>
                  <th className="px-4 py-3 font-medium">{lang === 'so' ? 'Nooca' : 'Type'}</th>
                  <th className="px-4 py-3 font-medium text-right">{lang === 'so' ? 'Haraaga (USD)' : 'Balance'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {coaList.map((a) => (
                  <tr key={a.code}>
                    <td className="px-4 py-2.5 font-mono">{a.code}</td>
                    <td className="px-4 py-2.5 font-medium text-[#0B1535] dark:text-white">{a.name}</td>
                    <td className="px-4 py-2.5 capitalize text-slate-500">{a.type}</td>
                    <td className="px-4 py-2.5 font-mono text-right tabular-nums">{fmtUsd(a.balanceUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New Expense Modal */}
      <Modal open={expModal} onClose={() => setExpModal(false)} title={lang === 'so' ? 'Kharash Cusub (USD)' : 'Record Operating Expense'} size="md">
        <form onSubmit={submitExp} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div><label className={labelCls}>{t.common.category}</label>
              <select className={inputCls} value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}>
                {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div><label className={labelCls}>{t.common.branch} *</label>
              <select className={inputCls} value={expForm.branchId} onChange={(e) => setExpForm({ ...expForm, branchId: e.target.value })}>
                {dataset.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
          </div>
          <div><label className={labelCls}>{lang === 'so' ? 'Faahfaahin' : 'Description'} *</label><input className={inputCls} value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} required /></div>
          <div className="grid grid-cols-3 gap-3">
            <div><label className={labelCls}>{t.common.amount} *</label><input type="number" step="0.01" min="0.01" className={inputCls} value={expForm.amountUsd} onChange={(e) => setExpForm({ ...expForm, amountUsd: Number(e.target.value) })} required /></div>
            <div><label className={labelCls}>{t.common.date}</label><input type="date" className={inputCls} value={expForm.date} onChange={(e) => setExpForm({ ...expForm, date: e.target.value })} /></div>
            <div><label className={labelCls}>{lang === 'so' ? 'Habka' : 'Method'}</label>
              <select className={inputCls} value={expForm.paymentMethod} onChange={(e) => setExpForm({ ...expForm, paymentMethod: e.target.value })}>
                <option value="bank">{statusLabel('bank', lang)}</option>
                <option value="cash">{statusLabel('cash', lang)}</option>
                <option value="mobile_money">Mobile Money</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setExpModal(false)} className={secondaryBtnCls}>{t.common.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.common.save}</button>
          </div>
        </form>
      </Modal>

      {/* Manual Double-Entry Journal Modal */}
      <Modal open={jeModal} onClose={() => setJeModal(false)} title="Balanced Journal Entry" size="lg">
        <form onSubmit={submitJE} className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2"><label className={labelCls}>{lang === 'so' ? 'Faahfaahin' : 'Description'} *</label><input className={inputCls} value={jeDesc} onChange={(e) => setJeDesc(e.target.value)} required /></div>
            <div><label className={labelCls}>{t.common.date}</label><input type="date" className={inputCls} value={jeDate} onChange={(e) => setJeDate(e.target.value)} /></div>
          </div>
          <div className="space-y-2">
            {jeLines.map((line, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 items-center">
                <select
                  className={`${inputCls} col-span-6`}
                  value={line.accountCode}
                  onChange={(e) => {
                    const acc = coaList.find((a) => a.code === e.target.value);
                    const next = [...jeLines];
                    next[i] = { ...line, accountCode: e.target.value, accountName: acc?.name || '' };
                    setJeLines(next);
                  }}
                >
                  {coaList.map((a) => <option key={a.code} value={a.code}>{a.code} — {a.name}</option>)}
                </select>
                <input
                  type="number" step="0.01" min="0" placeholder="Debit"
                  className={`${inputCls} col-span-3 font-mono`}
                  value={line.debitUsd || ''}
                  onChange={(e) => {
                    const next = [...jeLines];
                    next[i] = { ...line, debitUsd: Number(e.target.value), creditUsd: 0 };
                    setJeLines(next);
                  }}
                />
                <input
                  type="number" step="0.01" min="0" placeholder="Credit"
                  className={`${inputCls} col-span-3 font-mono`}
                  value={line.creditUsd || ''}
                  onChange={(e) => {
                    const next = [...jeLines];
                    next[i] = { ...line, creditUsd: Number(e.target.value), debitUsd: 0 };
                    setJeLines(next);
                  }}
                />
              </div>
            ))}
          </div>
          <div className={`flex items-center justify-between rounded-lg p-3 text-xs font-mono ${balanced ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300' : 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'}`}>
            <span>Debit: {fmtUsd(sumDr)}</span>
            <span>Credit: {fmtUsd(sumCr)}</span>
            <span>{balanced ? 'Balanced' : 'Out of Balance'}</span>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setJeModal(false)} className={secondaryBtnCls}>{t.common.cancel}</button>
            <button type="submit" disabled={!balanced} className={primaryBtnCls}>{t.common.save}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
