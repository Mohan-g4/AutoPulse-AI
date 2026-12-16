import { ArrowRight, ShieldCheck } from 'lucide-react';
import { VehicleImage } from './VehicleImage';

interface Props {
  onSignIn: () => void;
  loading: boolean;
  authError: string | null;
}

export function LandingAuthView({ onSignIn, loading, authError }: Props) {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col relative isolate">
      <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden" aria-hidden="true">
        <VehicleImage
          kind="backdrop"
          alt="Automotive diagnostic bay backdrop"
          className="w-full h-full object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#F8FAFC]/85 via-[#F8FAFC]/88 to-[#F8FAFC]/95" />
      </div>

      <header className="border-b border-slate-200 bg-white/90 backdrop-blur-sm">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            AutoPulse AI
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#telemetry" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Telemetry
            </a>
            <a href="#prediction" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Fault Prediction
            </a>
            <a href="#maintenance" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Maintenance
            </a>
            <a href="#triage" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Symptom Triage
            </a>
          </nav>
          <div className="shrink-0">
            <button
              type="button"
              onClick={onSignIn}
              disabled={loading}
              className="btn-motion px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {loading ? 'Signing in...' : 'Sign in with Google'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-6 py-12 lg:py-16 space-y-12">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-sm font-medium text-blue-700">
              Predictive Automotive Diagnostics
            </p>
            <h1 className="text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]">
              Detect mechanical faults before components fail on the road
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              AutoPulse AI evaluates live OBD-II sensor telemetry, diagnostic trouble codes, and harmonic vibration readings to forecast subsystem wear, calculate remaining useful life, and schedule preventive repairs.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={onSignIn}
                disabled={loading}
                className="btn-motion group inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {loading ? 'Connecting...' : 'Sign in with Google'}
                <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" />
              </button>
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Private fleet workspace synced with cloud storage
              </span>
            </div>
            {authError && (
              <p className="text-sm text-red-600 font-medium">{authError}</p>
            )}
          </div>

          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden flex items-center justify-center">
            <VehicleImage
              kind="cutaway"
              alt="Isometric automotive powertrain, cooling, electrical, and braking cutaway diagram"
              className="w-full h-full object-cover min-h-[280px]"
            />
          </div>
        </section>

        <section
          id="telemetry"
          className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-200"
        >
          <div id="prediction" className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
            <h2 className="text-base font-semibold text-slate-900">
              01. Multi-Sensor Anomaly Scoring
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Correlates coolant temperature, oil pressure, fuel trim, 12V bus voltage, brake pad depth, and drivetrain vibration across five subsystems.
            </p>
          </div>
          <div id="triage" className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
            <h2 className="text-base font-semibold text-slate-900">
              02. AI Root-Cause & RUL Forecast
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Predicts probable mechanical faults, estimates Remaining Useful Life in days, and triages driver-reported noises or drivability symptoms.
            </p>
          </div>
          <div id="maintenance" className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
            <h2 className="text-base font-semibold text-slate-900">
              03. Automated Work Order Ledger
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Converts AI recommendations directly into prioritized maintenance work orders with target mileage, dates, and cost tracking.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
