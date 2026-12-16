import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import {
  Car,
  Cpu,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Stethoscope,
  Wrench,
  X,
} from 'lucide-react';
import { FaultPredictorView } from './components/FaultPredictorView';
import { FleetView } from './components/FleetView';
import { LandingAuthView } from './components/LandingAuthView';
import { MaintenanceModal } from './components/MaintenanceModal';
import { MaintenanceView } from './components/MaintenanceView';
import { OverviewView } from './components/OverviewView';
import { SymptomTriageView } from './components/SymptomTriageView';
import { VehicleImage } from './components/VehicleImage';
import { VehicleModal } from './components/VehicleModal';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import { seedSampleFleet } from './lib/seedData';
import type {
  AiDiagnosticReport,
  DiagnosticScanRecord,
  MaintenancePriority,
  MaintenanceStatus,
  MaintenanceSubsystem,
  MaintenanceTaskRecord,
  SuggestedMaintenanceItem,
  TelemetryInput,
  VehicleBodyType,
  VehicleRecord,
} from './lib/types';

type ActiveTab = 'overview' | 'predictor' | 'triage' | 'maintenance' | 'fleet';

function timestampToMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof (ts as Timestamp).toMillis === 'function') {
    return (ts as Timestamp).toMillis();
  }
  return 0;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [vehicles, setVehicles] = useState<VehicleRecord[]>([]);
  const [scans, setScans] = useState<DiagnosticScanRecord[]>([]);
  const [tasks, setTasks] = useState<MaintenanceTaskRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<VehicleRecord | null>(null);
  const [taskModalOpen, setTaskModalOpen] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user) {
      setVehicles([]);
      setScans([]);
      setTasks([]);
      setDataLoading(false);
      return;
    }

    const uid = user.uid;
    setDataLoading(true);

    // Ensure private user profile document exists
    const ensureProfile = async () => {
      const profileRef = doc(db, 'users', uid);
      try {
        const snap = await getDoc(profileRef);
        if (!snap.exists()) {
          await setDoc(profileRef, {
            uid,
            displayName: (user.displayName || 'Fleet Operator').slice(0, 100),
            email: (user.email || 'user@example.com').slice(0, 160),
            createdAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
      }
    };
    void ensureProfile();

    const vehiclesQuery = query(
      collection(db, 'vehicles'),
      where('ownerId', '==', uid),
      limit(50),
    );
    const unsubVehicles = onSnapshot(
      vehiclesQuery,
      (snap) => {
        const rows: VehicleRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId),
            make: String(data.make),
            model: String(data.model),
            year: Number(data.year),
            vin: String(data.vin),
            bodyType: data.bodyType as VehicleBodyType,
            mileageKm: Number(data.mileageKm),
            healthScore: Number(data.healthScore),
            riskLevel: data.riskLevel,
            nextServiceKm: Number(data.nextServiceKm),
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        });
        setVehicles(rows);
        setSelectedVehicleId((prev) => {
          if (prev && rows.some((r) => r.id === prev)) return prev;
          return rows[0]?.id ?? null;
        });
        setDataLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'vehicles');
      },
    );

    const scansQuery = query(
      collection(db, 'diagnosticScans'),
      where('ownerId', '==', uid),
      limit(50),
    );
    const unsubScans = onSnapshot(
      scansQuery,
      (snap) => {
        const rows: DiagnosticScanRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId),
            vehicleId: String(data.vehicleId),
            mileageKm: Number(data.mileageKm),
            engineTempC: Number(data.engineTempC),
            oilPressurePsi: Number(data.oilPressurePsi),
            batteryVoltage: Number(data.batteryVoltage),
            coolantLevelPct: Number(data.coolantLevelPct),
            rpmIdle: Number(data.rpmIdle),
            brakePadMm: Number(data.brakePadMm),
            vibrationRms: Number(data.vibrationRms),
            fuelTrimPct: Number(data.fuelTrimPct),
            dtcCodes: Array.isArray(data.dtcCodes) ? data.dtcCodes.map(String) : [],
            overallRiskScore: Number(data.overallRiskScore),
            riskLevel: data.riskLevel,
            predictedFaults: Array.isArray(data.predictedFaults)
              ? data.predictedFaults.map(String)
              : [],
            aiSummary: String(data.aiSummary),
            recommendedAction: String(data.recommendedAction),
            estimatedRulDays: Number(data.estimatedRulDays),
            createdAtMs: timestampToMs(data.createdAt),
          };
        });
        setScans(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'diagnosticScans');
      },
    );

    const tasksQuery = query(
      collection(db, 'maintenanceTasks'),
      where('ownerId', '==', uid),
      limit(50),
    );
    const unsubTasks = onSnapshot(
      tasksQuery,
      (snap) => {
        const rows: MaintenanceTaskRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId),
            vehicleId: String(data.vehicleId),
            title: String(data.title),
            subsystem: data.subsystem as MaintenanceSubsystem,
            priority: data.priority as MaintenancePriority,
            status: data.status as MaintenanceStatus,
            dueMileageKm: Number(data.dueMileageKm),
            dueDate: String(data.dueDate),
            estimatedCostUsd: Number(data.estimatedCostUsd),
            notes: String(data.notes ?? ''),
            createdAtMs: timestampToMs(data.createdAt),
            updatedAtMs: timestampToMs(data.updatedAt),
          };
        });
        setTasks(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'maintenanceTasks');
      },
    );

    return () => {
      unsubVehicles();
      unsubScans();
      unsubTasks();
    };
  }, [authReady, user?.uid]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      if (code === 'auth/unauthorized-domain' || msg.includes('auth/unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setAuthError(
          `Domain "${host}" is not authorized for Firebase Google Sign-In. Add "${host}" in Firebase Console -> Authentication -> Settings -> Authorized domains.`,
        );
      } else {
        setAuthError(msg);
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const activeVehicle = useMemo(
    () => vehicles.find((v) => v.id === selectedVehicleId) ?? vehicles[0] ?? null,
    [vehicles, selectedVehicleId],
  );

  const latestActiveScan = useMemo(() => {
    if (!activeVehicle) return null;
    return (
      scans
        .filter((s) => s.vehicleId === activeVehicle.id)
        .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0))[0] ?? null
    );
  }, [scans, activeVehicle]);

  const handleSeedFleet = async () => {
    if (!user || seeding) return;
    setSeeding(true);
    try {
      await seedSampleFleet(user.uid);
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveVehicle = async (values: {
    make: string;
    model: string;
    year: number;
    vin: string;
    bodyType: VehicleBodyType;
    mileageKm: number;
    nextServiceKm: number;
  }) => {
    if (!user) return;
    if (editingVehicle) {
      const ref = doc(db, 'vehicles', editingVehicle.id);
      try {
        await updateDoc(ref, {
          ...values,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `vehicles/${editingVehicle.id}`);
      }
    } else {
      const ref = doc(collection(db, 'vehicles'));
      try {
        await setDoc(ref, {
          ownerId: user.uid,
          ...values,
          healthScore: 95,
          riskLevel: 'nominal',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setSelectedVehicleId(ref.id);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `vehicles/${ref.id}`);
      }
    }
  };

  const handleDeleteVehicle = async (vehicleId: string) => {
    if (!user) return;
    const relatedScans = scans.filter((s) => s.vehicleId === vehicleId);
    const relatedTasks = tasks.filter((t) => t.vehicleId === vehicleId);

    for (const s of relatedScans) {
      try {
        await deleteDoc(doc(db, 'diagnosticScans', s.id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `diagnosticScans/${s.id}`);
      }
    }
    for (const t of relatedTasks) {
      try {
        await deleteDoc(doc(db, 'maintenanceTasks', t.id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `maintenanceTasks/${t.id}`);
      }
    }
    try {
      await deleteDoc(doc(db, 'vehicles', vehicleId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `vehicles/${vehicleId}`);
    }
  };

  const handleScanSaved = async (
    vehicle: VehicleRecord,
    telemetry: TelemetryInput,
    report: AiDiagnosticReport,
  ) => {
    if (!user) return;
    const scanRef = doc(collection(db, 'diagnosticScans'));
    try {
      await setDoc(scanRef, {
        ownerId: user.uid,
        vehicleId: vehicle.id,
        mileageKm: telemetry.mileageKm,
        engineTempC: telemetry.engineTempC,
        oilPressurePsi: telemetry.oilPressurePsi,
        batteryVoltage: telemetry.batteryVoltage,
        coolantLevelPct: telemetry.coolantLevelPct,
        rpmIdle: telemetry.rpmIdle,
        brakePadMm: telemetry.brakePadMm,
        vibrationRms: telemetry.vibrationRms,
        fuelTrimPct: telemetry.fuelTrimPct,
        dtcCodes: telemetry.dtcCodes,
        overallRiskScore: report.overallRiskScore,
        riskLevel: report.riskLevel,
        predictedFaults: report.predictedFaults,
        aiSummary: report.aiSummary,
        recommendedAction: report.recommendedAction,
        estimatedRulDays: report.estimatedRulDays,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `diagnosticScans/${scanRef.id}`);
    }

    const vehicleRef = doc(db, 'vehicles', vehicle.id);
    try {
      await updateDoc(vehicleRef, {
        mileageKm: telemetry.mileageKm,
        healthScore: report.healthScore,
        riskLevel: report.riskLevel,
        nextServiceKm: Math.max(vehicle.nextServiceKm, telemetry.mileageKm + 5000),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `vehicles/${vehicle.id}`);
    }
  };

  const handleCreateTask = async (values: {
    vehicleId: string;
    title: string;
    subsystem: MaintenanceSubsystem;
    priority: MaintenancePriority;
    dueMileageKm: number;
    dueDate: string;
    estimatedCostUsd: number;
    notes: string;
  }) => {
    if (!user) return;
    const ref = doc(collection(db, 'maintenanceTasks'));
    try {
      await setDoc(ref, {
        ownerId: user.uid,
        ...values,
        status: 'scheduled',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `maintenanceTasks/${ref.id}`);
    }
  };

  const handleScheduleSuggested = async (
    vehicle: VehicleRecord,
    item: SuggestedMaintenanceItem,
  ) => {
    const targetDate = new Date(Date.now() + Math.max(1, item.dueInDays) * 86400000)
      .toISOString()
      .slice(0, 10);

    await handleCreateTask({
      vehicleId: vehicle.id,
      title: item.title.slice(0, 120),
      subsystem: item.subsystem,
      priority: item.priority,
      dueMileageKm: vehicle.mileageKm + Math.max(0, item.dueInKm),
      dueDate: targetDate,
      estimatedCostUsd: Math.max(0, item.estimatedCostUsd),
      notes: item.notes.slice(0, 500),
    });
  };

  const handleUpdateTaskStatus = async (
    task: MaintenanceTaskRecord,
    nextStatus: MaintenanceStatus,
  ) => {
    const ref = doc(db, 'maintenanceTasks', task.id);
    try {
      await updateDoc(ref, {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `maintenanceTasks/${task.id}`);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      await deleteDoc(doc(db, 'maintenanceTasks', taskId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `maintenanceTasks/${taskId}`);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="space-y-3 w-64">
          <div className="h-5 bg-slate-200 rounded animate-pulse" />
          <div className="h-3 bg-slate-200 rounded w-2/3 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LandingAuthView
        onSignIn={handleSignIn}
        loading={authLoading}
        authError={authError}
      />
    );
  }

  const navItems: { id: ActiveTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'predictor', label: 'AI Fault Predictor', icon: Cpu },
    { id: 'triage', label: 'Symptom Triage', icon: Stethoscope },
    { id: 'maintenance', label: 'Maintenance', icon: Wrench },
    { id: 'fleet', label: 'Fleet Vehicles', icon: Car },
  ];

  const activeTabLabel = navItems.find((n) => n.id === activeTab)?.label ?? 'Overview';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex relative isolate">
      <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden" aria-hidden="true">
        <VehicleImage
          kind="backdrop"
          alt="Automotive diagnostic bay background"
          className="w-full h-full object-cover opacity-15"
        />
        <div className="absolute inset-0 bg-[#F8FAFC]/88" />
      </div>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white/95 backdrop-blur-sm border-r border-slate-200">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            AutoPulse AI
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`btn-motion w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}

          {vehicles.length > 0 && (
            <div className="pt-6 mt-6 border-t border-slate-100 space-y-1.5">
              <p className="px-3 text-[11px] font-semibold text-slate-400">
                Active Vehicle
              </p>
              {vehicles.map((v) => {
                const selected = activeVehicle?.id === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVehicleId(v.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors flex items-center justify-between gap-2 ${
                      selected
                        ? 'bg-slate-100 text-slate-900 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span className="truncate">
                      {v.year} {v.make} {v.model}
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
                      {v.healthScore}%
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-slate-200 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-900 truncate">
              {user.displayName || 'Fleet Operator'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            aria-label="Sign out"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative w-64 bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="text-base font-bold text-slate-900">AutoPulse AI</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation"
                className="p-2 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 flex items-center justify-between">
              <span className="text-xs text-slate-700 truncate">{user.email}</span>
              <button
                type="button"
                onClick={handleSignOut}
                className="text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 min-w-0 truncate">
              <span className="hidden sm:inline">Fleet</span>
              {activeVehicle && (
                <>
                  <span className="hidden sm:inline" aria-hidden="true">/</span>
                  <span className="font-medium text-slate-700 truncate">
                    {activeVehicle.year} {activeVehicle.make} {activeVehicle.model}
                  </span>
                </>
              )}
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 truncate">{activeTabLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {vehicles.length > 1 && (
              <select
                value={activeVehicle?.id ?? ''}
                onChange={(e) => setSelectedVehicleId(e.target.value)}
                aria-label="Select active vehicle"
                className="hidden md:block px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg max-w-[200px]"
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.year} {v.make} {v.model}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingVehicle(null);
                setVehicleModalOpen(true);
              }}
              className="btn-motion inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Vehicle
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {dataLoading ? (
            <div className="space-y-6">
              <div className="h-52 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
                <div className="lg:col-span-5 h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  vehicle={activeVehicle}
                  scans={scans}
                  tasks={tasks}
                  onNavigate={setActiveTab}
                  onAddVehicle={() => {
                    setEditingVehicle(null);
                    setVehicleModalOpen(true);
                  }}
                  onSeedFleet={handleSeedFleet}
                  seeding={seeding}
                />
              )}

              {activeTab === 'predictor' && (
                <FaultPredictorView
                  vehicle={activeVehicle}
                  onScanSaved={handleScanSaved}
                  onScheduleSuggested={handleScheduleSuggested}
                  onAddVehicle={() => {
                    setEditingVehicle(null);
                    setVehicleModalOpen(true);
                  }}
                />
              )}

              {activeTab === 'triage' && (
                <SymptomTriageView
                  vehicle={activeVehicle}
                  latestScan={latestActiveScan}
                  onAddVehicle={() => {
                    setEditingVehicle(null);
                    setVehicleModalOpen(true);
                  }}
                />
              )}

              {activeTab === 'maintenance' && (
                <MaintenanceView
                  vehicles={vehicles}
                  selectedVehicleId={activeVehicle?.id ?? null}
                  tasks={tasks}
                  onAddTask={() => setTaskModalOpen(true)}
                  onUpdateStatus={handleUpdateTaskStatus}
                  onDeleteTask={handleDeleteTask}
                />
              )}

              {activeTab === 'fleet' && (
                <FleetView
                  vehicles={vehicles}
                  selectedVehicleId={activeVehicle?.id ?? null}
                  onSelectVehicle={(id) => {
                    setSelectedVehicleId(id);
                    setActiveTab('overview');
                  }}
                  onAddVehicle={() => {
                    setEditingVehicle(null);
                    setVehicleModalOpen(true);
                  }}
                  onEditVehicle={(car) => {
                    setEditingVehicle(car);
                    setVehicleModalOpen(true);
                  }}
                  onDeleteVehicle={handleDeleteVehicle}
                  onSeedFleet={handleSeedFleet}
                  seeding={seeding}
                />
              )}
            </>
          )}
        </main>
      </div>

      {vehicleModalOpen && (
        <VehicleModal
          initial={editingVehicle}
          onClose={() => {
            setVehicleModalOpen(false);
            setEditingVehicle(null);
          }}
          onSave={handleSaveVehicle}
        />
      )}

      {taskModalOpen && (
        <MaintenanceModal
          vehicles={vehicles}
          defaultVehicleId={activeVehicle?.id ?? ''}
          onClose={() => setTaskModalOpen(false)}
          onSave={handleCreateTask}
        />
      )}
    </div>
  );
}
