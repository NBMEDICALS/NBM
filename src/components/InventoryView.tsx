import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpDown,
  ClipboardList,
  Clock,
  Download,
  History,
  Lock,
  LogOut,
  Minus,
  Package,
  Plus,
  RefreshCw,
  ScanBarcode,
  Search,
  Shield,
  ShoppingCart,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BRAND_LOGO_PATH, formatINR } from '../data/pharmacyData';
import { auth, googleProvider } from '../firebase';
import {
  adjustBatchQuantity,
  checkSeedStatus,
  createInventoryBatch,
  createStaffInvite,
  deleteInventoryBatch,
  deleteStaffInvite,
  ensureStaffProfile,
  fetchInventoryBatches,
  fetchInventoryLogs,
  fetchStaffInvites,
  fetchStaffProfiles,
  receiveBatchRestock,
  seedSampleInventory,
  updateBatchReorderStatus,
  updateBatchStatus,
  updateBatchThresholdAndRack,
  updateStaffRole,
  type CreateBatchInput,
  type StaffInvite,
} from '../services/inventoryService';
import {
  fetchCustomerOrderLogs,
  subscribeAllStoreOrders,
  type CustomerOrderLog,
  type LiveCustomerOrder,
  type StoreSettings,
} from '../services/orderService';
import {
  getStaffSoundEnabled,
  playNewOrderChime,
  setStaffSoundEnabled,
} from '../utils/soundAlert';
import {
  formatRoleLabel,
  getDaysUntilExpiry,
  getExpiryWindow,
  isLowStock,
  type BatchStatus,
  type InventoryBatch,
  type InventoryLog,
  type ReorderStatus,
  type StaffProfile,
  type StaffRole,
} from '../types/inventory';
import { AddBatchModal } from './AddBatchModal';
import { BarcodeLookupModal } from './BarcodeLookupModal';
import { BatchInspectSheet } from './BatchInspectSheet';
import { ExpiryStatusBadge, RoleBadge, StockHealthBadge } from './InventoryBadges';
import { SpecBuilderView, type GeneratedBatch } from './SpecBuilderView';
import { StaffOrdersPanel } from './StaffOrdersPanel';

interface InventoryViewProps {
  storeSettings: StoreSettings;
  onSaveStoreSettings: (next: StoreSettings, actorUid: string) => Promise<void>;
  onToast: (message: string, tone?: 'success' | 'info') => void;
}

type InventorySubTab = 'orders' | 'stock' | 'reorder' | 'logs' | 'staff';
type QuickFilter = 'all' | 'expired' | '30' | '60' | '90' | 'low_stock' | 'quarantined';
type SortKey = 'expiry' | 'qty' | 'name';

