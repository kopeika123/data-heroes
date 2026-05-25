import {DateTime} from "luxon";
import type {
    EvaluationRequest,
    EvaluationResult,
    GlobalPolicy,
    PreferenceState,
    QuietHours,
    UserPreferences,
} from "../domain/notification.js";
import {
    isChannelValidForType,
    isTransactional,
} from "../domain/notification.js";
import type {
    GlobalPolicyRepository,
    Logger,
    PreferencesRepository,
    QuietHoursRepository,
    UpdatePreferencesCommand,
    UserRepository,
} from "./ports.js";

export class NotificationPreferencesService {
    constructor(
        private readonly users: UserRepository,
        private readonly preferences: PreferencesRepository,
        private readonly quietHours: QuietHoursRepository,
        private readonly policies: GlobalPolicyRepository,
        private readonly logger: Logger,
    ) {
    }

    async getUserPreferences(userId: string): Promise<UserPreferences> {
        // Для тестового сервиса пользователь создается лениво при первом обращении.
        await this.users.ensureExists(userId);
        const [defaults, overrides, quietHours] = await Promise.all([
            this.preferences.getDefaults(),
            this.preferences.getUserOverrides(userId),
            this.quietHours.getByUserId(userId),
        ]);

        return {
            userId,
            preferences: mergePreferences(defaults, overrides),
            quietHours,
        };
    }

    async updateUserPreferences(
        command: UpdatePreferencesCommand,
    ): Promise<UserPreferences> {
        await this.users.ensureExists(command.userId);

        if (command.preferences) {
            for (const preference of command.preferences) {
                await this.preferences.upsertUserOverride(command.userId, preference);
                this.logger.info(
                    {
                        event: "preferences_updated",
                        userId: command.userId,
                        notificationType: preference.notificationType,
                        channel: preference.channel,
                        enabled: preference.enabled,
                    },
                    "User preference updated",
                );
            }
        }

        if (command.quietHours) {
            await this.quietHours.upsert(command.userId, command.quietHours);
            this.logger.info(
                {
                    event: "quiet_hours_updated",
                    userId: command.userId,
                    quietHours: command.quietHours,
                },
                "Quiet hours updated",
            );
        }

        return this.getUserPreferences(command.userId);
    }

    async evaluate(request: EvaluationRequest): Promise<EvaluationResult> {
        await this.users.ensureExists(request.userId);

        if (!isChannelValidForType(request.notificationType, request.channel)) {
            return this.logDecision(request, {
                decision: "deny",
                reason: "invalid_channel_for_notification_type",
            });
        }

        const timestamp = DateTime.fromISO(request.datetime, {setZone: true});
        if (!timestamp.isValid) {
            return this.logDecision(request, {
                decision: "deny",
                reason: "invalid_datetime",
            });
        }

        const [defaults, overrides, quietHours, policies] = await Promise.all([
            this.preferences.getDefaults(),
            this.preferences.getUserOverrides(request.userId),
            this.quietHours.getByUserId(request.userId),
            this.policies.listActive(),
        ]);

        const effectivePreference = getEffectivePreference(
            defaults,
            overrides,
            request.notificationType,
            request.channel,
        );

        // Глобальная политика имеет приоритет над пользовательским выбором:
        // если тип/канал/регион запрещены на уровне платформы, дальше проверка не идет.
        const matchingPolicy = matchPolicy(policies, request);
        if (matchingPolicy) {
            return this.logDecision(request, {
                decision: "deny",
                reason: "blocked_by_global_policy",
            });
        }

        if (!effectivePreference.enabled) {
            return this.logDecision(request, {
                decision: "deny",
                reason: hasOverride(
                    overrides,
                    request.notificationType,
                    request.channel,
                )
                    ? "disabled_by_user_preference"
                    : "disabled_by_default_preference",
            });
        }

        if (shouldBlockByQuietHours(quietHours, request.notificationType, timestamp)) {
            return this.logDecision(request, {
                decision: "deny",
                reason: "blocked_by_quiet_hours",
            });
        }

        return this.logDecision(request, {
            decision: "allow",
            reason: "allowed",
        });
    }

    private logDecision(
        request: EvaluationRequest,
        result: EvaluationResult,
    ): EvaluationResult {
        this.logger.info(
            {
                event: "notification_evaluated",
                ...request,
                ...result,
            },
            "Notification delivery evaluated",
        );
        return result;
    }
}

function mergePreferences(
    defaults: PreferenceState[],
    overrides: PreferenceState[],
): PreferenceState[] {
    const merged = new Map<string, PreferenceState>();

    for (const item of defaults) {
        merged.set(keyOf(item.notificationType, item.channel), item);
    }

    // Пользовательские overrides замещают только совпадающую пару type/channel,
    // не затрагивая остальные дефолтные настройки.
    for (const item of overrides) {
        merged.set(keyOf(item.notificationType, item.channel), item);
    }

    return [...merged.values()];
}

function getEffectivePreference(
    defaults: PreferenceState[],
    overrides: PreferenceState[],
    notificationType: PreferenceState["notificationType"],
    channel: PreferenceState["channel"],
): PreferenceState {
    return (
        overrides.find(
            (item) =>
                item.notificationType === notificationType && item.channel === channel,
        ) ??
        defaults.find(
            (item) =>
                item.notificationType === notificationType && item.channel === channel,
        ) ?? {notificationType, channel, enabled: false}
    );
}

function hasOverride(
    overrides: PreferenceState[],
    notificationType: PreferenceState["notificationType"],
    channel: PreferenceState["channel"],
) {
    return overrides.some(
        (item) =>
            item.notificationType === notificationType && item.channel === channel,
    );
}

function matchPolicy(
    policies: GlobalPolicy[],
    request: EvaluationRequest,
): GlobalPolicy | undefined {
    return policies.find((policy) => {
        if (!policy.active) {
            return false;
        }

        return (
            (policy.notificationType === null ||
                policy.notificationType === request.notificationType) &&
            (policy.channel === null || policy.channel === request.channel) &&
            (policy.region === null || policy.region === request.region)
        );
    });
}

function shouldBlockByQuietHours(
    quietHours: QuietHours | null,
    notificationType: PreferenceState["notificationType"],
    datetime: DateTime,
) {
    if (!quietHours?.enabled) {
        return false;
    }

    if (
        quietHours.appliesTo === "non_transactional" &&
        isTransactional(notificationType)
    ) {
        return false;
    }

    const localTime = datetime.setZone(quietHours.timezone);
    if (!localTime.isValid) {
        return false;
    }

    const minutes = localTime.hour * 60 + localTime.minute;
    const [startHour, startMinute] = quietHours.start.split(":").map(Number);
    const [endHour, endMinute] = quietHours.end.split(":").map(Number);
    const start = startHour * 60 + startMinute;
    const end = endHour * 60 + endMinute;

    if (start === end) {
        // Одинаковое начало и конец трактуем как "весь день в quiet hours".
        return true;
    }

    if (start < end) {
        return minutes >= start && minutes < end;
    }

    // Интервал вроде 22:00-08:00 пересекает полночь, поэтому условие разбивается на две части.
    return minutes >= start || minutes < end;
}

function keyOf(notificationType: string, channel: string) {
    return `${notificationType}:${channel}`;
}
