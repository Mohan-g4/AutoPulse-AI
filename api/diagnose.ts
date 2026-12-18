import { GoogleGenAI } from '@google/genai';

interface ApiRequest {
  method?: string;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
}

interface TelemetryInput {
  mileageKm: number;
  engineTempC: number;
  oilPressurePsi: number;
  batteryVoltage: number;
  coolantLevelPct: number;
  rpmIdle: number;
  brakePadMm: number;
  vibrationRms: number;
  fuelTrimPct: number;
  dtcCodes: string[];
}

type RiskLevel = 'nominal' | 'watch' | 'critical';
type MaintenanceSubsystem =
  | 'Engine'
  | 'Cooling'
  | 'Electrical'
  | 'Brakes'
  | 'Transmission'
  | 'General';

const DTC_REF: Record<string, string> = {
  P0300: 'Random or multiple cylinder misfire detected',
  P0301: 'Cylinder 1 misfire detected',
  P0128: 'Coolant thermostat temperature below regulating threshold',
  P0217: 'Engine coolant over-temperature condition',
  P0562: 'System voltage low (alternator or battery degradation)',
  P0171: 'System too lean (bank 1 air-fuel imbalance)',
  P0420: 'Catalyst system efficiency below threshold',
  P0700: 'Transmission control system malfunction indicator',
  C0035: 'Left front wheel speed sensor / ABS circuit fault',
  U0100: 'Lost communication with ECM/PCM control module',
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function isTransient(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  if (status === 429 || (status !== undefined && status >= 500)) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return /\b(503|502|504|429)\b|high demand|UNAVAILABLE|overloaded|RESOURCE_EXHAUSTED/i.test(msg);
}

function getErrStatus(err: unknown): number {
  const status = (err as { status?: number })?.status;
  if (typeof status === 'number' && status >= 400 && status <= 599) return status;
  const msg = err instanceof Error ? err.message : String(err);
  if (/\b503\b|high demand|UNAVAILABLE/i.test(msg)) return 503;
  if (/\b429\b|RESOURCE_EXHAUSTED/i.test(msg)) return 429;
  return 500;
}

function sanitizeTelemetry(raw: unknown): TelemetryInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const num = (k: string, min: number, max: number): number | null => {
    const v = Number(r[k]);
    return Number.isFinite(v) && v >= min && v <= max ? v : null;
  };
  const mileageKm = num('mileageKm', 0, 2000000);
  const engineTempC = num('engineTempC', -40, 200);
  const oilPressurePsi = num('oilPressurePsi', 0, 150);
  const batteryVoltage = num('batteryVoltage', 0, 30);
  const coolantLevelPct = num('coolantLevelPct', 0, 100);
  const rpmIdle = num('rpmIdle', 0, 10000);
  const brakePadMm = num('brakePadMm', 0, 30);
  const vibrationRms = num('vibrationRms', 0, 50);
  const fuelTrimPct = num('fuelTrimPct', -50, 50);
  if (
    mileageKm === null ||
    engineTempC === null ||
    oilPressurePsi === null ||
    batteryVoltage === null ||
    coolantLevelPct === null ||
    rpmIdle === null ||
    brakePadMm === null ||
    vibrationRms === null ||
    fuelTrimPct === null
  ) {
    return null;
  }
  const dtcCodes = Array.isArray(r.dtcCodes)
    ? r.dtcCodes
        .filter((c): c is string => typeof c === 'string')
        .map((c) => c.trim().toUpperCase())
        .filter((c) => /^[A-Z0-9]{4,8}$/.test(c))
        .slice(0, 10)
    : [];
  return {
    mileageKm,
    engineTempC,
    oilPressurePsi,
    batteryVoltage,
    coolantLevelPct,
    rpmIdle,
    brakePadMm,
    vibrationRms,
    fuelTrimPct,
    dtcCodes,
  };
}

