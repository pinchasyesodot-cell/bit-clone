export enum SagaStatus {
    PENDING = "PENDING",
    PROCESSING = "PROCESSING",
    COMPLETED = "COMPLETED",
    FAILED = "FAILED",
    COMPENSATING = "COMPENSATING",
}

export interface Saga {
    sagaId: string;
    senderId: string;
    receiverId: string;
    amount: number;
    status: SagaStatus;
    idempotencyKey?: string;
    // Set when the transfer was started by approving a request.
    requestId?: string;
}

// Bookkeeping the orchestrator keeps for itself: never sent to account-service or to the client.
export interface SagaRecord extends Saga {
    refundResends?: number;
    needsManualReview?: boolean;
}

export type UnconfirmedRefund = Saga & Pick<SagaRecord, "refundResends">;

export type SagaWithoutIdAndStatus = Omit<Saga, "sagaId" | "status">;

export type bodySaga = Omit<Saga, "sagaId" | "status" | "senderId">;

export interface SagaCommand {
    type: "DEBIT_COMMAND" | "CREDIT_COMMAND" | "REFUND_COMMAND";
    payload: Saga;
}

export const ALREADY_CREDITED = "ALREADY_CREDITED";

export interface SagaResponse {
    type: "DEBIT_RESPONSE" | "CREDIT_RESPONSE" | "REFUND_RESPONSE";
    payload: {
        sagaId: string;
        success: boolean;
        error?: string;
    };
}

export interface AccountsSagaState {
    debited: boolean;
    credited: boolean;
    refunded: boolean;
}
