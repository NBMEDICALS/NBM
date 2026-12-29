import React, { createContext, useContext, useMemo, useState } from 'react';

export type AppLanguage = 'en' | 'ta';

const LANG_STORAGE_KEY = 'nbm_lang_v1';

const TRANSLATIONS = {
  // Navigation
  navHome: { en: 'Home', ta: 'முகப்பு' },
  navCatalog: { en: 'Catalog', ta: 'மருந்துகள்' },
  navRefills: { en: 'Refills', ta: 'மீண்டும் மருந்து' },
  navOrders: { en: 'Orders', ta: 'ஆர்டர்கள்' },
  navAccount: { en: 'Account', ta: 'கணக்கு' },
  navStaff: { en: 'Staff', ta: 'பணியாளர்' },
  headerTagline: { en: 'Licensed Online Pharmacy', ta: 'உரிமம் பெற்ற மருந்தகம்' },
  searchLabel: { en: 'Search', ta: 'தேடுக' },
  cartLabel: { en: 'Cart', ta: 'கூடை' },
  uploadRx: { en: 'Upload Rx', ta: 'மருந்துச்சீட்டு' },
  // Home
  homeOpenStatus: { en: 'Open today · 8:00 AM – 10:30 PM', ta: 'இன்று திறப்பு · காலை 8:00 – இரவு 10:30' },
  homeHeroTitle: {
    en: 'Trusted medicines, verified by licensed pharmacists.',
    ta: 'நம்பகமான மருந்துகள், மருந்தாளுநர் சரிபார்ப்புடன்.',
  },
  homeHeroSubtitle: {
    en: 'Order prescription refills, check stock before pickup, and get clear dosage guidance from New Barakkath Medicals.',
    ta: 'மருந்துச்சீட்டுகளைப் பதிவேற்றுங்கள், இருப்பைச் சரிபாருங்கள், தெளிவான அளவு வழிகாட்டலைப் பெறுங்கள்.',
  },
  homeSearchPlaceholder: {
    en: 'Search medicines, symptoms, or generics…',
    ta: 'மருந்து, அறிகுறி அல்லது பெயரைத் தேடுக…',
  },
  homeQuickUploadRx: { en: 'Upload Prescription', ta: 'மருந்துச்சீட்டைப் பதிவேற்றுக' },
  homeQuickUploadSub: { en: 'Photo or PDF · Verified fast', ta: 'புகைப்படம் அல்லது PDF' },
  homeQuickRefills: { en: 'Manage Refills', ta: 'மருந்து நினைவூட்டல்' },
  homeQuickRefillsSub: { en: 'Daily reminders & reorder', ta: 'தினசரி நினைவூட்டல்' },
  homeQuickOrders: { en: 'Track Orders', ta: 'ஆர்டரைக் கண்காணி' },
  homeQuickOrdersSub: { en: 'Live status & GST bill', ta: 'நேரடி நிலை & GST பில்' },
  homeCategoriesHeading: { en: 'Shop by health need', ta: 'உடல்நலப் பிரிவுகள்' },
  homeFeaturedHeading: { en: 'Commonly stocked medicines', ta: 'அடிக்கடி தேவைப்படும் மருந்துகள்' },
  homeViewAll: { en: 'View all', ta: 'அனைத்தையும் காட்டு' },
  // Catalog
  catalogTitle: { en: 'Medicine Catalog', ta: 'மருந்துப் பட்டியல்' },
  catalogSubtitle: {
    en: 'Browse verified medicines with live pack details and pharmacist guidance.',
    ta: 'விலை, இருப்பு மற்றும் பயன்பாட்டுத் தகவல்களுடன் மருந்துகளைப் பாருங்கள்.',
  },
  catalogSearchPlaceholder: {
    en: 'Search by medicine name, salt, or use…',
    ta: 'மருந்துப் பெயர் அல்லது பயன்பாட்டால் தேடுக…',
  },
  catalogAllCategories: { en: 'All', ta: 'அனைத்தும்' },
  catalogRxOnly: { en: 'Rx Only', ta: 'மருந்துச்சீட்டு' },
  catalogOtc: { en: 'OTC / General', ta: 'சாதாரண மருந்து' },
  catalogAddToCart: { en: 'Add', ta: 'சேர்' },
  // Orders
  ordersTitle: { en: 'Orders & Prescriptions', ta: 'ஆர்டர்கள் & மருந்துச்சீட்டுகள்' },
  ordersSubtitle: {
    en: 'Track live store fulfilment, download GST bills, and review pharmacist updates.',
    ta: 'ஆர்டர் நிலை, GST பில் பதிவிறக்கம் மற்றும் மருந்தாளுநர் குறிப்புகளைப் பாருங்கள்.',
  },
  ordersTabOrders: { en: 'Orders', ta: 'ஆர்டர்கள்' },
  ordersTabRx: { en: 'Prescriptions', ta: 'மருந்துச்சீட்டுகள்' },
  ordersDownloadBill: { en: 'GST Bill PDF', ta: 'GST பில் PDF' },
  ordersWhatsAppStore: { en: 'WhatsApp Store', ta: 'வாட்ஸ்அப்' },
  ordersCancel: { en: 'Cancel Order', ta: 'ஆர்டரை ரத்து செய்' },
  ordersReorder: { en: 'Reorder items', ta: 'மீண்டும் ஆர்டர்' },
  ordersSignInHint: {
    en: 'Sign in with Google to track live orders placed from this store.',
    ta: 'உங்கள் நேரடி ஆர்டர்களைக் காண Google கணக்கில் உள்நுழையவும்.',
  },
  // Account
  accountTitle: { en: 'Account & Settings', ta: 'கணக்கு & அமைப்புகள்' },
  accountSubtitle: {
    en: 'Manage language, theme, text size, addresses, and privacy controls.',
    ta: 'மொழி, நிறம், எழுத்து அளவு, முகவரிகள் மற்றும் தனியுரிமையை நிர்வகிக்கவும்.',
  },
  accountLanguageTitle: { en: 'Language / மொழி', ta: 'மொழி / Language' },
  accountLanguageDesc: {
    en: 'Switch patient screens between English and Tamil.',
    ta: 'பயனர் திரையை தமிழ் அல்லது ஆங்கிலத்தில் மாற்றவும்.',
  },
  accountThemeTitle: { en: 'App Color Theme', ta: 'ஆப் நிற தீம்' },
  accountFontTitle: { en: 'Readable Text Size', ta: 'எழுத்து அளவு' },
  // Generic
  closeLabel: { en: 'Close', ta: 'மூடு' },
  upiPayHeading: { en: 'Pay via UPI', ta: 'UPI மூலம் செலுத்தவும்' },
  copyUpi: { en: 'Copy UPI ID', ta: 'UPI நகலெடு' },
  copiedLabel: { en: 'Copied', ta: 'நகலெடுக்கப்பட்டது' },
  openUpiApp: { en: 'Open UPI App', ta: 'UPI ஆப் திற' },
  sendOrderWhatsApp: { en: 'Send order slip on WhatsApp', ta: 'வாட்ஸ்அப்பில் ஆர்டர் அனுப்பு' },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS;

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  toggleLang: () => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readInitialLang(): AppLanguage {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'ta' || saved === 'en') return saved;
  } catch {
    // Ignore storage issues
  }
  return 'en';
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(readInitialLang);

  const value = useMemo<LanguageContextValue>(() => {
    const setLang = (next: AppLanguage) => {
      setLangState(next);
      try {
        window.localStorage.setItem(LANG_STORAGE_KEY, next);
      } catch {
        // Ignore storage issues
      }
      document.documentElement.lang = next === 'ta' ? 'ta' : 'en';
    };

    const toggleLang = () => setLang(lang === 'en' ? 'ta' : 'en');
    const t = (key: TranslationKey) => TRANSLATIONS[key][lang];
    return { lang, setLang, toggleLang, t };
  }, [lang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      lang: 'en',
      setLang: () => {},
      toggleLang: () => {},
      t: (key: TranslationKey) => TRANSLATIONS[key].en,
    };
  }
  return ctx;
}
