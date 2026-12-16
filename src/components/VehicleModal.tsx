import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { VehicleBodyType, VehicleRecord } from '../lib/types';

interface Props {
  initial?: VehicleRecord | null;
  onClose: () => void;
  onSave: (values: {
    make: string;
    model: string;
    year: number;
    vin: string;
    bodyType: VehicleBodyType;
    mileageKm: number;
    nextServiceKm: number;
  }) => Promise<void>;
}

export function VehicleModal({ initial, onClose, onSave }: Props) {
  const [make, setMake] = useState(initial?.make ?? '');
  const [model, setModel] = useState(initial?.model ?? '');
  const [year, setYear] = useState(String(initial?.year ?? 2023));
  const [vin, setVin] = useState(initial?.vin ?? '');
  const [bodyType, setBodyType] = useState<VehicleBodyType>(initial?.bodyType ?? 'sedan');
  const [mileageKm, setMileageKm] = useState(String(initial?.mileageKm ?? 25000));
  const [nextServiceKm, setNextServiceKm] = useState(String(initial?.nextServiceKm ?? 35000));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedYear = parseInt(year, 10);
    const parsedMileage = Number(mileageKm);
    const parsedNext = Number(nextServiceKm);

    if (make.trim().length < 1 || make.trim().length > 50) {
      setError('Make must be between 1 and 50 characters.');
      return;
    }
    if (model.trim().length < 1 || model.trim().length > 60) {
      setError('Model must be between 1 and 60 characters.');
      return;
    }
    if (!Number.isInteger(parsedYear) || parsedYear < 1980 || parsedYear > 2030) {
      setError('Year must be an integer between 1980 and 2030.');
      return;
    }
    if (vin.trim().length < 5 || vin.trim().length > 25) {
      setError('VIN must be between 5 and 25 characters.');
      return;
    }
    if (!Number.isFinite(parsedMileage) || parsedMileage < 0 || parsedMileage > 2000000) {
      setError('Odometer must be between 0 and 2,000,000 km.');
      return;
    }
    if (!Number.isFinite(parsedNext) || parsedNext < 0 || parsedNext > 2500000) {
      setError('Next service mileage must be valid.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        make: make.trim(),
        model: model.trim(),
        year: parsedYear,
        vin: vin.trim().toUpperCase(),
        bodyType,
        mileageKm: Math.round(parsedMileage),
        nextServiceKm: Math.round(parsedNext),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save vehicle.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            {initial ? 'Edit Vehicle Profile' : 'Register New Vehicle'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Make</label>
              <input
                type="text"
                value={make}
                onChange={(e) => setMake(e.target.value)}
                placeholder="e.g. Toyota"
                maxLength={50}
                required
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Model</label>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="e.g. Camry Hybrid"
                maxLength={60}
                required
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Model Year</label>
              <input
                type="number"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                min={1980}
                max={2030}
                required
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Body Architecture</label>
              <select
                value={bodyType}
                onChange={(e) => setBodyType(e.target.value as VehicleBodyType)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              >
                <option value="sedan">Sedan</option>
                <option value="suv">SUV / Crossover</option>
                <option value="hybrid">Hybrid / Hatchback</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">VIN / Chassis Code</label>
            <input
              type="text"
              value={vin}
              onChange={(e) => setVin(e.target.value)}
              placeholder="e.g. 4T1B11HK5JU104928"
              minLength={5}
              maxLength={25}
              required
              className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Current Odometer (km)</label>
              <input
                type="number"
                value={mileageKm}
                onChange={(e) => setMileageKm(e.target.value)}
                min={0}
                max={2000000}
                required
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Next Service Due (km)</label>
              <input
                type="number"
                value={nextServiceKm}
                onChange={(e) => setNextServiceKm(e.target.value)}
                min={0}
                max={2500000}
                required
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
          </div>

          {error && <p className="text-xs text-red-600 font-medium">{error}</p>}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors"
            >
              {saving ? 'Saving...' : initial ? 'Save Changes' : 'Register Vehicle'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
