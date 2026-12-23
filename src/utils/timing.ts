/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { FullXMSYReport } from "../engine/types.ts";

export function getActiveYear(report: FullXMSYReport | null, activeLifespanIndex: number | null): number {
  if (!report || !report.astrometricData?.birthTime) return new Date().getFullYear();
  const birthYear = new Date(report.astrometricData.birthTime).getFullYear();
  const curYear = new Date().getFullYear();
  const age = curYear - birthYear;
  if (activeLifespanIndex !== null && report.timeline && activeLifespanIndex < report.timeline.length) {
    const activePeriod = report.timeline[activeLifespanIndex];
    if (age >= activePeriod.startAge && age <= activePeriod.endAge) {
      return curYear;
    } else {
      return birthYear + activePeriod.startAge;
    }
  }
  return curYear;
}
