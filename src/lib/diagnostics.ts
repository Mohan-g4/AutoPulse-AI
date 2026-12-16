import type {
  MaintenanceSubsystem,
  RiskLevel,
  SubsystemScore,
  TelemetryInput,
} from './types.ts';

export const DTC_REFERENCE: Record<string, { subsystem: MaintenanceSubsystem; description: string; severity: RiskLevel }> = {
  P0300: { subsystem: 'Engine', description: 'Random or multiple cylinder misfire detected', severity: 'critical' },
  P0301: { subsystem: 'Engine', description: 'Cylinder 1 misfire detected', severity: 'critical' },
  P0128: { subsystem: 'Cooling', description: 'Coolant thermostat temperature below regulating threshold', severity: 'watch' },
  P0217: { subsystem: 'Cooling', description: 'Engine coolant over-temperature condition', severity: 'critical' },
  P0562: { subsystem: 'Electrical', description: 'System voltage low (alternator or battery degradation)', severity: 'watch' },
  P0171: { subsystem: 'Engine', description: 'System too lean (bank 1 air-fuel imbalance)', severity: 'watch' },
  P0420: { subsystem: 'Engine', description: 'Catalyst system efficiency below threshold', severity: 'watch' },
  P0700: { subsystem: 'Transmission', description: 'Transmission control system malfunction indicator', severity: 'critical' },
  C0035: { subsystem: 'Brakes', description: 'Left front wheel speed sensor / ABS circuit fault', severity: 'watch' },
  U0100: { subsystem: 'Electrical', description: 'Lost communication with ECM/PCM control module', severity: 'critical' },
};

export interface TelemetryPreset {
  id: string;
  label: string;
  summary: string;
  telemetry: Omit<TelemetryInput, 'mileageKm'>;
}

export const TELEMETRY_PRESETS: TelemetryPreset[] = [
  {
    id: 'nominal',
    label: 'Nominal Baseline',
    summary: 'Balanced thermal load, crisp oil pressure, healthy brake lining',
    telemetry: {
      engineTempC: 90,
      oilPressurePsi: 42,
      batteryVoltage: 13.9,
      coolantLevelPct: 94,
      rpmIdle: 740,
      brakePadMm: 8.6,
      vibrationRms: 1.4,
      fuelTrimPct: 1.8,
      dtcCodes: [],
    },
  },
  {
    id: 'cooling_wear',
    label: 'Thermal & Coolant Drift',
    summary: 'Elevated coolant temp, low reservoir, thermostat watch',
    telemetry: {
      engineTempC: 108,
      oilPressurePsi: 35,
      batteryVoltage: 13.4,
      coolantLevelPct: 58,
      rpmIdle: 860,
      brakePadMm: 6.1,
      vibrationRms: 2.3,
      fuelTrimPct: 5.4,
      dtcCodes: ['P0128'],
    },
  },
  {
    id: 'critical_powertrain',
    label: 'Critical Misfire & Brake Wear',
    summary: 'High engine heat, low oil pressure, thin pads, P0300 misfire',
    telemetry: {
      engineTempC: 117,
      oilPressurePsi: 19,
      batteryVoltage: 11.7,
      coolantLevelPct: 44,
      rpmIdle: 1120,
      brakePadMm: 2.1,
      vibrationRms: 6.4,
      fuelTrimPct: 14.2,
      dtcCodes: ['P0300', 'P0562'],
    },
  },
];

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function computeSubsystemBaseline(t: TelemetryInput): {
  overallRiskScore: number;
  healthScore: number;
  riskLevel: RiskLevel;
  subsystems: SubsystemScore[];
} {
  // Engine health (oil pressure, engine temp, idle rpm, fuel trim, engine DTCs)
  let enginePenalty = 0;
  if (t.engineTempC > 102) enginePenalty += Math.min(35, (t.engineTempC - 102) * 2.2);
  if (t.oilPressurePsi < 28) enginePenalty += Math.min(40, (28 - t.oilPressurePsi) * 3.1);
  if (t.rpmIdle > 950 || t.rpmIdle < 550) enginePenalty += 14;
  if (Math.abs(t.fuelTrimPct) > 8) enginePenalty += Math.min(20, (Math.abs(t.fuelTrimPct) - 8) * 1.8);
  if (t.dtcCodes.some((c) => ['P0300', 'P0301', 'P0171', 'P0420'].includes(c))) enginePenalty += 22;
  const engineHealth = Math.round(clamp(100 - enginePenalty, 8, 100));

  // Cooling health
  let coolingPenalty = 0;
  if (t.coolantLevelPct < 75) coolingPenalty += Math.min(45, (75 - t.coolantLevelPct) * 1.1);
  if (t.engineTempC > 100) coolingPenalty += Math.min(40, (t.engineTempC - 100) * 2.3);
  if (t.dtcCodes.some((c) => ['P0128', 'P0217'].includes(c))) coolingPenalty += 24;
  const coolingHealth = Math.round(clamp(100 - coolingPenalty, 10, 100));

  // Electrical health
  let elecPenalty = 0;
  if (t.batteryVoltage < 12.4) elecPenalty += Math.min(48, (12.4 - t.batteryVoltage) * 35);
  if (t.batteryVoltage > 15.0) elecPenalty += 25;
  if (t.dtcCodes.some((c) => ['P0562', 'U0100'].includes(c))) elecPenalty += 25;
  const electricalHealth = Math.round(clamp(100 - elecPenalty, 10, 100));

  // Brakes health
  let brakePenalty = 0;
  if (t.brakePadMm < 5.0) brakePenalty += Math.min(72, (5.0 - t.brakePadMm) * 18);
  if (t.vibrationRms > 3.5) brakePenalty += Math.min(20, (t.vibrationRms - 3.5) * 4);
  if (t.dtcCodes.includes('C0035')) brakePenalty += 22;
  const brakesHealth = Math.round(clamp(100 - brakePenalty, 8, 100));

  // Transmission / Drivetrain vibration health
  let transPenalty = 0;
  if (t.vibrationRms > 3.0) transPenalty += Math.min(55, (t.vibrationRms - 3.0) * 11);
  if (t.rpmIdle > 1000) transPenalty += 12;
  if (t.dtcCodes.includes('P0700')) transPenalty += 35;
  const transHealth = Math.round(clamp(100 - transPenalty, 12, 100));

  const toLevel = (health: number): RiskLevel =>
    health >= 78 ? 'nominal' : health >= 55 ? 'watch' : 'critical';

  const subsystems: SubsystemScore[] = [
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

  const minSubsystem = Math.min(...subsystems.map((s) => s.healthPct));
  const avgSubsystem =
    subsystems.reduce((sum, s) => sum + s.healthPct, 0) / subsystems.length;
  const healthScore = Math.round(avgSubsystem * 0.65 + minSubsystem * 0.35);
  const overallRiskScore = Math.round(clamp(100 - healthScore, 0, 100));
  const riskLevel: RiskLevel =
    healthScore >= 78 && t.dtcCodes.length === 0
      ? 'nominal'
      : healthScore >= 55
        ? 'watch'
        : 'critical';

  return { overallRiskScore, healthScore, riskLevel, subsystems };
}
