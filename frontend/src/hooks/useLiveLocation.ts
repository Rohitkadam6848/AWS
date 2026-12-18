import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '../services/api';
import { useSocket } from './useSocket';

export function useLiveLocation(token: string | null) {
  const { socket } = useSocket(token);
  const [activeDeliveryId, setActiveDeliveryId] = useState<string | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string>('Idle');
  const watchIdRef = useRef<number | null>(null);
  const lastSentAtRef = useRef<number>(0);

  const stopLiveTracking = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setActiveDeliveryId(null);
    setGpsStatus('Stopped');
  }, []);

  const startLiveTracking = useCallback(
    (deliveryId: string) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setGpsStatus('Browser Geolocation unavailable. Use Simulate GPS Step for demo.');
        return;
      }
      stopLiveTracking();
      setActiveDeliveryId(deliveryId);
      setGpsStatus('Requesting GPS permission...');

      watchIdRef.current = navigator.geolocation.watchPosition(
        async (pos) => {
          const now = Date.now();
          // Controlled throttle: send at most once every 3.5 seconds
          if (now - lastSentAtRef.current < 3500) return;
          lastSentAtRef.current = now;

          const payload = {
            deliveryId,
            latitude: Number(pos.coords.latitude.toFixed(6)),
            longitude: Number(pos.coords.longitude.toFixed(6)),
            accuracy: Math.round(pos.coords.accuracy || 12),
            heading: pos.coords.heading ?? undefined,
            speed: pos.coords.speed ? Number((pos.coords.speed * 3.6).toFixed(1)) : 22,
            timestamp: new Date(pos.timestamp).toISOString(),
          };
          setGpsStatus(`Sharing Live GPS (${payload.latitude}, ${payload.longitude})`);
          if (socket?.connected) {
            socket.emit('delivery:location:update', payload);
          } else if (token) {
            await apiRequest(`/deliveries/${deliveryId}/location`, {
              method: 'POST',
              token,
              body: JSON.stringify(payload),
            }).catch(() => {});
          }
        },
        (err) => {
          setGpsStatus(`GPS error (${err.message}). Use Simulate GPS Step for demo.`);
        },
        { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 }
      );
    },
    [socket, token, stopLiveTracking]
  );

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  return {
    activeDeliveryId,
    gpsStatus,
    setGpsStatus,
    startLiveTracking,
    stopLiveTracking,
  };
}
