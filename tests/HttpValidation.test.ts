import {describe, expect, it} from "vitest";
import request from "supertest";
import {NotificationPreferencesService} from "../src/application/NotificationPreferencesService.js";
import {createApp} from "../src/http/app.js";
import {
    InMemoryGlobalPolicyRepository,
    InMemoryPreferencesRepository,
    InMemoryQuietHoursRepository,
    InMemoryUserRepository,
    TestLogger,
} from "./InMemoryRepositories.js";

function createTestApp() {
    const service = new NotificationPreferencesService(
        new InMemoryUserRepository(),
        new InMemoryPreferencesRepository([
            {
                notificationType: "transactional_email",
                channel: "email",
                enabled: true,
            },
            {
                notificationType: "marketing_email",
                channel: "email",
                enabled: false,
            },
            {
                notificationType: "marketing_sms",
                channel: "sms",
                enabled: true,
            },
            {
                notificationType: "marketing_push",
                channel: "push",
                enabled: true,
            },
            {
                notificationType: "transactional_push",
                channel: "push",
                enabled: true,
            },
        ]),
        new InMemoryQuietHoursRepository(),
        new InMemoryGlobalPolicyRepository([]),
        new TestLogger(),
    );

    return createApp(service);
}

describe("HTTP validation", () => {
    it("rejects preference updates with invalid notificationType/channel pairs", async () => {
        const app = createTestApp();

        const response = await request(app)
            .post("/users/user-1/preferences")
            .send({
                preferences: [
                    {
                        notificationType: "marketing_email",
                        channel: "sms",
                        enabled: false,
                    },
                ],
            });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe("validation_error");
    });

    it("rejects evaluate requests with invalid notificationType/channel pairs", async () => {
        const app = createTestApp();

        const response = await request(app).post("/evaluate").send({
            userId: "user-1",
            notificationType: "marketing_push",
            channel: "email",
            region: "EU",
            datetime: "2026-05-21T21:30:00Z",
        });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe("validation_error");
    });
});
