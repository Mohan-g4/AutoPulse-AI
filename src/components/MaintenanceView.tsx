import { useMemo, useState } from 'react';
import { Check, Play, Plus, Search, Trash2 } from 'lucide-react';
import type {
  MaintenanceStatus,
  MaintenanceTaskRecord,
  VehicleRecord,
} from '../lib/types';

interface Props {
  vehicles: VehicleRecord[];
  selectedVehicleId: string | null;
  tasks: MaintenanceTaskRecord[];
  onAddTask: () => void;
  onUpdateStatus: (task: MaintenanceTaskRecord, nextStatus: MaintenanceStatus) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
}

export function MaintenanceView({
  vehicles,
  selectedVehicleId,
  tasks,
  onAddTask,
  onUpdateStatus,
  onDeleteTask,
}: Props) {
  const [statusFilter, setStatusFilter] = useState<'all' | MaintenanceStatus>('all');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'selected'>('all');
  const [queryText, setQueryText] = useState('');

  const vehicleMap = useMemo(() => {
    const map = new Map<string, VehicleRecord>();
    vehicles.forEach((v) => map.set(v.id, v));
    return map;
  }, [vehicles]);

  const filtered = useMemo(() => {
    return tasks
      .filter((t) => {
        if (scopeFilter === 'selected' && selectedVehicleId && t.vehicleId !== selectedVehicleId) {
          return false;
        }
        if (statusFilter !== 'all' && t.status !== statusFilter) return false;
        if (queryText.trim()) {
          const q = queryText.toLowerCase();
          const v = vehicleMap.get(t.vehicleId);
          const vName = v ? `${v.year} ${v.make} ${v.model}`.toLowerCase() : '';
          return (
            t.title.toLowerCase().includes(q) ||
            t.subsystem.toLowerCase().includes(q) ||
            vName.includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [tasks, scopeFilter, selectedVehicleId, statusFilter, queryText, vehicleMap]);

  const totalOpenCost = filtered
    .filter((t) => t.status !== 'completed')
    .reduce((sum, t) => sum + t.estimatedCostUsd, 0);

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Predictive Maintenance Work Orders
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
            {filtered.length} work orders · ${totalOpenCost.toLocaleString()} estimated open budget
          </p>
        </div>

        <button
          type="button"
          onClick={onAddTask}
          disabled={vehicles.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Schedule Maintenance
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(['all', 'scheduled', 'in_progress', 'completed'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === status
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status === 'all'
                  ? 'All'
                  : status === 'in_progress'
                    ? 'In Progress'
                    : status.charAt(0).toUpperCase() + status.slice(1)}
              </button>
            ))}
          </div>

          {selectedVehicleId && (
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              <button
                type="button"
                onClick={() => setScopeFilter('all')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  scopeFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Vehicles
              </button>
              <button
                type="button"
                onClick={() => setScopeFilter('selected')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  scopeFilter === 'selected'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Active Car Only
              </button>
            </div>
          )}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Filter tasks or vehicles..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
          />
        </div>
      </div>

      {/* High-density Table */}
      {filtered.length === 0 ? (
        <div className="p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-800">No matching work orders</p>
          <p className="text-xs text-slate-500">
            Schedule a maintenance item manually or generate recommendations from an AI Fault Scan.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 px-5">Work Order</th>
                <th className="py-2.5 px-3">Vehicle</th>
                <th className="py-2.5 px-3">Subsystem</th>
                <th className="py-2.5 px-3">Priority</th>
                <th className="py-2.5 px-3 text-right">Due Mileage</th>
                <th className="py-2.5 px-3">Due Date</th>
                <th className="py-2.5 px-3 text-right">Est. Cost</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((task) => {
                const car = vehicleMap.get(task.vehicleId);
                const priorityClass =
                  task.priority === 'critical'
                    ? 'text-red-700 font-semibold'
                    : task.priority === 'high'
                      ? 'text-amber-700 font-semibold'
                      : 'text-slate-600';
                const statusClass =
                  task.status === 'completed'
                    ? 'text-emerald-700 font-medium'
                    : task.status === 'in_progress'
                      ? 'text-blue-700 font-medium'
                      : 'text-slate-600';

                return (
                  <tr key={task.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-5 max-w-xs">
                      <p className="font-medium text-slate-900 truncate">{task.title}</p>
                      {task.notes && (
                        <p className="text-[11px] text-slate-500 truncate">{task.notes}</p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                      {car ? `${car.year} ${car.make} ${car.model}` : 'Vehicle'}
                    </td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                      {task.subsystem}
                    </td>
                    <td className={`py-3 px-3 capitalize whitespace-nowrap ${priorityClass}`}>
                      {task.priority}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {task.dueMileageKm.toLocaleString()} km
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {task.dueDate}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      ${task.estimatedCostUsd.toLocaleString()}
                    </td>
                    <td className={`py-3 px-3 whitespace-nowrap ${statusClass}`}>
                      {task.status === 'in_progress'
                        ? 'In Progress'
                        : task.status === 'completed'
                          ? 'Completed'
                          : 'Scheduled'}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {task.status === 'scheduled' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(task, 'in_progress')}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors"
                          >
                            <Play className="w-3 h-3" />
                            Start
                          </button>
                        )}
                        {task.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(task, 'completed')}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded transition-colors"
                          >
                            <Check className="w-3 h-3" />
                            Complete
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          aria-label={`Delete ${task.title}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
