import { useState } from 'react';
import { Plus, Edit3, Warehouse as WarehouseIcon } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { getT } from '../lib/i18n';
import { fmtNum, fmtUsd, statusColorClass, statusLabel } from '../lib/format';
import type { Branch } from '../types/erp';
import { EmptyState, inputCls, labelCls, Modal, primaryBtnCls, secondaryBtnCls } from '../components/UI';

export function BranchesView() {
  const { dataset, lang, isOwner, saveBranch, saveWarehouse, toast } = useERP();
  const t = getT(lang);

  const [branchModal, setBranchModal] = useState(false);
  const [editing, setEditing] = useState<Branch | null>(null);
  const [form, setForm] = useState({
    code: '',
    name: '',
    city: '',
    address: '',
    phone: '',
    managerName: '',
    status: 'active' as 'active' | 'inactive',
  });

  const [whModal, setWhModal] = useState(false);
  const [whForm, setWhForm] = useState({
    code: '',
    name: '',
    branchId: '',
    location: '',
    status: 'active' as 'active' | 'inactive',
  });

  const openNewBranch = () => {
    setEditing(null);
    setForm({
      code: `BR-${String(dataset.branches.length + 1).padStart(2, '0')}`,
      name: '',
      city: '',
      address: '',
      phone: '',
      managerName: '',
      status: 'active',
    });
    setBranchModal(true);
  };

  const openEditBranch = (b: Branch) => {
    setEditing(b);
    setForm({
      code: b.code,
      name: b.name,
      city: b.city,
      address: b.address || '',
      phone: b.phone || '',
      managerName: b.managerName || '',
      status: b.status,
    });
    setBranchModal(true);
  };

  const submitBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.code.trim() || !form.name.trim() || !form.city.trim()) {
      toast(t.common.required, 'error');
      return;
    }
    await saveBranch(form, editing?.id);
    setBranchModal(false);
  };

  const submitWh = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!whForm.code.trim() || !whForm.name.trim() || !whForm.branchId) {
      toast(t.common.required, 'error');
      return;
    }
    await saveWarehouse(whForm);
    setWhModal(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1535] dark:text-white">{t.nav.branches}</h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {lang === 'so'
              ? 'Abuur oo maamul laamo iyo bakhaarro aan tiro lahayn.'
              : 'Create and manage unlimited dynamic company branches and warehouses.'}
          </p>
        </div>
        {isOwner && (
          <div className="flex items-center gap-2">
            {dataset.branches.length > 0 && (
              <button
                onClick={() => {
                  setWhForm({
                    code: `WH-${String(dataset.warehouses.length + 1).padStart(2, '0')}`,
                    name: '',
                    branchId: dataset.branches[0].id,
                    location: dataset.branches[0].city,
                    status: 'active',
                  });
                  setWhModal(true);
                }}
                className={secondaryBtnCls}
              >
                <WarehouseIcon className="h-3.5 w-3.5" />
                <span>{lang === 'so' ? 'Bakhaar Cusub' : 'New Warehouse'}</span>
              </button>
            )}
            <button onClick={openNewBranch} className={primaryBtnCls}>
              <Plus className="h-3.5 w-3.5" />
              <span>{lang === 'so' ? 'Laan Cusub' : 'New Branch'}</span>
            </button>
          </div>
        )}
      </div>

      {dataset.branches.length === 0 ? (
        <EmptyState
          title={lang === 'so' ? 'Weli laan lama abuurin' : 'No branches created yet'}
          description={
            lang === 'so'
              ? 'Owner-ku wuxuu abuuri karaa laamo cusub magaalo kasta.'
              : 'The Owner can dynamically add branches in any city with no hardcoded limits.'
          }
          actionLabel={isOwner ? (lang === 'so' ? 'Abuur Laanta Ugu Horreysa' : 'Create First Branch') : undefined}
          onAction={isOwner ? openNewBranch : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {dataset.branches.map((b) => {
            const bRolls = dataset.rolls.filter((r) => r.branchId === b.id);
            const avail = bRolls.filter((r) => r.status === 'available').length;
            const rev = dataset.salesInvoices
              .filter((i) => i.branchId === b.id && i.status === 'confirmed')
              .reduce((s, i) => s + i.totalUsd, 0);
            const whCount = dataset.warehouses.filter((w) => w.branchId === b.id).length;

            return (
              <div
                key={b.id}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111C44]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {b.code} · {b.city}
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-[#0B1535] dark:text-white">{b.name}</h3>
                  </div>
                  <span className={`text-xs font-medium ${statusColorClass(b.status)}`}>
                    {statusLabel(b.status, lang)}
                  </span>
                </div>

                <div className="mt-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <div>{lang === 'so' ? 'Maamule' : 'Manager'}: {b.managerName || '—'}</div>
                  <div>{t.common.phone}: {b.phone || '—'}</div>
                  <div className="text-slate-500 dark:text-slate-400">{b.address || '—'}</div>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{t.common.rolls}</div>
                    <div className="font-mono text-sm font-semibold tabular-nums text-[#0B1535] dark:text-white">{fmtNum(avail)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{lang === 'so' ? 'Bakhaarro' : 'Stores'}</div>
                    <div className="font-mono text-sm font-semibold tabular-nums text-[#0B1535] dark:text-white">{fmtNum(whCount)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{t.kpi.revenue}</div>
                    <div className="font-mono text-sm font-semibold tabular-nums text-[#0B1535] dark:text-white">{fmtUsd(rev)}</div>
                  </div>
                </div>

                {isOwner && (
                  <div className="mt-4 flex justify-end gap-2">
                    <button
                      onClick={() => openEditBranch(b)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Edit3 className="h-3 w-3" />
                      <span>{t.common.edit}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Warehouses Table */}
      {dataset.warehouses.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C44] overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-[#0B1535] dark:text-white">
              {lang === 'so' ? 'Bakhaarrada Shirkadda' : 'Warehouses'}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-5 py-2.5 font-medium">{t.common.code}</th>
                  <th className="px-4 py-2.5 font-medium">{t.common.name}</th>
                  <th className="px-4 py-2.5 font-medium">{t.common.branch}</th>
                  <th className="px-4 py-2.5 font-medium">{t.common.city}</th>
                  <th className="px-5 py-2.5 font-medium">{t.common.status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {dataset.warehouses.map((w) => {
                  const br = dataset.branches.find((b) => b.id === w.branchId);
                  return (
                    <tr key={w.id}>
                      <td className="px-5 py-2.5 font-mono">{w.code}</td>
                      <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">{w.name}</td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{br?.name || w.branchId}</td>
                      <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400">{w.location || '—'}</td>
                      <td className={`px-5 py-2.5 font-medium ${statusColorClass(w.status)}`}>{statusLabel(w.status, lang)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Branch Modal */}
      <Modal
        open={branchModal}
        onClose={() => setBranchModal(false)}
        title={editing ? (lang === 'so' ? 'Wax ka beddel Laanta' : 'Edit Branch') : (lang === 'so' ? 'Abuur Laan Cusub' : 'Create Branch')}
        size="md"
      >
        <form onSubmit={submitBranch} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>{t.common.code} *</label>
              <input className={inputCls} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
            </div>
            <div>
              <label className={labelCls}>{t.common.city} *</label>
              <input className={inputCls} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} required />
            </div>
          </div>
          <div>
            <label className={labelCls}>{t.common.name} *</label>
            <input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>{lang === 'so' ? 'Maamulaha' : 'Manager Name'}</label>
              <input className={inputCls} value={form.managerName} onChange={(e) => setForm({ ...form, managerName: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>{t.common.phone}</label>
              <input className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
          </div>
          <div>
            <label className={labelCls}>{t.common.address}</label>
            <input className={inputCls} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div>
            <label className={labelCls}>{t.common.status}</label>
            <select
              className={inputCls}
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as 'active' | 'inactive' })}
            >
              <option value="active">{statusLabel('active', lang)}</option>
              <option value="inactive">{statusLabel('inactive', lang)}</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setBranchModal(false)} className={secondaryBtnCls}>{t.common.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.common.save}</button>
          </div>
        </form>
      </Modal>

      {/* Warehouse Modal */}
      <Modal
        open={whModal}
        onClose={() => setWhModal(false)}
        title={lang === 'so' ? 'Bakhaar Cusub' : 'New Warehouse'}
        size="sm"
      >
        <form onSubmit={submitWh} className="space-y-4">
          <div>
            <label className={labelCls}>{t.common.code} *</label>
            <input className={inputCls} value={whForm.code} onChange={(e) => setWhForm({ ...whForm, code: e.target.value })} required />
          </div>
          <div>
            <label className={labelCls}>{t.common.name} *</label>
            <input className={inputCls} value={whForm.name} onChange={(e) => setWhForm({ ...whForm, name: e.target.value })} required />
          </div>
          <div>
            <label className={labelCls}>{t.common.branch} *</label>
            <select className={inputCls} value={whForm.branchId} onChange={(e) => setWhForm({ ...whForm, branchId: e.target.value })} required>
              {dataset.branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name} ({b.city})</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{t.common.city}</label>
            <input className={inputCls} value={whForm.location} onChange={(e) => setWhForm({ ...whForm, location: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setWhModal(false)} className={secondaryBtnCls}>{t.common.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.common.save}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
