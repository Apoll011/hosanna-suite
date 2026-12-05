// SPDX-License-Identifier: AGPL-3.0-only
import React from "react";
import type { SelectionBox } from "../hooks/useMarqueeSelection";

export interface MarqueeSelectionBoxProps {
  box: SelectionBox | null;
}

export const MarqueeSelectionBox: React.FC<MarqueeSelectionBoxProps> = ({ box }) => {
  if (!box) return null;

  return (
    <div
      style={{
        position: "fixed",
        left: box.x,
        top: box.y,
        width: box.width,
        height: box.height,
        pointerEvents: "none",
        zIndex: 100,
      }}
      className="border-2 border-m3-primary bg-m3-primary/25 rounded-md shadow-md backdrop-blur-[1px] select-none"
    />
  );
};
