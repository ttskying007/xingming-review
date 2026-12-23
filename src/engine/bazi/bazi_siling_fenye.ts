/**
 * B3214 命海全编卷六「论天地干支暗藏总诀」人元司令分野月支 30 日表（命局级限域实装）
 *
 * 语源：docs/gj/txt/minghai_quanbian_juan6.txt「…月乙四論天地干支暗藏總訣：看命先須看日主，
 * 八字始能究奥理。假如子上十日壬，中旬下旬方是癸…須知得一擬三分，此訣先賢與驗秘」。
 * 渊海子平同题《论天干地支暗藏总诀》仅有「又論節氣」版（立春念三丙火用…节气分段），
 * 月支 30 日分野表为命海独有口传——命海卷六为本装机权威源。
 * 三命通会·论人元司事另有口径（寅=戊5丙5甲20 等），各书分段互异：本表以命海原文为据，
 * 异本分歧照录登记、不调和（红线 4：无权威支撑不臆造）。
 *
 * 机判口径：司令日 = 出生时刻距上一节（月支始节：大雪→子、小寒→丑、立春→寅…）的 UTC
 * 天数差 floor+1 为月内第 N 日，逐段查表得当日司令干（bazi_engine 在 luckStartDetails
 * 精确输出 hoursSincePrevJie，迭代求解收敛分钟级）。
 *
 * OCR 校验定谳（合计 30 日铁律 + 各段互证）：
 * - 巳「十六丙火午戊時」→「午」=「五」形讹，戊 5 日（9+16+5=30 ✓）
 * - 午「丁火十日九日己」→「十日」脱「一」，丁 11 日（10+11+9=30 ✓）
 * - 戌「九日辛金勝二丁」→「二」疑「三」讹，丁 3 日（9+3+18=30 ✓）
 * - 申「孟秋己七戊三朝」→ 己/戊次序存疑照录（同为土，段界按文序：己7→戊3→壬3→庚17，
 *   合计 30 ✓）
 *
 * 登记不装：
 * 1. 「〇又論節氣」版（立春念三丙火用…，渊海同源）：与命海分野版互异，且大暑（渊海「己土
 *    十日」vs 命海「十五己土」）/白露（渊海「七日」vs 命海「七月」讹）两句两本自相矛盾——
 *    需中气位（节+中 15° 步进）精算管线与版本考证，另行批次。
 * 2. 「干支造化」日期分野碎片段（「己土七日二分三南…」OCR 数字讹乱不可正字）。
 */
import type { BaziChart } from './bazi_engine';

export interface SilingSegment {
  gan: string;
  days: number;
  startDay: number;
  endDay: number;
}

export interface SilingResult {
  monthZhi: string;
  dayIntoMonth: number;
  hoursSincePrevJie: number;
  commandGan: string;
  segments: SilingSegment[];
  segmentNote: string;
  quote: string;
  ocrNotes: string[];
  citation: string;
}

/** 月支人元司令分野 30 日表（命海卷六原文直读；OCR 讹处合计 30 校验定谳，见文件头） */
export const SILING_TABLE: Record<string, { gan: string; days: number }[]> = {
  子: [{ gan: '壬', days: 10 }, { gan: '癸', days: 20 }],
  丑: [{ gan: '癸', days: 9 }, { gan: '辛', days: 3 }, { gan: '己', days: 18 }],
  寅: [{ gan: '戊', days: 7 }, { gan: '丙', days: 7 }, { gan: '甲', days: 16 }],
  卯: [{ gan: '甲', days: 10 }, { gan: '乙', days: 20 }],
  辰: [{ gan: '乙', days: 9 }, { gan: '癸', days: 3 }, { gan: '戊', days: 18 }],
  巳: [{ gan: '庚', days: 9 }, { gan: '丙', days: 16 }, { gan: '戊', days: 5 }],
  午: [{ gan: '丙', days: 10 }, { gan: '丁', days: 11 }, { gan: '己', days: 9 }],
  未: [{ gan: '丁', days: 9 }, { gan: '乙', days: 3 }, { gan: '己', days: 18 }],
  申: [{ gan: '己', days: 7 }, { gan: '戊', days: 3 }, { gan: '壬', days: 3 }, { gan: '庚', days: 17 }],
  酉: [{ gan: '庚', days: 10 }, { gan: '辛', days: 20 }],
  戌: [{ gan: '辛', days: 9 }, { gan: '丁', days: 3 }, { gan: '戊', days: 18 }],
  亥: [{ gan: '戊', days: 7 }, { gan: '甲', days: 5 }, { gan: '壬', days: 18 }],
};

