/**
 * B1636 神峰通考·飘荡歌（L1601-1605）迁居外乡/家业/婚妾域限域实装
 *
 * 三条：
 * 1. 偏财得位发他乡（月支藏干含偏财=「得位」，佐证 L324「丁火长生于酉，偏财得位」）
 *    → 迁居/外乡发达 positive（migration 域标注）；
 * 2. 偏财得位+羊刃透干（年/时干透日干羊刃，GAN_MAP.yangren 单源）
 *    → 「破荡家庭败门辱祖」家业域 negative；
 * 3. 天干偏财多现（≥2，别立他乡宠妾防妻）
 *    → 婚姻域 negative。
 * 「得位」取月支藏干含偏财为简化口径（严格当令主气口径两读登记于 coverageNote）。
 * 原文权威：docs/gj/txt/shenfeng_tongkao.txt L1601-1605。
 */
import type { BaziChart } from './bazi_engine';
import { ZHI_CANG_GAN } from './bazi_engine';
import { GAN_MAP } from './shensha_calc';

export interface PiaodangRule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

export interface PiaodangResult {
  rules: PiaodangRule[];
  citations: string[];
  ruleBasis: '神峰通考·飘荡歌';
  coverageNote: string;
}

const TG_WX: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
// 阴阳：阳干我克为偏财需异阴阳——偏财=我克且阴阳异性
const YINYANG: Record<string, 0 | 1> = {
  甲: 0, 乙: 1, 丙: 0, 丁: 1, 戊: 0,
  己: 1, 庚: 0, 辛: 1, 壬: 0, 癸: 1,
};

// B1636 口径决策：古籍「偏财」泛指财星——L324 佐证例「丁火长生于酉，偏财得位」中酉藏辛
// 实为丁之正财（阴金同性），古籍原文正偏不分。故本引擎统一取「我克之财星」口径（正偏不拘），
// YINYANG 表保留用于羊刃透干（锁2）的同我判定；严格正偏两读登记于 coverageNote。
function isCai(dayGan: string, targetGan: string): boolean {
  const dw = TG_WX[dayGan];
  const tw = TG_WX[targetGan];
  if (!dw || !tw) return false;
  return KE[dw] === tw;
}

export function assessPiaodangGe(chart: BaziChart): PiaodangResult {
  const rules: PiaodangRule[] = [];
  const citations: string[] = [];
  const dayGan = chart.day?.gan ?? '';
  const monthZhi = chart.month?.zhi ?? '';
  const gans = [chart.year?.gan, chart.month?.gan, chart.day?.gan, chart.hour?.gan]
    .filter(Boolean) as string[];
  const push = (id: string, hit: boolean, verdict: string, reason: string, cite: string) => {
    rules.push({ id, hit, verdict, reason, citation: cite });
    if (hit) citations.push(cite);
  };

  const cang = ZHI_CANG_GAN[monthZhi] ?? [];
  // 月支藏干含偏财的天干集合（用于「得位」与透干判定）
  const monthPianCaiGans = cang.filter((g) => isCai(dayGan, g));
  const pianCaiGans = gans.filter((g) => isCai(dayGan, g));

  // 1. 偏财得位发他乡（月支藏干含偏财）
  const dedeWei = monthPianCaiGans.length > 0;
  push('偏财得位发他乡', dedeWei,
    '偏财得位发他乡，慷慨风流性要刚（迁居外乡/别立家园倾向）',
    `日干${dayGan}，月支${monthZhi}藏干[${cang.join('')}]${dedeWei ? `含偏财${monthPianCaiGans.join('')}（得位）` : '不含偏财'}`,
    'L1602');

  // 2. 偏财得位+羊刃透干 → 破荡败祖（家业域 negative）
  // 透刃口径：年/时干与日干同五行异阴阳（=劫财，劫财即刃之干显；如丁见丙）；GAN_MAP.yangren 支锚仅作注记
  {
    const yangrenGanWx = TG_WX[dayGan] ?? '';
    const yrTouGan = gans.some((g, i) => i !== 2 && TG_WX[g] === yangrenGanWx && YINYANG[g] !== YINYANG[dayGan]);
    push('偏财透刃破荡', dedeWei && yrTouGan,
      '透出羊刃甚可伤，破荡家庭浑闲事，败门辱祖逞凶强',
      `月支藏干偏财${dedeWei ? '在（得位）' : '不在'}；年/时干同我（${yangrenGanWx}）透出=${yrTouGan ? '是' : '否'}；羊刃支锚=${(GAN_MAP.yangren as Record<string, string[]> | undefined)?.[dayGan]?.[0] ?? ''}`,
      'L1603');
  }

  // 3. 天干偏财多现（≥2）→ 宠妾防妻（婚姻域 negative）
  push('多财宠妾防妻', pianCaiGans.length >= 2,
    '偏财别立在他乡，宠妾防妻更足伤',
    `天干偏财（异阴阳我克）现${pianCaiGans.length}处：${pianCaiGans.join('') || '无'}`,
    'L1604');

  return {
    rules,
    citations: [...new Set(citations)],
    ruleBasis: '神峰通考·飘荡歌',
    coverageNote: '「得位」取月支藏干含财星（正偏不拘，L324 佐证例口径）且非当令主气严格两读登记；「别立家园三两处」迁居量化不实装（无家业数量域）；飘荡歌财域与 B1323 财域不迁人降权互补不重叠。',
  };
}
