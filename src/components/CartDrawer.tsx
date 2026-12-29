import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  CreditCard,
  LogIn,
  MapPin,
  Minus,
  Plus,
  Smartphone,
  Store,
  Trash2,
  Truck,
  UploadCloud,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { formatINR } from '../data/pharmacyData';
import type {
  CartItem,
  Medicine,
  PaymentMethod,
  PrescriptionRecord,
  RefillReminder,
  SavedAddress,
} from '../types/pharmacy';
import type { StoreSettings } from '../services/orderService';
import {
  buildCheckedItemsFromCartAndRefills,
  checkDrugInteractions,
} from '../utils/drugInteractionChecker';
import { InteractionAlertPanel } from './InteractionAlertPanel';
import { MedicineIllustration } from './MedicineIllustration';
import { PharmacistDisclaimerBanner, RxWarningTag } from './StatusTags';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartItem[];
  medicines: Medicine[];
  refills: RefillReminder[];
  prescriptions: PrescriptionRecord[];
  addresses: SavedAddress[];
  storeSettings?: StoreSettings;
  onAddAddress: (addr: Omit<SavedAddress, 'id'>) => SavedAddress;
  onUpdateQty: (medicineId: string, delta: number) => void;
  onRemoveItem: (medicineId: string) => void;
  onOpenUploadRx: () => void;
  onAskPharmacist: (contextNote: string) => void;
  currentUserEmail?: string | null;
  onSignInGoogle?: () => void;
  onPlaceOrder: (payload: {
    deliveryMode: 'delivery' | 'pickup';
    addressOrStore: string;
    prescriptionId?: string;
    paymentMethod: PaymentMethod;
    customerName?: string;
    customerPhone?: string;
  }) => void;
}

