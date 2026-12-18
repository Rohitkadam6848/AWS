import { NearbyProvider } from '../../types/api';
import { MapMarkerConfig } from './MapboxMap';

export function getProviderMarkerColor(kind: NearbyProvider['markerKind']): string {
  if (kind === 'FESTIVAL') return '#F97316'; // Orange: Festival food provider
  if (kind === 'BAKERY') return '#9333EA'; // Purple: Bakery
  return '#E23744'; // Red: Restaurant or hotel
}

export function toRestaurantMarker(
  provider: NearbyProvider,
  selected: boolean,
  onSelect: (provider: NearbyProvider) => void
): MapMarkerConfig {
  return {
    id: `provider_${provider.id}`,
    lat: provider.location.lat,
    lng: provider.location.lng,
    color: getProviderMarkerColor(provider.markerKind),
    badgeText: provider.availableListingsCount > 0 ? String(provider.availableListingsCount) : undefined,
    title: `${provider.name} (${provider.straightDistanceKm} km)`,
    selected,
    onClick: () => onSelect(provider),
  };
}
