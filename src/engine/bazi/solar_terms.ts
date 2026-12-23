/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Solar Terms (二十四节气) & Solar Month Boundaries Engine
 */

export interface SolarTermInfo {
  name: string;
  longitude: number;
}

export const SOLAR_TERMS: SolarTermInfo[] = [
  { name: "春分", longitude: 0 },
  { name: "清明", longitude: 15 },
  { name: "谷雨", longitude: 30 },
  { name: "立夏", longitude: 45 },
  { name: "小满", longitude: 60 },
  { name: "芒种", longitude: 75 },
  { name: "夏至", longitude: 90 },
  { name: "小暑", longitude: 105 },
  { name: "大暑", longitude: 120 },
  { name: "立秋", longitude: 135 },
  { name: "处暑", longitude: 150 },
  { name: "白露", longitude: 165 },
  { name: "秋分", longitude: 180 },
  { name: "寒露", longitude: 195 },
  { name: "霜降", longitude: 210 },
  { name: "立冬", longitude: 225 },
  { name: "小雪", longitude: 240 },
  { name: "大雪", longitude: 255 },
  { name: "冬至", longitude: 270 },
  { name: "小寒", longitude: 285 },
  { name: "大寒", longitude: 300 },
  { name: "立春", longitude: 315 },
  { name: "雨水", longitude: 330 },
  { name: "惊蛰", longitude: 345 }
];

/**
 * Gets the current solar term and next solar term info based on exact Sun Longitude.
 */
export function getSolarTermForLongitude(sunLong: number): { currentTerm: string; prevTermDifference: number; nextTermDifference: number; nextTermName: string } {
  const normalizedLong = (sunLong % 360 + 360) % 360;
  
  // Sort solar terms by ascending longitude
  const sortedTerms = [...SOLAR_TERMS].sort((a, b) => a.longitude - b.longitude);
  
  let currentTermIndex = sortedTerms.length - 1;
  for (let i = 0; i < sortedTerms.length; i++) {
    if (normalizedLong >= sortedTerms[i].longitude) {
      currentTermIndex = i;
    } else {
      break;
    }
  }

  const currentTerm = sortedTerms[currentTermIndex];
  const nextTermIndex = (currentTermIndex + 1) % sortedTerms.length;
  const nextTerm = sortedTerms[nextTermIndex];

  let nextTermDifference = nextTerm.longitude - normalizedLong;
  if (nextTermDifference < 0) nextTermDifference += 360;

  let prevTermDifference = normalizedLong - currentTerm.longitude;
  if (prevTermDifference < 0) prevTermDifference += 360;

  return {
    currentTerm: currentTerm.name,
    prevTermDifference,
    nextTermDifference,
    nextTermName: nextTerm.name
  };
}

/**
 * Maps precise Sun Longitude to the corresponding Bazi month (寅=0, 卯=1, ... 丑=11). 
 * Each month starts at a specific "节" (solar term with odd-numbered index in common lists, starting at 315°):
 * - Month 0 (寅): 315° (立春) to 345°
 * - Month 1 (卯): 345° (惊蛰) to 15°
 * - Month 2 (辰): 15° (清明) to 45°
 * - Month 3 (巳): 45° (立夏) to 75°
 * - Month 4 (午): 75° (芒种) to 105°
 * - Month 5 (未): 105° (小暑) to 135°
 * - Month 6 (申): 135° (立秋) to 165°
 * - Month 7 (酉): 165° (白露) to 195°
 * - Month 8 (戌): 195° (寒露) to 225°
 * - Month 9 (亥): 225° (立冬) to 255°
 * - Month 10 (子): 255° (大雪) to 285°
 * - Month 11 (丑): 285° (小寒) to 315°
 */
export function getBaziMonthIndex(sunLong: number): number {
  const normalizedLong = (sunLong % 360 + 360) % 360;
  // Shift by 315 so that 315 becomes 0 (Lichun)
  const shifted = (normalizedLong - 315 + 360) % 360;
  return Math.floor(shifted / 30);
}
