import type {
    GlobalPolicyRepository,
    Logger,
    PreferencesRepository,
    QuietHoursRepository,
    UserRepository,
    UserRecord,
} from "../src/application/ports.js";
import type {
    GlobalPolicy,
    PreferenceState,
    QuietHours,
} from "../src/domain/notification.js";

export class InMemoryUserRepository implements UserRepository {
    private readonly users = new Map<string, UserRecord>();

    async ensureExists(userId: string): Promise<UserRecord> {
        const existing = this.users.get(userId);
        if (existing) {
            return existing;
        }

        const created = {id: userId, createdAt: new Date()};
        this.users.set(userId, created);
        return created;
    }
}

export class InMemoryPreferencesRepository implements PreferencesRepository {
    constructor(
        private readonly defaults: PreferenceState[],
        private readonly overrides = new Map<string, PreferenceState[]>(),
    ) {
    }

    async getDefaults(): Promise<PreferenceState[]> {
        return [...this.defaults];
    }

    async getUserOverrides(userId: string): Promise<PreferenceState[]> {
        return [...(this.overrides.get(userId) ?? [])];
    }

    async upsertUserOverride(
        userId: string,
        preference: PreferenceState,
    ): Promise<void> {
        const items = this.overrides.get(userId) ?? [];
        const next = items.filter(
            (item) =>
                !(
                    item.notificationType === preference.notificationType &&
                    item.channel === preference.channel
                ),
        );
        next.push(preference);
        this.overrides.set(userId, next);
    }

    getOverrideCount(userId: string) {
        return (this.overrides.get(userId) ?? []).length;
    }
}

export class InMemoryQuietHoursRepository implements QuietHoursRepository {
    private readonly values = new Map<string, QuietHours>();

    async getByUserId(userId: string): Promise<QuietHours | null> {
        return this.values.get(userId) ?? null;
    }

    async upsert(userId: string, quietHours: QuietHours): Promise<void> {
        this.values.set(userId, quietHours);
    }
}

export class InMemoryGlobalPolicyRepository implements GlobalPolicyRepository {
    constructor(private readonly policies: GlobalPolicy[]) {
    }

    async listActive(): Promise<GlobalPolicy[]> {
        return [...this.policies];
    }
}

export class TestLogger implements Logger {
    readonly entries: Array<{ payload: Record<string, unknown>; message?: string }> =
        [];

    info(payload: Record<string, unknown>, message?: string): void {
        this.entries.push({payload, message});
    }
}
