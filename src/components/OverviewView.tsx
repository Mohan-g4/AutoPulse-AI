import { Activity, AlertTriangle, CalendarCheck, CheckCircle2, Gauge } from 'lucide-react';
import { computeSubsystemBaseline } from '../lib/diagnostics';
import type {
  DiagnosticScanRecord,
  MaintenanceTaskRecord,
  RiskLevel,
  VehicleRecord,
} from '../lib/types';
import { LikeButton } from './LikeButton';
import { TelemetryTrendChart } from './TelemetryTrendChart';
import { VehicleImage } from './VehicleImage';

interface Props {
  vehicle: VehicleRecord | null;
  scans: DiagnosticScanRecord[];
  tasks: MaintenanceTaskRecord[];
  onNavigate: (tab: 'overview' | 'predictor' | 'triage' | 'maintenance' | 'fleet') => void;
  onAddVehicle: () => void;
  onSeedFleet: () => void;
  seeding: boolean;
}

export function RiskIndicator({ level }: { level: RiskLevel }) {
  if (level === 'critical') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
        <AlertTriangle className="w-3.5 h-3.5" />
        Critical
      </span>
    );
  }
  if (level === 'watch') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
        <Activity className="w-3.5 h-3.5" />
        Watch
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
      <CheckCircle2 className="w-3.5 h-3.5" />
      Nominal
    </span>
  );
}

