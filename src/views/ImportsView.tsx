import { useState } from 'react';
import { Plus, Ship, PackageCheck } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { getT } from '../lib/i18n';
import { fmtNum, fmtUsd, statusColorClass, statusLabel, todayISO } from '../lib/format';
import type { AllocationMethod, Shipment } from '../types/erp';
import { EmptyState, inputCls, labelCls, Modal, primaryBtnCls, secondaryBtnCls } from '../components/UI';

type Tab = 'shipments' | 'pos' | 'suppliers';

export function ImportsView() {
  const { dataset, lang, saveSupplier, createPO, updatePOStatus, createShipment, receiveShipment, toast } = useERP();
  const t = getT(lang);

  const [tab, setTab] = useState<Tab>('shipments');
  const [supModal, setSupModal] = useState(false);
  const [supForm, setSupForm] = useState({
    code: '', name: '', companyName: '', country: 'China', city: 'Guangzhou',
    contactPerson: '', phone: '', email: '', paymentTerms: '30% Deposit / 70% BL',
    status: 'active' as 'active' | 'inactive', balanceUsd: 0,
  });

  const [poModal, setPoModal] = useState(false);
  const [poForm, setPoForm] = useState({
    poNumber: '', supplierId: '', orderDate: todayISO(), expectedArrival: '',
    totalRolls: 40, totalAmountUsd: 2600, paidAmountUsd: 0, notes: '',
  });

  const [shpModal, setShpModal] = useState(false);
  const [shpForm, setShpForm] = useState({
    shipmentCode: '', poId: '', containerNumber: '', shippingCompany: 'Maersk Line',
    departurePort: 'Guangzhou Nansha', destinationPort: 'Mogadishu Port',
    shipmentDate: todayISO(), eta: '', trackingNumber: '',
    shippingCostUsd: 2400, insuranceCostUsd: 180, customsCostUsd: 950,
    clearanceCostUsd: 420, transportCostUsd: 300, otherCostUsd: 0,
    allocationMethod: 'equal_per_roll' as AllocationMethod,
    totalRollsExpected: 40,
  });

  const [recvTarget, setRecvTarget] = useState<Shipment | null>(null);
  const [recvForm, setRecvForm] = useState({
    branchId: '', warehouseId: '', productId: '', rollsReceived: 10,
    rollsDamaged: 0, rollsMissing: 0, unitPurchasePriceUsd: 55,
    allocationMethod: 'equal_per_roll' as AllocationMethod,
    shippingCostUsd: 0, insuranceCostUsd: 0, customsCostUsd: 0,
    clearanceCostUsd: 0, transportCostUsd: 0, otherCostUsd: 0,
  });

  const totalExtraRecv =
    recvForm.shippingCostUsd + recvForm.insuranceCostUsd + recvForm.customsCostUsd +
    recvForm.clearanceCostUsd + recvForm.transportCostUsd + recvForm.otherCostUsd;
  const landedPreview =
    recvForm.rollsReceived > 0
      ? recvForm.unitPurchasePriceUsd + totalExtraRecv / recvForm.rollsReceived
      : recvForm.unitPurchasePriceUsd;

  const submitSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supForm.name.trim()) { toast(t.common.required, 'error'); return; }
    await saveSupplier(supForm);
    setSupModal(false);
  };

  const submitPO = async (e: React.FormEvent) => {
    e.preventDefault();
    const sup = dataset.suppliers.find((s) => s.id === poForm.supplierId);
    if (!sup || !poForm.poNumber.trim()) { toast(t.common.required, 'error'); return; }
    await createPO({
      ...poForm,
      supplierName: sup.name,
      paymentStatus:
        poForm.paidAmountUsd >= poForm.totalAmountUsd ? 'paid' : poForm.paidAmountUsd > 0 ? 'partially_paid' : 'unpaid',
      status: 'ordered',
    });
    setPoModal(false);
  };

  const submitShipment = async (e: React.FormEvent) => {
    e.preventDefault();
    const po = dataset.purchaseOrders.find((p) => p.id === shpForm.poId);
    if (!po || !shpForm.containerNumber.trim()) { toast(t.common.required, 'error'); return; }
    await createShipment({ ...shpForm, poNumber: po.poNumber, status: 'in_transit' });
    setShpModal(false);
  };

  const openReceive = (s: Shipment) => {
    setRecvTarget(s);
    const firstProd = dataset.products[0];
    setRecvForm({
      branchId: dataset.branches[0]?.id || '',
      warehouseId: dataset.warehouses[0]?.id || '',
      productId: firstProd?.id || '',
      rollsReceived: Math.min(s.totalRollsExpected || 10, 20),
      rollsDamaged: 0,
      rollsMissing: 0,
      unitPurchasePriceUsd: firstProd?.purchasePriceUsd || 55,
      allocationMethod: s.allocationMethod,
      shippingCostUsd: s.shippingCostUsd || 0,
      insuranceCostUsd: s.insuranceCostUsd || 0,
      customsCostUsd: s.customsCostUsd || 0,
      clearanceCostUsd: s.clearanceCostUsd || 0,
      transportCostUsd: s.transportCostUsd || 0,
      otherCostUsd: s.otherCostUsd || 0,
    });
  };

  const submitReceive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recvTarget || !recvForm.branchId || !recvForm.productId) {
      toast(t.common.required, 'error');
      return;
    }
    await receiveShipment({ shipmentId: recvTarget.id, ...recvForm });
    setRecvTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1535] dark:text-white">{t.nav.imports}</h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {lang === 'so'
              ? 'Alaab-qeybiyeyaasha China, Purchase Orders, konteenarrada, iyo xisaabinta Landed Cost.'
              : 'China suppliers, purchase orders, container tracking, and automated landed-cost allocation.'}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => {
              setSupForm({
                code: `SUP-CN${String(dataset.suppliers.length + 1).padStart(2, '0')}`,
                name: '', companyName: '', country: 'China', city: 'Guangzhou',
                contactPerson: '', phone: '', email: '', paymentTerms: '30% Deposit / 70% BL',
                status: 'active', balanceUsd: 0,
              });
              setSupModal(true);
            }}
            className={secondaryBtnCls}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{lang === 'so' ? 'Supplier Cusub' : 'New Supplier'}</span>
          </button>
          <button
            onClick={() => {
              setPoForm({
                poNumber: `PO-${new Date().getFullYear()}-${String(dataset.purchaseOrders.length + 1).padStart(3, '0')}`,
                supplierId: dataset.suppliers[0]?.id || '',
                orderDate: todayISO(), expectedArrival: '',
                totalRolls: 40, totalAmountUsd: 2600, paidAmountUsd: 0, notes: '',
              });
              setPoModal(true);
            }}
            className={secondaryBtnCls}
            disabled={dataset.suppliers.length === 0}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>PO</span>
          </button>
          <button
            onClick={() => {
              setShpForm({
                shipmentCode: `SHP-${new Date().getFullYear()}-${String(dataset.shipments.length + 1).padStart(3, '0')}`,
                poId: dataset.purchaseOrders[0]?.id || '',
                containerNumber: '', shippingCompany: 'Maersk Line',
                departurePort: 'Guangzhou Nansha', destinationPort: 'Mogadishu Port',
                shipmentDate: todayISO(), eta: '', trackingNumber: '',
                shippingCostUsd: 2400, insuranceCostUsd: 180, customsCostUsd: 950,
                clearanceCostUsd: 420, transportCostUsd: 300, otherCostUsd: 0,
                allocationMethod: 'equal_per_roll',
                totalRollsExpected: dataset.purchaseOrders[0]?.totalRolls || 40,
              });
              setShpModal(true);
            }}
            className={primaryBtnCls}
            disabled={dataset.purchaseOrders.length === 0}
          >
            <Ship className="h-3.5 w-3.5" />
            <span>{lang === 'so' ? 'Shipment Cusub' : 'New Shipment'}</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-[#111C44] w-fit">
        {([
          ['shipments', lang === 'so' ? 'Konteenarrada' : 'Shipments'],
          ['pos', 'Purchase Orders'],
          ['suppliers', lang === 'so' ? 'Suppliers China' : 'Suppliers'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              tab === key ? 'bg-[#172554] text-white dark:bg-[#C6A15B] dark:text-[#0B1535]' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'shipments' && (
        dataset.shipments.length === 0 ? (
          <EmptyState
            title={lang === 'so' ? 'Weli shipment ma jiro' : 'No shipments tracked yet'}
            description={lang === 'so' ? 'Diiwaangeli supplier iyo PO marka hore, ka dibna shipment.' : 'Create a supplier and Purchase Order first, then track the container shipment.'}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {dataset.shipments.map((s) => {
              const freightTotal =
                (s.shippingCostUsd || 0) + (s.insuranceCostUsd || 0) + (s.customsCostUsd || 0) +
                (s.clearanceCostUsd || 0) + (s.transportCostUsd || 0) + (s.otherCostUsd || 0);
              return (
                <div key={s.id} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111C44]">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-mono text-slate-500">{s.shipmentCode} · {s.poNumber}</div>
                      <h3 className="mt-1 text-base font-semibold text-[#0B1535] dark:text-white">{s.containerNumber}</h3>
                    </div>
                    <span className={`text-xs font-medium ${statusColorClass(s.status)}`}>{statusLabel(s.status, lang)}</span>
                  </div>
                  <div className="mt-3 text-xs text-slate-600 dark:text-slate-300">
                    {s.departurePort || 'China'} → {s.destinationPort || 'Somalia'} · ETA {s.eta || '—'}
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 dark:border-slate-800 text-xs">
                    <div>
                      <div className="text-slate-500">{t.common.rolls}</div>
                      <div className="font-mono font-semibold tabular-nums">{fmtNum(s.totalRollsExpected)}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">{lang === 'so' ? 'Kharashka' : 'Import Costs'}</div>
                      <div className="font-mono font-semibold tabular-nums">{fmtUsd(freightTotal)}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">{lang === 'so' ? 'Qaybinta' : 'Allocation'}</div>
                      <div className="font-medium truncate">{s.allocationMethod === 'equal_per_roll' ? 'Equal' : 'By Value'}</div>
                    </div>
                  </div>
                  {s.status !== 'received' && dataset.products.length > 0 && dataset.branches.length > 0 && (
                    <div className="mt-4 flex justify-end">
                      <button onClick={() => openReceive(s)} className={primaryBtnCls}>
                        <PackageCheck className="h-3.5 w-3.5" />
                        <span>{lang === 'so' ? 'Guddoon & Xisaabi Landed Cost' : 'Receive & Calculate Landed Cost'}</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {tab === 'pos' && (
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C44] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-4 py-3 font-medium">PO #</th>
                  <th className="px-4 py-3 font-medium">Supplier</th>
                  <th className="px-4 py-3 font-medium text-right">{t.common.rolls}</th>
                  <th className="px-4 py-3 font-medium text-right">{t.common.total}</th>
                  <th className="px-4 py-3 font-medium">{t.common.status}</th>
                  <th className="px-4 py-3 font-medium text-right">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {dataset.purchaseOrders.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-400">{t.common.empty}</td></tr>
                ) : (
                  dataset.purchaseOrders.map((po) => (
                    <tr key={po.id}>
                      <td className="px-4 py-2.5 font-mono font-medium">{po.poNumber}</td>
                      <td className="px-4 py-2.5">{po.supplierName}</td>
                      <td className="px-4 py-2.5 font-mono text-right tabular-nums">{fmtNum(po.totalRolls)}</td>
                      <td className="px-4 py-2.5 font-mono text-right tabular-nums">{fmtUsd(po.totalAmountUsd)}</td>
                      <td className={`px-4 py-2.5 font-medium ${statusColorClass(po.status)}`}>{statusLabel(po.status, lang)}</td>
                      <td className="px-4 py-2.5 text-right">
                        {po.status === 'ordered' && (
                          <button
                            onClick={() => updatePOStatus(po.id, 'received')}
                            className="text-xs font-medium text-[#B08B43] hover:underline cursor-pointer"
                          >
                            {lang === 'so' ? 'Calaamadee Received' : 'Mark Received'}
                          </button>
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

      {tab === 'suppliers' && (
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C44] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-4 py-3 font-medium">{t.common.code}</th>
                  <th className="px-4 py-3 font-medium">{t.common.name}</th>
                  <th className="px-4 py-3 font-medium">{t.common.city}</th>
                  <th className="px-4 py-3 font-medium">{lang === 'so' ? 'Shuruudaha' : 'Terms'}</th>
                  <th className="px-4 py-3 font-medium text-right">{lang === 'so' ? 'Deyn (USD)' : 'Payable'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {dataset.suppliers.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-400">{t.common.empty}</td></tr>
                ) : (
                  dataset.suppliers.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-2.5 font-mono">{s.code}</td>
                      <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                        <div>{s.name}</div>
                        <div className="text-[11px] text-slate-400">{s.contactPerson || '—'} · {s.phone || '—'}</div>
                      </td>
                      <td className="px-4 py-2.5">{s.city}, {s.country}</td>
                      <td className="px-4 py-2.5 text-slate-500">{s.paymentTerms || '—'}</td>
                      <td className="px-4 py-2.5 font-mono text-right tabular-nums text-amber-700 dark:text-amber-400">{fmtUsd(s.balanceUsd)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modals */}
      <Modal open={supModal} onClose={() => setSupModal(false)} title={lang === 'so' ? 'Alaab-qeybiye China Cusub' : 'New China Supplier'} size="md">
        <form onSubmit={submitSupplier} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div><label className={labelCls}>{t.common.code}</label><input className={inputCls} value={supForm.code} onChange={(e) => setSupForm({ ...supForm, code: e.target.value })} required /></div>
            <div><label className={labelCls}>{t.common.city}</label><input className={inputCls} value={supForm.city} onChange={(e) => setSupForm({ ...supForm, city: e.target.value })} /></div>
          </div>
          <div><label className={labelCls}>{t.common.name} *</label><input className={inputCls} value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} required /></div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className={labelCls}>{lang === 'so' ? 'Qofka Xiriirka' : 'Contact Person'}</label><input className={inputCls} value={supForm.contactPerson} onChange={(e) => setSupForm({ ...supForm, contactPerson: e.target.value })} /></div>
            <div><label className={labelCls}>{t.common.phone}</label><input className={inputCls} value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} /></div>
          </div>
          <div><label className={labelCls}>{lang === 'so' ? 'Shuruudaha Lacag-bixinta' : 'Payment Terms'}</label><input className={inputCls} value={supForm.paymentTerms} onChange={(e) => setSupForm({ ...supForm, paymentTerms: e.target.value })} /></div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSupModal(false)} className={secondaryBtnCls}>{t.common.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.common.save}</button>
          </div>
        </form>
      </Modal>

      <Modal open={poModal} onClose={() => setPoModal(false)} title="Purchase Order" size="md">
        <form onSubmit={submitPO} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div><label className={labelCls}>PO # *</label><input className={inputCls} value={poForm.poNumber} onChange={(e) => setPoForm({ ...poForm, poNumber: e.target.value })} required /></div>
            <div><label className={labelCls}>Supplier *</label>
              <select className={inputCls} value={poForm.supplierId} onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}>
                {dataset.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><label className={labelCls}>{t.common.rolls}</label><input type="number" min="1" className={inputCls} value={poForm.totalRolls} onChange={(e) => setPoForm({ ...poForm, totalRolls: Number(e.target.value) })} /></div>
            <div><label className={labelCls}>{t.common.total} ($)</label><input type="number" step="0.01" min="0" className={inputCls} value={poForm.totalAmountUsd} onChange={(e) => setPoForm({ ...poForm, totalAmountUsd: Number(e.target.value) })} /></div>
            <div><label className={labelCls}>{lang === 'so' ? 'La bixiyey ($)' : 'Paid ($)'}</label><input type="number" step="0.01" min="0" className={inputCls} value={poForm.paidAmountUsd} onChange={(e) => setPoForm({ ...poForm, paidAmountUsd: Number(e.target.value) })} /></div>
          </div>
          <div><label className={labelCls}>ETA</label><input type="date" className={inputCls} value={poForm.expectedArrival} onChange={(e) => setPoForm({ ...poForm, expectedArrival: e.target.value })} /></div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPoModal(false)} className={secondaryBtnCls}>{t.common.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.common.save}</button>
          </div>
        </form>
      </Modal>

      <Modal open={shpModal} onClose={() => setShpModal(false)} title={lang === 'so' ? 'Diiwaangeli Container Shipment' : 'New Container Shipment'}>
        <form onSubmit={submitShipment} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div><label className={labelCls}>Shipment Code</label><input className={inputCls} value={shpForm.shipmentCode} onChange={(e) => setShpForm({ ...shpForm, shipmentCode: e.target.value })} required /></div>
            <div><label className={labelCls}>PO *</label>
              <select className={inputCls} value={shpForm.poId} onChange={(e) => setShpForm({ ...shpForm, poId: e.target.value })}>
                {dataset.purchaseOrders.map((p) => <option key={p.id} value={p.id}>{p.poNumber} ({p.supplierName})</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className={labelCls}>Container # *</label><input className={inputCls} value={shpForm.containerNumber} onChange={(e) => setShpForm({ ...shpForm, containerNumber: e.target.value })} required /></div>
            <div><label className={labelCls}>ETA</label><input type="date" className={inputCls} value={shpForm.eta} onChange={(e) => setShpForm({ ...shpForm, eta: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><label className={labelCls}>Shipping ($)</label><input type="number" className={inputCls} value={shpForm.shippingCostUsd} onChange={(e) => setShpForm({ ...shpForm, shippingCostUsd: Number(e.target.value) })} /></div>
            <div><label className={labelCls}>Customs ($)</label><input type="number" className={inputCls} value={shpForm.customsCostUsd} onChange={(e) => setShpForm({ ...shpForm, customsCostUsd: Number(e.target.value) })} /></div>
            <div><label className={labelCls}>Clearance ($)</label><input type="number" className={inputCls} value={shpForm.clearanceCostUsd} onChange={(e) => setShpForm({ ...shpForm, clearanceCostUsd: Number(e.target.value) })} /></div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className={labelCls}>{lang === 'so' ? 'Rolls La Filayo' : 'Expected Rolls'}</label><input type="number" min="1" className={inputCls} value={shpForm.totalRollsExpected} onChange={(e) => setShpForm({ ...shpForm, totalRollsExpected: Number(e.target.value) })} /></div>
            <div><label className={labelCls}>{lang === 'so' ? 'Habka Landed Cost' : 'Allocation Method'}</label>
              <select className={inputCls} value={shpForm.allocationMethod} onChange={(e) => setShpForm({ ...shpForm, allocationMethod: e.target.value as AllocationMethod })}>
                <option value="equal_per_roll">{statusLabel('equal_per_roll', lang)}</option>
                <option value="value_proportion">{statusLabel('value_proportion', lang)}</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShpModal(false)} className={secondaryBtnCls}>{t.common.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.common.save}</button>
          </div>
        </form>
      </Modal>

      {/* Goods Receiving & Landed Cost Modal */}
      <Modal open={!!recvTarget} onClose={() => setRecvTarget(null)} title={lang === 'so' ? 'Goods Receiving & Landed Cost' : 'Receive Shipment & Calculate Landed Cost'}>
        <form onSubmit={submitReceive} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div><label className={labelCls}>{t.common.branch} *</label>
              <select className={inputCls} value={recvForm.branchId} onChange={(e) => setRecvForm({ ...recvForm, branchId: e.target.value })}>
                {dataset.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div><label className={labelCls}>{lang === 'so' ? 'Alaabta' : 'Product'} *</label>
              <select className={inputCls} value={recvForm.productId} onChange={(e) => {
                const p = dataset.products.find((x) => x.id === e.target.value);
                setRecvForm({ ...recvForm, productId: e.target.value, unitPurchasePriceUsd: p?.purchasePriceUsd || 55 });
              }}>
                {dataset.products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.category})</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-3">
            <div><label className={labelCls}>{lang === 'so' ? 'La helay' : 'Received'}</label><input type="number" min="1" max="50" className={inputCls} value={recvForm.rollsReceived} onChange={(e) => setRecvForm({ ...recvForm, rollsReceived: Number(e.target.value) })} /></div>
            <div><label className={labelCls}>{lang === 'so' ? 'Dhaawac' : 'Damaged'}</label><input type="number" min="0" className={inputCls} value={recvForm.rollsDamaged} onChange={(e) => setRecvForm({ ...recvForm, rollsDamaged: Number(e.target.value) })} /></div>
            <div><label className={labelCls}>{lang === 'so' ? 'Maqan' : 'Missing'}</label><input type="number" min="0" className={inputCls} value={recvForm.rollsMissing} onChange={(e) => setRecvForm({ ...recvForm, rollsMissing: Number(e.target.value) })} /></div>
            <div><label className={labelCls}>Unit FOB ($)</label><input type="number" step="0.01" className={inputCls} value={recvForm.unitPurchasePriceUsd} onChange={(e) => setRecvForm({ ...recvForm, unitPurchasePriceUsd: Number(e.target.value) })} /></div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><label className={labelCls}>Shipping ($)</label><input type="number" className={inputCls} value={recvForm.shippingCostUsd} onChange={(e) => setRecvForm({ ...recvForm, shippingCostUsd: Number(e.target.value) })} /></div>
            <div><label className={labelCls}>Customs ($)</label><input type="number" className={inputCls} value={recvForm.customsCostUsd} onChange={(e) => setRecvForm({ ...recvForm, customsCostUsd: Number(e.target.value) })} /></div>
            <div><label className={labelCls}>Clearance/Other ($)</label><input type="number" className={inputCls} value={recvForm.clearanceCostUsd} onChange={(e) => setRecvForm({ ...recvForm, clearanceCostUsd: Number(e.target.value) })} /></div>
          </div>
          <div className="rounded-lg border border-[#C6A15B]/40 bg-[#F5F0E6]/70 p-4 dark:bg-[#172554]/60">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-300">{lang === 'so' ? 'Wadarta Kharashka Import' : 'Total Import Expenses'}</span>
              <span className="font-mono font-semibold tabular-nums">{fmtUsd(totalExtraRecv)}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm font-semibold text-[#0B1535] dark:text-[#C6A15B]">
              <span>{lang === 'so' ? 'Landed Cost / Roll (Dhab)' : 'True Landed Cost / Roll'}</span>
              <span className="font-mono tabular-nums">{fmtUsd(landedPreview)}</span>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRecvTarget(null)} className={secondaryBtnCls}>{t.common.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.common.confirm}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
