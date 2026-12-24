import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type SagaStatus = "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED" | "COMPENSATING";

// What saga-service sends with every saga:* event.
export type SagaEvent = {
    sagaId: string;
    senderId: string;
    receiverId: string;
    amount: number;
    status: SagaStatus;
    requestId?: string;
};

type SagaState = {
    activeSagaId: string | null;
    status: SagaStatus | null;
    // The last status heard for each saga. A transfer can finish before the approve action
    // returns its sagaId, so the events that came first are kept, not lost.
    heard: Record<string, SagaStatus>;
};

const initialState: SagaState = { activeSagaId: null, status: null, heard: {} };

export const sagaSlice = createSlice({
    name: "saga",
    initialState,
    reducers: {
        sagaStarted: (state, action: PayloadAction<string>) => {
            state.activeSagaId = action.payload;
            state.status = state.heard[action.payload] ?? "PENDING";
        },
        sagaEventReceived: (state, action: PayloadAction<SagaEvent>) => {
            const { sagaId, status } = action.payload;
            state.heard[sagaId] = status;
            if (sagaId === state.activeSagaId) state.status = status;
        },
        sagaCleared: () => initialState,
    },
});

export const { sagaStarted, sagaEventReceived, sagaCleared } = sagaSlice.actions;
