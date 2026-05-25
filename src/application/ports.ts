import type {
    GlobalPolicy,
    PreferenceState,
    QuietHours,
} from "../domain/notification.js";

export type UserRecord = {
    id: string;
    createdAt: Date;
};

export interface UserRepository {
    ensureExists(userId: string): Promise<UserRecord>;
}

export interface PreferencesRepository {
    getDefaults(): Promise<PreferenceState[]>;

    getUserOverrides(userId: string): Promise<PreferenceState[]>;

    upsertUserOverride(userId: string, preference: PreferenceState): Promise<void>;
}

export interface QuietHoursRepository {
    getByUserId(userId: string): Promise<QuietHours | null>;

    upsert(userId: string, quietHours: QuietHours): Promise<void>;
}

export interface GlobalPolicyRepository {
    listActive(): Promise<GlobalPolicy[]>;
}

export interface Logger {
    info(payload: Record<string, unknown>, message?: string): void;
}

export type UpdatePreferencesCommand = {
    userId: string;
    preferences?: PreferenceState[];
    quietHours?: QuietHours;
};
