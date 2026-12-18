import React from 'react';
import { ChevronDown, MapPin } from 'lucide-react';

export const PUNE_LOCATIONS = [
  'All Pune',
  'Koregaon Park',
  'Baner',
  'Viman Nagar',
  'Shivajinagar',
];

interface LocationSelectorProps {
  value: string;
  onChange: (area: string) => void;
  areas?: string[];
  className?: string;
}

export const LocationSelector: React.FC<LocationSelectorProps> = ({
  value,
  onChange,
  areas = PUNE_LOCATIONS,
  className = '',
}) => {
  return (
    <div className={`relative inline-flex items-center ${className}`}>
      <MapPin className="pointer-events-none h-4 w-4 shrink-0 text-[#E23744]" />
      <select
        aria-label="Select delivery area"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="appearance-none bg-transparent pl-1.5 pr-5 text-sm font-medium text-[#1C1C1C] outline-none cursor-pointer"
      >
        {areas.map((area) => (
          <option key={area} value={area}>
            {area}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none -ml-4 h-3.5 w-3.5 text-[#696969]" />
    </div>
  );
};
