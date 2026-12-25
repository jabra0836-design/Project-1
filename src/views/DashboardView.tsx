import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { ArrowUpRight, AlertCircle, Building2, Ship, Package, DollarSign } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { getT } from '../lib/i18n';
import { fmtNum, fmtUsd, fmtUsdCompact, statusColorClass, statusLabel } from '../lib/format';
import type { ERPView } from '../types/erp';
import { EmptyState } from '../components/UI';

const CAT_COLORS: Record<string, string> = {
  Baariga: '#172554',
  Karbasarka: '#C6A15B',
  Gorgorad: '#64748B',
};

type DateRange = 'today' | 'week' | 'month' | 'year' | 'all';

export function DashboardView({ onNavigate }: { onNavigate: (v: ERPView) => void }) {
  const { dataset, lang, selectedBranchId, theme, isDemo } = useERP();
  const t = getT(lang);
  const [range, setRange] = useState<DateRange>('all');

  const inRange = (dateStr?: string) => {
    if (range === 'all' || !dateStr) return true;
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return true;
    const now = new Date();
    const diffDays = (now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24);
    if (range === 'today') return diffDays <= 1;
    if (range === 'week') return diffDays <= 7;
    if (range === 'month') return diffDays <= 31;
    if (range === 'year') return diffDays <= 366;
    return true;
  };

  const matchBranch = (bId?: string | null) =>
    selectedBranchId === 'all' || bId === selectedBranchId;

  const stats = useMemo(() => {
    const invoices = dataset.salesInvoices.filter(
      (i) => i.status === 'confirmed' && matchBranch(i.branchId) && inRange(i.date),
    );
    const expenses = dataset.expenses.filter(
      (e) => e.status === 'approved' && matchBranch(e.branchId) && inRange(e.date),
    );
    const rolls = dataset.rolls.filter((r) => matchBranch(r.branchId));
    const customers = dataset.customers.filter((c) => matchBranch(c.branchId));

    const revenue = invoices.reduce((s, i) => s + i.totalUsd, 0);
    const cogs = invoices.reduce((s, i) => s + i.cogsUsd, 0);
    const grossProfit = revenue - cogs;
    const totalExpenses = expenses.reduce((s, e) => s + e.amountUsd, 0);
    const netProfit = grossProfit - totalExpenses;
    const availableRolls = rolls.filter((r) => r.status === 'available');
    const soldRolls = rolls.filter((r) => r.status === 'sold');
    const inventoryValue = availableRolls.reduce((s, r) => s + r.landedCostUsd, 0);
    const receivables = customers.reduce((s, c) => s + c.currentBalanceUsd, 0);
    const payables = dataset.suppliers.reduce((s, sp) => s + sp.balanceUsd, 0);
    const activeImports = dataset.shipments.filter((s) => s.status !== 'received').length;
    const pendingApprovals =
      dataset.salesInvoices.filter((i) => i.status === 'pending_approval').length +
      dataset.expenses.filter((e) => e.status === 'pending').length +
      dataset.salesReturns.filter((r) => r.status === 'pending').length;

    const branchChart = dataset.branches.map((b) => {
      const bRev = dataset.salesInvoices
        .filter((i) => i.branchId === b.id && i.status === 'confirmed' && inRange(i.date))
        .reduce((s, i) => s + i.totalUsd, 0);
      const bExp = dataset.expenses
        .filter((e) => e.branchId === b.id && e.status === 'approved' && inRange(e.date))
        .reduce((s, e) => s + e.amountUsd, 0);
      return {
        name: b.city || b.name,
        revenue: Number(bRev.toFixed(0)),
        expenses: Number(bExp.toFixed(0)),
      };
    });

    const categoryChart = (['Baariga', 'Karbasarka', 'Gorgorad'] as const).map((cat) => ({
      name: cat,
      value: rolls.filter((r) => r.category === cat && r.status === 'available').length,
      sold: rolls.filter((r) => r.category === cat && r.status === 'sold').length,
    }));

    const topDebtors = [...customers]
      .filter((c) => c.currentBalanceUsd > 0)
      .sort((a, b) => b.currentBalanceUsd - a.currentBalanceUsd)
      .slice(0, 5);

    const lowStock = dataset.products
      .map((p) => ({
        ...p,
        available: rolls.filter((r) => r.productId === p.id && r.status === 'available').length,
      }))
      .filter((p) => p.available <= (p.reorderLevel ?? 6))
      .slice(0, 5);

    return {
      revenue,
      cogs,
      grossProfit,
      totalExpenses,
      netProfit,
      availableRollsCount: availableRolls.length,
      soldRollsCount: soldRolls.length,
      inventoryValue,
      receivables,
      payables,
      activeImports,
      pendingApprovals,
      branchChart,
      categoryChart,
      topDebtors,
      lowStock,
      recentInvoices: dataset.salesInvoices.filter((i) => matchBranch(i.branchId)).slice(0, 5),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataset, selectedBranchId, range]);

  const isEmpty =
    dataset.branches.length === 0 &&
    dataset.products.length === 0 &&
    dataset.salesInvoices.length === 0;

  const gridStroke = theme === 'dark' ? '#1E293B' : '#E2E8F0';
  const tickFill = theme === 'dark' ? '#94A3B8' : '#64748B';

  const kpis = [
    { label: t.kpi.revenue, value: fmtUsd(stats.revenue), sub: `${t.kpi.grossProfit}: ${fmtUsd(stats.grossProfit)}`, icon: DollarSign },
    { label: t.kpi.netProfit, value: fmtUsd(stats.netProfit), sub: `${t.kpi.expenses}: ${fmtUsd(stats.totalExpenses)}`, icon: ArrowUpRight },
    { label: t.kpi.inventoryValue, value: fmtUsd(stats.inventoryValue), sub: `${fmtNum(stats.availableRollsCount)} ${t.common.rolls} · ${fmtNum(stats.soldRollsCount)} ${statusLabel('sold', lang)}`, icon: Package },
    { label: t.kpi.receivables, value: fmtUsd(stats.receivables), sub: `${t.kpi.payables}: ${fmtUsdCompact(stats.payables)}`, icon: AlertCircle },
  ];

  const miniStats = [
    { label: t.kpi.branches, value: fmtNum(dataset.branches.length), action: () => onNavigate('branches'), icon: Building2 },
    { label: t.kpi.activeImports, value: fmtNum(stats.activeImports), action: () => onNavigate('imports'), icon: Ship },
    { label: t.kpi.pendingApprovals, value: fmtNum(stats.pendingApprovals), action: () => onNavigate('sales'), icon: AlertCircle },
    { label: t.kpi.rollsSold, value: fmtNum(stats.soldRollsCount), action: () => onNavigate('inventory'), icon: Package },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Date Filter */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0B1535] dark:text-white">
            {t.nav.dashboard}
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {dataset.settings.companyName} · USD {isDemo ? '· Demo Sandbox' : '· Live'}
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-[#111C44] overflow-x-auto">
          {(['today', 'week', 'month', 'year', 'all'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                range === r
                  ? 'bg-[#172554] text-white dark:bg-[#C6A15B] dark:text-[#0B1535]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {t.range[r]}
            </button>
          ))}
        </div>
      </div>

      {isEmpty && (
        <EmptyState
          title={lang === 'so' ? 'Database-kaaga Live ah waa nadiif' : 'Your live database is ready'}
          description={
            lang === 'so'
              ? 'Bilow adigoo abuuraya laantaada ugu horreysa, bakhaarka, iyo alaabta (Baariga, Karbasarka, Gorgorad) — ama shid Demo Mode si aad u tijaabiso.'
              : 'Start by creating your first dynamic branch, warehouse, and textile products — or toggle Demo Mode in the top bar to explore sample data.'
          }
          actionLabel={lang === 'so' ? 'Abuur Laanta Ugu Horreysa' : 'Create First Branch'}
          onAction={() => onNavigate('branches')}
        />
      )}

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111C44]"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{k.label}</span>
                <Icon className="h-4 w-4 text-[#C6A15B]" />
              </div>
              <div className="mt-3 font-mono text-2xl font-semibold text-[#0B1535] dark:text-white tabular-nums">
                {k.value}
              </div>
              <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">{k.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Operational Quick Counters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {miniStats.map((m) => (
          <button
            key={m.label}
            onClick={m.action}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#F5F0E6]/60 px-4 py-3.5 text-left hover:border-[#C6A15B] dark:border-slate-800 dark:bg-[#172554]/50 dark:hover:border-[#C6A15B]/70 transition-colors cursor-pointer"
          >
            <div>
              <div className="text-xs text-slate-600 dark:text-slate-300">{m.label}</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#0B1535] dark:text-white tabular-nums">
                {m.value}
              </div>
            </div>
            <ArrowUpRight className="h-4 w-4 text-[#C6A15B]" />
          </button>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111C44]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#0B1535] dark:text-white">
              {t.charts.branchComp} · {t.charts.revVsExp}
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">USD</span>
          </div>
          {stats.branchChart.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-400">{t.charts.noData}</div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.branchChart} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: tickFill, fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: tickFill, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}`} />
                  <Tooltip
                    formatter={(val: unknown) => fmtUsd(Number(val))}
                    contentStyle={{
                      backgroundColor: theme === 'dark' ? '#0B1535' : '#FFFFFF',
                      borderColor: theme === 'dark' ? '#334155' : '#E2E8F0',
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="revenue" name={t.kpi.revenue} fill={theme === 'dark' ? '#C6A15B' : '#172554'} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenses" name={t.kpi.expenses} fill={theme === 'dark' ? '#475569' : '#CBD5E1'} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111C44]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#0B1535] dark:text-white">{t.charts.categoryDist}</h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">{t.kpi.rollsAvailable}</span>
          </div>
          {stats.categoryChart.every((c) => c.value === 0) ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-400">{t.charts.noData}</div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.categoryChart}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {stats.categoryChart.map((entry) => (
                      <Cell key={entry.name} fill={CAT_COLORS[entry.name] || '#64748B'} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: unknown) => `${fmtNum(Number(val))} ${t.common.rolls}`}
                    contentStyle={{
                      backgroundColor: theme === 'dark' ? '#0B1535' : '#FFFFFF',
                      borderColor: theme === 'dark' ? '#334155' : '#E2E8F0',
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            {stats.categoryChart.map((c) => (
              <div key={c.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: CAT_COLORS[c.name] }} />
                  <span className="text-slate-700 dark:text-slate-200">{c.name}</span>
                </div>
                <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {c.value} {statusLabel('available', lang)} · {c.sold} {statusLabel('sold', lang)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recent Wholesale Invoices */}
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C44] overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-[#0B1535] dark:text-white">
              {lang === 'so' ? 'Invoices-kii Ugu Dambeeyey' : 'Recent Invoices'}
            </h2>
            <button onClick={() => onNavigate('sales')} className="text-xs font-medium text-[#B08B43] hover:underline cursor-pointer">
              {t.common.all}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-5 py-2.5 font-medium">Invoice</th>
                  <th className="px-4 py-2.5 font-medium">{lang === 'so' ? 'Macmiil' : 'Customer'}</th>
                  <th className="px-4 py-2.5 font-medium text-right">USD</th>
                  <th className="px-5 py-2.5 font-medium">{t.common.status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {stats.recentInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-8 text-center text-slate-400">{t.common.empty}</td>
                  </tr>
                ) : (
                  stats.recentInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-2.5 font-mono text-slate-800 dark:text-slate-200">{inv.invoiceNumber}</td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300 truncate max-w-[160px]">{inv.customerName}</td>
                      <td className="px-4 py-2.5 font-mono text-right tabular-nums text-slate-900 dark:text-white">{fmtUsd(inv.totalUsd)}</td>
                      <td className={`px-5 py-2.5 font-medium ${statusColorClass(inv.status)}`}>{statusLabel(inv.status, lang)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Customer Debt Overview & Low Stock */}
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C44] overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-[#0B1535] dark:text-white">
              {lang === 'so' ? 'Deynta Macaamiisha ugu Sarreysa' : 'Customer Debt Overview'}
            </h2>
            <button onClick={() => onNavigate('customers')} className="text-xs font-medium text-[#B08B43] hover:underline cursor-pointer">
              {t.common.all}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-5 py-2.5 font-medium">{lang === 'so' ? 'Macmiil' : 'Customer'}</th>
                  <th className="px-4 py-2.5 font-medium text-right">{lang === 'so' ? 'Deyn' : 'Balance'}</th>
                  <th className="px-5 py-2.5 font-medium text-right">{lang === 'so' ? 'Xadka' : 'Limit'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {stats.topDebtors.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-5 py-8 text-center text-slate-400">{t.common.empty}</td>
                  </tr>
                ) : (
                  stats.topDebtors.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-2.5 text-slate-800 dark:text-slate-200">
                        <div>{c.name}</div>
                        <div className="text-[11px] text-slate-400">{c.city || '—'}</div>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-right font-medium text-amber-700 dark:text-amber-400 tabular-nums">
                        {fmtUsd(c.currentBalanceUsd)}
                      </td>
                      <td className="px-5 py-2.5 font-mono text-right text-slate-500 dark:text-slate-400 tabular-nums">
                        {fmtUsd(c.creditLimitUsd)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Phase 2 Roadmap Note */}
      <div className="rounded-xl border border-slate-200 bg-[#F5F0E6]/45 px-5 py-4 dark:border-slate-800 dark:bg-[#172554]/30">
        <div className="text-xs font-semibold text-[#0B1535] dark:text-[#C6A15B]">{t.roadmapTitle}</div>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{t.roadmapDesc}</p>
      </div>
    </div>
  );
}
