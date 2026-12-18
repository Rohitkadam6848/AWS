import { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';

const WS_URL = import.meta.env.VITE_WS_URL || 'http://localhost:4000';

let sharedSocket: Socket | null = null;
let sharedToken: string | null = null;

export function getSharedSocket(token: string | null): Socket | null {
  if (!token) {
    if (sharedSocket) {
      sharedSocket.disconnect();
      sharedSocket = null;
      sharedToken = null;
    }
    return null;
  }

  if (sharedSocket && sharedToken === token) {
    return sharedSocket;
  }

  if (sharedSocket) {
    sharedSocket.disconnect();
  }

  sharedToken = token;
  sharedSocket = io(WS_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 1500,
    reconnectionAttempts: 10,
  });

  return sharedSocket;
}

export function useSocket(token: string | null) {
  const [socket, setSocket] = useState<Socket | null>(() => getSharedSocket(token));
  const [connected, setConnected] = useState<boolean>(Boolean(socket?.connected));

  useEffect(() => {
    const s = getSharedSocket(token);
    setSocket(s);
    if (!s) {
      setConnected(false);
      return;
    }

    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);

    s.on('connect', onConnect);
    s.on('disconnect', onDisconnect);
    setConnected(s.connected);

    return () => {
      s.off('connect', onConnect);
      s.off('disconnect', onDisconnect);
    };
  }, [token]);

  return { socket, connected };
}
