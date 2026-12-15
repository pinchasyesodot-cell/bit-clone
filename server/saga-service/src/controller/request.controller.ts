import type { Request, Response } from "express";
import type { NewRequest, RequestListQuery } from "../interfaces/RequestType.js";
import { RequestManager } from "../managers/request.manager.js";
import { AppError } from "../utils/AppError.js";
import { wrapAsync } from "../utils/wrapAsync.js";

const userOf = (req: Request): string => {
    if (!req.user) throw new AppError("Unauthorized", 401);
    return req.user.userId;
};

type WithRequestId = Request<{ requestId: string }>;

export class RequestController {
    static create = wrapAsync(async (req: Request, res: Response) => {
        const view = await RequestManager.create(userOf(req), req.body as NewRequest);
        res.status(201).json(view);
    });

    static list = wrapAsync(async (req: Request, res: Response) => {
        const page = await RequestManager.list(userOf(req), req.query as unknown as RequestListQuery);
        res.status(200).json(page);
    });

    static summary = wrapAsync(async (req: Request, res: Response) => {
        res.status(200).json(await RequestManager.summary(userOf(req)));
    });

    static get = wrapAsync(async (req: WithRequestId, res: Response) => {
        res.status(200).json(await RequestManager.get(userOf(req), req.params.requestId));
    });

    static approve = wrapAsync(async (req: WithRequestId, res: Response) => {
        res.status(200).json(await RequestManager.approve(userOf(req), req.params.requestId));
    });

    static decline = wrapAsync(async (req: WithRequestId, res: Response) => {
        res.status(200).json(await RequestManager.decline(userOf(req), req.params.requestId));
    });
}
