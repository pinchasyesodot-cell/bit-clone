import type { CookieOptions, Request, Response } from "express";
import type { User, UserLogin, UserSearchQuery } from "../interfaces/userType.js";
import { UserService } from "../service/user.service.js";
import { wrapAsync } from "../utils/wrapAsync.js";
import { AppError } from "../utils/AppError.js";
import { TOKEN_COOKIE } from "../utils/authToken.js";
import { config } from "../config/env.js";

// httpOnly: no script on the page can read the token. sameSite lax: other sites cannot send it with a POST.
const cookieOptions = (): CookieOptions => ({
    httpOnly: true,
    sameSite: "lax",
    secure: config.COOKIE_SECURE,
    path: "/",
});

const userOf = (req: Request): string => {
    if (!req.user) throw new AppError("Unauthorized", 401);
    return req.user.userId;
};

export class UserController {
    static createUser = wrapAsync(async (req: Request, res: Response): Promise<void> => {
        const userData = req.body as User;
        const newUser = await UserService.createUser(userData);
        res.status(201).json(newUser);
    });

    // The token goes in a cookie for the browser, and in the Authorization header for API clients.
    static login = wrapAsync(async (req: Request, res: Response): Promise<void> => {
        const userData = req.body as UserLogin;
        const loginResult = await UserService.login(userData);
        res.cookie(TOKEN_COOKIE, loginResult.token, { ...cookieOptions(), maxAge: 60 * 60 * 1000 });
        res.setHeader("Authorization", `Bearer ${loginResult.token}`);
        res.status(200).json({ userId: loginResult.userId, userName: loginResult.userName });
    });

    static logout = (_req: Request, res: Response): void => {
        res.clearCookie(TOKEN_COOKIE, cookieOptions());
        res.status(204).end();
    };

    static getUserByUserId = wrapAsync(async (req: Request, res: Response): Promise<void> => {
        const userData = await UserService.getUserByUserId(userOf(req));
        res.status(200).json(userData);
    });

    static search = wrapAsync(async (req: Request, res: Response): Promise<void> => {
        const users = await UserService.search(userOf(req), req.query as unknown as UserSearchQuery);
        res.status(200).json(users);
    });
}
