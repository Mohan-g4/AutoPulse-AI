import React, { useEffect, useState } from 'react';
import { CalendarPlus, Cpu, RotateCcw } from 'lucide-react';
import {
  computeSubsystemBaseline,
  DTC_REFERENCE,
  TELEMETRY_PRESETS,
} from '../lib/diagnostics';
import type {
  AiDiagnosticReport,
  SuggestedMaintenanceItem,
  TelemetryInput,
  VehicleRecord,
} from '../lib/types';
import { LikeButton } from './LikeButton';
import { MechanicalLoader } from './MechanicalLoader';
import { RiskIndicator } from './OverviewView';

interface Props {
  vehicle: VehicleRecord | null;
  onScanSaved: (
    vehicle: VehicleRecord,
    telemetry: TelemetryInput,
    report: AiDiagnosticReport,
  ) => Promise<void>;
  onScheduleSuggested: (vehicle: VehicleRecord, item: SuggestedMaintenanceItem) => Promise<void>;
  onAddVehicle: () => void;
}

export function FaultPredictorView({
  vehicle,
  onScanSaved,
  onScheduleSuggested,
  onAddVehicle,
}: Props) {
  const [telemetry, setTelemetry] = useState<TelemetryInput>({
    mileageKm: vehicle?.mileageKm ?? 55000,
    ...TELEMETRY_PRESETS[0].telemetry,
  });
  const [customDtc, setCustomDtc] = useState('');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<AiDiagnosticReport | null>(null);
  const [scheduledTitles, setScheduledTitles] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (vehicle) {
      setTelemetry((prev) => ({ ...prev, mileageKm: vehicle.mileageKm }));
      setReport(null);
      setScheduledTitles({});
      setError(null);
    }
  }, [vehicle?.id]);

  if (!vehicle) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-lg mx-auto my-12 space-y-4">
        <Cpu className="w-9 h-9 text-slate-400 mx-auto" />
        <h2 className="text-lg font-semibold text-slate-900">Select or register a vehicle</h2>
        <p className="text-sm text-slate-600">
          Add a vehicle to your fleet before running sensor telemetry diagnostics and AI fault predictions.
        </p>
        <button
          type="button"
          onClick={onAddVehicle}
          className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
        >
          Register Vehicle
        </button>
      </div>
    );
  }

  const liveBaseline = computeSubsystemBaseline(telemetry);

  const toggleDtc = (code: string) => {
    setTelemetry((prev) => {
      const exists = prev.dtcCodes.includes(code);
      if (exists) {
        return { ...prev, dtcCodes: prev.dtcCodes.filter((c) => c !== code) };
      }
      if (prev.dtcCodes.length >= 10) return prev;
      return { ...prev, dtcCodes: [...prev.dtcCodes, code] };
    });
  };

  const handleAddCustomDtc = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customDtc.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,8}$/.test(cleaned)) {
      setError('Enter a valid 4–8 character OBD-II code such as P0420 or C0035.');
      return;
    }
    setError(null);
    if (!telemetry.dtcCodes.includes(cleaned) && telemetry.dtcCodes.length < 10) {
      setTelemetry((prev) => ({ ...prev, dtcCodes: [...prev.dtcCodes, cleaned] }));
    }
    setCustomDtc('');
  };

  const handleRunDiagnosis = async () => {
    setRunning(true);
    setError(null);
    setScheduledTitles({});
    try {
      const res = await fetch('/api/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vehicle: {
            year: vehicle.year,
            make: vehicle.make,
            model: vehicle.model,
          },
          telemetry,
        }),
      });
      const rawBody = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {};
      } catch {
        throw new Error(
          res.status === 404
            ? 'Diagnostic endpoint (/api/diagnose) was not found on this deployment. Push the latest /api folder to GitHub, add GEMINI_API_KEY in Vercel Environment Variables, and redeploy.'
            : `Unexpected server response (${res.status}): ${rawBody.slice(0, 120)}`,
        );
      }
      if (!res.ok) {
        throw new Error(
          typeof data.error === 'string' ? data.error : 'AI diagnostic request failed.',
        );
      }
      const typedReport = data as unknown as AiDiagnosticReport;
      setReport(typedReport);
      await onScanSaved(vehicle, telemetry, typedReport);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete AI prediction.';
      if (/failed to fetch|networkerror|load failed/i.test(msg)) {
        setError('Connection to the diagnostic server timed out or was interrupted. Please click Run AI Fault Prediction again.');
      } else {
        setError(msg);
      }
    } finally {
      setRunning(false);
    }
  };

  const sensorFields: {
    key: keyof Omit<TelemetryInput, 'dtcCodes'>;
    label: string;
    unit: string;
    min: number;
    max: number;
    step: number;
    nominal: string;
  }[] = [
    { key: 'engineTempC', label: 'Engine Coolant Temp', unit: '°C', min: 40, max: 145, step: 1, nominal: '85–98 °C' },
    { key: 'oilPressurePsi', label: 'Oil Pressure', unit: 'PSI', min: 5, max: 80, step: 1, nominal: '30–55 PSI' },
    { key: 'batteryVoltage', label: 'Battery / Bus Voltage', unit: 'V', min: 9.5, max: 16.0, step: 0.1, nominal: '13.2–14.4 V' },
    { key: 'coolantLevelPct', label: 'Coolant Level', unit: '%', min: 10, max: 100, step: 1, nominal: '80–100%' },
    { key: 'rpmIdle', label: 'Idle RPM', unit: 'RPM', min: 400, max: 2200, step: 10, nominal: '650–850 RPM' },
    { key: 'brakePadMm', label: 'Brake Pad Thickness', unit: 'mm', min: 0.5, max: 14, step: 0.1, nominal: '> 4.0 mm' },
    { key: 'vibrationRms', label: 'Chassis Vibration RMS', unit: 'mm/s', min: 0.2, max: 12, step: 0.1, nominal: '< 2.5 mm/s' },
    { key: 'fuelTrimPct', label: 'Long-Term Fuel Trim', unit: '%', min: -25, max: 25, step: 0.2, nominal: '±6.0%' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Workbench: Sensor Controls */}
      <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              OBD-II Sensor Telemetry Input
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {vehicle.year} {vehicle.make} {vehicle.model} · Live baseline risk {liveBaseline.overallRiskScore}%
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
            {TELEMETRY_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  setTelemetry((prev) => ({
                    ...preset.telemetry,
                    mileageKm: prev.mileageKm,
                  }))
                }
                className="btn-motion px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-white hover:text-slate-900 rounded-md whitespace-nowrap shrink-0"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label className="font-medium text-slate-700">Odometer Reading</label>
              <span className="font-mono tabular-nums text-slate-900 font-semibold">
                {telemetry.mileageKm.toLocaleString()} km
              </span>
            </div>
            <input
              type="number"
              min={0}
              max={2000000}
              value={telemetry.mileageKm}
              onChange={(e) =>
                setTelemetry((prev) => ({
                  ...prev,
                  mileageKm: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex items-end pb-1">
            <div className="w-full flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg">
              <span className="text-xs text-slate-600">Pre-scan Health Index</span>
              <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                {liveBaseline.healthScore}/100
              </span>
            </div>
          </div>

          {sensorFields.map((field) => (
            <div key={field.key} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-slate-700">{field.label}</label>
                <span className="font-mono tabular-nums text-slate-900 font-semibold">
                  {telemetry[field.key]} {field.unit}
                </span>
              </div>
              <input
                type="range"
                min={field.min}
                max={field.max}
                step={field.step}
                value={telemetry[field.key]}
                onChange={(e) =>
                  setTelemetry((prev) => ({
                    ...prev,
                    [field.key]: Number(e.target.value),
                  }))
                }
                className="w-full accent-slate-900 cursor-pointer"
              />
              <p className="text-[11px] text-slate-400 font-mono">
                Nominal {field.nominal}
              </p>
            </div>
          ))}
        </div>

        {/* OBD-II DTC Selector */}
        <div className="pt-4 border-t border-slate-100 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-700">
              Active OBD-II Diagnostic Trouble Codes ({telemetry.dtcCodes.length}/10)
            </p>
            {telemetry.dtcCodes.length > 0 && (
              <button
                type="button"
                onClick={() => setTelemetry((p) => ({ ...p, dtcCodes: [] }))}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900"
              >
                <RotateCcw className="w-3 h-3" />
                Clear codes
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {Object.entries(DTC_REFERENCE).map(([code, meta]) => {
              const active = telemetry.dtcCodes.includes(code);
              return (
                <button
                  key={code}
                  type="button"
                  title={meta.description}
                  onClick={() => toggleDtc(code)}
                  className={`btn-motion px-2.5 py-1.5 text-xs font-mono rounded-md border whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {code} · {meta.subsystem}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleAddCustomDtc} className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={customDtc}
              onChange={(e) => setCustomDtc(e.target.value)}
              placeholder="Add custom DTC (e.g. P0442)"
              maxLength={8}
              className="px-3 py-1.5 text-xs font-mono uppercase border border-slate-200 rounded-lg w-52 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
            >
              Add Code
            </button>
          </form>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="pt-2 flex items-center justify-between gap-4">
          <p className="text-xs text-slate-500">
            Saves diagnostic snapshot and updates vehicle health profile.
          </p>
          <button
            type="button"
            onClick={handleRunDiagnosis}
            disabled={running}
            className="btn-motion px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {running ? 'Analyzing Telemetry...' : 'Run AI Fault Prediction'}
          </button>
        </div>
      </section>

      {/* Right Column: AI Prediction Output */}
      <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900">
            AI Fault Prediction Report
          </h2>
          <div className="flex items-center gap-2.5">
            {report && (
              <LikeButton
                storageKey={`report_${vehicle.id}_${report.healthScore}_${report.estimatedRulDays}`}
                label="Like Report"
              />
            )}
            {report && <RiskIndicator level={report.riskLevel} />}
          </div>
        </div>

        {!report && !running && (
          <div className="py-12 text-center space-y-3 border border-dashed border-slate-200 rounded-lg bg-slate-50/50 px-5">
            <Cpu className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-medium text-slate-800">
              Ready to evaluate sensor telemetry
            </p>
            <p className="text-xs text-slate-500 leading-relaxed">
              Adjust sensor sliders or load a telemetry preset on the left, then click Run AI Fault Prediction to generate root-cause analysis, remaining useful life, and preventive work orders.
            </p>
          </div>
        )}

        {running && (
          <MechanicalLoader title="Running AI Fault Prediction" />
        )}

        {report && !running && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-lg">
              <div>
                <p className="text-[11px] text-slate-500">Health Index</p>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900">
                  {report.healthScore}/100
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Fault Risk</p>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900">
                  {report.overallRiskScore}%
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Est. RUL</p>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900">
                  {report.estimatedRulDays}d
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-700">Technical Correlation</p>
              <p className="text-sm text-slate-700 leading-relaxed">{report.aiSummary}</p>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-700">
                Predicted Faults ({report.predictedFaults.length})
              </p>
              {report.predictedFaults.length === 0 ? (
                <p className="text-xs text-emerald-700">
                  No mechanical failure vectors predicted under current readings.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {report.predictedFaults.map((fault, idx) => (
                    <li key={idx} className="text-sm text-slate-800 flex items-start gap-2">
                      <span className="font-mono text-xs text-slate-400 mt-0.5">
                        0{idx + 1}.
                      </span>
                      <span>{fault}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-1 pt-3 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-700">Immediate Guidance</p>
              <p className="text-sm text-slate-800">{report.recommendedAction}</p>
            </div>

            {report.suggestedTasks.length > 0 && (
              <div className="space-y-3 pt-3 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-700">
                  Recommended Preventive Work Orders
                </p>
                <div className="space-y-2.5">
                  {report.suggestedTasks.map((task, idx) => {
                    const isScheduled = Boolean(scheduledTitles[task.title]);
                    return (
                      <div
                        key={idx}
                        className="p-3 border border-slate-200 rounded-lg space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-medium text-slate-900">
                              {task.title}
                            </p>
                            <p className="text-xs text-slate-500 font-mono">
                              {task.subsystem} · {task.priority} · Est. ${task.estimatedCostUsd} · Due in {task.dueInDays}d
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={isScheduled}
                            onClick={async () => {
                              await onScheduleSuggested(vehicle, task);
                              setScheduledTitles((prev) => ({
                                ...prev,
                                [task.title]: true,
                              }));
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 disabled:bg-emerald-50 disabled:text-emerald-700 rounded-md transition-colors whitespace-nowrap shrink-0"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                            {isScheduled ? 'Scheduled' : 'Schedule'}
                          </button>
                        </div>
                        <p className="text-xs text-slate-600">{task.notes}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
