import type { Language } from '../types/erp';

export const CATEGORY_IMAGES: Record<string, string> = {
  Baariga: '/src/assets/images/category_baariga_1798197528881.jpg',
  Karbasarka: '/src/assets/images/category_karbasarka_1798197528923.jpg',
  Gorgorad: '/src/assets/images/category_gorgorad_1798197530324.jpg',
};

export const LOGIN_HERO_IMAGE = '/src/assets/images/login_hero_textiles_1798197528411.jpg';

export function fmtUsd(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function fmtUsdCompact(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(num);
}

export function fmtNum(value: number): string {
  return new Intl.NumberFormat('en-US').format(Number.isFinite(value) ? value : 0);
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function safeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  const ts = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${ts}${rand}`;
}

export function makeBarcode(seed: string): string {
  const clean = seed.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 10);
  const hash = Array.from(clean).reduce((acc, ch) => acc + ch.charCodeAt(0) * 13, 690000);
  return `69${String(hash).padStart(10, '0').slice(0, 10)}`;
}

export function statusLabel(status: string, lang: Language): string {
  const map: Record<string, { so: string; en: string }> = {
    active: { so: 'Firfircoon', en: 'Active' },
    inactive: { so: 'Ma firfircoona', en: 'Inactive' },
    available: { so: 'Diyaar', en: 'Available' },
    sold: { so: 'La iibiyey', en: 'Sold' },
    reserved: { so: 'La xidhay', en: 'Reserved' },
    in_transit: { so: 'Jidka ku jira', en: 'In Transit' },
    arrived: { so: 'Wuu yimid', en: 'Arrived' },
    received: { so: 'La guddoomay', en: 'Received' },
    returned: { so: 'La soo celiyey', en: 'Returned' },
    damaged: { so: 'Dhaawacan', en: 'Damaged' },
    draft: { so: 'Qabyo', en: 'Draft' },
    pending_approval: { so: 'Sugaya Ansixin', en: 'Pending Approval' },
    pending: { so: 'Sugaya', en: 'Pending' },
    approved: { so: 'La ansixiyey', en: 'Approved' },
    rejected: { so: 'La diiday', en: 'Rejected' },
    ordered: { so: 'La dalbaday', en: 'Ordered' },
    partially_received: { so: 'Qayb la helay', en: 'Partially Received' },
    cancelled: { so: 'La kansalay', en: 'Cancelled' },
    paid: { so: 'La bixiyey', en: 'Paid' },
    partially_paid: { so: 'Qayb la bixiyey', en: 'Partially Paid' },
    unpaid: { so: 'Aan la bixin', en: 'Unpaid' },
    confirmed: { so: 'La xaqiijiyey', en: 'Confirmed' },
    cash: { so: 'Caddaan', en: 'Cash' },
    credit: { so: 'Deyn', en: 'Credit' },
    partial: { so: 'Qayb', en: 'Partial' },
    bank: { so: 'Bangiga', en: 'Bank' },
    mobile_money: { so: 'Mobile Money', en: 'Mobile Money' },
    wholesale: { so: 'Jumlo', en: 'Wholesale' },
    regular: { so: 'Caadi', en: 'Regular' },
    vip: { so: 'VIP', en: 'VIP' },
    equal_per_roll: { so: 'U qaybin siman (Roll kasta)', en: 'Equal per roll' },
    value_proportion: { so: 'Qiime ku salaysan', en: 'Purchase value proportion' },
  };
  return map[status]?.[lang] ?? status.replace(/_/g, ' ');
}

export function statusColorClass(status: string): string {
  switch (status) {
    case 'active':
    case 'available':
    case 'paid':
    case 'confirmed':
    case 'approved':
    case 'received':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'pending':
    case 'pending_approval':
    case 'partially_paid':
    case 'partially_received':
    case 'in_transit':
    case 'arrived':
    case 'reserved':
    case 'ordered':
    case 'returned':
      return 'text-amber-700 dark:text-amber-400';
    case 'unpaid':
    case 'damaged':
    case 'rejected':
    case 'cancelled':
    case 'inactive':
      return 'text-red-700 dark:text-red-400';
    case 'sold':
      return 'text-blue-700 dark:text-blue-400';
    default:
      return 'text-slate-600 dark:text-slate-300';
  }
}
