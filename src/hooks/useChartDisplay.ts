/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { SHENSHA_LIST } from "../constants/shensha.ts";

export interface ChartDisplayState {
  showConn: boolean;
  setShowConn: React.Dispatch<React.SetStateAction<boolean>>;
  showBounds: boolean;
  setShowBounds: React.Dispatch<React.SetStateAction<boolean>>;
  showEnergy: boolean;
  setShowEnergy: React.Dispatch<React.SetStateAction<boolean>>;
  showClassicalOriginal: boolean;
  setShowClassicalOriginal: React.Dispatch<React.SetStateAction<boolean>>;
  isFullscreenChart: boolean;
  setIsFullscreenChart: React.Dispatch<React.SetStateAction<boolean>>;
  rightPanelTab: "stars" | "orbit";
  setRightPanelTab: React.Dispatch<React.SetStateAction<"stars" | "orbit">>;
  selectedShensha: string[];
  setSelectedShensha: React.Dispatch<React.SetStateAction<string[]>>;
}

export function useChartDisplay(): ChartDisplayState {
  const [showConn, setShowConn] = useState(true);
  const [showBounds, setShowBounds] = useState(true);
  const [showEnergy, setShowEnergy] = useState(true);
  const [showClassicalOriginal, setShowClassicalOriginal] = useState(true);
  const [isFullscreenChart, setIsFullscreenChart] = useState<boolean>(false);
  const [rightPanelTab, setRightPanelTab] = useState<"stars" | "orbit">("stars");
  const [selectedShensha, setSelectedShensha] = useState<string[]>(SHENSHA_LIST);

  return {
    showConn, setShowConn,
    showBounds, setShowBounds,
    showEnergy, setShowEnergy,
    showClassicalOriginal, setShowClassicalOriginal,
    isFullscreenChart, setIsFullscreenChart,
    rightPanelTab, setRightPanelTab,
    selectedShensha, setSelectedShensha,
  };
}
