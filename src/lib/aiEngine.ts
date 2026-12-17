import { GoogleGenAI } from '@google/genai';
import { computeSubsystemBaseline, DTC_REFERENCE } from './diagnostics.ts';
import type { AiDiagnosticReport, SymptomTriageResult, TelemetryInput } from './types.ts';

function getAiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function isTransientUpstreamError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  if (status === 429 || (status !== undefined && status >= 500)) {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err);
  return /\b(503|502|504|429)\b|high demand|UNAVAILABLE|overloaded|RESOURCE_EXHAUSTED/i.test(msg);
}

export function getUpstreamStatus(err: unknown): number {
  const status = (err as { status?: number })?.status;
  if (typeof status === 'number' && status >= 400 && status <= 599) return status;
  const msg = err instanceof Error ? err.message : String(err);
  if (/\b503\b|high demand|UNAVAILABLE/i.test(msg)) return 503;
  if (/\b429\b|RESOURCE_EXHAUSTED/i.test(msg)) return 429;
  return 500;
}

async function runWithRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (!isTransientUpstreamError(err)) {
        throw err;
      }
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 700 * attempt));
      }
    }
  }
  throw lastErr;
}

async function runInteractionWithFallback(params: {
  input: string;
  system_instruction: string;
  response_format: {
    type: 'text';
    mime_type: 'application/json';
    schema: Record<string, unknown>;
  };
}) {
  const ai = getAiClient();
  try {
    return await runWithRetry(
      () =>
        ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: params.input,
          system_instruction: params.system_instruction,
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: params.response_format,
        }),
      2,
    );
  } catch (primaryErr) {
    if (!isTransientUpstreamError(primaryErr)) {
      throw primaryErr;
    }
    console.warn('gemini-4-hydrogen transient error, falling back to gemini-3.5-flash-lite');
    return await runWithRetry(
      () =>
        ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          input: params.input,
          system_instruction: params.system_instruction,
          generation_config: { thinking_level: 'minimal' },
          store: false,
          response_format: params.response_format,
        }),
      2,
    );
  }
}

