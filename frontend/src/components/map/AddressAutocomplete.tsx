import React, { useEffect, useState } from 'react';
import { MapPin, Search, X } from 'lucide-react';
import { GeocodeSuggestion, searchAddresses } from '../../services/mapboxService';

interface AddressAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onSelect: (suggestion: GeocodeSuggestion) => void;
  proximity?: { lat: number; lng: number };
  placeholder?: string;
  className?: string;
}

export const AddressAutocomplete: React.FC<AddressAutocompleteProps> = ({
  value,
  onChange,
  onSelect,
  proximity,
  placeholder = 'Search locality, street, landmark, or address...',
  className = '',
}) => {
  const [suggestions, setSuggestions] = useState<GeocodeSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const trimmed = value.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await searchAddresses(trimmed, proximity, controller.signal);
        setSuggestions(res);
      } finally {
        setLoading(false);
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, proximity?.lat, proximity?.lng]);

  return (
    <div className={`relative ${className}`}>
      <div className="flex items-center gap-2 rounded-xl border border-[#E8E8E8] bg-white px-3 py-2 focus-within:border-[#E23744]">
        <Search className="h-4 w-4 shrink-0 text-[#696969]" />
        <input
          type="text"
          value={value}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 180)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          className="w-full bg-transparent text-xs text-[#1C1C1C] placeholder-[#696969] outline-none"
        />
        {value && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              setSuggestions([]);
            }}
            aria-label="Clear address search"
            className="text-[#696969] hover:text-[#1C1C1C]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (loading || suggestions.length > 0) && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-60 overflow-y-auto rounded-2xl border border-[#E8E8E8] bg-white p-1.5 shadow-elevated">
          {loading ? (
            <div className="px-3 py-2 text-xs text-[#696969]">Searching Mapbox places...</div>
          ) : (
            suggestions.map((s) => (
              <button
                key={s.id}
                type="button"
                onMouseDown={() => {
                  onSelect(s);
                  onChange(s.formattedAddress);
                  setOpen(false);
                }}
                className="flex w-full items-start gap-2 rounded-xl px-3 py-2 text-left text-xs hover:bg-[#FFF0F1]"
              >
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E23744]" />
                <div className="min-w-0">
                  <div className="truncate font-semibold text-[#1C1C1C]">{s.name}</div>
                  <div className="truncate text-[11px] text-[#696969]">{s.formattedAddress}</div>
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
};
