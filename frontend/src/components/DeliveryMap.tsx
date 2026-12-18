import React from 'react';
import { DeliveryTrackingMap } from './map/DeliveryTrackingMap';

interface Props {
  pickup: { lat: number; lng: number; label: string };
  drop: { lat: number; lng: number; label: string };
  driver?: { lat: number; lng: number; label: string } | null;
  routeCoordinates: [number, number][];
  isSimulatedRoute: boolean;
}

export const DeliveryMap: React.FC<Props> = (props) => {
  return <DeliveryTrackingMap {...props} />;
};