/** 逐支命海原文语证（照录含 OCR 讹字位） */
export const SILING_QUOTES: Record<string, string> = {
  子: '子上十日壬，中旬下旬方是癸',
  丑: '丑宫九日癸之餘，除却三辛皆屬己',
  寅: '寅宫戊丙各七朝，十六甲木方堪器',
  卯: '卯宫陽木朝初旬，中下兩旬陰木是',
  辰: '三月九朝尤是乙，三日癸庫餘戊奇',
  巳: '初夏九日生庚金，十六丙火午戊時',
  午: '午宫陽火屬上旬，丁火十日九日己',
  未: '未宫九日丁火明，三朝是乙餘是己',
  申: '孟秋己七戊三朝，三壬十七庚金備',
  酉: '酉宫還有十日庚，二十辛金屬旺地',
  戌: '（戌）宫九日辛金勝二丁，十八戊土具',
  亥: '亥宫七戊五日甲，餘皆壬旺君須記',
};

/** OCR 讹/脱字定谳说明（仅存疑支，完整支为空） */
export const SILING_OCR_NOTES: Record<string, string[]> = {
  巳: ['「十六丙火午戊時」→「午」=「五」形讹，戊5日（合计30校验）'],
  午: ['「丁火十日九日己」→「十日」脱「一」，丁11日（合计30校验）'],
  申: ['「孟秋己七戊三朝」→己/戊次序存疑照录（同为土，段界按文序）'],
  戌: ['「九日辛金勝二丁」→「二」疑「三」讹，丁3日（合计30校验）'],
};

export function assessSilingFenye(chart: BaziChart): SilingResult | null {
  const h = chart.luckStartDetails?.hoursSincePrevJie;
  if (h === undefined || h === null || !Number.isFinite(h)) return null;
  const monthZhi = chart.month?.zhi ?? '';
  const segs = SILING_TABLE[monthZhi];
  if (!segs || segs.length === 0) return null;

  // 月内第 N 日（1 基）：距节不足 24h 为第 1 日；负值防御为第 1 日
  const dayIntoMonth = Math.max(1, Math.floor(h / 24) + 1);

  const segments: SilingSegment[] = [];
  let acc = 0;
  for (const s of segs) {
    segments.push({ gan: s.gan, days: s.days, startDay: acc + 1, endDay: acc + s.days });
    acc += s.days;
  }
  let segIdx = segments.findIndex((s) => dayIntoMonth >= s.startDay && dayIntoMonth <= s.endDay);
  if (segIdx < 0) segIdx = segments.length - 1; // 天数边缘容错（尾段兜底）
  const seg = segments[segIdx];
  const segmentNote = segments.map((s) => `${s.gan}${s.days}日`).join('→');
  const ocrNotes = SILING_OCR_NOTES[monthZhi] ?? [];
  return {
    monthZhi,
    dayIntoMonth,
    hoursSincePrevJie: h,
    commandGan: seg.gan,
    segments,
    segmentNote,
    quote: SILING_QUOTES[monthZhi] ?? '',
    ocrNotes,
    citation: '命海全编卷六·天地干支暗藏总诀',
  };
}
