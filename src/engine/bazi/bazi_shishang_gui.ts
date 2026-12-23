/**
 * B1670 五言独步尾段+喜忌篇时上格（神峰通考 L1802-1811）三则命局级结构化
 *
 * 1. 时上偏财比肩忌（L1805「时上偏财格干头忌比肩。月生身主旺贵气福重添」）：
 *    时干偏财+干比肩≥1→negative「忌比肩」；时干偏财+无比劫+月支藏干含印/比劫
 *    （「身主旺」宽口径，两读登记）→positive「贵气福重添」。
 * 2. 时上一杀权印（L1802「时上胞胎格」实为 L1811 喜忌篇「时逢七杀月制干强反为权印」+L1807
 *    「时上一位贵藏在支中是」）：时干透杀或时支藏干含杀+月干食神/伤官→positive「权印」
 *    （史弥远例甲申丙寅乙卯辛巳）；+年月干无官杀无制→positive「藏在支中是」清贵；
 *    年月干官杀再透（无制伏）→negative「辛苦艰难」。三分支。
 * 3. 二不冲一（L1803「二子不冲午二寅不冲申二午不冲子二申不冲寅」）：四支中子午/寅申
 *    对冲组合，冲支双见→冲豁免说明（中性展示层，全局冲逻辑未改——影响面大登记待议）。
 *
 * 登记集：时上胞胎格（两读，B1668 已登记）；得一分三格（运级+丧黄泉红线）；进气退气
 * （两读）；运行十载数上下五年分（方法论非断语）；杀宫行运助（运级）；主主要刚强（两读）。
 * 与 bazi_patterns L1547/L1561 时上偏财格/时上一位贵格重叠说明：patterns 只判时干透正向，
 * 本文件补支藏杀、比肩忌、权印制伏三分支增量。
 */
import { getTenGod, ZHI_CANG_GAN } from './bazi_engine';
import type { BaziChart } from './bazi_engine';

export interface ShishangRule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

export interface ShishangGuiResult {
  ruleBasis: string;
  genderScoped: boolean;
  rules: ShishangRule[];
  coverageNote: string;
}

const SHIER_CHONG: Record<string, string> = {
  子: '午', 午: '子', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯',
  辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳', 丑: '未', 未: '丑',
};

export function assessShishangGui(chart: BaziChart): ShishangGuiResult {
  const dayGan = chart.day.gan;
  const gans = [chart.year.gan, chart.month.gan, chart.hour.gan];
  const zhis = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
  const godOf = (g: string) => getTenGod(dayGan, g);
  const rules: ShishangRule[] = [];

  // 1. 时上偏财比肩忌
  {
    if (godOf(chart.hour.gan) === '偏财') {
      const biJie = gans.filter((g) => godOf(g) === '比肩' || godOf(g) === '劫财').length;
      if (biJie >= 1) {
        rules.push({
          id: '时上偏财比肩忌',
          hit: true,
          verdict: '时上偏财干头忌比肩（negative）',
          reason: `时干偏财+干比劫${biJie}位`,
          citation: 'L1805',
        });
      } else {
        const yueCang = ZHI_CANG_GAN[chart.month.zhi] || [];
        const shenWang = yueCang.some((c) => {
          const gd = getTenGod(dayGan, c);
          return gd === '正印' || gd === '偏印' || gd === '比肩' || gd === '劫财';
        });
        rules.push({
          id: '时上偏财比肩忌',
          hit: true,
          verdict: shenWang
            ? '时上偏财月生身主旺，贵气福重添（positive）'
            : '时上偏财清透而身旺判据未足（中性，身旺口径两读登记）',
          reason: shenWang ? `月支${chart.month.zhi}藏印/比劫，身主旺` : '月支藏干无印比',
          citation: 'L1805',
        });
      }
    } else {
      rules.push({
        id: '时上偏财比肩忌',
        hit: false,
        verdict: '不构成',
        reason: '时干非偏财',
        citation: 'L1805',
      });
    }
  }

  // 2. 时上一杀权印
  {
    const shaGan = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'].find(
      (g) => godOf(g) === '七杀',
    ) ?? '';
    const shiTouSha = godOf(chart.hour.gan) === '七杀';
    const shiZhiSha = shaGan && (ZHI_CANG_GAN[chart.hour.zhi] || []).includes(shaGan);
    if (shiTouSha || shiZhiSha) {
      const yueZhi = godOf(chart.month.gan);
      const zhiFu = yueZhi === '食神' || yueZhi === '伤官';
      const ymSha = [chart.year.gan, chart.month.gan].filter((g) => godOf(g) === '七杀' || godOf(g) === '正官').length;
      if (zhiFu) {
        rules.push({
          id: '时上一杀权印',
          hit: true,
          verdict: '时逢七杀月制干强，七杀反为权印（positive，史弥远例）',
          reason: `时${shiTouSha ? '干透' : '支藏'}杀${shaGan}+月干${yueZhi}制伏`,
          citation: 'L1811/L1807',
        });
      } else if (ymSha === 0) {
        rules.push({
          id: '时上一杀权印',
          hit: true,
          verdict: '时上一位贵藏在支中是（positive，清贵）',
          reason: `时${shiTouSha ? '干透' : '支藏'}杀${shaGan}一位+年月干无官杀`,
          citation: 'L1807',
        });
      } else {
        rules.push({
          id: '时上一杀权印',
          hit: true,
          verdict: '时杀年月再见，辛苦艰难之命（negative）',
          reason: `年月干官杀${ymSha}位再透且无制伏`,
          citation: 'L1811',
        });
      }
    } else {
      rules.push({
        id: '时上一杀权印',
        hit: false,
        verdict: '不构成',
        reason: '时干不透杀且时支藏干无杀',
        citation: 'L1807',
      });
    }
  }

  // 3. 二不冲一（子午/寅申四组优先，展示层）
  {
    const pairs: Array<[string, string]> = [['子', '午'], ['寅', '申']];
    let hitNote = '';
    for (const [a, b] of pairs) {
      const ca = zhis.filter((z) => z === a).length;
      const cb = zhis.filter((z) => z === b).length;
      if (ca >= 2 && cb === 1) hitNote = `二${a}不冲${b}（${a}双见冲豁免）`;
      else if (cb >= 2 && ca === 1) hitNote = `二${b}不冲${a}（${b}双见冲豁免）`;
      if (hitNote) break;
    }
    rules.push({
      id: '二不冲一',
      hit: !!hitNote,
      verdict: hitNote || '不构成',
      reason: hitNote
        ? `${hitNote}；全局冲逻辑未改（展示层，影响面大登记待议）`
        : '子午寅申无双见单现组合',
      citation: 'L1803',
    });
  }

  return {
    ruleBasis: '神峰通考·五言独步尾段+喜忌篇时上格',
    genderScoped: false,
    rules,
    coverageNote:
      '时上胞胎格（两读）；得一分三格（运级+红线）；进气退气（两读）；运行十载数（方法论）；杀宫行运助（运级）；主主要刚强（两读）；bazi_patterns 时上偏财/一位贵已覆盖时干透正向，本文件为支藏/比肩忌/权印增量。',
  };
}
