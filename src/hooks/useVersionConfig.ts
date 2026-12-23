/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import type { MansionSystemVal, SiyuAlgorithmVal, SourceEditionVal } from "../engine/types.ts";
import type { ZiweiMode } from "../engine/ziwei/ziwei_mode_config.ts";

export interface VersionConfigState {
  mansionSystem: MansionSystemVal;
  setMansionSystem: React.Dispatch<React.SetStateAction<MansionSystemVal>>;
  siyuAlgorithm: SiyuAlgorithmVal;
  setSiyuAlgorithm: React.Dispatch<React.SetStateAction<SiyuAlgorithmVal>>;
  sourceEdition: SourceEditionVal;
  setSourceEdition: React.Dispatch<React.SetStateAction<SourceEditionVal>>;
  dayNightPrecision: boolean;
  setDayNightPrecision: React.Dispatch<React.SetStateAction<boolean>>;
  limitMode: "DONGWEI_DEGREE" | "DONGWEI_PALACE";
  setLimitMode: React.Dispatch<React.SetStateAction<"DONGWEI_DEGREE" | "DONGWEI_PALACE">>;
  ziweiMode: ZiweiMode;
  setZiweiMode: React.Dispatch<React.SetStateAction<ZiweiMode>>;
}

export function useVersionConfig(): VersionConfigState {
  const [mansionSystem, setMansionSystem] = useState<MansionSystemVal>("CLASSICAL_LIMIT");
  const [siyuAlgorithm, setSiyuAlgorithm] = useState<SiyuAlgorithmVal>("GEOCENTRIC_CORRECTED");
  const [sourceEdition, setSourceEdition] = useState<SourceEditionVal>("XMSY_V1_GUJI");
  const [dayNightPrecision, setDayNightPrecision] = useState(true);
  const [limitMode, setLimitMode] = useState<"DONGWEI_DEGREE" | "DONGWEI_PALACE">("DONGWEI_DEGREE");
  const [ziweiMode, setZiweiMode] = useState<ZiweiMode>("feixing");

  return {
    mansionSystem, setMansionSystem,
    siyuAlgorithm, setSiyuAlgorithm,
    sourceEdition, setSourceEdition,
    dayNightPrecision, setDayNightPrecision,
    limitMode, setLimitMode,
    ziweiMode, setZiweiMode,
  };
}
