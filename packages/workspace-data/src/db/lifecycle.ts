// SPDX-License-Identifier: AGPL-3.0-only
import { closeDatabase, getDatabase, getDatabaseGeneration } from "./database";
import {
  ensureOrgScopedData,
  isLocalScopeAbortedError,
  type OrgScopeResult,
} from "./orgScope";
import {
  clearReplicationState,
  drainReplication,
  getReplicationDiagnostics,
  stopReplication,
  type ReplicationManagerDiagnostics,
} from "./replicationConfig";

export interface LocalScopeIdentity {
  orgSlug: string | null;
  principalId: string | null;
}

let localScopeGeneration = 0;
let localScopeTransitionPending = false;
let lifecycleQueue: Promise<unknown> = Promise.resolve();
let identityTarget: LocalScopeIdentity | null = null;

function normalize(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function setLocalScopeIdentityTarget(
  orgSlug: string | null | undefined,
  principalId: string | null | undefined,
): void {
  identityTarget = {
    orgSlug: normalize(orgSlug),
    principalId: normalize(principalId),
  };
}

export function getLocalScopeIdentityTarget(): LocalScopeIdentity | null {
  return identityTarget ? { ...identityTarget } : null;
}

export function isLocalScopeIdentityTargetMatched(
  orgSlug: string | null | undefined,
  principalId: string | null | undefined,
): boolean {
  if (!identityTarget) return true;
  return (
    identityTarget.orgSlug === normalize(orgSlug) &&
    identityTarget.principalId === normalize(principalId)
  );
}

export function getLocalScopeGeneration(): number {
  return localScopeGeneration;
}

export function isLocalScopeGenerationCurrent(generation: number): boolean {
  return generation === localScopeGeneration;
}

export function beginLocalScopeTransition(): number {
  localScopeGeneration += 1;
  localScopeTransitionPending = true;
  return localScopeGeneration;
}

export function isLocalScopeTransitionPending(): boolean {
  return localScopeTransitionPending;
}

export function finishLocalScopeTransition(generation: number): void {
  if (generation === localScopeGeneration) {
    localScopeTransitionPending = false;
  }
}

export function withLocalLifecycleLock<T>(operation: () => Promise<T>): Promise<T> {
  const previous = lifecycleQueue;
  const next = previous.then(operation, operation);
  lifecycleQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

export type LocalScopeTransitionPhase =
  | "start"
  | "drain_start"
  | "drain_complete"
  | "close_start"
  | "close_complete"
  | "open_start"
  | "open_complete"
  | "scope_start"
  | "scope_complete"
  | "unbound_clear"
  | "complete"
  | "stale"
  | "error";

export interface LocalScopeTransitionPhaseInfo {
  generation: number;
  dbGeneration: number;
  replication: ReplicationManagerDiagnostics;
  errorName?: string;
  scope?: OrgScopeResult;
}

export interface LocalScopeTransitionOptions {
  orgSlug: string | null | undefined;
  principalId: string | null | undefined;
  closeDatabase?: boolean;
  clearWhenUnbound?: boolean;
  clearOnUnboundPrincipal?: boolean;
  shouldAbort?: () => boolean;
  onPhase?: (phase: LocalScopeTransitionPhase, info: LocalScopeTransitionPhaseInfo) => void;
}

export interface LocalScopeTransitionResult {
  stale: boolean;
  scope: OrgScopeResult | null;
}

export async function transitionLocalScope(
  options: LocalScopeTransitionOptions,
): Promise<LocalScopeTransitionResult> {
  const generation = beginLocalScopeTransition();
  const emit = (
    phase: LocalScopeTransitionPhase,
    extras: { errorName?: string; scope?: OrgScopeResult } = {},
  ) => {
    if (!options.onPhase) return;
    try {
      options.onPhase(phase, {
        generation,
        dbGeneration: getDatabaseGeneration(),
        replication: getReplicationDiagnostics(),
        ...(extras.errorName ? { errorName: extras.errorName } : {}),
        ...(extras.scope ? { scope: extras.scope } : {}),
      });
    } catch {}
  };
  emit("start");
  stopReplication();
  const aborted = () =>
    options.shouldAbort?.() === true || !isLocalScopeGenerationCurrent(generation);
  const stale = (): LocalScopeTransitionResult => {
    emit("stale");
    return { stale: true, scope: null };
  };
  try {
    return await withLocalLifecycleLock(async () => {
      if (aborted()) return stale();
      emit("drain_start");
      await drainReplication();
      emit("drain_complete");
      if (aborted()) return stale();
      if (options.closeDatabase !== false) {
        emit("close_start");
        await closeDatabase();
        emit("close_complete");
        if (aborted()) return stale();
      }
      emit("open_start");
      const db = await getDatabase();
      emit("open_complete");
      if (aborted()) return stale();
      emit("scope_start");
      let scope: OrgScopeResult;
      try {
        scope = await ensureOrgScopedData(db, options.orgSlug, {
          principalId: options.principalId,
          clearOnUnboundPrincipal: options.clearOnUnboundPrincipal,
          shouldAbort: aborted,
        });
      } catch (err) {
        if (isLocalScopeAbortedError(err)) return stale();
        throw err;
      }
      emit("scope_complete");
      if (aborted()) return stale();
      if (!normalize(options.orgSlug) && options.clearWhenUnbound !== false) {
        emit("unbound_clear");
        await clearReplicationState();
      }
      if (aborted()) return stale();
      emit("complete", { scope });
      return { stale: false, scope };
    });
  } catch (err) {
    emit("error", { errorName: err instanceof Error ? err.name : "Error" });
    throw err;
  } finally {
    finishLocalScopeTransition(generation);
  }
}
