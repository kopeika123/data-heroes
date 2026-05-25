import pino from "pino";
import type {Logger} from "../../application/ports.js";

const baseLogger = pino({
    level: process.env.LOG_LEVEL ?? "info",
});

export const logger: Logger = {
    info(payload, message) {
        baseLogger.info(payload, message);
    },
};
