import React, { useState } from 'react';
import { MapPin } from 'lucide-react';
import { GeocodeSuggestion, reverseGeocode } from '../../services/mapboxService';
import { AddressAutocomplete } from './AddressAutocomplete';
import { CurrentLocationButton } from './CurrentLocationButton';
import { MapboxMap } from './MapboxMap';

export interface PickedLocation {
  lat: number;
  lng: number;
  formattedAddress: string;
  locality: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

interface LocationPickerProps {
  initialLat?: number;
  initialLng?: number;
  initialAddress?: string;
  markerColor?: string;
  heightClassName?: string;
  onChange: (loc: PickedLocation) => void;
}

export const LocationPicker: React.FC<LocationPickerProps> = ({
  initialLat = 18.5362,
  initialLng = 73.894,
  initialAddress = '',
  markerColor = '#E23744',
  heightClassName = 'h-64',
  onChange,
}) => {
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: initialLat,
    lng: initialLng,
  });
  const [query, setQuery] = useState(initialAddress);
  const [resolving, setResolving] = useState(false);

  const emitReverse = async (lat: number, lng: number) => {
    setCoords({ lat, lng });
    setResolving(true);
    try {
      const rev = await reverseGeocode(lat, lng);
      setQuery(rev.formattedAddress);
      onChange({
        lat,
        lng,
        formattedAddress: rev.formattedAddress,
        locality: rev.locality,
        city: rev.city,
        state: rev.state,
        postalCode: rev.postalCode,
        country: rev.country,
      });
    } finally {
      setResolving(false);
    }
  };

  const handleSelectSuggestion = (s: GeocodeSuggestion) => {
    setCoords({ lat: s.lat, lng: s.lng });
    setQuery(s.formattedAddress);
    onChange({
      lat: s.lat,
      lng: s.lng,
      formattedAddress: s.formattedAddress,
      locality: s.locality,
      city: s.city,
      state: s.state,
      postalCode: s.postalCode,
      country: s.country,
    });
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-[220px] flex-1">
          <AddressAutocomplete
            value={query}
            onChange={setQuery}
            onSelect={handleSelectSuggestion}
            proximity={coords}
          />
        </div>
        <CurrentLocationButton
          onDetected={(loc) => {
            emitReverse(loc.lat, loc.lng);
          }}
        />
      </div>

      <MapboxMap
        center={[coords.lng, coords.lat]}
        zoom={14}
        heightClassName={heightClassName}
        onMapClick={(lat, lng) => emitReverse(lat, lng)}
        markers={[
          {
            id: 'picked-pin',
            lat: coords.lat,
            lng: coords.lng,
            color: markerColor,
            draggable: true,
            title: 'Drag to refine exact pickup / delivery pin',
            onDragEnd: (lat, lng) => emitReverse(lat, lng),
          },
        ]}
        bottomLeftOverlay={
          <div className="rounded-xl border border-[#E8E8E8] bg-white/95 px-3 py-1.5 text-[11px] font-medium text-[#1C1C1C] shadow-sm">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3 text-[#E23744]" />
              {resolving
                ? 'Resolving address...'
                : `Pin: ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)} (Click or drag marker)`}
            </span>
          </div>
        }
      />
    </div>
  );
};
