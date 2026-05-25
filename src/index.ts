import "dotenv/config";
import {NotificationPreferencesService} from "./application/NotificationPreferencesService.js";
import {
    PostgresGlobalPolicyRepository,
    PostgresPreferencesRepository,
    PostgresQuietHoursRepository,
    PostgresUserRepository,
} from "./infrastructure/db/PostgresRepositories.js";
import {logger} from "./infrastructure/logging/logger.js";
import {createApp} from "./http/app.js";

const service = new NotificationPreferencesService(
    new PostgresUserRepository(),
    new PostgresPreferencesRepository(),
    new PostgresQuietHoursRepository(),
    new PostgresGlobalPolicyRepository(),
    logger,
);

const app = createApp(service);
const port = Number(process.env.PORT ?? 3000);

app.listen(port, () => {
    logger.info({port}, "Service started");
});