export function InventoryView({
  storeSettings,
  onSaveStoreSettings,
  onToast,
}: InventoryViewProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const [workspaceMode, setWorkspaceMode] = useState<'live' | 'builder'>('live');
  const [subTab, setSubTab] = useState<InventorySubTab>('orders');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(getStaffSoundEnabled);
  const [batches, setBatches] = useState<InventoryBatch[]>([]);
  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [liveOrders, setLiveOrders] = useState<LiveCustomerOrder[]>([]);
  const [orderLogs, setOrderLogs] = useState<CustomerOrderLog[]>([]);
  const [staffList, setStaffList] = useState<StaffProfile[]>([]);
  const [staffInvites, setStaffInvites] = useState<StaffInvite[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<StaffRole>('pharmacist');
  const [inviteBusy, setInviteBusy] = useState(false);
  const [seeded, setSeeded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<QuickFilter>('all');
  const [sortBy, setSortBy] = useState<SortKey>('expiry');
  const [sortAsc, setSortAsc] = useState(true);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setProfile(null);
        setBatches([]);
        setLogs([]);
        setLiveOrders([]);
        setOrderLogs([]);
        setStaffList([]);
        setStaffInvites([]);
      }
    });
    return unsub;
  }, []);

  const refreshOrderLogs = useCallback(async () => {
    try {
      const data = await fetchCustomerOrderLogs();
      setOrderLogs(data);
    } catch {
      // Non-blocking secondary refresh
    }
  }, []);

  const loadWorkspace = useCallback(async (activeProfile: StaffProfile) => {
    setLoading(true);
    setLoadError('');
    try {
      const [batchData, logData, oLogs, alreadySeeded] = await Promise.all([
        fetchInventoryBatches(),
        fetchInventoryLogs(),
        fetchCustomerOrderLogs(),
        checkSeedStatus(),
      ]);
      setBatches(batchData);
      setLogs(logData);
      setOrderLogs(oLogs);
      setSeeded(alreadySeeded);

      if (activeProfile.role === 'admin') {
        const [members, invites] = await Promise.all([
          fetchStaffProfiles(),
          fetchStaffInvites(),
        ]);
        setStaffList(members);
        setStaffInvites(invites);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load inventory.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Real-time incoming customer orders subscription for verified staff
  useEffect(() => {
    if (!authReady || !profile) return;
    let initialLoad = true;
    let previousIds = new Set<string>();
    const unsubscribe = subscribeAllStoreOrders(
      (list) => {
        if (!initialLoad) {
          const newOrder = list.find((o) => !previousIds.has(o.id));
          if (newOrder) {
            if (getStaffSoundEnabled()) {
              playNewOrderChime();
            }
            onToast(`New customer order #${newOrder.orderNumber} from ${newOrder.customerName}!`);
          }
        }
        initialLoad = false;
        previousIds = new Set(list.map((o) => o.id));
        setLiveOrders(list);
      },
      (err) => {
        setLoadError(err.message || 'Unable to listen for live customer orders.');
      }
    );
    return unsubscribe;
  }, [authReady, profile, onToast]);

  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    setLoading(true);
    setAuthError('');
    void (async () => {
      try {
        const prof = await ensureStaffProfile();
        if (!active) return;
        setProfile(prof);
        await loadWorkspace(prof);
      } catch (err) {
        if (!active) return;
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Unable to load staff permissions. Ensure your Google email is verified.'
        );
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [authReady, user, loadWorkspace]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Sign-in was cancelled or blocked.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setProfile(null);
    setSubTab('orders');
    onToast('Signed out of store portal.', 'info');
  };

  const handleSeed = async () => {
    if (!profile) return;
    setLoading(true);
    try {
      await seedSampleInventory(profile);
      await loadWorkspace(profile);
      onToast('Loaded 10 sample pharmacy batches into Firestore.');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Seed failed.');
    } finally {
      setLoading(false);
    }
  };

  const selectedBatch = useMemo(
    () => (selectedBatchId ? batches.find((b) => b.id === selectedBatchId) || null : null),
    [selectedBatchId, batches]
  );

  // Metrics
  const stats = useMemo(() => {
    let expired = 0;
    let exp30 = 0;
    let exp60 = 0;
    let exp90 = 0;
    let low = 0;
    let quarantined = 0;
    batches.forEach((b) => {
      const w = getExpiryWindow(b.expiryDate);
      if (w === 'expired') expired += 1;
      else if (w === '30') exp30 += 1;
      else if (w === '60') exp60 += 1;
      else if (w === '90') exp90 += 1;
      if (isLowStock(b) && b.batchStatus === 'active') low += 1;
      if (b.batchStatus !== 'active') quarantined += 1;
    });
    return { expired, exp30, exp60, exp90, low, quarantined };
  }, [batches]);

  const reorderQueue = useMemo(
    () => batches.filter((b) => isLowStock(b) || b.reorderStatus !== 'none'),
    [batches]
  );

  const pendingOrdersCount = useMemo(
    () => liveOrders.filter((o) => o.stage === 'placed' || o.stage === 'pharmacist_review').length,
    [liveOrders]
  );

  const visibleBatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = batches.filter((b) => {
      const w = getExpiryWindow(b.expiryDate);
      if (filter === 'expired' && w !== 'expired') return false;
      if (filter === '30' && w !== '30') return false;
      if (filter === '60' && w !== '60') return false;
      if (filter === '90' && w !== '90') return false;
      if (filter === 'low_stock' && !isLowStock(b)) return false;
      if (filter === 'quarantined' && b.batchStatus === 'active') return false;
      if (!q) return true;
      return (
        b.barcode.toLowerCase().includes(q) ||
        b.batchCode.toLowerCase().includes(q) ||
        b.medicineName.toLowerCase().includes(q) ||
        b.genericName.toLowerCase().includes(q) ||
        b.rackLocation.toLowerCase().includes(q) ||
        b.supplier.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'expiry') {
        cmp = getDaysUntilExpiry(a.expiryDate) - getDaysUntilExpiry(b.expiryDate);
      } else if (sortBy === 'qty') {
        cmp = a.quantity - b.quantity;
      } else {
        cmp = a.medicineName.localeCompare(b.medicineName);
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [batches, search, filter, sortBy, sortAsc]);

  const handleBarcodeMatch = (code: string) => {
    const clean = code.trim().toLowerCase();
    setSearch(code.trim());
    setFilter('all');
    setSubTab('stock');
    const exact = batches.find(
      (b) => b.barcode.toLowerCase() === clean || b.batchCode.toLowerCase() === clean
    );
    if (exact) {
      setSelectedBatchId(exact.id);
      onToast(`Matched ${exact.medicineName} (${exact.batchCode}).`);
    } else {
      onToast(`Filtered results for "${code.trim()}".`, 'info');
    }
  };

  const handleCreateBatch = async (input: CreateBatchInput) => {
    if (!profile) return;
    await createInventoryBatch(input, profile);
    await loadWorkspace(profile);
    onToast(`Batch ${input.batchCode.toUpperCase()} added to inventory.`);
  };

  const handleImportGeneratedBatches = async (items: GeneratedBatch[]) => {
    if (!profile) return;
    let count = 0;
    for (const item of items) {
      await createInventoryBatch(
        {
          medicineName: item.medicineName,
          genericName: item.genericName,
          dosageForm: item.dosageForm,
          packSize: item.packSize,
          barcode: item.barcode,
          batchCode: item.batchCode,
          rackLocation: item.rackLocation,
          supplier: item.supplier,
          quantity: item.quantity,
          reorderThreshold: item.reorderThreshold,
          maxStock: item.maxStock,
          unitPrice: item.unitPrice,
          expiryDate: item.expiryDate,
          prescriptionRequired: item.prescriptionRequired,
        },
        profile
      );
      count += 1;
    }
    await loadWorkspace(profile);
    setWorkspaceMode('live');
    setSubTab('stock');
    onToast(`Imported ${count} batch${count === 1 ? '' : 'es'} into live Firestore inventory.`);
  };

  const handleAdjustQty = async (batch: InventoryBatch, delta: number, reason: string) => {
    if (!profile) return;
    await adjustBatchQuantity(batch, delta, reason, profile);
    await loadWorkspace(profile);
    onToast(`${batch.batchCode}: updated quantity (${delta > 0 ? `+${delta}` : delta}).`);
  };

  const handleUpdateReorder = async (
    batch: InventoryBatch,
    status: ReorderStatus,
    note: string
  ) => {
    if (!profile) return;
    await updateBatchReorderStatus(batch, status, note, profile);
    await loadWorkspace(profile);
    onToast(`${batch.batchCode} marked ${status === 'ordered' ? 'PO Ordered' : 'Flagged for Reorder'}.`);
  };

  const handleReceiveRestock = async (batch: InventoryBatch, qty: number) => {
    if (!profile) return;
    await receiveBatchRestock(batch, qty, profile);
    await loadWorkspace(profile);
    onToast(`Received +${qty} packs for ${batch.medicineName}.`);
  };

  const handleUpdateStatus = async (batch: InventoryBatch, status: BatchStatus, note: string) => {
    if (!profile) return;
    await updateBatchStatus(batch, status, note, profile);
    await loadWorkspace(profile);
    onToast(`${batch.batchCode} status changed to ${status.replace('_', ' ')}.`);
  };

  const handleUpdateThreshold = async (
    batch: InventoryBatch,
    threshold: number,
    rack: string
  ) => {
    if (!profile) return;
    await updateBatchThresholdAndRack(batch, threshold, rack, profile);
    await loadWorkspace(profile);
    onToast(`Updated reorder threshold & rack for ${batch.batchCode}.`);
  };

  const handleDelete = async (batch: InventoryBatch) => {
    if (!profile) return;
    await deleteInventoryBatch(batch.id);
    await loadWorkspace(profile);
    onToast(`Deleted batch ${batch.batchCode}.`, 'info');
  };

  const handleRoleChange = async (target: StaffProfile, newRole: StaffRole) => {
    if (!profile || target.uid === profile.uid) return;
    try {
      await updateStaffRole(target, newRole, profile.uid);
      await loadWorkspace(profile);
      onToast(`Updated ${target.displayName} to ${formatRoleLabel(newRole)}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Role update failed.', 'info');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Medicine',
      'Generic',
      'Form',
      'Pack Size',
      'Barcode',
      'Batch',
      'Rack',
      'Supplier',
      'Qty',
      'Reorder Threshold',
      'Expiry Date',
      'Days Left',
      'Reorder Status',
      'Batch Status',
    ];
    const rows = visibleBatches.map((b) => [
      `"${b.medicineName.replace(/"/g, '""')}"`,
      `"${b.genericName.replace(/"/g, '""')}"`,
      b.dosageForm,
      `"${b.packSize}"`,
      b.barcode,
      b.batchCode,
      b.rackLocation,
      `"${b.supplier.replace(/"/g, '""')}"`,
      b.quantity,
      b.reorderThreshold,
      b.expiryDate,
      getDaysUntilExpiry(b.expiryDate),
      b.reorderStatus,
      b.batchStatus,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nbm-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Exported filtered inventory as CSV.');
  };

  const toggleSort = (key: SortKey) => {
    if (sortBy === key) {
      setSortAsc((a) => !a);
    } else {
      setSortBy(key);
      setSortAsc(true);
    }
  };

  // Auth Readiness Loading
  if (!authReady) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 text-center text-sm text-[#697B71]">
        Checking pharmacy staff session...
      </div>
    );
  }

  // Unauthenticated Role-Based Login Gate (with access to Back-Office Spec & Rule Builder)
  if (!user) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-12 space-y-6">
        <div className="inline-flex items-center p-1 rounded-xl bg-[#F5F8F6] border border-[#DFE7E2] gap-1">
          <button
            type="button"
            onClick={() => setWorkspaceMode('live')}
            className={`inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg text-xs font-bold whitespace-nowrap ${
              workspaceMode === 'live'
                ? 'bg-white text-[#0A4726] shadow-xs border border-[#DFE7E2]'
                : 'text-[#46584E]'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            Live Stock (RBAC Login)
          </button>
          <button
            type="button"
            onClick={() => setWorkspaceMode('builder')}
            className={`inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg text-xs font-bold whitespace-nowrap ${
              workspaceMode === 'builder'
                ? 'bg-white text-[#0A4726] shadow-xs border border-[#DFE7E2]'
                : 'text-[#46584E]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Spec & Rule Builder
          </button>
        </div>

        {workspaceMode === 'builder' ? (
          <SpecBuilderView
            canImportLive={false}
            isSignedIn={false}
            onImportBatches={handleImportGeneratedBatches}
            onSwitchToLiveAuth={() => setWorkspaceMode('live')}
            onToast={onToast}
          />
        ) : (
          <div className="rounded-3xl border border-[#DFE7E2] bg-white p-6 sm:p-10 text-center space-y-6">
          <img
            src={BRAND_LOGO_PATH}
            alt="New Barakkath Medicals"
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-full object-cover border border-[#DFE7E2] mx-auto"
          />
          <div className="space-y-2 max-w-xl mx-auto">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0E5A31]">
              <Lock className="w-3.5 h-3.5" />
              Role-Based Staff Portal
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#111C16]">
              Store Staff & Incoming Orders Portal
            </h1>
            <p className="text-sm text-[#46584E] leading-relaxed">
              Sign in with your verified Google account to receive live customer orders, verify prescriptions, manage barcode/batch inventory, and review audit logs.
            </p>
          </div>

          <div className="max-w-xs mx-auto space-y-3">
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void handleSignIn()}
              className="w-full min-h-[48px] px-5 rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-sm font-bold flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
            >
              <Shield className="w-4 h-4" />
              {signingIn ? 'Opening Google Sign-In...' : 'Sign in with Google'}
            </button>
            {authError && (
              <p className="text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                {authError}
              </p>
            )}
          </div>

          {/* Clear Role Permission Overview */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-left pt-4 border-t border-[#EEF3F0]">
            <div className="rounded-2xl border border-[#DFE7E2] bg-[#F8FAF9] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#0A4726]">
                <Shield className="w-4 h-4" />
                Owner / Admin
              </div>
              <p className="text-xs text-[#46584E] leading-relaxed">
                Full batch CRUD, delete records, manage reorder thresholds, export CSV, and assign staff roles.
              </p>
            </div>
            <div className="rounded-2xl border border-[#DFE7E2] bg-[#F8FAF9] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#0E5A31]">
                <UserCheck className="w-4 h-4" />
                Licensed Pharmacist
              </div>
              <p className="text-xs text-[#46584E] leading-relaxed">
                Receive new batches, adjust stock, set thresholds, quarantine/return expiring stock, and place POs.
              </p>
            </div>
            <div className="rounded-2xl border border-[#DFE7E2] bg-[#F8FAF9] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <Wrench className="w-4 h-4" />
                Pharmacy Technician
              </div>
              <p className="text-xs text-[#46584E] leading-relaxed">
                Barcode/batch lookup, routine dispensing counts on active stock, and flagging items for reorder.
              </p>
            </div>
          </div>

          <p className="text-[11px] text-[#697B71]">
            Only the Store Owner and emails invited in <strong>Staff Roles</strong> can access the Staff Portal. Customers signing in for checkout only see their own orders.
          </p>
        </div>
        )}
      </div>
    );
  }

  // Signed-in customer or uninvited account cannot enter Staff Portal
  if (!profile) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 pt-12 pb-16">
        <div className="rounded-3xl border border-line bg-white p-6 sm:p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-[#0F172A]">
            {loading ? 'Verifying staff access...' : 'Authorized Pharmacy Staff Only'}
          </h1>
          <p className="text-sm text-[#526174] leading-relaxed">
            {loading
              ? 'Checking your verified Google account against the pharmacy staff allowlist.'
              : authError ||
                `Signed in as ${user.email}. This account is a customer account and does not have Staff Portal permissions.`}
          </p>
          {!loading && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="min-h-[44px] px-4 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                Sign Out / Switch Account
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const role: StaffRole = profile.role;
  const isAdmin = role === 'admin';
  const isPharmacistOrAdmin = role === 'admin' || role === 'pharmacist';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-5">
      {/* Staff Header Strip */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#DFE7E2]">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#111C16]">Inventory Control</h1>
            {profile && <RoleBadge role={profile.role} />}
          </div>
          <p className="text-xs sm:text-sm text-[#46584E]">
            Signed in as <strong className="text-[#111C16]">{profile?.displayName || user.displayName}</strong>{' '}
            · <span className="font-mono text-xs">{user.email}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => profile && void loadWorkspace(profile)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl border border-[#DFE7E2] bg-white text-xs font-semibold text-[#111C16] hover:bg-[#F5F8F6]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {isPharmacistOrAdmin && batches.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl border border-[#DFE7E2] bg-white text-xs font-semibold text-[#111C16] hover:bg-[#F5F8F6]"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          )}
          {isPharmacistOrAdmin && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-xs font-bold"
            >
              <Plus className="w-4 h-4" />
              Receive Batch
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl border border-[#DFE7E2] text-xs font-semibold text-[#46584E] hover:bg-[#F5F8F6]"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </div>

      {(authError || loadError) && (
        <div className="rounded-xl bg-red-50 border border-red-300 px-4 py-3 text-xs font-medium text-red-900">
          {authError || loadError}
        </div>
      )}

      {/* Workspace Mode Switch: Live Stock vs Spec & Rule Builder */}
      <div className="inline-flex items-center p-1 rounded-xl bg-[#F5F8F6] border border-[#DFE7E2] gap-1">
        <button
          type="button"
          onClick={() => setWorkspaceMode('live')}
          className={`inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg text-xs font-bold whitespace-nowrap ${
            workspaceMode === 'live'
              ? 'bg-white text-[#0A4726] shadow-xs border border-[#DFE7E2]'
              : 'text-[#46584E]'
          }`}
        >
          <Package className="w-4 h-4" />
          Live Stock (Firestore)
        </button>
        <button
          type="button"
          onClick={() => setWorkspaceMode('builder')}
          className={`inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg text-xs font-bold whitespace-nowrap ${
            workspaceMode === 'builder'
              ? 'bg-white text-[#0A4726] shadow-xs border border-[#DFE7E2]'
              : 'text-[#46584E]'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          Spec & Rule Builder
        </button>
      </div>

      {workspaceMode === 'builder' ? (
        <SpecBuilderView
          canImportLive={isPharmacistOrAdmin}
          isSignedIn={Boolean(user)}
          onImportBatches={handleImportGeneratedBatches}
          onSwitchToLiveAuth={() => setWorkspaceMode('live')}
          onToast={onToast}
        />
      ) : (
        <>
      {/* High-Contrast Expiry & Reorder Alert Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => {
            setSubTab('stock');
            setFilter(filter === '30' ? 'all' : '30');
          }}
          className={`rounded-2xl border p-4 text-left transition-colors ${
            filter === '30'
              ? 'bg-red-100 border-red-500'
              : 'bg-white border-[#DFE7E2] hover:border-red-400'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-red-900">
            <span>Expiring ≤ 30d</span>
            <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
          </div>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-red-950 mt-1.5 tabular-nums">
            {stats.exp30}
          </p>
          <p className="text-[11px] text-red-800 mt-0.5 tabular-nums">
            {stats.expired > 0 ? `+ ${stats.expired} already expired` : 'Urgent review window'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setSubTab('stock');
            setFilter(filter === '60' ? 'all' : '60');
          }}
          className={`rounded-2xl border p-4 text-left transition-colors ${
            filter === '60'
              ? 'bg-amber-200 border-amber-600'
              : 'bg-white border-[#DFE7E2] hover:border-amber-500'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-amber-950">
            <span>Expiring 31–60d</span>
            <Clock className="w-4 h-4 text-amber-800 shrink-0" />
          </div>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-amber-950 mt-1.5 tabular-nums">
            {stats.exp60}
          </p>
          <p className="text-[11px] text-amber-900 mt-0.5">Prioritize FEFO dispensing</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setSubTab('stock');
            setFilter(filter === '90' ? 'all' : '90');
          }}
          className={`rounded-2xl border p-4 text-left transition-colors ${
            filter === '90'
              ? 'bg-amber-100 border-amber-500'
              : 'bg-white border-[#DFE7E2] hover:border-amber-400'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-amber-900">
            <span>Expiring 61–90d</span>
            <Clock className="w-4 h-4 text-amber-700 shrink-0" />
          </div>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#111C16] mt-1.5 tabular-nums">
            {stats.exp90}
          </p>
          <p className="text-[11px] text-[#697B71] mt-0.5">Plan supplier return check</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setSubTab('stock');
            setFilter(filter === 'low_stock' ? 'all' : 'low_stock');
          }}
          className={`rounded-2xl border p-4 text-left transition-colors ${
            filter === 'low_stock'
              ? 'bg-[#E7F4EC] border-[#157A42]'
              : 'bg-white border-[#DFE7E2] hover:border-[#157A42]'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#0A4726]">
            <span>Below Reorder</span>
            <ShoppingCart className="w-4 h-4 text-[#157A42] shrink-0" />
          </div>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#111C16] mt-1.5 tabular-nums">
            {stats.low}
          </p>
          <p className="text-[11px] text-[#697B71] mt-0.5 tabular-nums">
            {stats.quarantined} quarantined / return
          </p>
        </button>
      </div>

      {/* Sub-Navigation */}
      <div className="flex items-center p-1 rounded-xl bg-[#F5F8F6] border border-[#DFE7E2] gap-1 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setSubTab('orders')}
          className={`inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 tabular-nums ${
            subTab === 'orders'
              ? 'bg-white text-primary-900 shadow-xs border border-line'
              : 'text-[#46584E] hover:text-[#111C16]'
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          Customer Orders ({liveOrders.length})
          {pendingOrdersCount > 0 && (
            <span className="ml-0.5 px-1.5 py-0.5 rounded bg-amber-100 border border-amber-400 text-[10px] font-bold text-amber-950">
              {pendingOrdersCount} new
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('stock')}
          className={`inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 tabular-nums ${
            subTab === 'stock'
              ? 'bg-white text-[#0A4726] shadow-xs border border-[#DFE7E2]'
              : 'text-[#46584E] hover:text-[#111C16]'
          }`}
        >
          <Package className="w-4 h-4" />
          Stock Table ({batches.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('reorder')}
          className={`inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 tabular-nums ${
            subTab === 'reorder'
              ? 'bg-white text-[#0A4726] shadow-xs border border-[#DFE7E2]'
              : 'text-[#46584E] hover:text-[#111C16]'
          }`}
        >
          <ShoppingCart className="w-4 h-4" />
          Reorder Queue ({reorderQueue.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('logs')}
          className={`inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 tabular-nums ${
            subTab === 'logs'
              ? 'bg-white text-[#0A4726] shadow-xs border border-[#DFE7E2]'
              : 'text-[#46584E] hover:text-[#111C16]'
          }`}
        >
          <History className="w-4 h-4" />
          Audit Log ({logs.length})
        </button>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setSubTab('staff')}
            className={`inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 tabular-nums ${
              subTab === 'staff'
                ? 'bg-white text-[#0A4726] shadow-xs border border-[#DFE7E2]'
                : 'text-[#46584E] hover:text-[#111C16]'
            }`}
          >
            <Users className="w-4 h-4" />
            Staff Roles ({staffList.length})
          </button>
        )}
      </div>

      {/* SUB-TAB 0: LIVE CUSTOMER ORDERS */}
      {subTab === 'orders' && profile && (
        <StaffOrdersPanel
          orders={liveOrders}
          orderLogs={orderLogs}
          batches={batches}
          profile={profile}
          storeSettings={storeSettings}
          soundEnabled={soundEnabled}
          loading={loading}
          onToggleSound={() => {
            setSoundEnabled((prev) => {
              const next = !prev;
              setStaffSoundEnabled(next);
              onToast(next ? 'New-order chime enabled.' : 'New-order chime muted.', 'info');
              return next;
            });
          }}
          onReloadBatches={async () => {
            const [nextBatches, nextLogs] = await Promise.all([
              fetchInventoryBatches(),
              fetchInventoryLogs(),
            ]);
            setBatches(nextBatches);
            setLogs(nextLogs);
          }}
          onSaveStoreSettings={async (next) => {
            await onSaveStoreSettings(next, profile.uid);
          }}
          onRefreshLogs={() => void refreshOrderLogs()}
          onToast={onToast}
        />
      )}

      {/* Empty DB Seed Prompt */}
      {subTab !== 'orders' && !loading && batches.length === 0 && (
        <div className="rounded-2xl border border-[#DFE7E2] bg-[#F8FAF9] p-8 text-center space-y-3">
          <Package className="w-9 h-9 text-[#0E5A31] mx-auto" />
          <h2 className="text-lg font-bold text-[#111C16]">No inventory batches yet</h2>
          <p className="text-sm text-[#46584E] max-w-md mx-auto">
            {isPharmacistOrAdmin
              ? 'Add your first medicine batch manually or load 10 realistic sample batches (covering expired, 30/60/90-day near-expiry, and low-stock states).'
              : 'Ask a Pharmacist or Admin to load or receive inventory batches.'}
          </p>
          {isPharmacistOrAdmin && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              {!seeded && (
                <button
                  type="button"
                  onClick={() => void handleSeed()}
                  className="px-4 min-h-[44px] rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-sm font-semibold"
                >
                  Load 10 Sample Batches
                </button>
              )}
              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="px-4 min-h-[44px] rounded-xl border border-[#DFE7E2] bg-white text-sm font-semibold text-[#111C16]"
              >
                Receive First Batch
              </button>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 1: STOCK TABLE */}
      {subTab === 'stock' && batches.length > 0 && (
        <div className="space-y-4">
          {/* Barcode Lookup Bar + Filters */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="flex-1 flex items-center h-12 rounded-xl bg-[#F5F8F6] border border-[#DFE7E2] focus-within:border-[#157A42] focus-within:bg-white px-3.5 gap-2.5">
              <Search className="w-4 h-4 text-[#697B71] shrink-0" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && search.trim()) handleBarcodeMatch(search);
                }}
                placeholder="Scan or type barcode (8901...), batch code (NBM-...), medicine, or rack..."
                className="w-full bg-transparent text-sm text-[#111C16] placeholder:text-[#697B71] focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="p-1 text-[#697B71] hover:text-[#111C16]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="h-12 px-4 rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0"
            >
              <ScanBarcode className="w-4 h-4" />
              Scan Barcode
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {(
              [
                ['all', `All (${batches.length})`],
                ['expired', `Expired (${stats.expired})`],
                ['30', `≤30d (${stats.exp30})`],
                ['60', `31–60d (${stats.exp60})`],
                ['90', `61–90d (${stats.exp90})`],
                ['low_stock', `Low Stock (${stats.low})`],
                ['quarantined', `Quarantined (${stats.quarantined})`],
              ] as [QuickFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 min-h-[36px] rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                  filter === key
                    ? 'bg-[#111C16] text-white border-[#111C16]'
                    : 'bg-white text-[#46584E] border-[#DFE7E2] hover:border-[#157A42]/50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Expired Safety Banner */}
          {stats.expired > 0 && filter === 'all' && (
            <div className="rounded-xl bg-red-700 text-white px-4 py-3 flex items-center justify-between gap-3 text-xs">
              <span className="flex items-center gap-2 font-semibold">
                <AlertOctagon className="w-4 h-4 shrink-0" />
                {stats.expired} expired batch{stats.expired > 1 ? 'es' : ''} detected — keep segregated from active dispensing shelves.
              </span>
              <button
                type="button"
                onClick={() => setFilter('expired')}
                className="px-2.5 py-1 rounded-lg bg-white text-red-900 font-bold whitespace-nowrap shrink-0"
              >
                View
              </button>
            </div>
          )}

          {/* Tablet/Desktop High-Contrast Data Table */}
          <div className="hidden md:block rounded-2xl border border-[#DFE7E2] bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#F5F8F6] border-b border-[#DFE7E2] text-[11px] font-bold text-[#46584E]">
                  <tr>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('name')}
                        className="inline-flex items-center gap-1 hover:text-[#111C16]"
                      >
                        Medicine & Pack
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3">Barcode / Batch</th>
                    <th className="px-3 py-3">Rack</th>
                    <th className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('expiry')}
                        className="inline-flex items-center gap-1 hover:text-[#111C16]"
                      >
                        Expiry Window
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('qty')}
                        className="inline-flex items-center gap-1 hover:text-[#111C16]"
                      >
                        Stock / Min
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3F0] text-xs">
                  {visibleBatches.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-sm text-[#697B71]">
                        No batches match this filter.
                      </td>
                    </tr>
                  ) : (
                    visibleBatches.map((b) => {
                      const canQuickAdjust = isPharmacistOrAdmin || b.batchStatus === 'active';
                      return (
                        <tr
                          key={b.id}
                          className={`hover:bg-[#F8FBF9] transition-colors ${
                            getExpiryWindow(b.expiryDate) === 'expired'
                              ? 'bg-red-50/40'
                              : getExpiryWindow(b.expiryDate) === '30'
                                ? 'bg-red-50/20'
                                : ''
                          }`}
                        >
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => setSelectedBatchId(b.id)}
                              className="text-left group"
                            >
                              <p className="text-[13px] font-bold text-[#111C16] group-hover:text-[#0E5A31] leading-snug">
                                {b.medicineName}
                                {b.prescriptionRequired && (
                                  <span className="ml-1.5 inline-block rounded bg-amber-100 border border-amber-400 px-1 py-0 text-[10px] font-bold text-amber-950">
                                    Rx
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-[#697B71]">
                                {b.dosageForm} · {b.packSize} · {formatINR(b.unitPrice)}
                              </p>
                            </button>
                          </td>
                          <td className="px-3 py-3 font-mono tabular-nums whitespace-nowrap">
                            <p className="font-bold text-[#111C16]">{b.batchCode}</p>
                            <p className="text-[11px] text-[#697B71]">{b.barcode}</p>
                          </td>
                          <td className="px-3 py-3 font-mono font-semibold text-[#111C16] whitespace-nowrap">
                            {b.rackLocation}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap space-y-1">
                            <ExpiryStatusBadge expiryDate={b.expiryDate} />
                            <p className="font-mono text-[11px] text-[#697B71] tabular-nums">
                              {b.expiryDate}
                            </p>
                          </td>
                          <td className="px-3 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {canQuickAdjust && (
                                <button
                                  type="button"
                                  disabled={b.quantity === 0}
                                  onClick={() => void handleAdjustQty(b, -1, 'Quick dispense')}
                                  aria-label={`Decrement ${b.medicineName}`}
                                  className="w-7 h-7 rounded-lg border border-[#DFE7E2] bg-white hover:bg-[#F5F8F6] flex items-center justify-center text-[#111C16] disabled:opacity-40"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                              )}
                              <span className="min-w-[56px] text-center font-mono tabular-nums">
                                <strong
                                  className={`text-sm ${
                                    isLowStock(b) ? 'text-amber-900' : 'text-[#111C16]'
                                  }`}
                                >
                                  {b.quantity}
                                </strong>
                                <span className="text-[#697B71]"> / {b.reorderThreshold}</span>
                              </span>
                              {canQuickAdjust && (
                                <button
                                  type="button"
                                  onClick={() => void handleAdjustQty(b, 1, 'Quick stock add')}
                                  aria-label={`Increment ${b.medicineName}`}
                                  className="w-7 h-7 rounded-lg border border-[#DFE7E2] bg-white hover:bg-[#E7F4EC] flex items-center justify-center text-[#0A4726]"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <StockHealthBadge batch={b} />
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setSelectedBatchId(b.id)}
                              className="px-3 h-8 rounded-lg border border-[#DFE7E2] bg-white hover:bg-[#E7F4EC] hover:border-[#157A42]/40 text-xs font-bold text-[#0A4726]"
                            >
                              Manage
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Stacked Scannable Cards (< md) */}
          <div className="md:hidden space-y-3">
            {visibleBatches.length === 0 ? (
              <div className="rounded-2xl border border-[#DFE7E2] p-8 text-center text-sm text-[#697B71]">
                No batches match this filter.
              </div>
            ) : (
              visibleBatches.map((b) => {
                const canQuickAdjust = isPharmacistOrAdmin || b.batchStatus === 'active';
                return (
                  <article
                    key={b.id}
                    className="rounded-2xl border border-[#DFE7E2] bg-white p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ExpiryStatusBadge expiryDate={b.expiryDate} />
                      <StockHealthBadge batch={b} />
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedBatchId(b.id)}
                      className="text-left w-full space-y-1"
                    >
                      <h3 className="text-[15px] font-bold text-[#111C16] leading-snug">
                        {b.medicineName}
                      </h3>
                      <p className="text-xs text-[#697B71]">
                        {b.dosageForm} · {b.packSize} · Rack{' '}
                        <span className="font-mono font-semibold text-[#111C16]">
                          {b.rackLocation}
                        </span>
                      </p>
                      <p className="font-mono text-xs text-[#46584E] tabular-nums">
                        {b.batchCode} · EAN {b.barcode} · Exp {b.expiryDate}
                      </p>
                    </button>

                    <div className="pt-2.5 border-t border-[#EEF3F0] flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5">
                        {canQuickAdjust && (
                          <button
                            type="button"
                            disabled={b.quantity === 0}
                            onClick={() => void handleAdjustQty(b, -1, 'Mobile dispense')}
                            className="w-10 h-10 rounded-xl border border-[#DFE7E2] flex items-center justify-center text-[#111C16] disabled:opacity-40"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                        )}
                        <span className="px-2 font-mono text-xs tabular-nums">
                          <strong className="text-sm text-[#111C16]">{b.quantity}</strong>
                          <span className="text-[#697B71]"> / {b.reorderThreshold}</span>
                        </span>
                        {canQuickAdjust && (
                          <button
                            type="button"
                            onClick={() => void handleAdjustQty(b, 1, 'Mobile stock add')}
                            className="w-10 h-10 rounded-xl border border-[#DFE7E2] bg-[#F3F9F5] flex items-center justify-center text-[#0A4726]"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedBatchId(b.id)}
                        className="px-4 min-h-[40px] rounded-xl bg-[#0E5A31] text-white text-xs font-bold"
                      >
                        Manage
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: REORDER QUEUE */}
      {subTab === 'reorder' && (
        <div className="space-y-3">
          {reorderQueue.length === 0 ? (
            <div className="rounded-2xl border border-[#DFE7E2] bg-[#F8FAF9] py-12 text-center text-sm text-[#697B71]">
              All batches are above reorder thresholds.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {reorderQueue.map((b) => {
                const recommendedOrder = Math.max(10, b.maxStock - b.quantity);
                return (
                  <article
                    key={b.id}
                    className="rounded-2xl border border-[#DFE7E2] bg-white p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StockHealthBadge batch={b} />
                        <ExpiryStatusBadge expiryDate={b.expiryDate} />
                      </div>
                      <h3 className="text-base font-bold text-[#111C16]">{b.medicineName}</h3>
                      <p className="text-xs text-[#46584E]">
                        {b.supplier} · Batch <span className="font-mono">{b.batchCode}</span>
                      </p>
                      <p className="font-mono text-xs text-[#111C16] tabular-nums">
                        On hand: <strong>{b.quantity}</strong> · Threshold: {b.reorderThreshold} ·
                        Suggested PO: <strong>{recommendedOrder} packs</strong>
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-[#EEF3F0]">
                      {isPharmacistOrAdmin ? (
                        <>
                          {b.reorderStatus !== 'ordered' && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleUpdateReorder(
                                  b,
                                  'ordered',
                                  `PO ordered (${recommendedOrder} packs) from ${b.supplier}`
                                )
                              }
                              className="flex-1 min-h-[40px] px-3 rounded-xl bg-sky-100 border border-sky-400 text-sky-950 text-xs font-bold"
                            >
                              Mark PO Ordered
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleReceiveRestock(b, recommendedOrder)}
                            className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#0E5A31] text-white text-xs font-bold"
                          >
                            Receive +{recommendedOrder}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSelectedBatchId(b.id)}
                          className="w-full min-h-[40px] rounded-xl border border-[#DFE7E2] text-xs font-bold text-[#111C16]"
                        >
                          Inspect Batch
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: AUDIT LOG */}
      {subTab === 'logs' && (
        <div className="rounded-2xl border border-[#DFE7E2] bg-white overflow-hidden">
          {logs.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#697B71]">
              No inventory adjustments logged yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#F5F8F6] border-b border-[#DFE7E2] text-[11px] font-bold text-[#46584E]">
                  <tr>
                    <th className="px-4 py-3">Batch & Medicine</th>
                    <th className="px-3 py-3">Action</th>
                    <th className="px-3 py-3 text-right">Delta / Qty</th>
                    <th className="px-3 py-3">Note</th>
                    <th className="px-4 py-3">Staff Member</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3F0]">
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#111C16]">{log.medicineName}</p>
                        <p className="font-mono text-[11px] text-[#697B71]">{log.batchCode}</p>
                      </td>
                      <td className="px-3 py-3 font-semibold text-[#0E5A31] whitespace-nowrap">
                        {log.action.replace('_', ' ')}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {log.delta !== 0 ? (
                          <span
                            className={`font-bold ${
                              log.delta > 0 ? 'text-[#0E5A31]' : 'text-amber-900'
                            }`}
                          >
                            {log.delta > 0 ? `+${log.delta}` : log.delta}
                          </span>
                        ) : (
                          '—'
                        )}{' '}
                        <span className="text-[#697B71]">(→ {log.newQuantity})</span>
                      </td>
                      <td className="px-3 py-3 text-[#46584E] max-w-xs">{log.note}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-semibold text-[#111C16]">{log.actorName}</p>
                        <p className="text-[11px] text-[#697B71]">{formatRoleLabel(log.actorRole)}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 4: STAFF ROLES (Admin Only) */}
      {subTab === 'staff' && isAdmin && (
        <div className="space-y-4">
          {/* Invite New Staff Member */}
          <div className="rounded-2xl border border-line bg-white p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">Invite Pharmacy Staff by Email</h2>
              <p className="text-xs text-[#526174]">
                Customers signing in with Google cannot access the Staff Portal. Only emails invited here can join your team.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="pharmacist@gmail.com"
                className="flex-1 h-11 px-3.5 rounded-xl border border-line text-sm text-[#0F172A] focus:outline-none focus:border-primary-900"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as StaffRole)}
                className="h-11 px-3 rounded-xl border border-line bg-white text-xs font-bold text-[#0F172A]"
              >
                <option value="pharmacist">Pharmacist</option>
                <option value="staff">Technician</option>
                <option value="admin">Owner / Admin</option>
              </select>
              <button
                type="button"
                disabled={inviteBusy || !inviteEmail.trim()}
                onClick={async () => {
                  if (!profile) return;
                  setInviteBusy(true);
                  setLoadError('');
                  try {
                    const inv = await createStaffInvite(inviteEmail, inviteRole, profile.uid);
                    setStaffInvites((prev) => [inv, ...prev.filter((i) => i.id !== inv.id)]);
                    setInviteEmail('');
                    onToast(`Invited ${inv.email} as ${formatRoleLabel(inv.role)}.`);
                  } catch (err) {
                    setLoadError(err instanceof Error ? err.message : 'Unable to send invite.');
                  } finally {
                    setInviteBusy(false);
                  }
                }}
                className="min-h-[44px] px-4 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold disabled:opacity-50"
              >
                Add Invite
              </button>
            </div>

            {staffInvites.length > 0 && (
              <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
                <p className="text-[11px] font-bold text-[#526174]">Invited Emails ({staffInvites.length})</p>
                <div className="divide-y divide-[#E2E8F0]">
                  {staffInvites.map((inv) => (
                    <div key={inv.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-[#0F172A] truncate">{inv.email}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <RoleBadge role={inv.role} />
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await deleteStaffInvite(inv.id);
                              setStaffInvites((prev) => prev.filter((i) => i.id !== inv.id));
                              onToast(`Removed invite for ${inv.email}.`, 'info');
                            } catch (err) {
                              setLoadError(err instanceof Error ? err.message : 'Unable to remove invite.');
                            }
                          }}
                          aria-label={`Remove invite for ${inv.email}`}
                          className="w-8 h-8 rounded-lg border border-line text-red-700 hover:bg-red-50 flex items-center justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#DFE7E2] bg-white overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DFE7E2] bg-[#F8FAF9]">
              <h2 className="text-sm font-bold text-[#111C16]">Active Staff Accounts & Role Permissions</h2>
              <p className="text-xs text-[#697B71]">
                Only Owners/Admins can promote verified staff accounts to Pharmacist or Admin.
              </p>
            </div>
            <div className="divide-y divide-[#EEF3F0]">
              {staffList.map((member) => {
                const isSelf = member.uid === profile?.uid;
                return (
                  <div
                    key={member.uid}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#111C16]">
                        {member.displayName} {isSelf && <span className="text-xs font-normal text-[#697B71]">(You)</span>}
                      </p>
                      <p className="font-mono text-xs text-[#697B71]">{member.email}</p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <RoleBadge role={member.role} />
                      {!isSelf && (
                        <select
                          value={member.role}
                          onChange={(e) =>
                            void handleRoleChange(member, e.target.value as StaffRole)
                          }
                          className="h-9 px-2.5 rounded-lg border border-[#DFE7E2] bg-white text-xs font-semibold text-[#111C16]"
                        >
                          <option value="staff">Technician</option>
                          <option value="pharmacist">Pharmacist</option>
                          <option value="admin">Owner / Admin</option>
                        </select>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modals & Sheets */}
      <BarcodeLookupModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        batches={batches}
        onMatch={handleBarcodeMatch}
      />

      <AddBatchModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onSave={handleCreateBatch}
      />

      <BatchInspectSheet
        batch={selectedBatch}
        role={role}
        onClose={() => setSelectedBatchId(null)}
        onAdjustQty={handleAdjustQty}
        onUpdateReorder={handleUpdateReorder}
        onReceiveRestock={handleReceiveRestock}
        onUpdateBatchStatus={handleUpdateStatus}
        onUpdateThresholdAndRack={handleUpdateThreshold}
        onDelete={handleDelete}
      />
        </>
      )}
    </div>
  );
}
