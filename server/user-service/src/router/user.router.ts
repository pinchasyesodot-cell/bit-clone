import { Router } from "express";
import { UserController } from "../controller/user.controller.js";
import { validateRequest } from "../middlewares/validateRequest.js";
import { loginValidationSchema, userSearchSchema, userValidationSchema } from "../validations/user.validation.js";
import { validateToken } from "../middlewares/validateToken.js";
import { loginRateLimit } from "../middlewares/loginRateLimit.js";

class UserRouter {
    public router: Router;
    constructor() {
        this.router = Router();
        this.initRoutes();
    }
    private initRoutes = (): void => {
        this.router.post("/", validateRequest(userValidationSchema, "body"), UserController.createUser);
        this.router.get("/", validateToken, validateRequest(userSearchSchema, "query"), UserController.search);
        this.router.post(
            "/login",
            validateRequest(loginValidationSchema, "body"),
            loginRateLimit,
            UserController.login
        );
        this.router.post("/logout", UserController.logout);
        this.router.get("/profile", validateToken, UserController.getUserByUserId);
    };
}

export default new UserRouter().router;
