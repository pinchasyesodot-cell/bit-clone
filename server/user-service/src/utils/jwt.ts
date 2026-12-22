import jwt from "jsonwebtoken";

const ALGORITHM = "HS256";

// A user ID is the 9 digits of an Israeli ID, kept as a string so a leading 0 is not lost.
export const USER_ID_PATTERN = /^\d{9}$/;

export class JWT {
    static generateToken = (
        payload: object,
        secret: jwt.Secret,
        expiresIn: NonNullable<jwt.SignOptions["expiresIn"]>
    ): string => {
        return jwt.sign(payload, secret, { algorithm: ALGORITHM, expiresIn });
    };

    // Throws jwt.TokenExpiredError or jwt.JsonWebTokenError; errorHandler turns both into a 401.
    static verifyToken = (token: string, secret: jwt.Secret): jwt.JwtPayload | string => {
        try {
            return jwt.verify(token, secret, { algorithms: [ALGORITHM] });
        } catch (error) {
            if (error instanceof jwt.JsonWebTokenError) throw error;
            // jsonwebtoken lets a plain SyntaxError through when the payload is not JSON.
            throw new jwt.JsonWebTokenError("invalid token");
        }
    };

    static getUserId = (token: string, secret: jwt.Secret): string | null => {
        const payload = JWT.verifyToken(token, secret);
        const userId: unknown = typeof payload === "string" ? undefined : payload.userId;
        return typeof userId === "string" && USER_ID_PATTERN.test(userId) ? userId : null;
    };
}
