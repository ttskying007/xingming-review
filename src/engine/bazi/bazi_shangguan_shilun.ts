/**
 * 神峰通考·伤官十论 限域实装（B1605）
 *
 * 语证：docs/gj/txt/shenfeng_tongkao.txt L379-390「伤官十论」十干伤官诗诀。
 * 每干结构化：伤官成立条件 → 喜运 / 忌运（原文判据直译，不外推）。
 * 实装八干；戊干「最怕金/金衰不喜行财运」语义存疑（伤官重为病抑或金衰
 * 忌生扶两读并存）→ 诚实跳过（红线 4：无权威单一判据不臆造），登记候选池。
 * 十神判定复用 getTenGod 单源。
 */
import type { BaziChart } from './bazi_engine';
import { ZHI_CANG_GAN, getTenGod } from './bazi_engine';

export interface ShangguanShilunEntry {
  dayGan: string;
  conditionMet: boolean;   // 伤官成立（诗诀条件域内）
  favorable: string[];     // 喜运判据（原文）
  unfavorable: string[];   // 忌运判据（原文）
  citation: string;
}

export interface ShangguanShilunResult {
  entries: ShangguanShilunEntry[];
  citations: string[];
  ruleBasis: '神峰通考·伤官十论';
}

const SHI: Record<string, string> = {
  甲: '甲木伤官寅午全，火明木秀利名坚。运行最怕财官旺，见戌行来阻寿元。',
  乙: '乙木伤官火最强，运逢官杀转为良。只怕水多伤不尽，终身名利有乘张。',
  丙: '丙火伤官燥土重，运行财旺福兴隆。如逢水运遭伤灭，世态纷纷总是空。',
  丁: '丁火伤官火又柔，生人骄傲有机谋。运逢印绶连官杀，唾手成家孰与俦。',
  己: '己日伤官金最旺，弱金柔土喜财乡。运逢官杀终身福，名利兴衷不久长。',
  庚: '庚日伤官喜见官，运逢官杀贵无端。正是顽金逢火炼，少年折桂上金蛮。',
  辛: '辛日伤官申子辰，伤官伤尽喜财星。东南顺运滔滔好，见官见杀返为仇。',
  癸: '癸水伤官怕见官，最嫌戊己透天干。再行财旺生官地，世事劳形祸百端。',
};

// 伤官成立条件：甲需寅午全、辛需申子辰（原文明确）；其余干=伤官星在命局可见
const CONDITION_BRANCHES: Record<string, string[]> = {
  甲: ['寅', '午'],
  辛: ['申', '子', '辰'],
};

/** 伤官成立的判定：诗诀条件域 */
function shangguanActive(chart: BaziChart, dayGan: string): boolean {
  const branches = CONDITION_BRANCHES[dayGan];
  const pillars = [chart.year, chart.month, chart.day, chart.hour];
  if (branches) {
    return branches.every((z) => pillars.some((p) => p.zhi === z));
  }
  // 其余干：天干或地支藏干见伤官十神即成立
  const gans = pillars.map((p) => p.gan)
    .concat(pillars.flatMap((p) => (ZHI_CANG_GAN as Record<string, string[]>)[p.zhi] ?? []));
  return gans.some((g) => g !== dayGan && getTenGod(dayGan, g) === '伤官');
}

export function assessShangguanShilun(chart: BaziChart): ShangguanShilunResult {
  const dayGan = chart.day.gan;
  const verse = SHI[dayGan];
  const entries: ShangguanShilunEntry[] = [];
  if (!verse) return { entries, citations: [], ruleBasis: '神峰通考·伤官十论' };

  const active = shangguanActive(chart, dayGan);
  // 喜忌判据（原文直译域；戊干跳过见文件头）
  const favorMap: Record<string, string[]> = {
    乙: ['运逢官杀转为良'],
    丙: ['运行财旺福兴隆'],
    丁: ['运逢印绶连官杀，唾手成家'],
    己: ['弱金柔土喜财乡', '运逢官杀终身福'],
    庚: ['庚日伤官喜见官，运逢官杀贵无端'],
    辛: ['伤官伤尽喜财星', '东南顺运滔滔好'],
  };
  const unfavorableMap: Record<string, string[]> = {
    甲: ['运行最怕财官旺', '见戌行来阻寿元'],
    乙: ['只怕水多伤不尽'],
    丙: ['如逢水运遭伤灭'],
    辛: ['见官见杀返为仇'],
    癸: ['怕见官，最嫌戊己透天干', '再行财旺生官地，世事劳形祸百端'],
  };

  entries.push({
    dayGan,
    conditionMet: active,
    favorable: favorMap[dayGan] ?? [],
    unfavorable: unfavorableMap[dayGan] ?? [],
    citation: verse,
  });

  return {
    entries,
    citations: active ? [verse] : [],
    ruleBasis: '神峰通考·伤官十论',
  };
}
