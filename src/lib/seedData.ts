import { collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

export async function seedSampleFleet(uid: string): Promise<void> {
  const sampleVehicles = [
    {
      make: 'Audi',
      model: 'A6 55 TFSI',
      year: 2022,
      vin: 'WAUZZZF28NN014829',
      bodyType: 'sedan' as const,
      mileageKm: 58420,
      healthScore: 91,
      riskLevel: 'nominal' as const,
      nextServiceKm: 65000,
    },
    {
      make: 'Volvo',
      model: 'XC60 B6 AWD',
      year: 2021,
      vin: 'YV4A22RK5M1749203',
      bodyType: 'suv' as const,
      mileageKm: 84150,
      healthScore: 67,
      riskLevel: 'watch' as const,
      nextServiceKm: 85000,
    },
    {
      make: 'Lexus',
      model: 'UX 250h F-Sport',
      year: 2023,
      vin: 'JTHU9JBH6P2051944',
      bodyType: 'hybrid' as const,
      mileageKm: 31890,
      healthScore: 46,
      riskLevel: 'critical' as const,
      nextServiceKm: 32000,
    },
  ];

  const createdVehicleIds: string[] = [];

  for (const v of sampleVehicles) {
    const ref = doc(collection(db, 'vehicles'));
    try {
      await setDoc(ref, {
        ownerId: uid,
        ...v,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      createdVehicleIds.push(ref.id);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `vehicles/${ref.id}`);
    }
  }

  const sampleScans = [
    {
      vehicleId: createdVehicleIds[0],
      mileageKm: 58420,
      engineTempC: 90,
      oilPressurePsi: 44,
      batteryVoltage: 14.0,
      coolantLevelPct: 95,
      rpmIdle: 720,
      brakePadMm: 8.4,
      vibrationRms: 1.3,
      fuelTrimPct: 1.5,
      dtcCodes: [],
      overallRiskScore: 9,
      riskLevel: 'nominal' as const,
      predictedFaults: [],
      aiSummary:
        'All powertrain, thermal, and braking metrics fall comfortably inside manufacturer specification with negligible harmonic vibration.',
      recommendedAction:
        'Continue standard 10,000 km synthetic oil and filter service schedule.',
      estimatedRulDays: 240,
    },
    {
      vehicleId: createdVehicleIds[1],
      mileageKm: 84150,
      engineTempC: 107,
      oilPressurePsi: 34,
      batteryVoltage: 13.3,
      coolantLevelPct: 61,
      rpmIdle: 870,
      brakePadMm: 5.2,
      vibrationRms: 2.6,
      fuelTrimPct: 5.8,
      dtcCodes: ['P0128'],
      overallRiskScore: 33,
      riskLevel: 'watch' as const,
      predictedFaults: [
        'Thermostat valve sticking partially closed under load',
        'Minor coolant reservoir seepage',
      ],
      aiSummary:
        'Engine temperature is trending 11 °C above baseline alongside a 61% coolant level and active P0128 thermostat regulation code.',
      recommendedAction:
        'Pressure-test the cooling circuit and inspect thermostat housing within the next 1,000 km.',
      estimatedRulDays: 38,
    },
    {
      vehicleId: createdVehicleIds[2],
      mileageKm: 31890,
      engineTempC: 114,
      oilPressurePsi: 21,
      batteryVoltage: 11.8,
      coolantLevelPct: 48,
      rpmIdle: 1090,
      brakePadMm: 2.3,
      vibrationRms: 5.9,
      fuelTrimPct: 12.6,
      dtcCodes: ['P0300', 'P0562'],
      overallRiskScore: 54,
      riskLevel: 'critical' as const,
      predictedFaults: [
        'Ignition coil / multi-cylinder misfire (P0300)',
        'Front brake pad wear approaching backing plate (2.3 mm)',
        '12V auxiliary battery / alternator under-voltage (P0562)',
      ],
      aiSummary:
        'Combined low 12V bus voltage (11.8 V), elevated idle vibration (5.9 mm/s RMS), and +12.6% fuel trim indicate ignition/charging instability compounded by critical front brake pad wear.',
      recommendedAction:
        'Restrict high-speed driving and schedule immediate brake pad replacement, charging system load test, and ignition misfire diagnosis.',
      estimatedRulDays: 7,
    },
  ];

  for (const s of sampleScans) {
    const ref = doc(collection(db, 'diagnosticScans'));
    try {
      await setDoc(ref, {
        ownerId: uid,
        ...s,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `diagnosticScans/${ref.id}`);
    }
  }

  const sampleTasks = [
    {
      vehicleId: createdVehicleIds[1],
      title: 'Cooling System Pressure Test & Thermostat Replacement',
      subsystem: 'Cooling' as const,
      priority: 'high' as const,
      status: 'scheduled' as const,
      dueMileageKm: 85000,
      dueDate: '2027-01-12',
      estimatedCostUsd: 340,
      notes: 'Triggered by P0128 diagnostic code and 61% coolant level.',
    },
    {
      vehicleId: createdVehicleIds[2],
      title: 'Front Brake Pad & Rotor Service',
      subsystem: 'Brakes' as const,
      priority: 'critical' as const,
      status: 'in_progress' as const,
      dueMileageKm: 32000,
      dueDate: '2026-12-20',
      estimatedCostUsd: 460,
      notes: 'Measured pad depth at 2.3 mm; replace before reaching 2.0 mm wear sensor.',
    },
    {
      vehicleId: createdVehicleIds[2],
      title: '12V Battery Load Test & Ignition Coil Inspection',
      subsystem: 'Electrical' as const,
      priority: 'critical' as const,
      status: 'scheduled' as const,
      dueMileageKm: 32000,
      dueDate: '2026-12-19',
      estimatedCostUsd: 295,
      notes: 'P0300 and P0562 correlated with 11.8 V auxiliary bus reading.',
    },
    {
      vehicleId: createdVehicleIds[0],
      title: '60,000 km Synthetic Oil & Cabin Filter Service',
      subsystem: 'Engine' as const,
      priority: 'low' as const,
      status: 'scheduled' as const,
      dueMileageKm: 65000,
      dueDate: '2027-02-28',
      estimatedCostUsd: 185,
      notes: 'Routine interval preventive maintenance.',
    },
  ];

  for (const task of sampleTasks) {
    const ref = doc(collection(db, 'maintenanceTasks'));
    try {
      await setDoc(ref, {
        ownerId: uid,
        ...task,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `maintenanceTasks/${ref.id}`);
    }
  }
}
