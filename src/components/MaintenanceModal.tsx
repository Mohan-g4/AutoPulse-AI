import React, { useState } from 'react';
import { X } from 'lucide-react';
import type {
  MaintenancePriority,
  MaintenanceSubsystem,
  VehicleRecord,
} from '../lib/types';

interface Props {
  vehicles: VehicleRecord[];
  defaultVehicleId: string;
  onClose: () => void;
  onSave: (values: {
    vehicleId: string;
    title: string;
    subsystem: MaintenanceSubsystem;
    priority: MaintenancePriority;
    dueMileageKm: number;
    dueDate: string;
    estimatedCostUsd: number;
    notes: string;
  }) => Promise<void>;
}

export function MaintenanceModal({
  vehicles,
  defaultVehicleId,
  onClose,
  onSave,
}: Props) {
  const [vehicleId, setVehicleId] = useState(defaultVehicleId || vehicles[0]?.id || '');
  const selectedCar = vehicles.find((v) => v.id === vehicleId);

  const [title, setTitle] = useState('');
  const [subsystem, setSubsystem] = useState<MaintenanceSubsystem>('Engine');
  const [priority, setPriority] = useState<MaintenancePriority>('medium');
  const [dueMileageKm, setDueMileageKm] = useState(
    String((selectedCar?.mileageKm ?? 50000) + 2500),
  );
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
  );
  const [estimatedCostUsd, setEstimatedCostUsd] = useState('220');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!vehicleId) {
      setError('Please select a vehicle.');
      return;
    }
    if (title.trim().length < 1 || title.trim().length > 120) {
      setError('Task title must be between 1 and 120 characters.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        vehicleId,
        title: title.trim(),
        subsystem,
        priority,
        dueMileageKm: Math.max(0, Math.round(Number(dueMileageKm) || 0)),
        dueDate: dueDate.trim().slice(0, 30),
        estimatedCostUsd: Math.max(0, Math.round(Number(estimatedCostUsd) || 0)),
        notes: notes.trim().slice(0, 500),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create task.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            Schedule Maintenance Work Order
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
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Vehicle</label>
            <select
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.year} {v.make} {v.model} ({v.mileageKm.toLocaleString()} km)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Work Order Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Replace front brake pads and flush DOT 4 fluid"
              maxLength={120}
              required
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Subsystem</label>
              <select
                value={subsystem}
                onChange={(e) => setSubsystem(e.target.value as MaintenanceSubsystem)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              >
                <option value="Engine">Engine</option>
                <option value="Cooling">Cooling</option>
                <option value="Electrical">Electrical</option>
                <option value="Brakes">Brakes</option>
                <option value="Transmission">Transmission</option>
                <option value="General">General</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as MaintenancePriority)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Due Odometer (km)</label>
              <input
                type="number"
                value={dueMileageKm}
                onChange={(e) => setDueMileageKm(e.target.value)}
                min={0}
                max={2500000}
                required
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Target Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Est. Cost (USD)</label>
              <input
                type="number"
                value={estimatedCostUsd}
                onChange={(e) => setEstimatedCostUsd(e.target.value)}
                min={0}
                max={50000}
                required
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Technician Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="Optional inspection notes or parts reference"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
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
              {saving ? 'Scheduling...' : 'Schedule Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
