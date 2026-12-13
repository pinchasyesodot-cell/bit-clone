export interface TokenPayload {
    // 9 digits, as a string (see USER_ID_PATTERN)
    userId: string;
}

declare global {
    namespace Express {
        interface Request {
            user?: TokenPayload;
        }
    }
}
