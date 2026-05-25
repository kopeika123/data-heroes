import express from "express";
import swaggerUi from "swagger-ui-express";
import {ZodError} from "zod";
import {NotificationPreferencesService} from "../application/NotificationPreferencesService.js";
import {openApiDocument} from "./openapi.js";
import {updatePreferencesSchema, evaluateSchema} from "./schemas.js";

export function createApp(service: NotificationPreferencesService) {
    const app = express();
    app.use(express.json());
    app.use("/docs", swaggerUi.serve, swaggerUi.setup(openApiDocument));
    app.get("/openapi.json", (_req, res) => {
        res.json(openApiDocument);
    });

    app.get("/health", (_req, res) => {
        res.json({status: "ok"});
    });

    app.get("/users/:id/preferences", async (req, res, next) => {
        try {
            const result = await service.getUserPreferences(req.params.id);
            res.json(result);
        } catch (error) {
            next(error);
        }
    });

    app.post("/users/:id/preferences", async (req, res, next) => {
        try {
            const payload = updatePreferencesSchema.parse(req.body);
            const result = await service.updateUserPreferences({
                userId: req.params.id,
                ...payload,
            });
            res.json(result);
        } catch (error) {
            next(error);
        }
    });

    app.post("/evaluate", async (req, res, next) => {
        try {
            const payload = evaluateSchema.parse(req.body);
            const result = await service.evaluate(payload);
            res.json(result);
        } catch (error) {
            next(error);
        }
    });

    app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
        if (error instanceof ZodError) {
            res.status(400).json({
                error: "validation_error",
                details: error.issues,
            });
            return;
        }

        const message = error instanceof Error ? error.message : "Unexpected error";
        res.status(500).json({error: "internal_error", message});
    });

    return app;
}
