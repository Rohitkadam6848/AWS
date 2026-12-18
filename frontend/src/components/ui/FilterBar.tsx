import React from 'react';
import { SlidersHorizontal, X } from 'lucide-react';

export interface FilterChip {
  key: string;
  label: string;
}

interface FilterBarProps {
  chips: FilterChip[];
  onRemoveChip: (key: string) => void;
  onClearAll: () => void;
  children: React.ReactNode;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  chips,
  onRemoveChip,
  onClearAll,
  children,
}) => {
  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-[#E8E8E8] bg-white p-3.5 shadow-card">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#696969]">
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#E23744]" />
          Filter &amp; Sort Meals
        </div>
        <div className="flex flex-wrap items-center gap-2.5">{children}</div>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => onRemoveChip(chip.key)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E23744]/30 bg-[#FFF0F1] px-3 py-1 text-xs font-semibold text-[#E23744] transition hover:bg-[#E23744] hover:text-white"
            >
              {chip.label}
              <X className="h-3 w-3" />
            </button>
          ))}
          <button
            type="button"
            onClick={onClearAll}
            className="text-xs font-semibold text-[#696969] underline hover:text-[#1C1C1C]"
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );
};
