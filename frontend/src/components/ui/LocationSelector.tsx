import React, { useState } from 'react';
import { ChevronDown, MapPin, Navigation, X } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState, setActiveLocation, setSelectedArea } from '../../store/store';
import { AddressAutocomplete } from '../map/AddressAutocomplete';
import { CurrentLocationButton } from '../map/CurrentLocationButton';
import { LocationPicker } from '../map/LocationPicker';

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
  const dispatch = useDispatch();
  const { activeLocation, user } = useSelector((s: RootState) => s.auth);
  const [modalOpen, setModalOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [showMapPin, setShowMapPin] = useState(false);

  return (
    <>
      <div className={`relative inline-flex items-center gap-1 ${className}`}>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          aria-label="Open global location selector"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1C1C1C] hover:text-[#E23744]"
        >
          <MapPin className="h-4 w-4 shrink-0 text-[#E23744]" />
          <span className="max-w-[140px] truncate">{activeLocation?.label || value}</span>
          <ChevronDown className="h-3.5 w-3.5 text-[#696969]" />
        </button>

        {/* Keep accessible select for quick keyboard / test compatibility */}
        <select
          aria-label="Select delivery area"
          value={areas.includes(value) ? value : 'All Pune'}
          onChange={(e) => onChange(e.target.value)}
          className="sr-only"
        >
          {areas.map((area) => (
            <option key={area} value={area}>
              {area}
            </option>
          ))}
        </select>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl space-y-4 rounded-3xl border border-[#E8E8E8] bg-white p-6 shadow-elevated">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#1C1C1C]">
                  Choose Your Delivery Location
                </h2>
                <p className="text-xs text-[#696969]">
                  Used to calculate nearby surplus kitchens, road travel estimates, and pickup eligibility.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close location modal"
                className="rounded-lg p-1 text-[#696969] hover:bg-[#F8F8F8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-[220px] flex-1">
                <AddressAutocomplete
                  value={searchText}
                  onChange={setSearchText}
                  proximity={{ lat: activeLocation.lat, lng: activeLocation.lng }}
                  onSelect={(s) => {
                    dispatch(
                      setActiveLocation({
                        label: s.name,
                        formattedAddress: s.formattedAddress,
                        locality: s.locality,
                        area: s.locality,
                        city: s.city,
                        state: s.state,
                        country: s.country,
                        postalCode: s.postalCode,
                        lat: s.lat,
                        lng: s.lng,
                        source: 'SEARCH',
                      })
                    );
                    setModalOpen(false);
                  }}
                />
              </div>
              <CurrentLocationButton onDetected={() => setModalOpen(false)} />
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase text-[#696969]">
                Pune Quick Zones
              </div>
              <div className="flex flex-wrap gap-2">
                {areas.map((area) => (
                  <button
                    key={area}
                    type="button"
                    onClick={() => {
                      dispatch(setSelectedArea(area));
                      onChange(area);
                      setModalOpen(false);
                    }}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      value === area
                        ? 'bg-[#E23744] text-white'
                        : 'border border-[#E8E8E8] bg-[#F8F8F8] text-[#1C1C1C] hover:border-[#E23744]'
                    }`}
                  >
                    {area}
                  </button>
                ))}
              </div>
            </div>

            {user?.addresses && user.addresses.length > 0 && (
              <div>
                <div className="mb-1.5 text-[11px] font-bold uppercase text-[#696969]">
                  Saved Delivery Addresses
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {user.addresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => {
                        dispatch(
                          setActiveLocation({
                            label: addr.label,
                            formattedAddress: addr.formattedAddress || addr.addressLine,
                            locality: addr.locality || addr.area,
                            area: addr.area,
                            city: addr.city,
                            state: addr.state || 'Maharashtra',
                            country: addr.country || 'India',
                            postalCode: addr.postalCode || addr.pincode,
                            lat: addr.lat,
                            lng: addr.lng,
                            source: 'SAVED',
                          })
                        );
                        setModalOpen(false);
                      }}
                      className="rounded-xl border border-[#E8E8E8] bg-[#F8F8F8] p-2.5 text-left text-xs hover:border-[#E23744]"
                    >
                      <div className="font-bold text-[#1C1C1C]">
                        {addr.label}{' '}
                        {addr.isDefault && (
                          <span className="ml-1 text-[10px] text-[#24963F]">(Default)</span>
                        )}
                      </div>
                      <div className="truncate text-[#696969]">{addr.addressLine}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="border-t border-[#F0F0F0] pt-2">
              <button
                type="button"
                onClick={() => setShowMapPin((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E23744] hover:underline"
              >
                <Navigation className="h-3.5 w-3.5" />
                {showMapPin ? 'Hide Interactive Map Pin' : 'Or pick exact location on Mapbox map'}
              </button>

              {showMapPin && (
                <div className="mt-3">
                  <LocationPicker
                    initialLat={activeLocation.lat}
                    initialLng={activeLocation.lng}
                    initialAddress={activeLocation.formattedAddress}
                    heightClassName="h-52"
                    onChange={(loc) => {
                      dispatch(
                        setActiveLocation({
                          label: loc.locality,
                          formattedAddress: loc.formattedAddress,
                          locality: loc.locality,
                          area: loc.locality,
                          city: loc.city,
                          state: loc.state,
                          country: loc.country,
                          postalCode: loc.postalCode,
                          lat: loc.lat,
                          lng: loc.lng,
                          source: 'SEARCH',
                        })
                      );
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
