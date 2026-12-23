/**
 * B1773 宅墓煞——《三命通会》总论诸神煞段：「命前五辰为宅命后五辰为墓，
 * 怕宅墓受岁劫等煞来破本命之宅主呻吟」。
 * 判据：以年支（本命）起数，前五辰为宅位、后五辰为墓位；宅位或墓位被四柱其他地支
 * 六冲（CLASH_MAP 单源）冲破为犯（原文「受岁劫等煞来破」，本实现取柱内冲破，
 * 岁运冲破属大运/流年域登记不实装）。
 * 诚实登记：「主呻吟」病痛断语不展开，中性注记。
 */
import { CLASH_MAP, BRANCHES } from '../constants.ts';

export interface ZhaiMuResult {
  hit: boolean;
  zhaiZhi: string;
  muZhi: string;
  brokenBy: string[];
  detail: string;
}

export function assessZhaiMuSha(yearZhi: string, pillarZhis: string[]): ZhaiMuResult {
  const yi = BRANCHES.indexOf(yearZhi);
  if (yi < 0 || pillarZhis.length === 0) {
    return { hit: false, zhaiZhi: '', muZhi: '', brokenBy: [], detail: '' };
  }
  const zhaiZhi = BRANCHES[(yi + 5) % 12]; // 命前五辰为宅
  const muZhi = BRANCHES[(yi + 7) % 12]; // 命后五辰 = 前七辰（12-5）为墓
  const brokenBy: string[] = [];
  for (const zhi of [zhaiZhi, muZhi]) {
    const clash = CLASH_MAP[zhi];
    if (pillarZhis.some((z) => z === clash)) brokenBy.push(zhi);
  }
  if (!brokenBy.length) {
    return { hit: false, zhaiZhi, muZhi, brokenBy, detail: '' };
  }
  const detail = `宅墓煞（本命${yearZhi}，宅位${zhaiZhi}、墓位${muZhi}受柱内${brokenBy.join('/')}冲破；通会总论诸神煞段；防象注记，岁运冲破域未实装）`;
  return { hit: true, zhaiZhi, muZhi, brokenBy, detail };
}
