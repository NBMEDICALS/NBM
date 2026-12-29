import { onAuthStateChanged, signInWithPopup, type User } from 'firebase/auth';
import { CheckCircle2, Info, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AccountView } from './components/AccountView';
import { AppShell } from './components/AppShell';
import { CartDrawer } from './components/CartDrawer';
import { CatalogView } from './components/CatalogView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeView } from './components/HomeView';
import { InventoryView } from './components/InventoryView';
import { MedicineDetailView } from './components/MedicineDetailView';
import { OrdersView } from './components/OrdersView';
import { PharmacistView } from './components/PharmacistView';
import { PrescriptionUploadModal } from './components/PrescriptionUploadModal';
import { RefillsView } from './components/RefillsView';
import {
  INITIAL_ADDRESSES,
  INITIAL_CALLBACKS,
  INITIAL_CHAT_MESSAGES,
  INITIAL_CONSENT,
  INITIAL_HEALTH_LOGS,
  INITIAL_ORDERS,
  INITIAL_PRESCRIPTIONS,
  INITIAL_REFILLS,
  MEDICINES,
} from './data/pharmacyData';
import type {
  AppTab,
  CallbackRequest,
  CartItem,
  ChatMessage,
  ConsentSettings,
  FontScale,
  HealthLogEntry,
  Medicine,
  OrderRecord,
  OrderStage,
  PaymentMethod,
  PrescriptionRecord,
  RefillReminder,
  SavedAddress,
} from './types/pharmacy';
import { auth, googleProvider } from './firebase';
import {
  cancelCustomerOrder,
  DEFAULT_STORE_SETTINGS,
  fetchStoreSettings,
  mapLiveOrderToRecord,
  saveOrderRxAttachment,
  saveStoreSettings,
  submitCustomerOrder,
  subscribeMyOrders,
  type LiveCustomerOrder,
  type StoreSettings,
} from './services/orderService';
import { LanguageProvider } from './utils/i18n';
import type { CompressedRxImage } from './utils/imageCompress';
import { applyTheme, loadStoredTheme, type AppThemeId } from './utils/themeManager';

interface ToastState {
  message: string;
  tone: 'success' | 'info';
}

const FONT_SCALE_PX: Record<FontScale, string> = {
  standard: '16px',
  large: '18.4px',
  xlarge: '20.8px',
};

const STAGE_SEQUENCE: OrderStage[] = [
  'placed',
  'pharmacist_review',
  'packed',
  'out_for_delivery',
  'delivered',
];

function loadState<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveState(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota or privacy mode errors
  }
}

