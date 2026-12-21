import { create } from "zustand";
import { io } from "socket.io-client";

const vercelBuild = import.meta.env.VITE_VERCEL_DEPLOYMENT === "1";

const useSocketStore = create((set, get) => ({
  socket: null,
  isConnected: false,

  connect: (token) => {
    const currentSocket = get().socket;

    if (currentSocket?.connected) {
      currentSocket.auth = { token };
      return;
    }

    // 2. If a broken socket exists, nuke it before starting fresh
    if (currentSocket) {
        currentSocket.disconnect();
    }

    const newSocket = io(import.meta.env.VITE_SOCKET_URL, {
      auth: { token },
      withCredentials: true,
      path: vercelBuild ? "/api/orbit/socket.io" : "/socket.io",
      transports: vercelBuild ? ["websocket"] : ["polling", "websocket"],
    });

    newSocket.on("connect", () => {
      console.log("🟢 WebSockets Connected!");
      set({ isConnected: true });
    });

    newSocket.on("disconnect", () => {
      console.log("🔴 WebSockets Disconnected");
      set({ isConnected: false });
    });

    set({ socket: newSocket });
  },

  disconnect: () => {
    const { socket } = get();
    if (socket) socket.disconnect();
    set({ socket: null, isConnected: false });
  },
}));

export default useSocketStore;
