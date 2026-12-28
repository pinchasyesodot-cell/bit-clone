"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { io } from "socket.io-client";
import { publicConfig } from "@/config/publicConfig";
import { useAppDispatch } from "@/store/hooks";
import { sagaEventReceived, type SagaEvent } from "@/store/sagaSlice";

const REQUEST_EVENTS = ["request:created", "request:declined"] as const;
const SAGA_EVENTS = ["saga:processing", "saga:compensating", "saga:completed", "saga:failed"] as const;

// One Socket.IO connection while the user is in the app.
// Saga events also go to the store, for the progress banner; then the page renders again with fresh data.
export const LiveUpdates = () => {
    const router = useRouter();
    const dispatch = useAppDispatch();

    useEffect(() => {
        // withCredentials: the browser sends the token cookie, and saga-service checks it.
        const socket = io(publicConfig.socketUrl, { withCredentials: true });
        const refresh = () => router.refresh();
        const onSaga = (saga: SagaEvent) => {
            dispatch(sagaEventReceived(saga));
            refresh();
        };

        for (const event of REQUEST_EVENTS) socket.on(event, refresh);
        for (const event of SAGA_EVENTS) socket.on(event, onSaga);
        socket.on("connect_error", (error) => console.error("socket:", error.message));
        // Events sent while the connection was down are lost: after reconnecting, fetch the page again.
        socket.io.on("reconnect", refresh);

        return () => {
            socket.disconnect();
        };
    }, [router, dispatch]);

    return null;
};
