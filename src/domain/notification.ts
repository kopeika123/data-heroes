export const CHANNELS = ["email", "sms", "push"] as const;
export type Channel = (typeof CHANNELS)[number];

export const REGIONS = ["EU", "US", "RU", "APAC", "GLOBAL"] as const;
export type Region = (typeof REGIONS)[number];

export const NOTIFICATION_TYPES = [
    "transactional_email",
    "marketing_email",
    "marketing_sms",
    "marketing_push",
    "transactional_push",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const DECISIONS = ["allow", "deny"] as const;
export type Decision = (typeof DECISIONS)[number];

export type PreferenceKey = {
    notificationType: NotificationType;
    channel: Channel;
};

export type PreferenceState = PreferenceKey & {
    enabled: boolean;
};

export type QuietHours = {
    enabled: boolean;
    start: string;
    end: string;
    timezone: string;
    appliesTo: "non_transactional" | "all";
};

export type UserPreferences = {
    userId: string;
    preferences: PreferenceState[];
    quietHours: QuietHours | null;
};

export type GlobalPolicy = {
    id: string;
    notificationType: NotificationType | null;
    channel: Channel | null;
    region: Region | null;
    action: "deny";
    reason: string;
    active: boolean;
};

export type EvaluationRequest = {
    userId: string;
    notificationType: NotificationType;
    channel: Channel;
    region: Region;
    datetime: string;
};

export type EvaluationResult = {
    decision: Decision;
    reason:
        | "allowed"
        | "blocked_by_global_policy"
        | "disabled_by_user_preference"
        | "blocked_by_quiet_hours"
        | "disabled_by_default_preference"
        | "invalid_channel_for_notification_type"
        | "invalid_datetime";
};

const notificationCatalog: Record<NotificationType,
    { channel: Channel; transactional: boolean }
> = {
    transactional_email: {channel: "email", transactional: true},
    marketing_email: {channel: "email", transactional: false},
    marketing_sms: {channel: "sms", transactional: false},
    marketing_push: {channel: "push", transactional: false},
    transactional_push: {channel: "push", transactional: true},
};

export function isChannelValidForType(
    notificationType: NotificationType,
    channel: Channel,
) {
    return notificationCatalog[notificationType].channel === channel;
}

export function isTransactional(notificationType: NotificationType) {
    return notificationCatalog[notificationType].transactional;
}