export function sanitizeTelemetry(raw: unknown): TelemetryInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const num = (k: string, min: number, max: number): number | null => {
    const v = Number(r[k]);
    if (!Number.isFinite(v) || v < min || v > max) return null;
    return v;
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

export async function runVehicleDiagnosis(body: unknown): Promise<{
  status: number;
  payload: AiDiagnosticReport | { error: string };
}> {
  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 503,
      payload: {
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in environment secrets.',
      },
    };
  }

  const { vehicle, telemetry: rawTelemetry } = (body ?? {}) as Record<string, unknown>;
  const telemetry = sanitizeTelemetry(rawTelemetry);
  if (!telemetry) {
    return { status: 400, payload: { error: 'Invalid telemetry parameters provided.' } };
  }

  const vObj = vehicle && typeof vehicle === 'object' ? (vehicle as Record<string, unknown>) : null;
  const vehicleLabel = vObj
    ? `${Number(vObj.year) || ''} ${String(vObj.make || '').slice(0, 40)} ${String(vObj.model || '').slice(0, 50)}`.trim()
    : 'Passenger Vehicle';

  const baseline = computeSubsystemBaseline(telemetry);
  const dtcDetails = telemetry.dtcCodes.map((code) => ({
    code,
    known: DTC_REFERENCE[code]?.description ?? 'Diagnostic trouble code reported by ECU',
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

  try {
    const interaction = await runInteractionWithFallback({
      input: prompt,
      system_instruction:
        'You are a senior automotive diagnostic engineer and predictive maintenance specialist. Provide concise, mechanically accurate, non-alarmist fault predictions grounded strictly in the telemetry values provided.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            estimatedRulDays: {
              type: 'integer',
              description: 'Estimated Remaining Useful Life in days before critical fault or required service (1 to 365).',
            },
            predictedFaults: {
              type: 'array',
              items: { type: 'string' },
              description: 'Up to 5 concise predicted mechanical faults or wear items. Empty array if vehicle is healthy.',
            },
            aiSummary: {
              type: 'string',
              description: '2-3 sentence technical summary explaining the root mechanical correlations across sensors.',
            },
            recommendedAction: {
              type: 'string',
              description: 'Clear 1-2 sentence immediate guidance for the vehicle owner or service technician.',
            },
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
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return { status: 502, payload: { error: 'Empty diagnostic response from Gemini AI.' } };
    }

    const parsed = JSON.parse(rawText) as {
      estimatedRulDays: number;
      predictedFaults: string[];
      aiSummary: string;
      recommendedAction: string;
      suggestedTasks: AiDiagnosticReport['suggestedTasks'];
    };

    const report: AiDiagnosticReport = {
      overallRiskScore: baseline.overallRiskScore,
      healthScore: baseline.healthScore,
      riskLevel: baseline.riskLevel,
      estimatedRulDays: Math.max(1, Math.min(3650, Math.round(Number(parsed.estimatedRulDays) || 30))),
      predictedFaults: Array.isArray(parsed.predictedFaults)
        ? parsed.predictedFaults.slice(0, 8).map((s) => String(s).slice(0, 220))
        : [],
      aiSummary: String(parsed.aiSummary || '').slice(0, 1900),
      recommendedAction: String(parsed.recommendedAction || '').slice(0, 950),
      subsystemBreakdown: baseline.subsystems,
      suggestedTasks: Array.isArray(parsed.suggestedTasks) ? parsed.suggestedTasks.slice(0, 5) : [],
    };

    return { status: 200, payload: report };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Diagnostic AI request failed';
    const status = getUpstreamStatus(err);
    console.error('Gemini /api/diagnose error:', message);
    return { status, payload: { error: message } };
  }
}

export async function runSymptomTriage(body: unknown): Promise<{
  status: number;
  payload: SymptomTriageResult | { error: string };
}> {
  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 503,
      payload: {
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in environment secrets.',
      },
    };
  }

  const { vehicle, symptoms, latestScan } = (body ?? {}) as Record<string, unknown>;
  if (typeof symptoms !== 'string' || symptoms.trim().length < 5) {
    return {
      status: 400,
      payload: { error: 'Please describe the vehicle symptoms (at least 5 characters).' },
    };
  }

  const vObj = vehicle && typeof vehicle === 'object' ? (vehicle as Record<string, unknown>) : null;
  const vehicleContext = vObj
    ? `${Number(vObj.year) || ''} ${String(vObj.make || '').slice(0, 40)} ${String(vObj.model || '').slice(0, 50)} (${Number(vObj.mileageKm) || 0} km)`.trim()
    : 'Passenger Vehicle';

  const scanObj =
    latestScan && typeof latestScan === 'object' ? (latestScan as Record<string, unknown>) : null;
  const scanContext = scanObj
    ? `Latest scan telemetry: Temp ${scanObj.engineTempC}°C, Oil ${scanObj.oilPressurePsi} PSI, Battery ${scanObj.batteryVoltage}V, Brake Pads ${scanObj.brakePadMm}mm, Vibration ${scanObj.vibrationRms}mm/s, DTCs: ${Array.isArray(scanObj.dtcCodes) ? scanObj.dtcCodes.join(', ') || 'None' : 'None'}.`
    : 'No prior sensor scan attached.';

  try {
    const interaction = await runInteractionWithFallback({
      input: `Vehicle: ${vehicleContext}\n${scanContext}\nDriver-Reported Symptoms: "${symptoms.trim().slice(0, 1200)}"\n\nPerform a structured mechanical symptom triage.`,
      system_instruction:
        'You are an ASE Master Automobile Technician providing structured fault triage based on driver observations and telemetry.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            urgency: { type: 'string', enum: ['nominal', 'watch', 'critical'] },
            likelySubsystems: {
              type: 'array',
              items: {
                type: 'string',
                enum: ['Engine', 'Cooling', 'Electrical', 'Brakes', 'Transmission', 'General'],
              },
            },
            probableCauses: {
              type: 'array',
              items: { type: 'string' },
            },
            inspectionSteps: {
              type: 'array',
              items: { type: 'string' },
            },
            drivingGuidance: { type: 'string' },
            estimatedRepairWindow: { type: 'string' },
          },
          required: [
            'urgency',
            'likelySubsystems',
            'probableCauses',
            'inspectionSteps',
            'drivingGuidance',
            'estimatedRepairWindow',
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return { status: 502, payload: { error: 'Empty symptom triage response from Gemini AI.' } };
    }
    const triage = JSON.parse(rawText) as SymptomTriageResult;
    return { status: 200, payload: triage };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Symptom triage failed';
    const status = getUpstreamStatus(err);
    console.error('Gemini /api/symptom-triage error:', message);
    return { status, payload: { error: message } };
  }
}
