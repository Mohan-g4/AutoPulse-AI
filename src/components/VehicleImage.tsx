import { useState } from 'react';
import { Car } from 'lucide-react';
import type { VehicleBodyType } from '../lib/types';

export type VehicleAssetKind = VehicleBodyType | 'cutaway' | 'backdrop';

const ASSET_MAP: Record<VehicleAssetKind, string> = {
  cutaway: '/src/assets/images/vehicle_cutaway_diagram_1797394766438.jpg',
  sedan: '/src/assets/images/sedan_studio_side_1797394767968.jpg',
  suv: '/src/assets/images/suv_studio_side_1797394768643.jpg',
  hybrid: '/src/assets/images/hybrid_studio_side_1797394768592.jpg',
  backdrop: '/src/assets/images/automotive_studio_backdrop_1797405305715.jpg',
};

interface Props {
  kind: VehicleAssetKind;
  alt: string;
  className?: string;
}

export function VehicleImage({ kind, alt, className = '' }: Props) {
  const [failed, setFailed] = useState(false);
  const src = ASSET_MAP[kind];

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-500 p-4 ${className}`}
      >
        <Car className="w-8 h-8 mb-2 text-slate-400" />
        <span className="text-xs font-medium text-slate-600 text-center">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
