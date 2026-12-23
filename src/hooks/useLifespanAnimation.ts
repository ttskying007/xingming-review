/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import type { FullXMSYReport } from "../engine/types.ts";

export interface LifespanAnimationState {
  activeLifespanIndex: number | null;
  setActiveLifespanIndex: React.Dispatch<React.SetStateAction<number | null>>;
  isPlayingLifespan: boolean;
  setIsPlayingLifespan: React.Dispatch<React.SetStateAction<boolean>>;
  selectedPeriodDomain: string;
  setSelectedPeriodDomain: React.Dispatch<React.SetStateAction<string>>;
  selectedPeriodLimitIdx: number;
  setSelectedPeriodLimitIdx: React.Dispatch<React.SetStateAction<number>>;
  expandedAnnualCards: Record<string, boolean>;
  setExpandedAnnualCards: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
}

export function useLifespanAnimation(report: FullXMSYReport | null): LifespanAnimationState {
  const [activeLifespanIndex, setActiveLifespanIndex] = useState<number | null>(null);
  const [isPlayingLifespan, setIsPlayingLifespan] = useState<boolean>(false);
  const [selectedPeriodDomain, setSelectedPeriodDomain] = useState<string>("财富");
  const [selectedPeriodLimitIdx, setSelectedPeriodLimitIdx] = useState<number>(0);
  const [expandedAnnualCards, setExpandedAnnualCards] = useState<Record<string, boolean>>({});

  // Sync selectedPeriodLimitIdx when activeLifespanIndex changes
  useEffect(() => {
    if (activeLifespanIndex !== null) {
      setSelectedPeriodLimitIdx(activeLifespanIndex);
    }
  }, [activeLifespanIndex]);

  // Auto-play timer for lifespan animation
  useEffect(() => {
    let timer: any = null;
    if (isPlayingLifespan && report?.timeline && report.timeline.length > 0) {
      timer = setInterval(() => {
        setActiveLifespanIndex((prev) => {
          if (prev === null) return 0;
          const len = report?.timeline?.length || 0;
          if (len <= 0) return 0;
          if (prev >= len - 1) {
            return 0; // loop
          }
          return prev + 1;
        });
      }, 2000);
    } else {
      clearInterval(timer);
    }
    return () => clearInterval(timer);
  }, [isPlayingLifespan, report?.timeline]);

  // Auto-activate the timing period corresponding to the user's current age when report changes
  useEffect(() => {
    setIsPlayingLifespan(false);
    if (report?.timeline && report.astrometricData?.birthTime) {
      const birthYear = new Date(report.astrometricData.birthTime).getFullYear();
      const currentYear = new Date().getFullYear();
      const age = currentYear - birthYear;
      const curIdx = report.timeline.findIndex((t: any) => age >= t.startAge && age <= t.endAge);
      if (curIdx !== -1) {
        setActiveLifespanIndex(curIdx);
      } else {
        setActiveLifespanIndex(0);
      }
    } else {
      setActiveLifespanIndex(null);
    }
  }, [report]);

  return {
    activeLifespanIndex, setActiveLifespanIndex,
    isPlayingLifespan, setIsPlayingLifespan,
    selectedPeriodDomain, setSelectedPeriodDomain,
    selectedPeriodLimitIdx, setSelectedPeriodLimitIdx,
    expandedAnnualCards, setExpandedAnnualCards,
  };
}
