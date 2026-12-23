/**
 * B1767 十恶大败—— 《三命通会》论十恶大败段：「六甲旬中十个日値禄入空亡」，
 * 列十日：甲辰乙巳壬申丙申丁亥庚辰戊戌癸亥辛巳 + 乙丑（原文；按「禄入旬空」机械判据校验
 * 乙丑在甲子旬空戌亥而乙禄卯不在空亡，不自洽——探源/渊海系作「己丑」（甲申旬空午未、己禄午）自洽，
 * 采己丑并注记原文异文）。
 * 双保险：硬表十日柱 + 程序校验（GAN_MAP.lu 禄位 ∈ 日柱旬空）。
 * 诚实登记：「命中犯者未必皆防」「吉神相扶贵气相辅当为吉论」豁免域不实装（仅注记提示）；
 * 元白经年日冲十组异系（庚戌年见甲辰日等）不混植。
 */
import { GAN_MAP } from "./shensha_calc.ts";
import { getGanzhiEmpty } from "./bazi_engine.ts";

/** 十恶大败日（禄入旬空，己丑系采探源/渊海；原文乙丑异文注记） */
export const SHIE_DABAI_DAYS: ReadonlySet<string> = new Set([
  "甲辰", "乙巳", "壬申", "丙申", "丁亥", "庚辰", "戊戌", "癸亥", "辛巳", "己丑",
]);

export interface ShieDabaiResult {
  hit: boolean;
  /** 程序校验：禄位确在日柱旬空 */
  verified: boolean;
  detail: string;
}

export function assessShieDabai(dayGz: string): ShieDabaiResult {
  if (!SHIE_DABAI_DAYS.has(dayGz)) return { hit: false, verified: false, detail: "" };
  const lu = (GAN_MAP.lu as unknown as Record<string, string[]>)[dayGz[0]];
  const kongwang = getGanzhiEmpty(dayGz[0], dayGz[1]);
  const verified = !!lu && lu.includes(kongwang[0]) || lu.includes(kongwang[1]);
  const detail = `十恶大败（${dayGz}日禄入旬空${verified ? "，程序校验通过" : "，程序校验未过——表值待勘"}；《三命通会》论十恶大败段，原文「乙丑」系异文采己丑；原文明言犯者未必皆防、吉神相扶当为吉论，豁免域不实装仅注记）`;
  return { hit: true, verified, detail };
}
