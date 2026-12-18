import React from 'react';
import { Columns2, LayoutList, Map as MapIcon } from 'lucide-react';

export type DiscoveryViewMode = 'LIST' | 'MAP' | 'SPLIT';

interface MapViewToggleProps {
  mode: DiscoveryViewMode;
  onChange: (mode: DiscoveryViewMode) => void;
}

export const MapViewToggle: React.FC<MapViewToggleProps> = ({ mode, onChange }) => {
  const opts: { id: DiscoveryViewMode; label: string; icon: React.ReactNode }[] = [
    { id: 'LIST', label: 'List View', icon: <LayoutList className="h-3.5 w-3.5" /> },
    { id: 'SPLIT', label: 'Split View', icon: <Columns2 className="h-3.5 w-3.5" /> },
    { id: 'MAP', label: 'Map View', icon: <MapIcon className="h-3.5 w-3.5" /> },
  ];

  return (
    <div
      className="inline-flex rounded-xl border border-[#E8E8E8] bg-[#F8F8F8] p-1"
      role="group"
      aria-label="Marketplace view mode"
    >
      {opts.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            mode === o.id
              ? 'bg-[#E23744] text-white shadow-sm'
              : 'text-[#696969] hover:text-[#1C1C1C]'
          }`}
        >
          {o.icon}
          <span>{o.label}</span>
        </button>
      ))}
    </div>
  );
};
