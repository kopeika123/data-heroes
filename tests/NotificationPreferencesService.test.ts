import {describe, expect, it} from "vitest";
import {NotificationPreferencesService} from "../src/application/NotificationPreferencesService.js";
import type {PreferenceState} from "../src/domain/notification.js";
import {
    InMemoryGlobalPolicyRepository,
    InMemoryPreferencesRepository,
    InMemoryQuietHoursRepository,
    InMemoryUserRepository,
    TestLogger,
} from "./InMemoryRepositories.js";

const defaults: PreferenceState[] = [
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
];

function createService() {
    const users = new InMemoryUserRepository();
    const preferences = new InMemoryPreferencesRepository(defaults);
    const quietHours = new InMemoryQuietHoursRepository();
    const policies = new InMemoryGlobalPolicyRepository([
        {
            id: "marketing-sms-eu",
            notificationType: "marketing_sms",
            channel: "sms",
            region: "EU",
            action: "deny",
            reason: "blocked_by_global_policy",
            active: true,
        },
    ]);
    const logger = new TestLogger();
    const service = new NotificationPreferencesService(
        users,
        preferences,
        quietHours,
        policies,
        logger,
    );

    return {service, preferences};
}

describe("NotificationPreferencesService", () => {
    it("returns default preferences for a new user", async () => {
        const {service} = createService();

        const result = await service.getUserPreferences("user-1");

        expect(result.preferences).toEqual(defaults);
        expect(result.quietHours).toBeNull();
    });

    it("applies user preference overrides without affecting other defaults", async () => {
        const {service} = createService();

        await service.updateUserPreferences({
            userId: "user-1",
            preferences: [
                {
                    notificationType: "marketing_email",
                    channel: "email",
                    enabled: false,
                },
            ],
        });

        const result = await service.getUserPreferences("user-1");
        const marketingEmail = result.preferences.find(
            (item) => item.notificationType === "marketing_email",
        );
        const transactionalEmail = result.preferences.find(
            (item) => item.notificationType === "transactional_email",
        );

        expect(marketingEmail?.enabled).toBe(false);
        expect(transactionalEmail?.enabled).toBe(true);
    });

    it("blocks non-transactional notifications during quiet hours", async () => {
        const {service} = createService();

        await service.updateUserPreferences({
            userId: "user-1",
            quietHours: {
                enabled: true,
                start: "22:00",
                end: "08:00",
                timezone: "Europe/Berlin",
                appliesTo: "non_transactional",
            },
        });

        const marketingResult = await service.evaluate({
            userId: "user-1",
            notificationType: "marketing_push",
            channel: "push",
            region: "EU",
            datetime: "2026-05-21T21:30:00Z",
        });

        const transactionalResult = await service.evaluate({
            userId: "user-1",
            notificationType: "transactional_push",
            channel: "push",
            region: "EU",
            datetime: "2026-05-21T21:30:00Z",
        });

        expect(marketingResult).toEqual({
            decision: "deny",
            reason: "blocked_by_quiet_hours",
        });
        expect(transactionalResult).toEqual({
            decision: "allow",
            reason: "allowed",
        });
    });

    it("blocks notifications by global policy", async () => {
        const {service} = createService();

        const result = await service.evaluate({
            userId: "user-1",
            notificationType: "marketing_sms",
            channel: "sms",
            region: "EU",
            datetime: "2026-05-21T12:30:00Z",
        });

        expect(result).toEqual({
            decision: "deny",
            reason: "blocked_by_global_policy",
        });
    });

    it("keeps updates idempotent", async () => {
        const {service, preferences} = createService();

        await service.updateUserPreferences({
            userId: "user-1",
            preferences: [
                {
                    notificationType: "marketing_email",
                    channel: "email",
                    enabled: false,
                },
            ],
        });

        await service.updateUserPreferences({
            userId: "user-1",
            preferences: [
                {
                    notificationType: "marketing_email",
                    channel: "email",
                    enabled: false,
                },
            ],
        });

        const result = await service.evaluate({
            userId: "user-1",
            notificationType: "marketing_email",
            channel: "email",
            region: "US",
            datetime: "2026-05-21T12:30:00Z",
        });

        expect(preferences.getOverrideCount("user-1")).toBe(1);
        expect(result).toEqual({
            decision: "deny",
            reason: "disabled_by_user_preference",
        });
    });
});
