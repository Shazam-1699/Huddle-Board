import { io } from "socket.io-client";

export const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";

let socket = null;

export function getSocket() {
  if (!socket) {
    socket = io(API_BASE_URL, { autoConnect: false });
  }
  return socket;
}
