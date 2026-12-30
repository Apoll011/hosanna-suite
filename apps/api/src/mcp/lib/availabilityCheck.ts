// SPDX-License-Identifier: AGPL-3.0-only
import {
  blockoutOccursInRange,
  blockoutOccursOn,
  type BlockoutLike,
} from "../../lib/availability.js";

export type MemberAvailabilityStatus = "available" | "unavailable" | "unknown";

export function evaluateMemberAvailability<T extends BlockoutLike>(
  memberBlockouts: T[],
  from: string,
  to: string,
): {
  status: MemberAvailabilityStatus;
  available: boolean | null;
  unavailable: boolean;
  availabilityKnown: boolean;
  blockoutCount: number;
  matchedBlockouts: T[];
  matchedBlockoutCount: number;
} {
  const matchedBlockouts = memberBlockouts.filter((blockout) =>
    from === to ? blockoutOccursOn(blockout, from) : blockoutOccursInRange(blockout, from, to),
  );
  const status: MemberAvailabilityStatus =
    matchedBlockouts.length > 0
      ? "unavailable"
      : memberBlockouts.length > 0
        ? "available"
        : "unknown";
  return {
    status,
    available: status === "unknown" ? null : status === "available",
    unavailable: status === "unavailable",
    availabilityKnown: status !== "unknown",
    blockoutCount: memberBlockouts.length,
    matchedBlockouts,
    matchedBlockoutCount: matchedBlockouts.length,
  };
}
