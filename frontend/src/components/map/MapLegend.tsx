import React from 'react';

export interface LegendItem {
  label: string;
  color: string;
}

const DEFAULT_ITEMS: LegendItem[] = [
  { label: 'Restaurant / Hotel', color: '#E23744' },
  { label: 'Festival Food', color: '#F97316' },
  { label: 'Bakery', color: '#9333EA' },
  { label: 'NGO Hub', color: '#24963F' },
  { label: 'Your Location', color: '#2563EB' },
];

export const MapLegend: React.FC<{ items?: LegendItem[]; className?: string }> = ({
  items = DEFAULT_ITEMS,
  className = '',
}) => {
  return (
    <div
      className={`flex flex-wrap items-center gap-3 rounded-xl border border-[#E8E8E8] bg-white/95 px-3 py-2 text-[11px] font-medium text-[#1C1C1C] shadow-sm ${className}`}
    >
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-full border border-white shadow-sm"
            style={{ backgroundColor: item.color }}
          />
          {item.label}
        </span>
      ))}
    </div>
  );
};
