import React, { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { LocationSelector } from './LocationSelector';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: (value: string) => void;
  selectedArea?: string;
  onAreaChange?: (area: string) => void;
  placeholder?: string;
  recentSearches?: string[];
  popularSearches?: string[];
  showLocationDivider?: boolean;
  className?: string;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChange,
  onSubmit,
  selectedArea,
  onAreaChange,
  placeholder = 'Search for restaurant, cuisine, or surplus dish...',
  recentSearches = [],
  popularSearches = ['Biryani', 'Bakery Box', 'Thali', 'Christmas Feast', 'Pizza'],
  showLocationDivider = false,
  className = '',
}) => {
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFocused(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFocused(false);
    onSubmit?.(value);
  };

  const applySuggestion = (term: string) => {
    onChange(term);
    setFocused(false);
    onSubmit?.(term);
  };

  return (
    <div className={`relative ${className}`}>
      <form
        onSubmit={handleFormSubmit}
        className="flex items-center rounded-xl border border-[#E8E8E8] bg-white shadow-card transition focus-within:border-[#E23744]/50 focus-within:shadow-elevated"
      >
        {showLocationDivider && selectedArea !== undefined && onAreaChange && (
          <div className="hidden items-center border-r border-[#E8E8E8] px-3 py-2.5 sm:flex">
            <LocationSelector value={selectedArea} onChange={onAreaChange} />
          </div>
        )}
        <div className="flex flex-1 items-center gap-2.5 px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-[#696969]" />
          <input
            type="text"
            value={value}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 160)}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full bg-transparent text-sm text-[#1C1C1C] placeholder-[#696969] outline-none"
          />
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label="Clear search"
              className="rounded-full p-0.5 text-[#696969] hover:bg-[#F8F8F8] hover:text-[#1C1C1C]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        {onSubmit && (
          <button
            type="submit"
            className="mr-1.5 rounded-lg bg-[#E23744] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#CB202D]"
          >
            Search
          </button>
        )}
      </form>

      {focused && (recentSearches.length > 0 || popularSearches.length > 0) && (
        <div className="absolute left-0 right-0 top-full z-30 mt-2 rounded-2xl border border-[#E8E8E8] bg-white p-3 shadow-elevated">
          {recentSearches.length > 0 && (
            <div className="mb-2.5">
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#696969]">
                Recent Searches
              </p>
              <div className="flex flex-wrap gap-1.5">
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onMouseDown={() => applySuggestion(term)}
                    className="rounded-full border border-[#E8E8E8] bg-[#F8F8F8] px-3 py-1 text-xs font-medium text-[#1C1C1C] hover:border-[#E23744]/40 hover:bg-[#FFF0F1]"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#696969]">
              Popular Searches
            </p>
            <div className="flex flex-wrap gap-1.5">
              {popularSearches.map((term) => (
                <button
                  key={term}
                  type="button"
                  onMouseDown={() => applySuggestion(term)}
                  className="rounded-full border border-[#E8E8E8] bg-white px-3 py-1 text-xs font-medium text-[#696969] hover:border-[#E23744] hover:text-[#E23744]"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
