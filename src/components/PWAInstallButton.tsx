import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import type { Language } from '../types/erp';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBefore = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBefore);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBefore);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return { isInstallable: !!deferredPrompt, isInstalled, isIOS, install };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return isOnline;
}

export function PWAInstallButton({ lang, compact }: { lang: Language; compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOS, setShowIOS] = useState(false);

  if (isInstalled) return null;

  const label = lang === 'so' ? 'Ku rakib App-ka' : 'Install App';

  if (isInstallable) {
    return (
      <button
        onClick={install}
        className="flex items-center justify-center gap-2 rounded-lg border border-[#C6A15B]/40 bg-[#C6A15B]/15 px-3 py-2 text-xs font-medium text-[#C6A15B] hover:bg-[#C6A15B]/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        title={label}
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        {!compact && <span>{label}</span>}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOS(true)}
          className="flex items-center justify-center gap-2 rounded-lg border border-[#C6A15B]/40 bg-[#C6A15B]/15 px-3 py-2 text-xs font-medium text-[#C6A15B] hover:bg-[#C6A15B]/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title={label}
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          {!compact && <span>{label}</span>}
        </button>
        {showIOS && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 text-slate-900 dark:border-slate-700 dark:bg-[#111C44] dark:text-slate-100">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold">
                  {lang === 'so' ? 'Ku rakib iPhone / iPad' : 'Install on iPhone / iPad'}
                </h3>
                <button onClick={() => setShowIOS(false)} className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {lang === 'so'
                  ? '1. Taabo badhanka Share ee Safari.\n2. Dooro "Add to Home Screen".'
                  : '1. Tap the Share button in Safari.\n2. Select "Add to Home Screen".'}
              </p>
              <button
                onClick={() => setShowIOS(false)}
                className="mt-5 w-full rounded-lg bg-[#172554] py-2 text-xs font-medium text-white hover:bg-[#0B1535] cursor-pointer"
              >
                {lang === 'so' ? 'Xir' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineBanner({ lang }: { lang: Language }) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div className="fixed bottom-4 left-4 z-50 rounded-lg border border-amber-500/40 bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg">
      {lang === 'so'
        ? "Internet-ku wuu go'an yahay — Xiriir online ayaa loo baahan yahay."
        : 'You are offline — Online connection is required.'}
    </div>
  );
}
