// SPDX-License-Identifier: AGPL-3.0-only
import type { KeyboardEvent } from "react";

export function activateOnKey(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  event.currentTarget.click();
}

export function moveMenuFocus(items: readonly HTMLElement[], key: string): boolean {
  if (
    items.length === 0 ||
    (key !== "ArrowDown" && key !== "ArrowUp" && key !== "Home" && key !== "End")
  ) {
    return false;
  }

  const currentIndex = items.indexOf(document.activeElement as HTMLElement);
  const nextIndex =
    key === "Home"
      ? 0
      : key === "End"
        ? items.length - 1
        : (currentIndex + (key === "ArrowDown" ? 1 : -1) + items.length) % items.length;

  items[nextIndex]?.focus();
  return true;
}
