import { MapMarkerConfig } from './MapboxMap';

export interface NgoRequirementMapItem {
  id: string;
  ngoName: string;
  title: string;
  area: string;
  remainingMeals: number;
  urgencyLevel: string;
  distanceKm: number;
  lat: number;
  lng: number;
}

export function toNgoRequirementMarker(
  req: NgoRequirementMapItem,
  selected: boolean,
  onSelect: (req: NgoRequirementMapItem) => void
): MapMarkerConfig {
  return {
    id: `ngo_req_${req.id}`,
    lat: req.lat,
    lng: req.lng,
    color: '#24963F',
    badgeText: String(req.remainingMeals),
    title: `${req.ngoName} (${req.remainingMeals} meals needed • ${req.urgencyLevel})`,
    selected,
    onClick: () => onSelect(req),
  };
}