function currentTimeLabel(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [refillsMode, setRefillsMode] = useState<'combined' | 'medications' | 'vitals'>('combined');
  const [selectedMedicineId, setSelectedMedicineId] = useState<string | null>(null);
  const [catalogCategoryId, setCatalogCategoryId] = useState<string>('all');
  const [catalogSearch, setCatalogSearch] = useState<string>('');
  const [cartOpen, setCartOpen] = useState(false);
  const [uploadRxOpen, setUploadRxOpen] = useState(false);
  const [uploadRxNote, setUploadRxNote] = useState('');
  const [uploadRxSource, setUploadRxSource] = useState<'camera' | 'gallery' | null>(null);
  const [uploadRxShowGuide, setUploadRxShowGuide] = useState(false);
  const [pharmacistOpen, setPharmacistOpen] = useState(false);
  const [contextMedicineName, setContextMedicineName] = useState<string | undefined>(undefined);
  const [contextOrderId, setContextOrderId] = useState<string | undefined>(undefined);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [fontScale, setFontScale] = useState<FontScale>(() =>
    loadState<FontScale>('nbm_font_scale_v1', 'standard')
  );
  const [appTheme, setAppTheme] = useState<AppThemeId>(() => loadStoredTheme());
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [liveOrders, setLiveOrders] = useState<LiveCustomerOrder[]>([]);
  const [cart, setCart] = useState<CartItem[]>(() => loadState('nbm_cart_v1', []));
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>(() =>
    loadState('nbm_prescriptions_v1', INITIAL_PRESCRIPTIONS)
  );
  const [orders, setOrders] = useState<OrderRecord[]>(() =>
    loadState('nbm_orders_v1', INITIAL_ORDERS)
  );
  const [refills, setRefills] = useState<RefillReminder[]>(() =>
    loadState('nbm_refills_v1', INITIAL_REFILLS)
  );
  const [healthLogs, setHealthLogs] = useState<HealthLogEntry[]>(() =>
    loadState('nbm_health_logs_v1', INITIAL_HEALTH_LOGS)
  );
  const [addresses, setAddresses] = useState<SavedAddress[]>(() =>
    loadState('nbm_addresses_v1', INITIAL_ADDRESSES)
  );
  const [consent, setConsent] = useState<ConsentSettings>(() =>
    loadState('nbm_consent_v1', INITIAL_CONSENT)
  );
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    loadState('nbm_chat_v1', INITIAL_CHAT_MESSAGES)
  );
  const [callbacks, setCallbacks] = useState<CallbackRequest[]>(() =>
    loadState('nbm_callbacks_v1', INITIAL_CALLBACKS)
  );

  // Accessible root font scaling across iOS/Android/desktop rem typography
  useEffect(() => {
    document.documentElement.style.fontSize = FONT_SCALE_PX[fontScale] || '16px';
    saveState('nbm_font_scale_v1', fontScale);
  }, [fontScale]);

  useEffect(() => {
    applyTheme(appTheme);
  }, [appTheme]);

  useEffect(() => {
    void fetchStoreSettings().then((s) => setStoreSettings(s));
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setAuthUser(u);
      if (!u) setLiveOrders([]);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authUser || !authUser.emailVerified) return;
    const unsub = subscribeMyOrders(
      authUser.uid,
      (list) => setLiveOrders(list),
      () => {
        // Non-blocking fallback to local orders if offline
      }
    );
    return unsub;
  }, [authUser]);

  const handleCustomerSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in! Your orders now sync live with New Barakkath Medicals.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Google sign-in was cancelled.',
        'info'
      );
    }
  };

  useEffect(() => {
    saveState('nbm_cart_v1', cart);
  }, [cart]);

  useEffect(() => {
    saveState('nbm_prescriptions_v1', prescriptions);
  }, [prescriptions]);

  useEffect(() => {
    saveState('nbm_orders_v1', orders);
  }, [orders]);

  useEffect(() => {
    saveState('nbm_refills_v1', refills);
  }, [refills]);

  useEffect(() => {
    saveState('nbm_health_logs_v1', healthLogs);
  }, [healthLogs]);

  useEffect(() => {
    saveState('nbm_addresses_v1', addresses);
  }, [addresses]);

  useEffect(() => {
    saveState('nbm_consent_v1', consent);
  }, [consent]);

  useEffect(() => {
    saveState('nbm_chat_v1', messages);
  }, [messages]);

  useEffect(() => {
    saveState('nbm_callbacks_v1', callbacks);
  }, [callbacks]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Escape closes pharmacist modal
  useEffect(() => {
    if (!pharmacistOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPharmacistOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pharmacistOpen]);

  const showToast = (message: string, tone: 'success' | 'info' = 'success') => {
    setToast({ message, tone });
  };

  const selectedMedicine = useMemo(
    () => (selectedMedicineId ? MEDICINES.find((m) => m.id === selectedMedicineId) || null : null),
    [selectedMedicineId]
  );

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const mergedOrders = useMemo(
    () => [...liveOrders.map(mapLiveOrderToRecord), ...orders],
    [liveOrders, orders]
  );

  const activeOrdersCount = useMemo(
    () => mergedOrders.filter((o) => o.stage !== 'delivered' && o.liveStage !== 'cancelled').length,
    [mergedOrders]
  );

  const dueRefillsCount = useMemo(
    () =>
      refills.filter((r) => r.unitsRemaining <= Math.max(3, Math.round(r.totalUnits * 0.25)))
        .length,
    [refills]
  );

  const scrollTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openUploadRx = (
    source: 'camera' | 'gallery' | null = null,
    note = '',
    showGuide = false
  ) => {
    setUploadRxNote(note);
    setUploadRxSource(source);
    setUploadRxShowGuide(showGuide);
    setUploadRxOpen(true);
  };

  const openPharmacist = (opts?: { medicineName?: string; orderId?: string }) => {
    if (opts?.medicineName) setContextMedicineName(opts.medicineName);
    if (opts?.orderId) setContextOrderId(opts.orderId);
    setPharmacistOpen(true);
  };

  const handleAddToCart = (medicine: Medicine, qty = 1) => {
    if (medicine.stockStatus === 'out_of_stock') {
      showToast(`${medicine.name} is currently out of stock.`, 'info');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.medicineId === medicine.id);
      if (existing) {
        return prev.map((i) =>
          i.medicineId === medicine.id
            ? { ...i, quantity: Math.min(medicine.stockCount, i.quantity + qty) }
            : i
        );
      }
      return [...prev, { medicineId: medicine.id, quantity: Math.min(medicine.stockCount, qty) }];
    });
    showToast(`Added ${qty} × ${medicine.name} to cart.`);
  };

  const handleUpdateCartQty = (medicineId: string, delta: number) => {
    const med = MEDICINES.find((m) => m.id === medicineId);
    const max = med?.stockCount || 10;
    setCart((prev) =>
      prev
        .map((i) =>
          i.medicineId === medicineId ? { ...i, quantity: Math.min(max, i.quantity + delta) } : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const handleRemoveCartItem = (medicineId: string) => {
    setCart((prev) => prev.filter((i) => i.medicineId !== medicineId));
  };

  const handleAddAddress = (addr: Omit<SavedAddress, 'id'>): SavedAddress => {
    const created: SavedAddress = {
      ...addr,
      id: `addr-${Date.now()}`,
    };
    setAddresses((prev) => [created, ...prev]);
    showToast(`Saved delivery address "${created.label}".`);
    return created;
  };

  const handleDeleteAddress = (id: string) => {
    setAddresses((prev) => prev.filter((a) => a.id !== id));
    showToast('Address removed.', 'info');
  };

  const handleDeletePrescription = (id: string) => {
    setPrescriptions((prev) => prev.filter((rx) => rx.id !== id));
    showToast(`Prescription ${id} removed from this device.`, 'info');
  };

  const handleSubmitPrescription = (
    payload: Omit<PrescriptionRecord, 'id' | 'status' | 'submittedAt' | 'pharmacistNote'>,
    compressedAttachment?: CompressedRxImage | null
  ) => {
    const rxId = `RX-${2050 + prescriptions.length}`;
    const newRx: PrescriptionRecord = {
      ...payload,
      id: rxId,
      status: 'under_review',
      submittedAt: `Today · ${currentTimeLabel()}`,
      pharmacistNote: 'Queued for licensed pharmacist verification (est. 15–20 minutes).',
    };
    setPrescriptions((prev) => [newRx, ...prev]);

    const addressText =
      payload.deliveryMode === 'pickup'
        ? 'New Barakkath Medicals · Main Counter Pickup'
        : addresses[0]
          ? `${addresses[0].label} · ${addresses[0].line1}, ${addresses[0].city}`
          : 'Address confirmed after verification';

    if (authUser && authUser.emailVerified) {
      void (async () => {
        try {
          const result = await submitCustomerOrder({
            customerName: payload.patientName || authUser.displayName || 'Customer',
            customerPhone: addresses[0]?.phone || '',
            deliveryMode: payload.deliveryMode,
            addressOrStore: addressText,
            paymentMethod: 'cod',
            hasRxItem: true,
            prescriptionFileName: payload.fileName,
            note: payload.notes || 'Uploaded prescription awaiting pharmacist verification.',
            subtotal: 0,
            deliveryFee: 0,
            total: 0,
            items: [
              {
                name: `Prescription Order (${payload.fileName})`,
                packSize: 'Items & bill confirmed by pharmacist',
                quantity: 1,
                price: 0,
                prescriptionRequired: true,
              },
            ],
          });

          if (compressedAttachment?.dataUrl) {
            try {
              await saveOrderRxAttachment(
                result.id,
                payload.fileName,
                compressedAttachment.dataUrl,
                compressedAttachment.mimeType
              );
            } catch {
              // Non-blocking: order itself succeeded even if preview upload skipped
            }
          }

          showToast(
            compressedAttachment
              ? `Live Rx order #${result.orderNumber} & photo preview sent to store!`
              : `Live Rx order #${result.orderNumber} sent to New Barakkath Medicals!`
          );
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : 'Saved locally; could not sync to store.',
            'info'
          );
        }
      })();
    } else {
      const orderId = `NBM-${8500 + orders.length}`;
      const newOrder: OrderRecord = {
        id: orderId,
        date: `Today · ${currentTimeLabel()}`,
        eta: 'Pending pharmacist verification',
        deliveryMode: payload.deliveryMode,
        addressOrStore: addressText,
        paymentMethod: 'cod',
        stage: 'pharmacist_review',
        hasRxItem: true,
        prescriptionId: rxId,
        total: 0,
        deliveryFee: 0,
        items: [
          {
            name: `Prescription Order (${payload.fileName})`,
            packSize: 'Items confirmed by pharmacist',
            quantity: 1,
            price: 0,
            prescriptionRequired: true,
          },
        ],
        pharmacistNote:
          'Local demo Rx order. Sign in with Google to send live orders directly to the store.',
      };
      setOrders((prev) => [newOrder, ...prev]);
      showToast(`Prescription ${rxId} saved locally.`);
    }

    setSelectedMedicineId(null);
    setActiveTab('orders');
    setUploadRxNote('');
    setUploadRxSource(null);
    scrollTop();
  };

  const handlePlaceOrder = (payload: {
    deliveryMode: 'delivery' | 'pickup';
    addressOrStore: string;
    prescriptionId?: string;
    paymentMethod: PaymentMethod;
    customerName?: string;
    customerPhone?: string;
  }) => {
    const detailed = cart
      .map((ci) => {
        const med = MEDICINES.find((m) => m.id === ci.medicineId);
        return med ? { med, qty: ci.quantity } : null;
      })
      .filter((x): x is { med: Medicine; qty: number } => Boolean(x));

    if (detailed.length === 0) return;
    const subtotal = detailed.reduce((sum, i) => sum + i.med.price * i.qty, 0);
    const hasRxItem = detailed.some((i) => i.med.prescriptionRequired);
    const deliveryFee = payload.deliveryMode === 'pickup' || subtotal >= 200 ? 0 : 25;
    const orderItems = detailed.map((d) => ({
      medicineId: d.med.id,
      name: d.med.name,
      packSize: d.med.packSize,
      quantity: d.qty,
      price: d.med.price,
      prescriptionRequired: d.med.prescriptionRequired,
    }));

    if (authUser && authUser.emailVerified) {
      void (async () => {
        try {
          const result = await submitCustomerOrder({
            customerName: payload.customerName || authUser.displayName || 'Customer',
            customerPhone: payload.customerPhone || addresses[0]?.phone || '',
            deliveryMode: payload.deliveryMode,
            addressOrStore: payload.addressOrStore,
            paymentMethod: payload.paymentMethod,
            hasRxItem,
            prescriptionFileName: payload.prescriptionId || '',
            note: hasRxItem
              ? `Linked prescription ${payload.prescriptionId || 'attached'}. On hold until verified.`
              : '',
            subtotal,
            deliveryFee,
            total: subtotal + deliveryFee,
            items: orderItems,
          });
          showToast(`Live order #${result.orderNumber} sent to New Barakkath Medicals!`);
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : 'Unable to send live order.',
            'info'
          );
        }
      })();
    } else {
      const orderId = `NBM-${8500 + orders.length}`;
      const newOrder: OrderRecord = {
        id: orderId,
        date: `Today · ${currentTimeLabel()}`,
        eta: hasRxItem
          ? 'Pending pharmacist verification'
          : payload.deliveryMode === 'pickup'
            ? 'Ready in ~30 mins'
            : 'Today, within 90 mins',
        deliveryMode: payload.deliveryMode,
        addressOrStore: payload.addressOrStore,
        paymentMethod: payload.paymentMethod,
        stage: hasRxItem ? 'pharmacist_review' : 'placed',
        hasRxItem,
        prescriptionId: payload.prescriptionId,
        total: subtotal + deliveryFee,
        deliveryFee,
        items: orderItems,
        pharmacistNote: hasRxItem
          ? `Linked prescription ${payload.prescriptionId}. On hold until verified by a licensed pharmacist.`
          : undefined,
      };
      setOrders((prev) => [newOrder, ...prev]);
      showToast(`Order #${orderId} saved as local demo.`);
    }

    setCart([]);
    setSelectedMedicineId(null);
    setActiveTab('orders');
    scrollTop();
  };

  const handleCancelLiveOrder = (firestoreOrderId: string, orderNumber: string) => {
    void (async () => {
      try {
        await cancelCustomerOrder(firestoreOrderId);
        showToast(`Order #${orderNumber} cancelled.`, 'info');
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Could not cancel order.',
          'info'
        );
      }
    })();
  };

  const handleAdvanceOrderStage = (orderId: string) => {
    setOrders((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;
        const idx = STAGE_SEQUENCE.indexOf(order.stage);
        if (idx < 0 || idx >= STAGE_SEQUENCE.length - 1) return order;
        const nextStage = STAGE_SEQUENCE[idx + 1];
        const nextEta =
          nextStage === 'delivered'
            ? order.deliveryMode === 'pickup'
              ? 'Picked up'
              : 'Delivered today'
            : nextStage === 'out_for_delivery'
              ? order.deliveryMode === 'pickup'
                ? 'Ready at counter now'
                : 'Arriving in ~20 mins'
              : nextStage === 'packed'
                ? 'Packed & quality checked'
                : order.eta;
        return {
          ...order,
          stage: nextStage,
          eta: nextEta,
          riderName:
            nextStage === 'out_for_delivery' && order.deliveryMode === 'delivery'
              ? order.riderName || 'Karthik S. (Pharmacy Rider)'
              : order.riderName,
        };
      })
    );
    showToast(`Order #${orderId} status updated.`);
  };

  const handleReorder = (order: OrderRecord) => {
    let added = 0;
    setCart((prev) => {
      const next = [...prev];
      order.items.forEach((item) => {
        if (!item.medicineId) return;
        const med = MEDICINES.find((m) => m.id === item.medicineId);
        if (!med || med.stockStatus === 'out_of_stock') return;
        const idx = next.findIndex((c) => c.medicineId === med.id);
        if (idx >= 0) {
          next[idx] = {
            ...next[idx],
            quantity: Math.min(med.stockCount, next[idx].quantity + item.quantity),
          };
        } else {
          next.push({ medicineId: med.id, quantity: Math.min(med.stockCount, item.quantity) });
        }
        added += 1;
      });
      return next;
    });
    if (added > 0) {
      setCartOpen(true);
      showToast(`Added ${added} item${added > 1 ? 's' : ''} back to your cart.`);
    } else {
      showToast('No in-stock catalog items available to reorder.', 'info');
    }
  };

  const handleAddRefillFromMedicine = (med: Medicine) => {
    const existing = refills.find((r) => r.medicineId === med.id);
    if (existing) {
      setSelectedMedicineId(null);
      setActiveTab('refills');
      showToast(`${med.name} is already in your refill reminders.`, 'info');
      return;
    }
    const newRefill: RefillReminder = {
      id: `ref-${Date.now()}`,
      medicineId: med.id,
      medicineName: med.name,
      dosage: med.dosageForm === 'Syrup' ? '10 ml dose' : '1 dose as directed',
      frequency: 'Once daily',
      unitsRemaining: med.unitsPerPack,
      totalUnits: med.unitsPerPack,
      unitsPerDose: 1,
      reminderTime: '09:00',
      enabled: true,
      lastTakenLabel: 'Not logged yet',
      prescriptionRequired: med.prescriptionRequired,
    };
    setRefills((prev) => [newRefill, ...prev]);
    showToast(`Refill reminder added for ${med.name}.`);
  };

  const handleRequestRefill = (refill: RefillReminder) => {
    if (refill.medicineId) {
      const med = MEDICINES.find((m) => m.id === refill.medicineId);
      if (med && med.stockStatus !== 'out_of_stock') {
        handleAddToCart(med, 1);
        setCartOpen(true);
        return;
      }
    }
    openUploadRx(null, `Refill request for ${refill.medicineName} (${refill.dosage})`);
  };

  const handleUndoDose = (id: string) => {
    setRefills((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              unitsRemaining: Math.min(r.totalUnits, r.unitsRemaining + r.unitsPerDose),
              lastTakenLabel: 'Last dose undone',
            }
          : r
      )
    );
    showToast('Dose undone and pill count restored.', 'info');
  };

  const handleSendMessage = (text: string, attachedMedicineName?: string) => {
    const ts = currentTimeLabel();
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      sender: 'user',
      authorName: 'You',
      text,
      timestamp: ts,
      attachedMedicineName,
    };
    const receiptMsg: ChatMessage = {
      id: `msg-${Date.now() + 1}-s`,
      sender: 'pharmacist',
      authorName: 'Pharmacist Desk · Auto-Receipt',
      text: 'Thank you — your message has been queued for our licensed pharmacist team. A pharmacist will review and reply during store hours (8:00 AM – 10:00 PM).',
      timestamp: ts,
    };
    setMessages((prev) => [...prev, userMsg, receiptMsg]);
    setContextMedicineName(undefined);
    showToast('Message sent to Pharmacist Desk.');
  };

  const handleSubmitCallback = (cb: Omit<CallbackRequest, 'id' | 'status' | 'createdAt'>) => {
    const id = `CB-${311 + callbacks.length}`;
    const newCb: CallbackRequest = {
      ...cb,
      id,
      status: 'scheduled',
      createdAt: `Today · ${currentTimeLabel()}`,
    };
    setCallbacks((prev) => [newCb, ...prev]);
    setContextOrderId(undefined);
    showToast(`Callback ${id} scheduled for ${cb.timeWindow}.`);
  };

  const handleResetDemoData = () => {
    setCart([]);
    setPrescriptions(INITIAL_PRESCRIPTIONS);
    setOrders(INITIAL_ORDERS);
    setRefills(INITIAL_REFILLS);
    setHealthLogs(INITIAL_HEALTH_LOGS);
    setAddresses(INITIAL_ADDRESSES);
    setConsent(INITIAL_CONSENT);
    setMessages(INITIAL_CHAT_MESSAGES);
    setCallbacks(INITIAL_CALLBACKS);
    setFontScale('standard');
    showToast('Local demo data restored to defaults.');
  };

  const handleSaveStoreSettings = async (next: StoreSettings, actorUid: string) => {
    const saved = await saveStoreSettings(next, actorUid);
    setStoreSettings(saved);
    showToast('Saved store billing, GST & UPI settings.');
  };

  return (
    <LanguageProvider>
      <ErrorBoundary>
        <AppShell
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setSelectedMedicineId(null);
          if (tab === 'refills') setRefillsMode('combined');
          setActiveTab(tab);
          scrollTop();
        }}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        detailTitle={selectedMedicine?.name}
        onBackFromDetail={() => setSelectedMedicineId(null)}
        pendingOrdersCount={activeOrdersCount}
        dueRefillsCount={dueRefillsCount}
      >
        {selectedMedicine ? (
          <MedicineDetailView
            medicine={selectedMedicine}
            onBack={() => setSelectedMedicineId(null)}
            onAddToCart={handleAddToCart}
            onAskPharmacist={(med) => openPharmacist({ medicineName: med.name })}
            onUploadRx={(med) =>
              openUploadRx(null, `Prescription for ${med.name} (${med.packSize})`)
            }
            onAddRefillReminder={handleAddRefillFromMedicine}
          />
        ) : activeTab === 'home' ? (
          <HomeView
            medicines={MEDICINES}
            orders={orders}
            refills={refills}
            healthLogs={healthLogs}
            onSelectMedicine={(med) => {
              setSelectedMedicineId(med.id);
              scrollTop();
            }}
            onAddToCart={(med) => handleAddToCart(med, 1)}
            onOneTapRefill={handleRequestRefill}
            onOpenCategory={(categoryId) => {
              setCatalogCategoryId(categoryId);
              setCatalogSearch('');
              setActiveTab('catalog');
              scrollTop();
            }}
            onOpenUploadRx={(source) => openUploadRx(source || null)}
            onOpenCaptureGuide={() => openUploadRx(null, '', true)}
            onGoToRefills={() => {
              setRefillsMode('combined');
              setActiveTab('refills');
              scrollTop();
            }}
            onGoToHealthLog={() => {
              setRefillsMode('vitals');
              setActiveTab('refills');
              scrollTop();
            }}
            onGoToOrders={() => {
              setActiveTab('orders');
              scrollTop();
            }}
            onGoToCatalog={(q = '') => {
              setCatalogCategoryId('all');
              setCatalogSearch(q);
              setActiveTab('catalog');
              scrollTop();
            }}
            onOpenPharmacistChat={() => openPharmacist()}
          />
        ) : activeTab === 'catalog' ? (
          <CatalogView
            key={`${catalogCategoryId}-${catalogSearch}`}
            medicines={MEDICINES}
            initialCategoryId={catalogCategoryId}
            initialSearch={catalogSearch}
            onChangeCategory={(id) => setCatalogCategoryId(id)}
            onSelectMedicine={(med) => {
              setSelectedMedicineId(med.id);
              scrollTop();
            }}
            onAddToCart={(med) => handleAddToCart(med, 1)}
            onAskPharmacist={() => openPharmacist()}
          />
        ) : activeTab === 'refills' ? (
          <RefillsView
            key={refillsMode}
            refills={refills}
            healthLogs={healthLogs}
            initialMode={refillsMode}
            onToggleRefill={(id) =>
              setRefills((prev) =>
                prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
              )
            }
            onMarkDoseTaken={(id) => {
              setRefills((prev) =>
                prev.map((r) =>
                  r.id === id
                    ? {
                        ...r,
                        unitsRemaining: Math.max(0, r.unitsRemaining - r.unitsPerDose),
                        lastTakenLabel: `Today · ${currentTimeLabel()}`,
                      }
                    : r
                )
              );
              showToast('Dose logged and remaining pill count updated.');
            }}
            onUndoDose={handleUndoDose}
            onRequestRefill={handleRequestRefill}
            onDeleteRefill={(id) => {
              setRefills((prev) => prev.filter((r) => r.id !== id));
              showToast('Refill reminder removed.', 'info');
            }}
            onAddRefill={(data) => {
              setRefills((prev) => [
                {
                  ...data,
                  id: `ref-${Date.now()}`,
                  enabled: true,
                  lastTakenLabel: 'Not logged yet',
                },
                ...prev,
              ]);
              showToast(`Refill reminder saved for ${data.medicineName}.`);
            }}
            onAddHealthLog={(entry) => {
              setHealthLogs((prev) => [
                {
                  ...entry,
                  id: `hl-${Date.now()}`,
                },
                ...prev,
              ]);
              showToast('Health reading saved to your daily log.');
            }}
            onDeleteHealthLog={(id) => {
              setHealthLogs((prev) => prev.filter((h) => h.id !== id));
              showToast('Health reading removed.', 'info');
            }}
            onAskPharmacist={(note) => openPharmacist({ medicineName: note })}
          />
        ) : activeTab === 'orders' ? (
          <OrdersView
            orders={mergedOrders}
            storeSettings={storeSettings}
            cartCount={cartCount}
            onOpenCart={() => setCartOpen(true)}
            onAdvanceOrderStage={handleAdvanceOrderStage}
            onReorder={handleReorder}
            onOpenPharmacistChat={(orderId) => openPharmacist({ orderId })}
            onGoToCatalog={() => {
              setCatalogCategoryId('all');
              setCatalogSearch('');
              setActiveTab('catalog');
              scrollTop();
            }}
            currentUserEmail={authUser?.email || null}
            onSignInGoogle={() => void handleCustomerSignIn()}
            onCancelLiveOrder={handleCancelLiveOrder}
          />
        ) : activeTab === 'inventory' ? (
          <ErrorBoundary>
            <InventoryView
              storeSettings={storeSettings}
              onSaveStoreSettings={handleSaveStoreSettings}
              onToast={showToast}
            />
          </ErrorBoundary>
        ) : (
          <AccountView
            fontScale={fontScale}
            onChangeFontScale={setFontScale}
            appTheme={appTheme}
            onChangeAppTheme={(next) => {
              setAppTheme(next);
              showToast('App color theme updated.');
            }}
            prescriptions={prescriptions}
            orders={orders}
            healthLogs={healthLogs}
            addresses={addresses}
            consent={consent}
            onToggleConsent={(key) => {
              setConsent((prev) => ({ ...prev, [key]: !prev[key] }));
              showToast('Privacy preference updated.');
            }}
            onDeletePrescription={handleDeletePrescription}
            onDeleteAddress={handleDeleteAddress}
            onOpenUploadRx={(source) => openUploadRx(source || null)}
            onReorder={handleReorder}
            onResetDemoData={handleResetDemoData}
            onOpenInventoryPortal={() => {
              setActiveTab('inventory');
              scrollTop();
            }}
            onOpenPharmacistChat={() => openPharmacist()}
            onExportPdfSuccess={(res) =>
              showToast(
                `Exported ${res.exportedCount} prescription${res.exportedCount === 1 ? '' : 's'} as PDF (${res.referenceId}).`
              )
            }
          />
        )}

        {/* Prescription Upload Modal */}
        <PrescriptionUploadModal
          key={`${uploadRxNote}-${uploadRxSource || 'default'}-${uploadRxShowGuide}-${uploadRxOpen}`}
          open={uploadRxOpen}
          onClose={() => {
            setUploadRxOpen(false);
            setUploadRxSource(null);
            setUploadRxShowGuide(false);
          }}
          medicines={MEDICINES}
          onSubmitPrescription={handleSubmitPrescription}
          onAddOcrItemsToCart={(entries) => {
            if (entries.length === 0) return;
            setCart((prev) => {
              const next = [...prev];
              entries.forEach(({ medicine, quantity }) => {
                const idx = next.findIndex((i) => i.medicineId === medicine.id);
                if (idx >= 0) {
                  next[idx] = {
                    ...next[idx],
                    quantity: Math.min(medicine.stockCount, next[idx].quantity + quantity),
                  };
                } else {
                  next.push({
                    medicineId: medicine.id,
                    quantity: Math.min(medicine.stockCount, quantity),
                  });
                }
              });
              return next;
            });
            setCartOpen(true);
            showToast(
              `Added ${entries.length} OCR-matched medicine${entries.length === 1 ? '' : 's'} to cart. Review before checkout.`
            );
          }}
          initialNote={uploadRxNote}
          initialSource={uploadRxSource}
          initialShowGuide={uploadRxShowGuide}
          currentUserEmail={authUser?.email || null}
          onSignInGoogle={() => void handleCustomerSignIn()}
        />

        {/* Cart & Checkout Drawer */}
        <CartDrawer
          open={cartOpen}
          onClose={() => setCartOpen(false)}
          cart={cart}
          medicines={MEDICINES}
          refills={refills}
          prescriptions={prescriptions}
          addresses={addresses}
          storeSettings={storeSettings}
          onAddAddress={handleAddAddress}
          onUpdateQty={handleUpdateCartQty}
          onRemoveItem={handleRemoveCartItem}
          onOpenUploadRx={() => openUploadRx(null)}
          onAskPharmacist={(note) => {
            setCartOpen(false);
            openPharmacist({ medicineName: note });
          }}
          currentUserEmail={authUser?.email || null}
          onSignInGoogle={() => void handleCustomerSignIn()}
          onPlaceOrder={handlePlaceOrder}
        />

        {/* Pharmacist Chat & Callback Modal */}
        {pharmacistOpen && (
          <div
            className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Pharmacist Chat and Callback"
            onClick={(e) => {
              if (e.target === e.currentTarget) setPharmacistOpen(false);
            }}
          >
            <div className="bg-white w-full sm:max-w-5xl max-h-[92dvh] rounded-t-3xl sm:rounded-2xl border border-line shadow-2xl flex flex-col overflow-hidden">
              <div className="px-5 py-4 border-b border-line bg-surface flex items-center justify-between gap-3 shrink-0">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#0F172A]">
                    Pharmacist Chat & Callback
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Licensed pharmacists verify prescriptions and answer dosage questions
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPharmacistOpen(false)}
                  aria-label="Close pharmacist care desk"
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-white border border-line hover:bg-[#F8FAFC] flex items-center justify-center text-[#475569]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 sm:p-5">
                <PharmacistView
                  compact
                  messages={messages}
                  callbacks={callbacks}
                  contextMedicineName={contextMedicineName}
                  contextOrderId={contextOrderId}
                  onClearContext={() => {
                    setContextMedicineName(undefined);
                    setContextOrderId(undefined);
                  }}
                  onSendMessage={handleSendMessage}
                  onSubmitCallback={handleSubmitCallback}
                  onCancelCallback={(id) => {
                    setCallbacks((prev) =>
                      prev.map((cb) => (cb.id === id ? { ...cb, status: 'cancelled' } : cb))
                    );
                    showToast(`Callback ${id} cancelled.`, 'info');
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Non-blocking Toast Feedback */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[60] max-w-[92vw] sm:max-w-md w-max animate-slide-up"
          >
            <div className="flex items-center gap-2.5 rounded-xl bg-[#0F172A] text-white px-4 py-3 text-xs sm:text-sm font-medium shadow-lg">
              {toast.tone === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
              ) : (
                <Info className="w-4 h-4 text-amber-300 shrink-0" />
              )}
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="ml-1 text-white/70 hover:text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
        </AppShell>
      </ErrorBoundary>
    </LanguageProvider>
  );
}
