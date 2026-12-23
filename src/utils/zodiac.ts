/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ZodiacResult {
  name: string;
  degree: number;
}

export function getModernZodiac(lon: number): ZodiacResult {
  const normLon = (lon % 360 + 360) % 360;
  const index = Math.floor(normLon / 30);
  const zodiacNames = [
    "白羊座 (Aries)", "金牛座 (Taurus)", "双子座 (Gemini)", "巨蟹座 (Cancer)",
    "狮子座 (Leo)", "处女座 (Virgo)", "天秤座 (Libra)", "天蝎座 (Scorpio)",
    "射手座 (Sagittarius)", "摩羯座 (Capricorn)", "水瓶座 (Aquarius)", "双鱼座 (Pisces)"
  ];
  return {
    name: zodiacNames[index],
    degree: normLon % 30
  };
}
