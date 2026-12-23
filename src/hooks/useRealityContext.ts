/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";

export interface RealityContextState {
  kidsCount: number;
  setKidsCount: React.Dispatch<React.SetStateAction<number>>;
  pregnancyLossRisk: boolean;
  setPregnancyLossRisk: React.Dispatch<React.SetStateAction<boolean>>;
  priorLossYearsText: string;
  setPriorLossYearsText: React.Dispatch<React.SetStateAction<string>>;
  biochemicalYearsText: string;
  setBiochemicalYearsText: React.Dispatch<React.SetStateAction<string>>;
  careerSector: string;
  setCareerSector: React.Dispatch<React.SetStateAction<string>>;
  knownEventsText: string;
  setKnownEventsText: React.Dispatch<React.SetStateAction<string>>;
}

export function useRealityContext(): RealityContextState {
  const [kidsCount, setKidsCount] = useState<number>(0);
  const [pregnancyLossRisk, setPregnancyLossRisk] = useState<boolean>(false);
  const [priorLossYearsText, setPriorLossYearsText] = useState<string>("");
  const [biochemicalYearsText, setBiochemicalYearsText] = useState<string>("");
  const [careerSector, setCareerSector] = useState<string>("技术");
  const [knownEventsText, setKnownEventsText] = useState<string>("");

  return {
    kidsCount, setKidsCount,
    pregnancyLossRisk, setPregnancyLossRisk,
    priorLossYearsText, setPriorLossYearsText,
    biochemicalYearsText, setBiochemicalYearsText,
    careerSector, setCareerSector,
    knownEventsText, setKnownEventsText,
  };
}
