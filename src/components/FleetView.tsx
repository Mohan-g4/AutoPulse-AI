import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { VehicleRecord } from '../lib/types';
import { LikeButton } from './LikeButton';
import { RiskIndicator } from './OverviewView';
import { VehicleImage } from './VehicleImage';

interface Props {
  vehicles: VehicleRecord[];
  selectedVehicleId: string | null;
  onSelectVehicle: (id: string) => void;
  onAddVehicle: () => void;
  onEditVehicle: (vehicle: VehicleRecord) => void;
  onDeleteVehicle: (vehicleId: string) => Promise<void>;
  onSeedFleet: () => void;
  seeding: boolean;
}

export function FleetView({
  vehicles,
  selectedVehicleId,
  onSelectVehicle,
  onAddVehicle,
  onEditVehicle,
  onDeleteVehicle,
  onSeedFleet,
  seeding,
}: Props) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Monitored Vehicle Fleet ({vehicles.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Select any vehicle to inspect telemetry trends or run a fresh AI fault scan
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {vehicles.length === 0 && (
            <button
              type="button"
              onClick={onSeedFleet}
              disabled={seeding}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              {seeding ? 'Loading...' : 'Load Sample Fleet'}
            </button>
          )}
          <button
            type="button"
            onClick={onAddVehicle}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Vehicle
          </button>
        </div>
      </div>

      {vehicles.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm font-medium text-slate-800">Your garage is empty</p>
          <p className="text-xs text-slate-500">
            Add your car profile or load the 3-vehicle sample fleet to begin predictive diagnostics.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {vehicles.map((car) => {
            const isSelected = car.id === selectedVehicleId;
            return (
              <div
                key={car.id}
                className={`bg-white border rounded-xl overflow-hidden flex flex-col justify-between transition-colors ${
                  isSelected ? 'border-slate-900' : 'border-slate-200'
                }`}
              >
                <div className="bg-slate-50 border-b border-slate-200 p-4">
                  <VehicleImage
                    kind={car.bodyType}
                    alt={`${car.year} ${car.make} ${car.model}`}
                    className="w-full h-40 object-contain"
                  />
                </div>

                <div className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">
                        {car.year} {car.make} {car.model}
                      </h3>
                      <p className="text-xs font-mono text-slate-500 mt-0.5">
                        {car.vin} · {car.mileageKm.toLocaleString()} km
                      </p>
                    </div>
                    <RiskIndicator level={car.riskLevel} />
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-xs">
                    <div>
                      <span className="text-slate-500">Health Index</span>
                      <p className="text-base font-bold font-mono tabular-nums text-slate-900">
                        {car.healthScore}/100
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-500">Next Service</span>
                      <p className="text-base font-bold font-mono tabular-nums text-slate-900">
                        {car.nextServiceKm.toLocaleString()} km
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectVehicle(car.id)}
                        className={`btn-motion px-3 py-1.5 text-xs font-medium rounded-lg ${
                          isSelected
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                        }`}
                      >
                        {isSelected ? 'Active Vehicle' : 'Inspect Vehicle'}
                      </button>
                      <LikeButton
                        storageKey={`vehicle_${car.id}`}
                        variant="heart"
                        label="Like"
                      />
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditVehicle(car)}
                        aria-label={`Edit ${car.make} ${car.model}`}
                        className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteVehicle(car.id)}
                        aria-label={`Delete ${car.make} ${car.model}`}
                        className="p-1.5 text-slate-500 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
