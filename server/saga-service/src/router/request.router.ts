import { Router } from "express";
import { RequestController } from "../controller/request.controller.js";
import { validateRequest } from "../middlewares/validateRequest.js";
import { validateToken } from "../middlewares/validateToken.js";
import { transferRateLimit } from "../middlewares/transferRateLimit.js";
import { createRequestSchema, listRequestsSchema, requestIdSchema } from "../validations/request.validation.js";

class RequestRouter {
    public router: Router;

    constructor() {
        this.router = Router();
        this.initializeRoutes();
    }

    private initializeRoutes(): void {
        this.router.use(validateToken);

        this.router.post(
            "/",
            transferRateLimit,
            validateRequest(createRequestSchema, "body"),
            RequestController.create
        );
        this.router.get("/", validateRequest(listRequestsSchema, "query"), RequestController.list);
        this.router.get("/summary", RequestController.summary);
        this.router.get("/:requestId", validateRequest(requestIdSchema, "params"), RequestController.get);
        // Approving starts a transfer, so it counts toward the same per-minute limit as POST /api/saga.
        this.router.post(
            "/:requestId/approve",
            transferRateLimit,
            validateRequest(requestIdSchema, "params"),
            RequestController.approve
        );
        this.router.post("/:requestId/decline", validateRequest(requestIdSchema, "params"), RequestController.decline);
    }
}

export default new RequestRouter().router;
