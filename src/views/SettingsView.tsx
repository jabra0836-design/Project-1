import { useEffect, useState } from 'react';
import { Shield, Bell, Save } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { getT } from '../lib/i18n';
import type { Language } from '../types/erp';
import { inputCls, labelCls, primaryBtnCls } from '../components/UI';

export function SettingsView() {
  const { dataset, lang, isOwner, saveSettings } = useERP();
  const t = getT(lang);

  const [form, setForm] = useState(dataset.settings);

  useEffect(() => {
    setForm(dataset.settings);
  }, [dataset.settings]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveSettings(form);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0B1535] dark:text-white">{t.nav.settings}</h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {lang === 'so'
            ? 'Xogta shirkadda, xadka qiimo-dhimista, dejinta ogeysiisyada, iyo diiwaanka Audit Logs.'
            : 'Company profile, approval thresholds, notification provider status, and immutable audit trail.'}
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Company Settings */}
        <form onSubmit={submit} className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111C44] space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            <Shield className="h-4 w-4 text-[#C6A15B]" />
            <h2 className="text-sm font-semibold text-[#0B1535] dark:text-white">
              {lang === 'so' ? 'Dejinta Shirkadda' : 'Company Configuration'}
            </h2>
          </div>

          <div>
            <label className={labelCls}>{lang === 'so' ? 'Magaca Shirkadda' : 'Company Name'}</label>
            <input className={inputCls} value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} disabled={!isOwner} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className={labelCls}>{t.common.phone}</label><input className={inputCls} value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} disabled={!isOwner} /></div>
            <div><label className={labelCls}>{t.common.email}</label><input className={inputCls} value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} disabled={!isOwner} /></div>
          </div>
          <div><label className={labelCls}>{t.common.address}</label><input className={inputCls} value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} disabled={!isOwner} /></div>
          <div className="grid grid-cols-3 gap-3">
            <div><label className={labelCls}>Currency</label><input className={`${inputCls} font-mono`} value="USD" disabled /></div>
            <div>
              <label className={labelCls}>{lang === 'so' ? 'Luqadda' : 'Language'}</label>
              <select className={inputCls} value={form.defaultLanguage} onChange={(e) => setForm({ ...form, defaultLanguage: e.target.value as Language })} disabled={!isOwner}>
                <option value="so">Af-Soomaali</option>
                <option value="en">English</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'so' ? 'Xadka Discount (%)' : 'Max Discount (%)'}</label>
              <input type="number" min="0" max="50" className={`${inputCls} font-mono`} value={form.maxDiscountPercent} onChange={(e) => setForm({ ...form, maxDiscountPercent: Number(e.target.value) })} disabled={!isOwner} />
            </div>
          </div>
          {isOwner && (
            <div className="pt-2 flex justify-end">
              <button type="submit" className={primaryBtnCls}>
                <Save className="h-3.5 w-3.5" /> {t.common.save}
              </button>
            </div>
          )}
        </form>

        {/* External Notification Channels Notice */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111C44] space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            <Bell className="h-4 w-4 text-[#C6A15B]" />
            <h2 className="text-sm font-semibold text-[#0B1535] dark:text-white">
              {lang === 'so' ? 'Kanaallada Ogeysiiska' : 'Notification Channels'}
            </h2>
          </div>
          <div className="space-y-3 text-xs">
            {[
              { name: 'In-App Notifications', status: lang === 'so' ? 'Shaqaynaya' : 'Active', cls: 'text-emerald-700 dark:text-emerald-400' },
              { name: 'SMS Provider', status: lang === 'so' ? 'U baahan configuration' : 'Requires configuration', cls: 'text-amber-700 dark:text-amber-400' },
              { name: 'WhatsApp Business API', status: lang === 'so' ? 'U baahan configuration' : 'Requires configuration', cls: 'text-amber-700 dark:text-amber-400' },
              { name: 'Email (SMTP / API)', status: lang === 'so' ? 'U baahan configuration' : 'Requires configuration', cls: 'text-amber-700 dark:text-amber-400' },
            ].map((ch) => (
              <div key={ch.name} className="flex items-center justify-between border-b border-slate-100 pb-2.5 last:border-0 dark:border-slate-800">
                <span className="font-medium text-slate-700 dark:text-slate-200">{ch.name}</span>
                <span className={`font-medium ${ch.cls}`}>{ch.status}</span>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {lang === 'so'
              ? 'Nidaamku ma diro fariimo been ah. Ku xir credentials-ka SMS, WhatsApp Business, ama Email marka aad diyaar u tahay production.'
              : 'External messages are never faked. Configure provider credentials in your deployment environment when ready for production.'}
          </p>
        </div>
      </div>

      {/* Immutable Audit Log */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C44] overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-[#0B1535] dark:text-white">
            {lang === 'so' ? 'Diiwaanka Audit Logs (Lama beddeli karo)' : 'Immutable Audit Logs'}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-500 dark:border-slate-800">
                <th className="px-4 py-2.5 font-medium">{t.common.date}</th>
                <th className="px-4 py-2.5 font-medium">{lang === 'so' ? 'Isticmaale' : 'Actor'}</th>
                <th className="px-4 py-2.5 font-medium">Module</th>
                <th className="px-4 py-2.5 font-medium">Action</th>
                <th className="px-4 py-2.5 font-medium">{lang === 'so' ? 'Faahfaahin' : 'Summary'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {dataset.auditLogs.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">{t.common.empty}</td></tr>
              ) : (
                dataset.auditLogs.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-2.5 font-mono text-slate-500">{a.createdAt || '—'}</td>
                    <td className="px-4 py-2.5 font-medium">{a.actorName}</td>
                    <td className="px-4 py-2.5">{a.module}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{a.action}</td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{a.summary}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
