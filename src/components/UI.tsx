import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { X, Package, AlertTriangle } from 'lucide-react';

export function BrandLogo({ compact }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 shrink-0 whitespace-nowrap">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#172554] border border-[#C6A15B]/50 shrink-0">
        <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden="true">
          <path
            d="M6 24V8h4l6 8.5L22 8h4v16h-3.8V14l-5.2 7h-2L9.8 14v10H6z"
            fill="#C6A15B"
          />
        </svg>
      </div>
      {!compact && (
        <span className="font-display text-base font-bold tracking-tight whitespace-nowrap">
          Musalsal
        </span>
      )}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  size = 'lg',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: ReactNode;
}) {
  if (!open) return null;
  const maxW =
    size === 'sm'
      ? 'max-w-md'
      : size === 'md'
        ? 'max-w-lg'
        : size === 'xl'
          ? 'max-w-4xl'
          : 'max-w-2xl';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1535]/65 p-4 backdrop-blur-[2px]">
      <div
        className={`w-full ${maxW} max-h-[90vh] flex flex-col rounded-xl border border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-700/80 dark:bg-[#111C44] dark:text-slate-100`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800 shrink-0">
          <h3 className="text-base font-semibold font-display">{title}</h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/60 px-6 py-14 text-center dark:border-slate-700 dark:bg-[#111C44]/50">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F5F0E6] text-[#172554] dark:bg-[#172554] dark:text-[#C6A15B]">
        <Package className="h-6 w-6" />
      </div>
      <h4 className="mt-4 text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h4>
      <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="mt-5 rounded-lg bg-[#172554] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B1535] dark:bg-[#C6A15B] dark:text-[#0B1535] dark:hover:bg-[#D8B979] transition-colors whitespace-nowrap cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function BarcodeSVG({ value }: { value: string }) {
  const safeVal = value || '000000000000';
  const bars: { x: number; w: number }[] = [];
  let cursor = 8;
  for (let i = 0; i < safeVal.length; i++) {
    const code = safeVal.charCodeAt(i);
    const w1 = (code % 3) + 1;
    const g1 = ((code >> 1) % 2) + 1;
    const w2 = ((code >> 2) % 2) + 1;
    bars.push({ x: cursor, w: w1 });
    cursor += w1 + g1;
    bars.push({ x: cursor, w: w2 });
    cursor += w2 + 2;
  }
  const width = Math.max(cursor + 8, 120);
  return (
    <div className="inline-flex flex-col items-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900">
      <svg viewBox={`0 0 ${width} 42`} className="h-10 w-full max-w-[200px]" aria-label={`Barcode ${safeVal}`}>
        {bars.map((b, i) => (
          <rect key={i} x={b.x} y={2} width={b.w} height={36} fill="#0B1535" />
        ))}
      </svg>
      <span className="mt-1 font-mono text-[11px] tracking-widest text-slate-700 tabular-nums">
        {safeVal}
      </span>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  danger,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title} size="sm">
      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{message}</p>
      <div className="mt-6 flex items-center justify-end gap-2.5">
        <button
          onClick={onCancel}
          className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          {cancelLabel}
        </button>
        <button
          onClick={onConfirm}
          className={`rounded-lg px-4 py-2 text-xs font-medium text-white transition-colors cursor-pointer ${
            danger ? 'bg-red-600 hover:bg-red-700' : 'bg-[#172554] hover:bg-[#0B1535] dark:bg-[#C6A15B] dark:text-[#0B1535]'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#C6A15B] focus:outline-none focus:ring-2 focus:ring-[#C6A15B]/20 dark:border-slate-700 dark:bg-[#0B1535] dark:text-slate-100 dark:placeholder:text-slate-500';

export const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5';

export const primaryBtnCls =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-[#172554] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B1535] dark:bg-[#C6A15B] dark:text-[#0B1535] dark:hover:bg-[#D8B979] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50';

export const secondaryBtnCls =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#111C44] dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer';

export class ErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#0B1535] p-6">
          <div className="max-w-md w-full rounded-xl border border-red-200 bg-white p-6 text-center dark:border-red-900/50 dark:bg-[#111C44]">
            <AlertTriangle className="h-8 w-8 text-red-600 mx-auto" />
            <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
              Khalad ayaa dhacay / Something went wrong
            </h2>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 break-words">
              {this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-[#172554] px-4 py-2 text-xs font-medium text-white cursor-pointer"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
