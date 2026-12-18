import React, { useState } from 'react';
import { Stethoscope } from 'lucide-react';
import type {
  DiagnosticScanRecord,
  SymptomTriageResult,
  VehicleRecord,
} from '../lib/types';
import { LikeButton } from './LikeButton';
import { MechanicalLoader } from './MechanicalLoader';
import { RiskIndicator } from './OverviewView';

interface Props {
  vehicle: VehicleRecord | null;
  latestScan: DiagnosticScanRecord | null;
  onAddVehicle: () => void;
}

const EXAMPLE_SYMPTOMS = [
  'Metallic squeal from front left wheel when braking below 35 km/h and slight steering pull.',
  'Rough idle at stoplights, faint sweet coolant odor after highway driving, heater blows lukewarm.',
  'Slow morning cranking, dashboard battery icon flickers at idle, and headlights dim slightly.',
];

export function SymptomTriageView({ vehicle, latestScan, onAddVehicle }: Props) {
  const [symptoms, setSymptoms] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SymptomTriageResult | null>(null);

  if (!vehicle) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-lg mx-auto my-12 space-y-4">
        <Stethoscope className="w-9 h-9 text-slate-400 mx-auto" />
        <h2 className="text-lg font-semibold text-slate-900">Select or register a vehicle</h2>
        <p className="text-sm text-slate-600">
          Add a vehicle first so symptom triage correlates driver observations with your car model and latest scan telemetry.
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (symptoms.trim().length < 5) {
      setError('Describe the symptom in at least 5 characters.');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/symptom-triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vehicle: {
            year: vehicle.year,
            make: vehicle.make,
            model: vehicle.model,
            mileageKm: vehicle.mileageKm,
          },
          symptoms: symptoms.trim(),
          latestScan: latestScan
            ? {
                engineTempC: latestScan.engineTempC,
                oilPressurePsi: latestScan.oilPressurePsi,
                batteryVoltage: latestScan.batteryVoltage,
                brakePadMm: latestScan.brakePadMm,
                vibrationRms: latestScan.vibrationRms,
                dtcCodes: latestScan.dtcCodes,
              }
            : null,
        }),
      });
      const rawBody = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {};
      } catch {
        throw new Error(
          res.status === 404
            ? 'Symptom triage endpoint (/api/symptom-triage) was not found on this deployment. Push the latest /api folder to GitHub, add GEMINI_API_KEY in Vercel Environment Variables, and redeploy.'
            : `Unexpected server response (${res.status}): ${rawBody.slice(0, 120)}`,
        );
      }
      if (!res.ok) {
        throw new Error(
          typeof data.error === 'string' ? data.error : 'Symptom triage request failed.',
        );
      }
      setResult(data as unknown as SymptomTriageResult);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to analyze symptoms.';
      if (/failed to fetch|networkerror|load failed/i.test(msg)) {
        setError('Connection to the diagnostic server timed out or was interrupted. Please click Analyze Symptoms again.');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Driver & Technician Symptom Triage
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Correlates noises, smells, vibrations, and drivability observations for {vehicle.year} {vehicle.make} {vehicle.model}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Observed Mechanical Symptoms
            </label>
            <textarea
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              rows={4}
              maxLength={1200}
              placeholder="Describe sounds, vibrations, warning lights, odors, or speed/temperature conditions..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-500">Quick symptom scenarios</p>
            <div className="space-y-1.5">
              {EXAMPLE_SYMPTOMS.map((ex, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSymptoms(ex)}
                  className="w-full text-left px-3 py-2 text-xs text-slate-600 bg-slate-50 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-slate-500">
              {latestScan
                ? `Correlating with latest scan (${latestScan.mileageKm.toLocaleString()} km)`
                : 'No prior scan attached'}
            </span>
            <button
              type="submit"
              disabled={loading}
              className="btn-motion px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {loading ? 'Diagnosing...' : 'Analyze Symptoms'}
            </button>
          </div>
        </form>
      </section>

      <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900">Triage Assessment</h2>
          <div className="flex items-center gap-2.5">
            {result && (
              <LikeButton
                storageKey={`triage_${vehicle.id}_${result.urgency}`}
                label="Like Assessment"
              />
            )}
            {result && <RiskIndicator level={result.urgency} />}
          </div>
        </div>

        {!result && !loading && (
          <div className="py-12 text-center border border-dashed border-slate-200 rounded-lg bg-slate-50/50 px-5 space-y-2">
            <Stethoscope className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-medium text-slate-800">
              Describe a symptom to begin AI triage
            </p>
            <p className="text-xs text-slate-500">
              Outputs likely mechanical causes, targeted bay inspection steps, and safe driving guidance.
            </p>
          </div>
        )}

        {loading && (
          <MechanicalLoader
            title="Running Mechanical Symptom Triage"
            stages={[
              'Mapping reported noises & vibration cues to assemblies...',
              'Correlating symptoms with stored OBD-II sensor telemetry...',
              'Assembling technician inspection checklist & safety guidance...',
            ]}
          />
        )}

        {result && !loading && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
              <span className="text-slate-600">
                Subsystems:{' '}
                <strong className="text-slate-900 font-semibold">
                  {result.likelySubsystems.join(' · ')}
                </strong>
              </span>
              <span className="font-mono text-slate-700">
                Window: {result.estimatedRepairWindow}
              </span>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">Probable Root Causes</p>
              <ul className="space-y-1.5">
                {result.probableCauses.map((cause, idx) => (
                  <li key={idx} className="text-sm text-slate-800 flex items-start gap-2">
                    <span className="font-mono text-xs text-slate-400 mt-0.5">
                      0{idx + 1}.
                    </span>
                    <span>{cause}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-700">Inspection Checklist</p>
              <ul className="space-y-1.5">
                {result.inspectionSteps.map((step, idx) => (
                  <li key={idx} className="text-sm text-slate-700 flex items-start gap-2">
                    <span className="font-mono text-xs text-slate-400 mt-0.5">-</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-1">
              <p className="text-xs font-semibold text-slate-700">Driving Safety Guidance</p>
              <p className="text-sm text-slate-800 leading-relaxed">
                {result.drivingGuidance}
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
