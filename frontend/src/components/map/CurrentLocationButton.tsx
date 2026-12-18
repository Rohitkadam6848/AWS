import React from 'react';
import { Crosshair, Loader2 } from 'lucide-react';
import { useGeolocation } from '../../hooks/useGeolocation';

interface CurrentLocationButtonProps {
  onDetected?: (loc: { lat: number; lng: number; locality: string; formattedAddress: string }) => void;
  compact?: boolean;
  className?: string;
}

export const CurrentLocationButton: React.FC<CurrentLocationButtonProps> = ({
  onDetected,
  compact = false,
  className = '',
}) => {
  const { detectCurrentLocation, detecting, error } = useGeolocation();

  const handleClick = async () => {
    const loc = await detectCurrentLocation();
    if (loc && onDetected) {
      onDetected({
        lat: loc.lat,
        lng: loc.lng,
        locality: loc.locality,
        formattedAddress: loc.formattedAddress,
      });
    }
  };

  return (
    <div className="inline-flex flex-col">
      <button
        type="button"
        onClick={handleClick}
        disabled={detecting}
        title="Detect current GPS location"
        className={`inline-flex items-center gap-1.5 rounded-xl border border-[#E8E8E8] bg-white px-3 py-2 text-xs font-semibold text-[#1C1C1C] shadow-sm transition hover:border-[#E23744] hover:text-[#E23744] disabled:opacity-60 ${className}`}
      >
        {detecting ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E23744]" />
        ) : (
          <Crosshair className="h-3.5 w-3.5 text-[#E23744]" />
        )}
        {!compact && <span>{detecting ? 'Detecting...' : 'Use Current Location'}</span>}
      </button>
      {error && <span className="mt-1 text-[10px] text-[#DC2626]">{error}</span>}
    </div>
  );
};
