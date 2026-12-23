/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 面板切换 Hook
 */

import React, { useState } from "react";

export type PanelKey =
  | "overview"
  | "ziwei"
  | "bazi"
  | "reading"
  | "numerology"
  | "huangji"
  | "dading"
  | "qimen"
  | "verification"
  | "lifekline"
  | "lifecycle"
  | "summary"
  | "export"
  | "comparison"
  | "caselibrary"
  | "liuyao"
  | "dailyfortune"
  | "nameAnalysis"
  | "synastry"
  | "aiChat"
  | "fengshuiYin"
  | "graveRelocation"
  | "fengshuiYang"
  | "fengshuiLibrary"
  | "fengshuiHomeLayout"
  | "fengshuiStoreLayout"
  | "fengshuiOpenDate"
  | "cesarean"
  | "dataManage"
  | "account";

export interface ActivePanelState {
  activePanel: PanelKey;
  setActivePanel: React.Dispatch<React.SetStateAction<PanelKey>>;
}

export function useActivePanel(): ActivePanelState {
  const [activePanel, setActivePanel] = useState<PanelKey>("overview");
  return { activePanel, setActivePanel };
}
