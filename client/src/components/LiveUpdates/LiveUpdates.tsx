"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { io } from "socket.io-client";
import { SOCKET_URL } from "@/config/publicEnv";

// After these events the data on the screen may be out of date.
const REFRESH_ON = [
    "request:created",
    "request:declined",
    "saga:processing",
    "saga:compensating",
    "saga:completed",
    "saga:failed",
] as const;

// One Socket.IO connection while the user is in the app.
// When the server says something changed, the page renders again with fresh data.
export const LiveUpdates = () => {
    const router = useRouter();

    useEffect(() => {
        // withCredentials: the browser sends the token cookie, and saga-service checks it.
        const socket = io(SOCKET_URL, { withCredentials: true });
        const refresh = () => router.refresh();

        for (const event of REFRESH_ON) socket.on(event, refresh);
        socket.on("connect_error", (error) => console.error("socket:", error.message));

        return () => {
            socket.disconnect();
        };
    }, [router]);

    return null;
};
