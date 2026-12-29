import {
  ArrowLeft,
  Bell,
  Home,
  Search,
  ShoppingBag,
  Truck,
  User,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { BRAND_LOGO_PATH } from '../data/pharmacyData';
import type { AppTab } from '../types/pharmacy';
import { useLanguage, type TranslationKey } from '../utils/i18n';

interface AppShellProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  cartCount: number;
  onOpenCart: () => void;
  detailTitle?: string;
  onBackFromDetail?: () => void;
  pendingOrdersCount: number;
  dueRefillsCount: number;
  children: ReactNode;
}

const NAV_ITEMS: { id: AppTab; labelKey: TranslationKey; icon: typeof Home }[] = [
  { id: 'home', labelKey: 'navHome', icon: Home },
  { id: 'catalog', labelKey: 'navCatalog', icon: Search },
  { id: 'refills', labelKey: 'navRefills', icon: Bell },
  { id: 'orders', labelKey: 'navOrders', icon: Truck },
  { id: 'account', labelKey: 'navAccount', icon: User },
];

export function AppShell({
  activeTab,
  onSelectTab,
  cartCount,
  onOpenCart,
  detailTitle,
  onBackFromDetail,
  pendingOrdersCount,
  dueRefillsCount,
  children,
}: AppShellProps) {
  const { lang, toggleLang, t } = useLanguage();
  return (
    <div className="min-h-screen bg-white text-[#0F172A] flex flex-col">
      {/* Desktop Top Navigation Bar (clean 3-zone contract) */}
      <header className="hidden lg:block sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-line">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              if (onBackFromDetail) onBackFromDetail();
              onSelectTab('home');
            }}
            className="flex items-center gap-3 text-left shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-900 rounded-lg pr-1"
          >
            <img
              src={BRAND_LOGO_PATH}
              alt="New Barakkath Medicals logo"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover border border-line shrink-0"
            />
            <span className="font-display font-bold text-lg tracking-tight text-primary-900 whitespace-nowrap shrink-0">
              New Barakkath Medicals
            </span>
          </button>

          <nav className="flex items-center gap-7" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const isActive =
                !detailTitle &&
                (activeTab === item.id || (item.id === 'account' && activeTab === 'inventory'));
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (onBackFromDetail) onBackFromDetail();
                    onSelectTab(item.id);
                  }}
                  className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-900 rounded ${
                    isActive
                      ? 'text-primary-900 font-bold'
                      : 'text-[#334155] hover:text-primary-900'
                  }`}
                >
                  {t(item.labelKey)}
                  {item.id === 'orders' && pendingOrdersCount > 0 && (
                    <span className="ml-1.5 font-mono text-[11px] tabular-nums text-amber-800 font-semibold">
                      ({pendingOrdersCount})
                    </span>
                  )}
                  {item.id === 'refills' && dueRefillsCount > 0 && (
                    <span className="ml-1.5 font-mono text-[11px] tabular-nums text-amber-800 font-semibold">
                      ({dueRefillsCount})
                    </span>
                  )}
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary-900 rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              aria-label="Switch language between English and Tamil"
              className="inline-flex items-center gap-1 px-2.5 min-h-[38px] rounded-xl border border-line bg-surface hover:bg-primary-50 text-xs font-bold text-primary-900 whitespace-nowrap"
            >
              <span className={lang === 'en' ? 'text-primary-900 underline' : 'text-[#64748B]'}>
                EN
              </span>
              <span className="text-[#94A3B8]">|</span>
              <span className={lang === 'ta' ? 'text-primary-900 underline' : 'text-[#64748B]'}>
                தமிழ்
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenCart}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl bg-primary-900 hover:bg-primary-950 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary-900"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>{t('cartLabel')}</span>
              <span className="font-mono text-xs tabular-nums bg-[#157A42] px-1.5 py-0.5 rounded font-bold">
                {cartCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Compact Sticky Top App Bar (52px) */}
      <header className="lg:hidden sticky top-0 z-40 h-[52px] bg-white/95 backdrop-blur-md border-b border-line px-3 flex items-center justify-between gap-2">
        {detailTitle && onBackFromDetail ? (
          <button
            type="button"
            onClick={onBackFromDetail}
            aria-label="Go back"
            className="min-w-[44px] min-h-[44px] -ml-1 flex items-center justify-center rounded-xl text-[#0F172A] hover:bg-surface shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="flex items-center gap-2 min-h-[44px] shrink-0"
          >
            <img
              src={BRAND_LOGO_PATH}
              alt="New Barakkath Medicals"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover border border-line"
            />
          </button>
        )}

        <div className="min-w-0 flex-1 text-center">
          <span className="font-display text-[15px] font-bold text-primary-900 truncate block">
            {detailTitle || 'New Barakkath Medicals'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={toggleLang}
            aria-label="Switch language"
            className="px-2 min-h-[34px] rounded-lg border border-line bg-surface text-[11px] font-bold text-primary-900 whitespace-nowrap"
          >
            {lang === 'en' ? 'தமிழ்' : 'EN'}
          </button>
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open cart with ${cartCount} items`}
            className="min-w-[44px] min-h-[44px] -mr-1 relative flex items-center justify-center rounded-xl text-primary-900 hover:bg-primary-50 shrink-0"
          >
            <ShoppingBag className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#157A42] text-white font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-24 lg:pb-14">{children}</main>

      {/* Desktop Quiet Footer */}
      <footer className="hidden lg:block border-t border-line bg-surface">
        <div className="max-w-7xl mx-auto px-6 py-5 flex items-center justify-between gap-6 text-xs text-[#334155]">
          <div className="flex items-center gap-3">
            <img
              src={BRAND_LOGO_PATH}
              alt="New Barakkath Medicals"
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-full object-cover border border-line"
            />
            <span>
              <strong className="font-bold text-[#0F172A]">New Barakkath Medicals</strong> · India Patient Pharmacy Prototype
            </span>
          </div>
          <p className="text-right text-[#526174]">
            All prescription medicines are verified by licensed pharmacists before dispensing. Demo payments only.
          </p>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Tab Bar (64px) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-line pb-safe"
      >
        <div className="grid grid-cols-5 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              !detailTitle &&
              (activeTab === item.id || (item.id === 'account' && activeTab === 'inventory'));
            const badgeCount =
              item.id === 'orders'
                ? pendingOrdersCount
                : item.id === 'refills'
                  ? dueRefillsCount
                  : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (onBackFromDetail) onBackFromDetail();
                  onSelectTab(item.id);
                }}
                className={`relative flex flex-col items-center justify-center min-h-[44px] transition-colors ${
                  isActive ? 'text-primary-900' : 'text-[#526174] hover:text-[#0F172A]'
                }`}
              >
                <div className="relative">
                  <Icon className="w-[21px] h-[21px]" strokeWidth={isActive ? 2.4 : 1.8} />
                  {badgeCount > 0 && (
                    <span className="absolute -top-1 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-amber-600 text-white font-mono text-[9px] font-bold flex items-center justify-center tabular-nums">
                      {badgeCount}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[10px] tracking-tight mt-1 whitespace-nowrap ${
                    isActive ? 'font-bold' : 'font-medium'
                  }`}
                >
                  {t(item.labelKey)}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
