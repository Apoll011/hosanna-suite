// SPDX-License-Identifier: AGPL-3.0-only
import type { KeyboardEvent } from "react";

export function activateOnKey(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  event.currentTarget.click();
}
