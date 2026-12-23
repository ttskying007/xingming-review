/**
 * B1627 神峰通考·刑妻歌（L1581-1582）+克子歌（L1585）婚偶/子息域限域实装
 *
 * 模式：羊刃/比劫/印绶静态命局标注（同 B1620 络绎赋/B1625 带疾歌口径）。
 * 羊刃单源复用 shensha_calc GAN_MAP.yangren；克制关系本地 TG_WX（B1608 先例允许）。
 * 「岁运更行妻墓绝」「官鬼运临身旺地」=大运域红线仅登记不判；「时逢七杀本无儿」与络绎赋煞临子位重叠不重复实装。
 * 原文权威：docs/gj/txt/shenfeng_tongkao.txt L1581-1587。
 */
import type { BaziChart } from './bazi_engine';
import { ZHI_CANG_GAN, getTenGod } from './bazi_engine';
import { GAN_MAP } from './shensha_calc';

export interface XingqiRule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

export interface XingqiResult {
  rules: XingqiRule[];
  citations: string[];
  ruleBasis: '神峰通考·刑妻歌/克子歌';
  coverageNote: string;
}

const TG_WX: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };

export function assessXingqiGe(chart: BaziChart): XingqiResult {
  const rules: XingqiRule[] = [];
  const citations: string[] = [];
  const dayGan = chart.day?.gan ?? '';
  const gans = [chart.year?.gan, chart.month?.gan, chart.day?.gan, chart.hour?.gan]
    .filter(Boolean) as string[];
  const zhis = [chart.year?.zhi, chart.month?.zhi, chart.day?.zhi, chart.hour?.zhi]
    .filter(Boolean) as string[];
  const dayWx = TG_WX[dayGan] ?? '';
  const push = (id: string, hit: boolean, verdict: string, reason: string) => {
    rules.push({ id, hit, verdict, reason, citation: `L1582 ${verdict}` });
    if (hit) citations.push('L1582');
  };

  // 1. 刑妻·羊刃时逢+四柱有财星（时支=日干羊刃，天干含我克之财）
  {
    const yangrenZhi = GAN_MAP.yangren?.[dayGan]?.[0] ?? '';
    const hourZhi = chart.hour?.zhi ?? '';
    const caiWx = KE[dayWx] ?? '';
    const hasCai = gans.some((g) => TG_WX[g] === caiWx);
    push('羊刃时逢财星', !!yangrenZhi && hourZhi === yangrenZhi && hasCai,
      '当生四柱有财星，羊刃时逢定克刑',
      `日干${dayGan}羊刃=${yangrenZhi}，时支${hourZhi}，天干财（${caiWx}）${hasCai ? '有' : '无'}`);
  }
  // 2. 刑妻·比劫透干多+财绝（同我干≥3 且天干财=0）
  {
    const bijian = gans.filter((g) => TG_WX[g] === dayWx).length;
    const caiWx = KE[dayWx] ?? '';
    const caiN = gans.filter((g) => TG_WX[g] === caiWx).length;
    push('比劫透干财绝', bijian >= 3 && caiN === 0,
      '天干透出弟兄多，财绝官衰旺太过（青春年少哭嫦娥）',
      `同我${dayWx}干${bijian}（≥3 判弟兄多），天干财${caiN}（0 判财绝）`);
  }
  // 3. 克子·印绶重叠（印星干支合计≥4）
  {
    // 印=生我者：反查 SHENG 中生 dayWx 的五行（B1627 锁3 揭示：SHENG 是「我生」表，直接取为食伤错误）
    const yinWx = (Object.keys(SHENG) as Array<keyof typeof SHENG>).find((k) => SHENG[k] === dayWx) ?? '';
    let yinN = gans.filter((g) => TG_WX[g] === yinWx).length;
    for (const z of zhis) for (const cg of ZHI_CANG_GAN[z] ?? []) if (TG_WX[cg] === yinWx) yinN++;
    push('印绶重叠克子', yinN >= 4, '印绶重叠克子断，子息难存谁为伴',
      `印星（${yinWx}）干支合计${yinN}（≥4 判重叠）`);
  }
  // 4. 克子·伤官初年不安（四柱有伤官，静态倾向；「官鬼运临」大运域不判）
  {
    const hasSG = gans.some((g) => dayGan && getTenGod(dayGan, g) === '伤官' && g !== dayGan);
    push('伤官子息不安', hasSG, '五行四柱有伤官，子息初年必不安',
      `四柱天干见伤官${hasSG ? '（有）' : '（无）'}；「官鬼运临身旺地」大运域登记不判`);
  }
  // 5. 登记不判：岁运妻墓绝（大运域）
  rules.push({
    id: '岁运妻墓绝',
    hit: false,
    verdict: '岁运更行妻墓绝，妻宫必见损年龄（登记不判：大运域红线）',
    reason: '涉岁运时序判定，按大运域判据仅登记不实装红线处理',
    citation: 'L1582 岁运更行妻墓绝',
  });
  return {
    rules,
    citations: [...new Set(citations)],
    ruleBasis: '神峰通考·刑妻歌/克子歌',
    coverageNote: '限域实装 4 条（羊刃单源 GAN_MAP.yangren；计数口径同 B1608）+登记不判 1 条（大运域）；「时逢七杀本无儿」与络绎赋煞临子位重叠不重复实装；月令身旺地两读登记',
  };
}
