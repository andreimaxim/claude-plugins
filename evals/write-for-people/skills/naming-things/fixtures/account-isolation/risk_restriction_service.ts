export type RestrictionState = "normal" | "restricted" | "suspended";

export interface UserRestrictionRecord {
  userId: string;
  state: RestrictionState;
  restrictedAt: string | null;
  eligibleForClearanceAt: string | null;
  reason: string | null;
}

export interface RestrictionStore {
  get(userId: string): Promise<UserRestrictionRecord>;
  save(record: UserRestrictionRecord): Promise<void>;
  listExpiredRestrictions(nowIso: string): Promise<UserRestrictionRecord[]>;
}

const OBSERVATION_DAYS = 7;

export class RiskRestrictionService {
  private readonly store: RestrictionStore;

  constructor(store: RestrictionStore) {
    this.store = store;
  }

  async putUserInRestrictedMode(userId: string, reason: string, now = new Date()): Promise<void> {
    const clearAt = new Date(now.getTime() + OBSERVATION_DAYS * 86_400_000);
    await this.store.save({
      userId,
      state: "restricted",
      restrictedAt: now.toISOString(),
      eligibleForClearanceAt: clearAt.toISOString(),
      reason,
    });
  }

  async clearRestrictedMode(userId: string): Promise<void> {
    await this.store.save({
      userId,
      state: "normal",
      restrictedAt: null,
      eligibleForClearanceAt: null,
      reason: null,
    });
  }

  async escalateToSuspended(userId: string, reason: string): Promise<void> {
    await this.store.save({
      userId,
      state: "suspended",
      restrictedAt: null,
      eligibleForClearanceAt: null,
      reason,
    });
  }

  async autoClearEligibleUsers(now = new Date()): Promise<number> {
    const due = await this.store.listExpiredRestrictions(now.toISOString());
    for (const record of due) {
      await this.clearRestrictedMode(record.userId);
    }
    return due.length;
  }
}