function computeBaseline(t: TelemetryInput) {
  let enginePenalty = 0;
  if (t.engineTempC > 102) enginePenalty += Math.min(35, (t.engineTempC - 102) * 2.2);
  if (t.oilPressurePsi < 28) enginePenalty += Math.min(40, (28 - t.oilPressurePsi) * 3.1);
  if (t.rpmIdle > 950 || t.rpmIdle < 550) enginePenalty += 14;
  if (Math.abs(t.fuelTrimPct) > 8) enginePenalty += Math.min(20, (Math.abs(t.fuelTrimPct) - 8) * 1.8);
  if (t.dtcCodes.some((c) => ['P0300', 'P0301', 'P0171', 'P0420'].includes(c))) enginePenalty += 22;
  const engineHealth = Math.round(clamp(100 - enginePenalty, 8, 100));

  let coolingPenalty = 0;
  if (t.coolantLevelPct < 75) coolingPenalty += Math.min(45, (75 - t.coolantLevelPct) * 1.1);
  if (t.engineTempC > 100) coolingPenalty += Math.min(40, (t.engineTempC - 100) * 2.3);
  if (t.dtcCodes.some((c) => ['P0128', 'P0217'].includes(c))) coolingPenalty += 24;
  const coolingHealth = Math.round(clamp(100 - coolingPenalty, 10, 100));

  let elecPenalty = 0;
  if (t.batteryVoltage < 12.4) elecPenalty += Math.min(48, (12.4 - t.batteryVoltage) * 35);
  if (t.batteryVoltage > 15.0) elecPenalty += 25;
  if (t.dtcCodes.some((c) => ['P0562', 'U0100'].includes(c))) elecPenalty += 25;
  const electricalHealth = Math.round(clamp(100 - elecPenalty, 10, 100));

  let brakePenalty = 0;
  if (t.brakePadMm < 5.0) brakePenalty += Math.min(72, (5.0 - t.brakePadMm) * 18);
  if (t.vibrationRms > 3.5) brakePenalty += Math.min(20, (t.vibrationRms - 3.5) * 4);
  if (t.dtcCodes.includes('C0035')) brakePenalty += 22;
  const brakesHealth = Math.round(clamp(100 - brakePenalty, 8, 100));

  let transPenalty = 0;
  if (t.vibrationRms > 3.0) transPenalty += Math.min(55, (t.vibrationRms - 3.0) * 11);
  if (t.rpmIdle > 1000) transPenalty += 12;
  if (t.dtcCodes.includes('P0700')) transPenalty += 35;
  const transHealth = Math.round(clamp(100 - transPenalty, 12, 100));

  const toLevel = (h: number): RiskLevel => (h >= 78 ? 'nominal' : h >= 55 ? 'watch' : 'critical');
  const subsystems: {
    subsystem: MaintenanceSubsystem;
    healthPct: number;
    riskLevel: RiskLevel;
    primaryMetric: string;
    finding: string;
  }[] = [
    {
      subsystem: 'Engine',
      healthPct: engineHealth,
      riskLevel: toLevel(engineHealth),
      primaryMetric: `${t.oilPressurePsi.toFixed(0)} PSI · ${t.fuelTrimPct >= 0 ? '+' : ''}${t.fuelTrimPct.toFixed(1)}% trim`,
      finding:
        engineHealth >= 78
          ? 'Combustion stability and oil pressure within factory tolerance.'
          : 'Abnormal combustion trim or oil lubrication drop detected.',
    },
    {
      subsystem: 'Cooling',
      healthPct: coolingHealth,
      riskLevel: toLevel(coolingHealth),
      primaryMetric: `${t.engineTempC.toFixed(0)} °C · ${t.coolantLevelPct.toFixed(0)}% level`,
      finding:
        coolingHealth >= 78
          ? 'Thermal dissipation and coolant reserve nominal.'
          : 'Elevated operating temperature or coolant loop depletion.',
    },
    {
      subsystem: 'Electrical',
      healthPct: electricalHealth,
      riskLevel: toLevel(electricalHealth),
      primaryMetric: `${t.batteryVoltage.toFixed(1)} V bus`,
      finding:
        electricalHealth >= 78
          ? 'Alternator charging ripple and resting bus voltage stable.'
          : 'Charging bus under-voltage or module voltage instability.',
    },
    {
      subsystem: 'Brakes',
      healthPct: brakesHealth,
      riskLevel: toLevel(brakesHealth),
      primaryMetric: `${t.brakePadMm.toFixed(1)} mm pad`,
      finding:
        brakesHealth >= 78
          ? 'Friction material depth adequate for normal stopping distances.'
          : 'Friction pad thickness approaching minimum safe threshold.',
    },
    {
      subsystem: 'Transmission',
      healthPct: transHealth,
      riskLevel: toLevel(transHealth),
      primaryMetric: `${t.vibrationRms.toFixed(1)} mm/s RMS`,
      finding:
        transHealth >= 78
          ? 'Drivetrain harmonic vibration within nominal damping envelope.'
          : 'Elevated harmonic vibration suggesting mount, axle, or shift wear.',
    },
  ];

  const minSub = Math.min(...subsystems.map((s) => s.healthPct));
  const avgSub = subsystems.reduce((sum, s) => sum + s.healthPct, 0) / subsystems.length;
  const healthScore = Math.round(avgSub * 0.65 + minSub * 0.35);
  const overallRiskScore = Math.round(clamp(100 - healthScore, 0, 100));
  const riskLevel: RiskLevel =
    healthScore >= 78 && t.dtcCodes.length === 0
      ? 'nominal'
      : healthScore >= 55
        ? 'watch'
        : 'critical';

  return { overallRiskScore, healthScore, riskLevel, subsystems };
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is missing in Vercel Environment Variables. Add it in Vercel Project Settings and redeploy.',
    });
    return;
  }

  const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) ?? {};
  const telemetry = sanitizeTelemetry((body as Record<string, unknown>).telemetry);
  if (!telemetry) {
    res.status(400).json({ error: 'Invalid telemetry parameters provided.' });
    return;
  }

  const vehicle = (body as Record<string, unknown>).vehicle as Record<string, unknown> | undefined;
  const vehicleLabel = vehicle
    ? `${Number(vehicle.year) || ''} ${String(vehicle.make || '').slice(0, 40)} ${String(vehicle.model || '').slice(0, 50)}`.trim()
    : 'Passenger Vehicle';

  const baseline = computeBaseline(telemetry);
  const dtcDetails = telemetry.dtcCodes.map((code) => ({
    code,
    known: DTC_REF[code] ?? 'Diagnostic trouble code reported by ECU',
  }));

  const prompt = `Analyze the following passenger vehicle OBD-II & sensor telemetry and produce a predictive fault diagnosis and maintenance forecast.

Vehicle: ${vehicleLabel}
Odometer: ${telemetry.mileageKm} km
Sensor Readings:
- Engine Coolant Temperature: ${telemetry.engineTempC} °C (Nominal: 85-98 °C)
- Oil Pressure: ${telemetry.oilPressurePsi} PSI (Nominal: 30-55 PSI)
- Battery / Charging Voltage: ${telemetry.batteryVoltage} V (Nominal: 13.2-14.4 V running, >=12.5 V resting)
- Coolant Reservoir Level: ${telemetry.coolantLevelPct}% (Nominal: 80-100%)
- Idle RPM: ${telemetry.rpmIdle} RPM (Nominal: 650-850 RPM)
- Brake Pad Remaining Thickness: ${telemetry.brakePadMm} mm (Replace below 3.0 mm)
- Chassis/Drivetrain Vibration RMS: ${telemetry.vibrationRms} mm/s (Nominal: <2.5 mm/s)
- Long-Term Fuel Trim: ${telemetry.fuelTrimPct}% (Nominal: -6% to +6%)
- Active OBD-II DTC Codes: ${dtcDetails.length > 0 ? JSON.stringify(dtcDetails) : 'None'}

Computed Baseline Subsystems:
${JSON.stringify(baseline.subsystems)}

Return accurate, mechanically grounded fault predictions, remaining useful life (RUL) in days before a likely failure or mandatory service, concise diagnostic reasoning, and actionable preventive maintenance tasks.`;

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const schema = {
    type: 'object',
    properties: {
      estimatedRulDays: { type: 'integer' },
      predictedFaults: { type: 'array', items: { type: 'string' } },
      aiSummary: { type: 'string' },
      recommendedAction: { type: 'string' },
      suggestedTasks: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            subsystem: {
              type: 'string',
              enum: ['Engine', 'Cooling', 'Electrical', 'Brakes', 'Transmission', 'General'],
            },
            priority: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
            dueInKm: { type: 'integer' },
            dueInDays: { type: 'integer' },
            estimatedCostUsd: { type: 'integer' },
            notes: { type: 'string' },
          },
          required: ['title', 'subsystem', 'priority', 'dueInKm', 'dueInDays', 'estimatedCostUsd', 'notes'],
        },
      },
    },
    required: ['estimatedRulDays', 'predictedFaults', 'aiSummary', 'recommendedAction', 'suggestedTasks'],
  };

  const sys =
    'You are a senior automotive diagnostic engineer and predictive maintenance specialist. Provide concise, mechanically accurate, non-alarmist fault predictions grounded strictly in the telemetry values provided.';

  try {
    const withTimeout = <T>(p: Promise<T>, ms: number, label: string): Promise<T> =>
      new Promise<T>((resolve, reject) => {
        const t = setTimeout(() => reject(new Error(`${label} timed out (503 high demand)`)), ms);
        p.then(
          (v) => {
            clearTimeout(t);
            resolve(v);
          },
          (e) => {
            clearTimeout(t);
            reject(e);
          },
        );
      });

    let interaction;
    try {
      interaction = await withTimeout(
        ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: prompt,
          system_instruction: sys,
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: { type: 'text', mime_type: 'application/json', schema },
        }),
        4500,
        'gemini-4-hydrogen',
      );
    } catch (err) {
      if (!isTransient(err)) throw err;
      interaction = await withTimeout(
        ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          input: prompt,
          system_instruction: sys,
          generation_config: { thinking_level: 'minimal' },
          store: false,
          response_format: { type: 'text', mime_type: 'application/json', schema },
        }),
        15000,
        'gemini-3.5-flash-lite',
      );
    }

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Empty diagnostic response from Gemini AI.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.status(200).json({
      overallRiskScore: baseline.overallRiskScore,
      healthScore: baseline.healthScore,
      riskLevel: baseline.riskLevel,
      estimatedRulDays: Math.max(1, Math.min(3650, Math.round(Number(parsed.estimatedRulDays) || 30))),
      predictedFaults: Array.isArray(parsed.predictedFaults)
        ? parsed.predictedFaults.slice(0, 8).map((s: unknown) => String(s).slice(0, 220))
        : [],
      aiSummary: String(parsed.aiSummary || '').slice(0, 1900),
      recommendedAction: String(parsed.recommendedAction || '').slice(0, 950),
      subsystemBreakdown: baseline.subsystems,
      suggestedTasks: Array.isArray(parsed.suggestedTasks) ? parsed.suggestedTasks.slice(0, 5) : [],
    });
  } catch (err) {
    res.status(getErrStatus(err)).json({
      error: err instanceof Error ? err.message : 'Diagnostic AI request failed',
    });
  }
}
