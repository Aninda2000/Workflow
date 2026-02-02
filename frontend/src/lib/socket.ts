import { io } from 'socket.io-client';

const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL?.replace('/api/v1', '') || 'http://localhost:4000';

export function createSocket() {
  return io(SOCKET_URL, {
    path: '/socket.io',
    autoConnect: true,
    withCredentials: true,
    transports: ['websocket', 'polling'],
  });
}

export type SocketEvents = {
  'execution:status': { executionId: string; status: string; error?: string };
  'node:status': { executionId: string; nodeId: string; status: string; output?: unknown; error?: string };
};
