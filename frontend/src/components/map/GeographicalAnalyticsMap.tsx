import React, { useState } from 'react';
import { Flame, Layers, ShieldCheck } from 'lucide-react';
import { MapboxMap, MapMarkerConfig } from './MapboxMap';
import { MapLegend } from './MapLegend';

interface GeoAnalyticsFeatureCollection {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    geometry: { type: 'Point'; coordinates: [number, number] };
    properties: {
      kind: string;
      id: string;
      name: string;
      area: string;
      verificationStatus: string;
      weight: number;
    };
  }>;
}

interface LocalityMetric {
  area: string;
  lat: number;
  lng: number;
  activeSurplusMeals: number;
  rescuedMeals: number;
  ngoDemandMeals: number;
  ordersCount: number;
}

interface GeographicalAnalyticsMapProps {
  featureCollection: GeoAnalyticsFeatureCollection;
  localityMetrics: LocalityMetric[];
  privacyNote: string;
}

export const GeographicalAnalyticsMap: React.FC<GeographicalAnalyticsMapProps> = ({
  featureCollection,
  localityMetrics,
  privacyNote,
}) => {
  const [showHeatmap, setShowHeatmap] = useState(true);

  const features = featureCollection?.features ?? [];
  const metrics = localityMetrics ?? [];

  const markers: MapMarkerConfig[] = features.map((f) => {
    const kind = f.properties.kind;
    const color =
      kind === 'NGO'
        ? '#24963F'
        : kind === 'FESTIVAL'
          ? '#F97316'
          : kind === 'BAKERY'
            ? '#9333EA'
            : '#E23744';

    return {
      id: `${kind}_${f.properties.id}`,
      lat: f.geometry.coordinates[1],
      lng: f.geometry.coordinates[0],
      color,
      title: `${f.properties.name} (${f.properties.area})`,
    };
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs text-[#24963F] font-semibold">
          <ShieldCheck className="h-4 w-4" />
          <span>{privacyNote}</span>
        </div>

        <button
          type="button"
          onClick={() => setShowHeatmap((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E8E8] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1C1C] hover:border-[#E23744]"
        >
          {showHeatmap ? (
            <>
              <Layers className="h-3.5 w-3.5 text-[#E23744]" /> Switch to Clustered Markers
            </>
          ) : (
            <>
              <Flame className="h-3.5 w-3.5 text-[#E23744]" /> Show Surplus Density Heatmap
            </>
          )}
        </button>
      </div>

      <MapboxMap
        center={[73.875, 18.54]}
        zoom={11.8}
        heightClassName="h-80"
        markers={markers}
        clusterFeatureCollection={
          features.length > 0 ? featureCollection : null
        }
        showHeatmap={showHeatmap}
        bottomLeftOverlay={
          <MapLegend
            items={[
              { label: 'Restaurants', color: '#E23744' },
              { label: 'Bakeries', color: '#9333EA' },
              { label: 'Festivals', color: '#F97316' },
              { label: 'NGOs', color: '#24963F' },
            ]}
          />
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((loc) => (
          <div
            key={loc.area}
            className="rounded-xl border border-[#E8E8E8] bg-[#F8F8F8] p-3 text-xs"
          >
            <div className="font-bold text-[#1C1C1C]">{loc.area}</div>
            <div className="mt-1 space-y-0.5 text-[#696969]">
              <div>
                Active Surplus: <strong className="text-[#E23744]">{loc.activeSurplusMeals}</strong>
              </div>
              <div>
                Rescued Meals: <strong className="text-[#24963F]">{loc.rescuedMeals}</strong>
              </div>
              <div>
                NGO Demand: <strong className="text-[#1C1C1C]">{loc.ngoDemandMeals}</strong>
              </div>
              <div>Aggregated Orders: {loc.ordersCount}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
