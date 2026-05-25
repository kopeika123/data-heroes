import type {
    GlobalPolicyRepository,
    PreferencesRepository,
    QuietHoursRepository,
    UserRepository,
    UserRecord,
} from "../../application/ports.js";
import type {
    Channel,
    GlobalPolicy,
    NotificationType,
    PreferenceState,
    QuietHours,
    Region,
} from "../../domain/notification.js";
import {query} from "./database.js";

export class PostgresUserRepository implements UserRepository {
    async ensureExists(userId: string): Promise<UserRecord> {
        const result = await query<{ id: string; created_at: Date }>(
            `
                insert into users (id)
                values ($1) on conflict (id) do
                update set id = excluded.id
                    returning id, created_at
            `,
            [userId],
        );

        // GET /preferences и POST /evaluate не требуют отдельной команды "create user",
        // поэтому запись создается идемпотентно при первом обращении.
        return {
            id: result.rows[0].id,
            createdAt: result.rows[0].created_at,
        };
    }
}

export class PostgresPreferencesRepository implements PreferencesRepository {
    async getDefaults(): Promise<PreferenceState[]> {
        const result = await query<{
            notification_type: NotificationType;
            channel: Channel;
            enabled: boolean;
        }>(
            `
                select notification_type, channel, enabled
                from default_preferences
                order by notification_type, channel
            `,
        );

        return result.rows.map(mapPreferenceRow);
    }

    async getUserOverrides(userId: string): Promise<PreferenceState[]> {
        const result = await query<{
            notification_type: NotificationType;
            channel: Channel;
            enabled: boolean;
        }>(
            `
                select notification_type, channel, enabled
                from user_preference_overrides
                where user_id = $1
                order by notification_type, channel
            `,
            [userId],
        );

        return result.rows.map(mapPreferenceRow);
    }

    async upsertUserOverride(
        userId: string,
        preference: PreferenceState,
    ): Promise<void> {
        await query(
            `
                insert into user_preference_overrides (user_id,
                                                       notification_type,
                                                       channel,
                                                       enabled)
                values ($1, $2, $3, $4) on conflict (user_id, notification_type, channel)
      do
                -- Повторная запись того же состояния не создает дублей и не меняет семантику команды.
                update set enabled = excluded.enabled, updated_at = now()
            `,
            [
                userId,
                preference.notificationType,
                preference.channel,
                preference.enabled,
            ],
        );
    }
}

export class PostgresQuietHoursRepository implements QuietHoursRepository {
    async getByUserId(userId: string): Promise<QuietHours | null> {
        const result = await query<{
            enabled: boolean;
            start_local: string;
            end_local: string;
            timezone: string;
            applies_to: QuietHours["appliesTo"];
        }>(
            `
                select enabled, start_local, end_local, timezone, applies_to
                from user_quiet_hours
                where user_id = $1
            `,
            [userId],
        );

        const row = result.rows[0];
        if (!row) {
            return null;
        }

        return {
            enabled: row.enabled,
            start: row.start_local.slice(0, 5),
            end: row.end_local.slice(0, 5),
            timezone: row.timezone,
            appliesTo: row.applies_to,
        };
    }

    async upsert(userId: string, quietHours: QuietHours): Promise<void> {
        await query(
            `
                insert into user_quiet_hours (user_id,
                                              enabled,
                                              start_local,
                                              end_local,
                                              timezone,
                                              applies_to)
                values ($1, $2, $3, $4, $5, $6) on conflict (user_id)
      do
                update set
                    enabled = excluded.enabled,
                    start_local = excluded.start_local,
                    end_local = excluded.end_local,
                    timezone = excluded.timezone,
                    applies_to = excluded.applies_to,
                    updated_at = now()
            `,
            [
                userId,
                quietHours.enabled,
                quietHours.start,
                quietHours.end,
                quietHours.timezone,
                quietHours.appliesTo,
            ],
        );
    }
}

export class PostgresGlobalPolicyRepository implements GlobalPolicyRepository {
    async listActive(): Promise<GlobalPolicy[]> {
        const result = await query<{
            id: string;
            notification_type: NotificationType | null;
            channel: Channel | null;
            region: Region | null;
            action: "deny";
            reason: string;
            active: boolean;
        }>(
            `
                select id, notification_type, channel, region, action, reason, active
                from global_policies
                where active = true
                order by id
            `,
        );

        return result.rows.map((row): GlobalPolicy => ({
            id: row.id,
            notificationType: row.notification_type,
            channel: row.channel,
            region: row.region,
            action: row.action,
            reason: row.reason,
            active: row.active,
        }));
    }
}

function mapPreferenceRow(row: {
    notification_type: NotificationType;
    channel: Channel;
    enabled: boolean;
}): PreferenceState {
    return {
        notificationType: row.notification_type,
        channel: row.channel,
        enabled: row.enabled,
    };
}
