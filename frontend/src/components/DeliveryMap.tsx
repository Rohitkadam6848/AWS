import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { FiCrosshair, FiInfo } from 'react-icons/fi';

interface Props {
  pickup: { lat: number; lng: number; label: string };
  drop: { lat: number; lng: number; label: string };
  driver?: { lat: number; lng: number; label: string } | null;
  routeCoordinates: [number, number][];
  isSimulatedRoute: boolean;
}

export const DeliveryMap: React.FC<Props> = ({
  pickup,
  drop,
  driver,
  routeCoordinates,
  isSimulatedRoute,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [pickup.lat, pickup.lng],
      zoom: 13,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    layersRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layersRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const boundsPoints: L.LatLngExpression[] = [
      [pickup.lat, pickup.lng],
      [drop.lat, drop.lng],
    ];

    // Restaurant / Pickup Marker
    L.circleMarker([pickup.lat, pickup.lng], {
      radius: 9,
      color: '#14532D',
      fillColor: '#15803D',
      fillOpacity: 1,
      weight: 3,
    })
      .bindPopup(`<strong>Pickup:</strong> ${pickup.label}`)
      .addTo(group);

    // Customer / Drop Marker
    L.circleMarker([drop.lat, drop.lng], {
      radius: 9,
      color: '#9A3412',
      fillColor: '#F97316',
      fillOpacity: 1,
      weight: 3,
    })
      .bindPopup(`<strong>Drop-off:</strong> ${drop.label}`)
      .addTo(group);

    // Route Polyline
    if (routeCoordinates.length > 1) {
      L.polyline(routeCoordinates, {
        color: '#15803D',
        weight: 4,
        dashArray: '8 6',
      }).addTo(group);
    }

    // Live Delivery Partner Marker
    if (driver) {
      boundsPoints.push([driver.lat, driver.lng]);
      L.circleMarker([driver.lat, driver.lng], {
        radius: 11,
        color: '#FFFFFF',
        fillColor: '#22C55E',
        fillOpacity: 1,
        weight: 3,
      })
        .bindPopup(`<strong>Delivery Partner:</strong> ${driver.label}`)
        .addTo(group);
    }

    map.fitBounds(L.latLngBounds(boundsPoints), { padding: [40, 40], maxZoom: 15 });
  }, [pickup, drop, driver, routeCoordinates]);

  const recenter = () => {
    if (!mapRef.current) return;
    const pts: L.LatLngExpression[] = [
      [pickup.lat, pickup.lng],
      [drop.lat, drop.lng],
    ];
    if (driver) pts.push([driver.lat, driver.lng]);
    mapRef.current.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 15 });
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
      <div ref={containerRef} className="h-[340px] w-full z-10" />

      <button
        type="button"
        onClick={recenter}
        className="absolute right-3 top-3 z-20 inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white/95 px-3 py-1.5 text-xs font-semibold text-ink shadow hover:border-primary"
      >
        <FiCrosshair className="h-3.5 w-3.5 text-primary" /> Center Route
      </button>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] bg-canvas px-4 py-2 text-[11px] text-muted">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#15803D]" /> Pickup
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#22C55E]" /> Partner Live
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F97316]" /> Customer
          </span>
        </div>
        {isSimulatedRoute && (
          <span className="inline-flex items-center gap-1 font-medium text-amber-800">
            <FiInfo className="h-3.5 w-3.5" /> Simulated Pune road route (Amazon Location Service adapter ready)
          </span>
        )}
      </div>
    </div>
  );
};
