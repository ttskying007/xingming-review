/**
 * B1625 神峰通考·带疾歌（L1591-1596）疾病身体特征域限域实装
 *
 * 模式：日干×十神/五行计数 → 身体特征倾向（静态命局标注，非诊断，同 B1624 病源赋口径）。
 * 计数口径同 B1608/B1624（干+支藏干，≥3 判重）。
 * 「丙丁火旺…哑中风疾暗中亡」语义两读登记不判；寿元域红线不触。
 * 原文权威：docs/gj/txt/shenfeng_tongkao.txt L1591-1596。
 */
import type { BaziChart } from './bazi_engine';
import { ZHI_CANG_GAN, getTenGod } from './bazi_engine';

export interface DaijiRule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

export interface DaijiResult {
  rules: DaijiRule[];
  citations: string[];
  ruleBasis: '神峰通考·带疾歌';
  coverageNote: string;
}

const TG_WX: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

export function assessDaijiGe(chart: BaziChart): DaijiResult {
  const rules: DaijiRule[] = [];
  const citations: string[] = [];
  const dayGan = chart.day?.gan ?? '';
  const gans = [chart.year?.gan, chart.month?.gan, chart.day?.gan, chart.hour?.gan]
    .filter(Boolean) as string[];
  const zhis = [chart.year?.zhi, chart.month?.zhi, chart.day?.zhi, chart.hour?.zhi]
    .filter(Boolean) as string[];
  const wxCount = (wx: string) => {
    let n = gans.filter((g) => TG_WX[g] === wx).length;
    for (const z of zhis) for (const cg of ZHI_CANG_GAN[z] ?? []) if (TG_WX[cg] === wx) n++;
    return n;
  };
  const push = (id: string, hit: boolean, verdict: string, reason: string) => {
    rules.push({ id, hit, verdict, reason, citation: `L1592 ${verdict}` });
    if (hit) citations.push('L1592');
  };

  // 1. 戊己生时气不全——戊/己日，月干+时干两处伤官
  {
    const isWuJi = dayGan === '戊' || dayGan === '己';
    const monthSG = chart.month?.gan ? getTenGod(dayGan, chart.month.gan) : '';
    const hourSG = chart.hour?.gan ? getTenGod(dayGan, chart.hour.gan) : '';
    push('戊己伤官头面', isWuJi && monthSG === '伤官' && hourSG === '伤官',
      '必当头面有亏损，脓血之疮苦少年', `日干${dayGan}，月干${monthSG}/时干${hourSG}（两处伤官判）`);
  }
  // 2. 戊己日支神火局——火计数≥3（印重薰蒸，原文「支神火局气薰蒸」）
  {
    const isWuJi = dayGan === '戊' || dayGan === '己';
    const huo = wxCount('火');
    push('戊己火局发秃', isWuJi && huo >= 3,
      '冲刑克破当残疾，发秃那堪眼不明', `日干${dayGan}，火计数${huo}（≥3 判局）`);
  }
  // 3. 丙丁日主五行衰+七杀三合——水计数≥3（七杀=壬癸，三合水局限域）
  {
    const isBingDing = dayGan === '丙' || dayGan === '丁';
    const shui = wxCount('水');
    push('丙丁杀合耳聋', isBingDing && shui >= 3,
      '七杀加临三合来，耳聋残疾面尘埃', `日干${dayGan}，水（七杀）计数${shui}（≥3 判三合重）`);
  }
  // 4. 壬癸重重+时辰天财——天干水≥2 且时干为火（水之财）
  {
    const shuiStem = gans.filter((g) => TG_WX[g] === '水').length;
    const hourCai = chart.hour?.gan && TG_WX[chart.hour.gan] === '火';
    push('壬癸天财眼目', shuiStem >= 2 && !!hourCai,
      '定是其人眼目灾', `天干水${shuiStem}（≥2 判重重），时干${chart.hour?.gan ?? ''}为财`);
  }
  // 5. 丙丁火旺哑中风疾——语义两读（辰巳休囚方定义不明），登记不判
  {
    rules.push({
      id: '丙丁火旺哑风',
      hit: false,
      verdict: '哑中风疾暗中亡（登记不判：休囚方语义两读）',
      reason: '「四柱休囚辰巳方」两读（辰巳=火墓绝/纳音），无权威锚不实装',
      citation: 'L1596 丙丁火旺疾难防',
    });
  }
  return {
    rules,
    citations: [...new Set(citations)],
    ruleBasis: '神峰通考·带疾歌',
    coverageNote: '限域实装 4 条+登记不判 1 条（计数口径同 B1608/B1624）；身体特征倾向非诊断；寿元域红线不触',
  };
}
