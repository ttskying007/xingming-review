/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";

export interface ChartInteractionState {
  hoveredStar: string | null;
  setHoveredStar: React.Dispatch<React.SetStateAction<string | null>>;
  hoveredPalace: string | null;
  setHoveredPalace: React.Dispatch<React.SetStateAction<string | null>>;
  selectedRelationFilter: "全部" | "合" | "冲" | "刑" | "克";
  setSelectedRelationFilter: React.Dispatch<React.SetStateAction<"全部" | "合" | "冲" | "刑" | "克">>;
  selectedRelationPair: { starA: string; starB: string } | null;
  setSelectedRelationPair: React.Dispatch<React.SetStateAction<{ starA: string; starB: string } | null>>;
  aspectOrbLimit: number;
  setAspectOrbLimit: React.Dispatch<React.SetStateAction<number>>;
}

export function useChartInteraction(): ChartInteractionState {
  const [hoveredStar, setHoveredStar] = useState<string | null>(null);
  const [hoveredPalace, setHoveredPalace] = useState<string | null>(null);
  const [selectedRelationFilter, setSelectedRelationFilter] = useState<"全部" | "合" | "冲" | "刑" | "克">("全部");
  const [selectedRelationPair, setSelectedRelationPair] = useState<{ starA: string; starB: string } | null>(null);
  const [aspectOrbLimit, setAspectOrbLimit] = useState<number>(6.0);

  return {
    hoveredStar, setHoveredStar,
    hoveredPalace, setHoveredPalace,
    selectedRelationFilter, setSelectedRelationFilter,
    selectedRelationPair, setSelectedRelationPair,
    aspectOrbLimit, setAspectOrbLimit,
  };
}