export function CartDrawer({
  open,
  onClose,
  cart,
  medicines,
  refills,
  prescriptions,
  addresses,
  storeSettings,
  onAddAddress,
  onUpdateQty,
  onRemoveItem,
  onOpenUploadRx,
  onAskPharmacist,
  currentUserEmail,
  onSignInGoogle,
  onPlaceOrder,
}: CartDrawerProps) {
  const [deliveryMode, setDeliveryMode] = useState<'delivery' | 'pickup'>('delivery');
  const [selectedAddressId, setSelectedAddressId] = useState(addresses[0]?.id || '');
  const [showNewAddr, setShowNewAddr] = useState(false);
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrName, setAddrName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrLine, setAddrLine] = useState('');
  const [addrCity, setAddrCity] = useState('Chennai');
  const [addrPin, setAddrPin] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [upiId, setUpiId] = useState('patient@okaxis');
  const [selectedRxId, setSelectedRxId] = useState<string>(prescriptions[0]?.id || '');
  const [error, setError] = useState('');

  if (!open) return null;

  const detailedItems = cart
    .map((ci) => {
      const med = medicines.find((m) => m.id === ci.medicineId);
      return med ? { ...ci, med } : null;
    })
    .filter((x): x is { medicineId: string; quantity: number; med: Medicine } => Boolean(x));

  const subtotal = detailedItems.reduce((sum, i) => sum + i.med.price * i.quantity, 0);
  const hasRxItem = detailedItems.some((i) => i.med.prescriptionRequired);
  const deliveryFee = deliveryMode === 'pickup' || subtotal >= 200 || subtotal === 0 ? 0 : 25;
  const total = subtotal + deliveryFee;

  const checkedItems = buildCheckedItemsFromCartAndRefills(
    cart,
    medicines,
    refills,
    'cart_with_refills'
  );
  const interactionWarnings = checkDrugInteractions(checkedItems, {
    requireAtLeastOneCartItem: true,
  });

  const handleSaveNewAddress = () => {
    if (!addrName.trim() || !addrLine.trim() || !addrCity.trim()) {
      setError('Complete recipient name, street address, and city.');
      return;
    }
    if (!/^\d{6}$/.test(addrPin.trim())) {
      setError('Enter a valid 6-digit Indian PIN code.');
      return;
    }
    const created = onAddAddress({
      label: addrLabel,
      recipientName: addrName.trim(),
      phone: addrPhone.trim() || '+91 98400 00000',
      line1: addrLine.trim(),
      landmark: '',
      city: addrCity.trim(),
      pincode: addrPin.trim(),
    });
    setSelectedAddressId(created.id);
    setShowNewAddr(false);
    setError('');
  };

  const handleCheckout = (e: FormEvent) => {
    e.preventDefault();
    if (detailedItems.length === 0) return;

    const chosenAddr = addresses.find((a) => a.id === selectedAddressId) || addresses[0];
    if (deliveryMode === 'delivery' && !chosenAddr) {
      setError('Select or add a delivery address.');
      return;
    }
    if (hasRxItem && !selectedRxId) {
      setError('This cart includes an Rx medicine. Attach or upload a prescription first.');
      return;
    }
    if (paymentMethod === 'upi' && !upiId.includes('@')) {
      setError('Enter a valid placeholder UPI ID (example: name@okaxis).');
      return;
    }

    setError('');
    onPlaceOrder({
      deliveryMode,
      addressOrStore:
        deliveryMode === 'delivery' && chosenAddr
          ? `${chosenAddr.label}: ${chosenAddr.line1}, ${chosenAddr.city} - ${chosenAddr.pincode}`
          : 'New Barakkath Medicals · Main Counter Pickup',
      prescriptionId: hasRxItem ? selectedRxId : undefined,
      paymentMethod,
      customerName: chosenAddr?.recipientName,
      customerPhone: chosenAddr?.phone,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-[#0F172A]/55 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Checkout and cart"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-none max-h-[94vh] sm:max-h-full sm:h-full flex flex-col overflow-hidden border-t sm:border-t-0 sm:border-l border-line animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-[#CBD5E1] rounded-full mx-auto mt-2.5 sm:hidden" />

        <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0F172A]">Checkout & Cart</h2>
            <p className="text-xs text-[#526174] tabular-nums">
              {detailedItems.reduce((s, i) => s + i.quantity, 0)} items ·{' '}
              {deliveryFee === 0 ? 'Free delivery unlocked' : 'Free delivery on ₹200+'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#334155] hover:bg-surface"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleCheckout} className="flex-1 overflow-y-auto flex flex-col">
          {detailedItems.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2">
              <p className="text-base font-bold text-[#0F172A]">Your cart is empty</p>
              <p className="text-sm text-[#526174] max-w-xs">
                Add OTC medicines from Search or upload a doctor’s prescription for verification.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenUploadRx();
                }}
                className="mt-3 inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl bg-primary-900 text-white text-sm font-bold"
              >
                <UploadCloud className="w-4 h-4" />
                Upload Prescription
              </button>
            </div>
          ) : (
            <div className="flex-1 px-5 py-4 space-y-5">
              {/* Items */}
              <div className="divide-y divide-[#E2E8F0]">
                {detailedItems.map(({ med, quantity }) => (
                  <div key={med.id} className="py-3 first:pt-0 flex items-start gap-3">
                    <MedicineIllustration
                      form={med.dosageForm}
                      color={med.packColor}
                      accent={med.packAccent}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#0F172A] truncate">{med.name}</p>
                          <p className="text-xs text-[#526174] truncate">{med.packSize}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(med.id)}
                          aria-label={`Remove ${med.name}`}
                          className="p-1.5 text-[#64748B] hover:text-red-700 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      {med.prescriptionRequired && <RxWarningTag label="Rx Needed" />}
                      <div className="pt-1 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center rounded-lg border border-line bg-white h-8">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(med.id, -1)}
                            className="w-8 h-full flex items-center justify-center text-[#334155]"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center font-mono text-xs font-bold tabular-nums">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(med.id, 1)}
                            className="w-8 h-full flex items-center justify-center text-[#334155]"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="font-mono text-sm font-bold text-[#0F172A] tabular-nums">
                          {formatINR(med.price * quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Drug Interaction Checker (Cart + Active Refills) */}
              <InteractionAlertPanel
                compact
                warnings={interactionWarnings}
                itemCount={checkedItems.length}
                contextLabel={
                  refills.length > 0 ? 'cart & active refill medicines' : 'cart items'
                }
                onAskPharmacist={onAskPharmacist}
              />

              {/* Rx Gate */}
              {hasRxItem && (
                <div className="rounded-xl bg-amber-50 border border-amber-300 p-3.5 space-y-2">
                  <div className="flex items-start gap-2 text-xs text-amber-950">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <p>
                      <strong>Prescription required.</strong> Select or upload a prescription for licensed pharmacist review.
                    </p>
                  </div>
                  {prescriptions.length > 0 && (
                    <select
                      value={selectedRxId}
                      onChange={(e) => setSelectedRxId(e.target.value)}
                      className="w-full h-10 rounded-lg border border-amber-400 bg-white px-3 text-xs font-semibold text-[#0F172A]"
                    >
                      <option value="">Select prescription...</option>
                      {prescriptions.map((rx) => (
                        <option key={rx.id} value={rx.id}>
                          {rx.id} · {rx.patientName} ({rx.status.replace('_', ' ')})
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenUploadRx();
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-950 underline"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    Upload new prescription
                  </button>
                </div>
              )}

              {/* Fulfillment & Address Selector */}
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-surface border border-line">
                  <button
                    type="button"
                    onClick={() => setDeliveryMode('delivery')}
                    className={`flex items-center justify-center gap-1.5 min-h-[40px] rounded-lg text-xs font-bold ${
                      deliveryMode === 'delivery'
                        ? 'bg-white text-primary-900 shadow-xs border border-line'
                        : 'text-[#334155]'
                    }`}
                  >
                    <Truck className="w-4 h-4" />
                    Home Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryMode('pickup')}
                    className={`flex items-center justify-center gap-1.5 min-h-[40px] rounded-lg text-xs font-bold ${
                      deliveryMode === 'pickup'
                        ? 'bg-white text-primary-900 shadow-xs border border-line'
                        : 'text-[#334155]'
                    }`}
                  >
                    <Store className="w-4 h-4" />
                    Store Pickup
                  </button>
                </div>

                {deliveryMode === 'delivery' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-primary-900" />
                        Delivery Address
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowNewAddr((s) => !s)}
                        className="text-xs font-bold text-primary-900 hover:underline"
                      >
                        {showNewAddr ? 'Cancel' : '+ Add New'}
                      </button>
                    </div>

                    {showNewAddr ? (
                      <div className="rounded-xl border border-line bg-[#F8FAFC] p-3 space-y-2.5 text-xs">
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={addrLabel}
                            onChange={(e) => setAddrLabel(e.target.value)}
                            className="h-10 px-2.5 rounded-lg border border-line bg-white"
                          >
                            <option value="Home">Home</option>
                            <option value="Parents">Parents</option>
                            <option value="Office">Office</option>
                          </select>
                          <input
                            type="text"
                            value={addrName}
                            onChange={(e) => setAddrName(e.target.value)}
                            placeholder="Recipient name"
                            className="h-10 px-2.5 rounded-lg border border-line bg-white"
                          />
                        </div>
                        <input
                          type="text"
                          value={addrLine}
                          onChange={(e) => setAddrLine(e.target.value)}
                          placeholder="Flat / House no., street address"
                          className="w-full h-10 px-2.5 rounded-lg border border-line bg-white"
                        />
                        <div className="grid grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={addrCity}
                            onChange={(e) => setAddrCity(e.target.value)}
                            placeholder="City"
                            className="h-10 px-2.5 rounded-lg border border-line bg-white"
                          />
                          <input
                            type="text"
                            maxLength={6}
                            value={addrPin}
                            onChange={(e) => setAddrPin(e.target.value.replace(/\D/g, ''))}
                            placeholder="PIN (6 digits)"
                            className="h-10 px-2.5 rounded-lg border border-line bg-white font-mono"
                          />
                          <input
                            type="tel"
                            value={addrPhone}
                            onChange={(e) => setAddrPhone(e.target.value)}
                            placeholder="Phone"
                            className="h-10 px-2.5 rounded-lg border border-line bg-white font-mono"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleSaveNewAddress}
                          className="w-full h-10 rounded-lg bg-primary-900 text-white font-bold"
                        >
                          Save Address
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {addresses.map((addr) => (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => setSelectedAddressId(addr.id)}
                            className={`w-full text-left rounded-xl border p-3 text-xs transition-colors ${
                              selectedAddressId === addr.id
                                ? 'border-primary-900 bg-primary-50'
                                : 'border-line bg-white hover:bg-[#F8FAFC]'
                            }`}
                          >
                            <p className="font-bold text-[#0F172A]">
                              {addr.label} · {addr.recipientName}
                            </p>
                            <p className="text-[#334155] mt-0.5">
                              {addr.line1}, {addr.city} –{' '}
                              <span className="font-mono">{addr.pincode}</span>
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Payment Method Placeholders (UPI / Card / COD) */}
              <div className="space-y-2.5">
                <p className="text-xs font-bold text-[#0F172A]">
                  Payment Method <span className="font-normal text-[#526174]">(Placeholder)</span>
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['upi', 'UPI', Smartphone],
                      ['card', 'Card', CreditCard],
                      ['cod', 'Cash (COD)', Banknote],
                    ] as [PaymentMethod, string, typeof Smartphone][]
                  ).map(([id, label, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPaymentMethod(id)}
                      className={`p-2.5 rounded-xl border text-center flex flex-col items-center gap-1 text-xs font-bold transition-colors ${
                        paymentMethod === id
                          ? 'border-primary-900 bg-primary-50 text-primary-900'
                          : 'border-line bg-white text-[#334155]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {label}
                    </button>
                  ))}
                </div>

                {paymentMethod === 'upi' && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="yourname@okaxis"
                      className="w-full h-10 px-3 rounded-xl border border-line font-mono text-xs"
                    />
                    {storeSettings?.upiId && (
                      <p className="rounded-lg bg-primary-50 border border-primary-100 px-3 py-2 text-[11px] text-[#334155]">
                        After placing the order, scan our QR or pay to store UPI:{' '}
                        <strong className="font-mono text-primary-900">
                          {storeSettings.upiId}
                        </strong>
                      </p>
                    )}
                  </div>
                )}
                {paymentMethod === 'card' && (
                  <div className="rounded-xl bg-surface border border-line px-3 py-2.5 text-[11px] text-[#334155]">
                    Card checkout placeholder (Visa / Mastercard / RuPay). Do not enter real card numbers in this prototype.
                  </div>
                )}
                {paymentMethod === 'cod' && (
                  <div className="rounded-xl bg-surface border border-line px-3 py-2.5 text-[11px] text-[#334155]">
                    Pay cash or scan store UPI QR upon verified doorstep delivery.
                  </div>
                )}
              </div>

              {error && (
                <div className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 flex items-start gap-2 text-xs font-medium text-red-900">
                  <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <PharmacistDisclaimerBanner text="Demo checkout notice: No real payment is processed. Orders with Rx items wait for licensed pharmacist verification." />
            </div>
          )}

          {detailedItems.length > 0 && (
            <div className="border-t border-line bg-surface px-5 py-4 space-y-3">
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-[#334155]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatINR(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#334155]">
                  <span>{deliveryMode === 'pickup' ? 'Store Pickup' : 'Delivery Fee'}</span>
                  <span className="font-mono tabular-nums">
                    {deliveryFee === 0 ? 'Free' : formatINR(deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold text-[#0F172A] pt-1.5 border-t border-line">
                  <span>Total Payable ({paymentMethod.toUpperCase()})</span>
                  <span className="font-mono tabular-nums">{formatINR(total)}</span>
                </div>
              </div>
              {currentUserEmail ? (
                <div className="rounded-xl bg-[#E7F4EC] border border-[#157A42]/30 px-3 py-2 flex items-center gap-2 text-[11px] font-semibold text-[#0A4726]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    Live store sync active ({currentUserEmail})
                  </span>
                </div>
              ) : (
                onSignInGoogle && (
                  <button
                    type="button"
                    onClick={onSignInGoogle}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-primary-100 hover:brightness-95 border border-primary-900/25 text-xs font-bold text-primary-900 flex items-center justify-center gap-2 transition-all"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    Sign in with Google to send live order to store
                  </button>
                )
              )}

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-sm font-bold transition-colors"
              >
                {currentUserEmail
                  ? hasRxItem
                    ? 'Send Live Order for Rx Review'
                    : 'Send Live Order to Store'
                  : hasRxItem
                    ? 'Save Local Demo Rx Order'
                    : 'Place Local Demo Order'}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
