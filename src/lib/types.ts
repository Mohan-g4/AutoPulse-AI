export type VehicleBodyType = 'sedan' | 'suv' | 'hybrid';
export type RiskLevel = 'nominal' | 'watch' | 'critical';
export type MaintenanceSubsystem =
  | 'Engine'
  | 'Cooling'
  | 'Electrical'
  | 'Brakes'
  | 'Transmission'
  | 'General';
export type MaintenancePriority = 'low' | 'medium' | 'high' | 'critical';
export type MaintenanceStatus = 'scheduled' | 'in_progress' | 'completed';

export interface VehicleRecord {
  id: string;
  ownerId: string;
  make: string;
  model: string;
  year: number;
  vin: string;
  bodyType: VehicleBodyType;
  mileageKm: number;
  healthScore: number;
  riskLevel: RiskLevel;
  nextServiceKm: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TelemetryInput {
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

export interface SubsystemScore {
  subsystem: MaintenanceSubsystem;
  healthPct: number;
  riskLevel: RiskLevel;
  primaryMetric: string;
  finding: string;
}

export interface SuggestedMaintenanceItem {
  title: string;
  subsystem: MaintenanceSubsystem;
  priority: MaintenancePriority;
  dueInKm: number;
  dueInDays: number;
  estimatedCostUsd: number;
  notes: string;
}

export interface AiDiagnosticReport {
  overallRiskScore: number;
  healthScore: number;
  riskLevel: RiskLevel;
  estimatedRulDays: number;
  predictedFaults: string[];
  aiSummary: string;
  recommendedAction: string;
  subsystemBreakdown: SubsystemScore[];
  suggestedTasks: SuggestedMaintenanceItem[];
}

export interface DiagnosticScanRecord extends TelemetryInput {
  id: string;
  ownerId: string;
  vehicleId: string;
  overallRiskScore: number;
  riskLevel: RiskLevel;
  predictedFaults: string[];
  aiSummary: string;
  recommendedAction: string;
  estimatedRulDays: number;
  createdAtMs?: number;
}

export interface MaintenanceTaskRecord {
  id: string;
  ownerId: string;
  vehicleId: string;
  title: string;
  subsystem: MaintenanceSubsystem;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  dueMileageKm: number;
  dueDate: string;
  estimatedCostUsd: number;
  notes: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface SymptomTriageResult {
  urgency: RiskLevel;
  likelySubsystems: MaintenanceSubsystem[];
  probableCauses: string[];
  inspectionSteps: string[];
  drivingGuidance: string;
  estimatedRepairWindow: string;
}
