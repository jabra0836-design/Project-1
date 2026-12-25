import { useState } from 'react';
import { Globe, Moon, Sun, ShieldCheck, ArrowRight, Layers } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { getT } from '../lib/i18n';
import { LOGIN_HERO_IMAGE } from '../lib/format';
import { BrandLogo } from '../components/UI';
import { PWAInstallButton } from '../components/PWAInstallButton';

export function LoginView() {
  const { lang, setLang, theme, toggleTheme, signIn, enterDemoMode } = useERP();
  const t = getT(lang);
  const [signingIn, setSigningIn] = useState(false);

  const handleGoogle = async () => {
    setSigningIn(true);
    try {
      await signIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0B1535] dark:bg-[#0B1535] dark:text-[#F8FAFC]">
      {/* Top minimal bar */}
      <header className="flex items-center justify-between gap-6 px-6 py-4 border-b border-slate-200 bg-white dark:border-slate-800/80 dark:bg-[#0B1535]">
        <BrandLogo />
        <div className="flex items-center gap-3 shrink-0">
          <PWAInstallButton lang={lang} />
          <button
            onClick={() => setLang(lang === 'so' ? 'en' : 'so')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-[#172554] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5 text-[#C6A15B]" />
            <span>{t.switchLang}</span>
          </button>
          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-[#172554] transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5 text-[#C6A15B]" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

      {/* Main split content */}
      <main className="flex-1 grid lg:grid-cols-2 items-stretch">
        {/* Left: Login Panel */}
        <div className="flex items-center justify-center px-6 py-12 lg:px-14 bg-[#F5F0E6]/45 dark:bg-[#0B1535]">
          <div className="w-full max-w-md">
            <p className="text-xs font-medium text-[#B08B43] dark:text-[#C6A15B]">
              {t.brandFull} · USD
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0B1535] dark:text-white [text-wrap:balance]">
              {t.loginTitle}
            </h1>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {t.loginDesc}
            </p>

            <div className="mt-8 space-y-3">
              <button
                onClick={handleGoogle}
                disabled={signingIn}
                className="w-full flex items-center justify-center gap-3 rounded-xl bg-[#172554] px-5 py-3.5 text-sm font-medium text-white hover:bg-[#0B1535] dark:bg-[#C6A15B] dark:text-[#0B1535] dark:hover:bg-[#D8B979] transition-colors cursor-pointer disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>{signingIn ? t.common.loading : t.signInGoogle}</span>
                <ArrowRight className="h-4 w-4 ml-auto shrink-0" />
              </button>

              <button
                onClick={enterDemoMode}
                className="w-full flex items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-medium text-[#172554] hover:border-[#C6A15B] hover:bg-[#F5F0E6]/60 dark:border-slate-700 dark:bg-[#111C44] dark:text-slate-100 dark:hover:border-[#C6A15B]/70 transition-colors cursor-pointer"
              >
                <Layers className="h-4 w-4 text-[#C6A15B] shrink-0" />
                <span>{t.enterDemo}</span>
              </button>
            </div>

            <div className="mt-10 pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-4 text-xs">
              <div>
                <div className="font-mono font-semibold text-sm text-[#0B1535] dark:text-white tabular-nums">
                  3
                </div>
                <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                  Baariga · Karbasarka · Gorgorad
                </div>
              </div>
              <div>
                <div className="font-mono font-semibold text-sm text-[#0B1535] dark:text-white tabular-nums">
                  USD ($)
                </div>
                <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                  {lang === 'so' ? 'Xisaabaad Laba-gelin' : 'Double-Entry Ledger'}
                </div>
              </div>
              <div>
                <div className="font-mono font-semibold text-sm text-[#0B1535] dark:text-white tabular-nums">
                  1:1 Roll
                </div>
                <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                  {lang === 'so' ? 'Barcode & Landed Cost' : 'Barcode & Landed Cost'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Editorial Textile Showcase */}
        <div className="relative hidden lg:block bg-[#0B1535] overflow-hidden">
          <img
            src={LOGIN_HERO_IMAGE}
            alt="Musalsal wholesale luxury textile rolls"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B1535]/95 via-[#0B1535]/40 to-[#0B1535]/20" />
          <div className="absolute bottom-12 left-12 right-12 text-white">
            <p className="text-xs font-medium text-[#C6A15B]">
              {lang === 'so' ? 'Soo Dejinta China · Jumlada Soomaaliya' : 'China Imports · Somalia Wholesale'}
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold leading-snug max-w-lg [text-wrap:balance]">
              {lang === 'so'
                ? 'Xakamayn dhab ah oo laga bilaabo konteenarka China ilaa roll kasta oo la iibiyo.'
                : 'End-to-end control from Chinese container shipments to every single whole roll sold.'}
            </h2>
            <p className="mt-3 text-xs text-slate-300 max-w-md leading-relaxed">
              {lang === 'so'
                ? 'Laamo aan xaddidnayn, xisaabinta landed cost ee saxda ah, xaqiijinta daynta macaamiisha, iyo AI Business Intelligence.'
                : 'Unlimited dynamic branches, accurate per-roll landed costs, credit-limit enforcement, and read-only AI analysts.'}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
