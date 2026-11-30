import { randomUUID } from "node:crypto";

export const BLTI_LOCK_POLICY = {
  version: "1.0.0",

  lockName: "blti-valuation-refresh",

  leaseSeconds: 300,

  minimumLeaseSeconds: 1,

  maximumLeaseSeconds: 900,

  productionLocksEnabled: false,

  productionRefreshEnabled: false,

  officialRulingsEnabled: false,
} as const;

export interface BltiRefreshLockAdapter {
  environment: "test";

  acquire(
    ownerToken: string,
    leaseSeconds: number
  ): Promise<boolean>;

  verify(
    ownerToken: string
  ): Promise<boolean>;

  release(
    ownerToken: string
  ): Promise<boolean>;
}

export type BltiLockResult<T> = {
  status:
    | "completed"
    | "already-running"
    | "lock-lost"
    | "blocked"
    | "failed";

  value: T | null;

  lockAcquired: boolean;

  lockReleased: boolean;

  productionDatabaseWrites: 0;

  officialRulingsEnabled: false;

  issues: string[];
};

type MemoryLease = {
  ownerToken: string;

  expiresAt: number;
};

function validLease(
  seconds: number
): boolean {
  return (
    Number.isInteger(seconds) &&
    seconds >=
      BLTI_LOCK_POLICY.minimumLeaseSeconds &&
    seconds <=
      BLTI_LOCK_POLICY.maximumLeaseSeconds
  );
}

export class BltiMemoryLockAdapter
  implements BltiRefreshLockAdapter {

  readonly environment = "test" as const;

  private lease: MemoryLease | null = null;

  private failAcquire = false;

  private failVerify = false;

  private failRelease = false;

  constructor(
    private readonly now: () => number =
      Date.now
  ) {}

  simulateAcquireFailure() {
    this.failAcquire = true;
  }

  simulateVerifyFailure() {
    this.failVerify = true;
  }

  simulateReleaseFailure() {
    this.failRelease = true;
  }

  async acquire(
    ownerToken: string,

    leaseSeconds: number
  ): Promise<boolean> {
    if (this.failAcquire) {
      this.failAcquire = false;

      throw new Error(
        "Simulated lock acquisition failure."
      );
    }

    if (
      !ownerToken.trim() ||
      !validLease(leaseSeconds)
    ) {
      throw new Error(
        "Invalid refresh lock request."
      );
    }

    const now = this.now();

    if (
      this.lease &&
      this.lease.expiresAt > now
    ) {
      return false;
    }

    this.lease = {
      ownerToken,

      expiresAt:
        now + leaseSeconds * 1000,
    };

    return true;
  }

  async verify(
    ownerToken: string
  ): Promise<boolean> {
    if (this.failVerify) {
      this.failVerify = false;

      throw new Error(
        "Simulated lock verification failure."
      );
    }

    return (
      this.lease !== null &&
      this.lease.ownerToken === ownerToken &&
      this.lease.expiresAt > this.now()
    );
  }

  async release(
    ownerToken: string
  ): Promise<boolean> {
    if (this.failRelease) {
      this.failRelease = false;

      throw new Error(
        "Simulated lock release failure."
      );
    }

    if (
      !this.lease ||
      this.lease.ownerToken !== ownerToken
    ) {
      return false;
    }

    this.lease = null;

    return true;
  }
}

export async function runBltiTestWithRefreshLock<T>(
  adapter: BltiRefreshLockAdapter,

  task: (
    verifyOwnership: () => Promise<boolean>
  ) => Promise<T>,

  leaseSeconds: number =
    BLTI_LOCK_POLICY.leaseSeconds
): Promise<BltiLockResult<T>> {
  const result: BltiLockResult<T> = {
    status: "blocked",

    value: null,

    lockAcquired: false,

    lockReleased: false,

    productionDatabaseWrites: 0,

    officialRulingsEnabled: false,

    issues: [],
  };

  if (adapter.environment !== "test") {
    result.issues.push(
      "Production refresh locking is disabled."
    );

    return result;
  }

  if (!validLease(leaseSeconds)) {
    result.issues.push(
      "Invalid refresh lease duration."
    );

    return result;
  }

  const ownerToken = randomUUID();

  try {
    result.lockAcquired =
      await adapter.acquire(
        ownerToken,
        leaseSeconds
      );

    if (!result.lockAcquired) {
      result.status = "already-running";

      result.issues.push(
        "Another refresh owns the active lease."
      );

      return result;
    }

    const verifyOwnership = () =>
      adapter.verify(ownerToken);

    if (!(await verifyOwnership())) {
      result.status = "lock-lost";

      result.issues.push(
        "Refresh ownership could not be confirmed."
      );

      return result;
    }

    const value =
      await task(verifyOwnership);

    if (!(await verifyOwnership())) {
      result.status = "lock-lost";

      result.issues.push(
        "Refresh lease expired or ownership changed."
      );

      return result;
    }

    result.status = "completed";

    result.value = value;
  } catch {
    result.status = "failed";

    result.value = null;

    result.issues.push(
      "Refresh lock operation failed."
    );
  } finally {
    if (result.lockAcquired) {
      try {
        result.lockReleased =
          await adapter.release(ownerToken);

        if (!result.lockReleased) {
          result.issues.push(
            "Refresh lease was no longer owned."
          );

          if (result.status === "completed") {
            result.status = "lock-lost";

            result.value = null;
          }
        }
      } catch {
        result.status = "failed";

        result.value = null;

        result.issues.push(
          "Refresh lock release failed. Lease expiration provides recovery."
        );
      }
    }
  }

  return result;
}