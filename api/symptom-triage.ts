import { GoogleGenAI } from '@google/genai';

interface ApiRequest {
  method?: string;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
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
  const { vehicle, symptoms, latestScan } = body as Record<string, unknown>;

  if (typeof symptoms !== 'string' || symptoms.trim().length < 5) {
    res.status(400).json({ error: 'Please describe the vehicle symptoms (at least 5 characters).' });
    return;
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

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const input = `Vehicle: ${vehicleContext}\n${scanContext}\nDriver-Reported Symptoms: "${symptoms.trim().slice(0, 1200)}"\n\nPerform a structured mechanical symptom triage.`;
  const sys =
    'You are an ASE Master Automobile Technician providing structured fault triage based on driver observations and telemetry.';
  const schema = {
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
      probableCauses: { type: 'array', items: { type: 'string' } },
      inspectionSteps: { type: 'array', items: { type: 'string' } },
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
  };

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
          input,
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
          input,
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
      res.status(502).json({ error: 'Empty symptom triage response from Gemini AI.' });
      return;
    }

    res.status(200).json(JSON.parse(rawText));
  } catch (err) {
    res.status(getErrStatus(err)).json({
      error: err instanceof Error ? err.message : 'Symptom triage failed',
    });
  }
}