export function OverviewView({
  vehicle,
  scans,
  tasks,
  onNavigate,
  onAddVehicle,
  onSeedFleet,
  seeding,
}: Props) {
  if (!vehicle) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-xl mx-auto my-12 space-y-4">
        <Gauge className="w-10 h-10 text-slate-400 mx-auto" />
        <h2 className="text-xl font-semibold text-slate-900">No vehicles registered yet</h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          Register your car to monitor OBD-II sensor telemetry, run AI fault predictions, and track preventive maintenance schedules, or load a sample 3-car fleet to explore immediately.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onAddVehicle}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
          >
            Register First Vehicle
          </button>
          <button
            type="button"
            onClick={onSeedFleet}
            disabled={seeding}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-50 transition-colors"
          >
            {seeding ? 'Loading Sample Fleet...' : 'Load Sample Fleet'}
          </button>
        </div>
      </div>
    );
  }

  const vehicleScans = scans
    .filter((s) => s.vehicleId === vehicle.id)
    .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  const latestScan = vehicleScans[0] ?? null;
  const openTasks = tasks.filter(
    (t) => t.vehicleId === vehicle.id && t.status !== 'completed',
  );

  const subsystems = latestScan
    ? computeSubsystemBaseline(latestScan).subsystems
    : [
        {
          subsystem: 'Engine' as const,
          healthPct: vehicle.healthScore,
          riskLevel: vehicle.riskLevel,
          primaryMetric: 'Awaiting scan',
          finding: 'Run an AI telemetry scan to evaluate live combustion and lubrication metrics.',
        },
        {
          subsystem: 'Cooling' as const,
          healthPct: vehicle.healthScore,
          riskLevel: vehicle.riskLevel,
          primaryMetric: 'Awaiting scan',
          finding: 'No cooling loop telemetry logged yet.',
        },
        {
          subsystem: 'Electrical' as const,
          healthPct: vehicle.healthScore,
          riskLevel: vehicle.riskLevel,
          primaryMetric: 'Awaiting scan',
          finding: 'No 12V charging bus reading logged yet.',
        },
        {
          subsystem: 'Brakes' as const,
          healthPct: vehicle.healthScore,
          riskLevel: vehicle.riskLevel,
          primaryMetric: 'Awaiting scan',
          finding: 'No brake pad depth reading logged yet.',
        },
        {
          subsystem: 'Transmission' as const,
          healthPct: vehicle.healthScore,
          riskLevel: vehicle.riskLevel,
          primaryMetric: 'Awaiting scan',
          finding: 'No drivetrain harmonic vibration logged yet.',
        },
      ];

  return (
    <div className="space-y-6">
      {/* Vehicle Spotlight & 4 KPI Strip */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-4 bg-slate-50 border-b lg:border-b-0 lg:border-r border-slate-200 flex items-center justify-center p-4">
            <VehicleImage
              kind={vehicle.bodyType}
              alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
              className="w-full h-44 lg:h-48 object-contain rounded-lg"
            />
          </div>

          <div className="lg:col-span-8 p-6 flex flex-col justify-between gap-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-3">
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                    {vehicle.year} {vehicle.make} {vehicle.model}
                  </h2>
                  <RiskIndicator level={vehicle.riskLevel} />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono">
                  <span>VIN {vehicle.vin}</span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{vehicle.bodyType}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    Next service {vehicle.nextServiceKm.toLocaleString()} km
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <LikeButton
                  storageKey={`vehicle_${vehicle.id}`}
                  variant="heart"
                  label="Like"
                />
                <button
                  type="button"
                  onClick={() => onNavigate('predictor')}
                  className="btn-motion px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  Run AI Fault Scan
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('triage')}
                  className="btn-motion px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  Triage Symptoms
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-100">
              <div>
                <p className="text-xs text-slate-500">Health Index</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {vehicle.healthScore}
                  <span className="text-sm font-normal text-slate-400">/100</span>
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Odometer</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {vehicle.mileageKm.toLocaleString()}
                  <span className="text-xs font-normal text-slate-400 ml-1">km</span>
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Predicted RUL</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {latestScan ? latestScan.estimatedRulDays : '—'}
                  {latestScan && (
                    <span className="text-xs font-normal text-slate-400 ml-1">days</span>
                  )}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Open Work Orders</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {openTasks.length}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Analytics Split: Trend + Scans vs Cutaway + Subsystem Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Health & Fault Risk Trajectory
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Computed across stored OBD-II diagnostic snapshots
                </p>
              </div>
            </div>
            <TelemetryTrendChart scans={vehicleScans} />
          </div>

          {/* Latest AI Fault Prediction Summary */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-slate-900">
                Latest AI Fault Diagnosis
              </h3>
              <div className="flex items-center gap-3">
                {latestScan && (
                  <LikeButton
                    storageKey={`scan_${latestScan.id}`}
                    label="Like Report"
                  />
                )}
                {latestScan && <RiskIndicator level={latestScan.riskLevel} />}
              </div>
            </div>

            {latestScan ? (
              <div className="space-y-4">
                <p className="text-sm text-slate-700 leading-relaxed">
                  {latestScan.aiSummary}
                </p>

                {latestScan.predictedFaults.length > 0 ? (
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <p className="text-xs font-semibold text-slate-700">
                      Predicted Mechanical Faults
                    </p>
                    <ul className="space-y-1.5">
                      {latestScan.predictedFaults.map((fault, i) => (
                        <li
                          key={i}
                          className="text-sm text-slate-800 flex items-start gap-2"
                        >
                          <span className="font-mono text-xs text-slate-400 mt-0.5">
                            0{i + 1}.
                          </span>
                          <span>{fault}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="text-xs text-emerald-700 font-medium pt-2 border-t border-slate-100">
                    No active mechanical faults predicted at current sensor baselines.
                  </p>
                )}

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-600 max-w-xl">
                    <strong className="text-slate-900 font-semibold">Recommended Action: </strong>
                    {latestScan.recommendedAction}
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('maintenance')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
                  >
                    <CalendarCheck className="w-3.5 h-3.5" />
                    View Maintenance Queue
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-6 text-center space-y-3">
                <p className="text-sm text-slate-500">
                  No diagnostic telemetry scans recorded for this vehicle yet.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('predictor')}
                  className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
                >
                  Run First AI Scan
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Cutaway Visual + 5-Subsystem Matrix */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="bg-slate-50 border-b border-slate-200">
            <VehicleImage
              kind="cutaway"
              alt="Vehicle mechanical subsystem cutaway"
              className="w-full h-44 object-cover"
            />
          </div>
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Subsystem Condition Matrix
              </h3>
              <span className="text-xs text-slate-500 font-mono">5 Assemblies</span>
            </div>

            <div className="divide-y divide-slate-100">
              {subsystems.map((sub) => {
                const barColor =
                  sub.riskLevel === 'critical'
                    ? 'bg-red-600'
                    : sub.riskLevel === 'watch'
                      ? 'bg-amber-500'
                      : 'bg-emerald-600';

                return (
                  <div key={sub.subsystem} className="py-3 first:pt-1 last:pb-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-900">
                        {sub.subsystem}
                      </span>
                      <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
                        <span className="text-slate-500">{sub.primaryMetric}</span>
                        <span className="font-semibold text-slate-900">
                          {sub.healthPct}%
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${barColor} rounded-full transition-all duration-300`}
                        style={{ width: `${sub.healthPct}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-500 leading-snug">{sub.finding}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
