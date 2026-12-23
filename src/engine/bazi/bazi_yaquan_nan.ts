/**
 * B1659 崖泉男命赋（神峰通考 L1711-1712）妻财子域限域实装（仅男命生效）
 *
 * 命局级四实装 + 登记集：
 * 1. 日主旺财官得地（L1711）：身旺（旺衰由 scoring 口径）+天干官或财现 → positive 福禄优游；
 *    身旺两读（强弱阈域）——本实装复用 bazi_scoring.wangshuaiLevel 旺/中和偏上口径。
 * 2. 财官入墓（L1711）：财官藏于墓库支（辰戌丑未中藏财官干）→ negative 损子伤妻；
 *    入墓定义按「墓库支中藏干含财官」强口径，弱口径（财官墓绝）两读登记。
 * 3. 月令财居绝地（L1711）：月支为日干财星之绝位 → negative 妻无内助；
 *    绝位单源十二长生表。
 * 4. 官星得禄日时（L1711）：官星坐日/时支临官禄位 → positive 定生折桂贤郎。
 * 5. 登记集：身强弱复合句（日主旺财官衰/财官旺日主弱——需运级缠绕）登记；「财星入库逢冲破富有千仓」
 *    冲库口径两读；「财官俱值空亡」与 B1658 空亡句式同源但男赋断语复合（子丧妻伤+仕途）登记；
 *    「伤官羊刃日时庄子鼓盆」寿元边缘不实装；「丙辛遁入酉时何人扫墓」时干五合特例两读；
 *    「印旺财轻/财多印轻」身强弱+学业域复合登记；崖泉后段运级句（行运/局全）整体登记。
 */
import { getTenGod } from './bazi_engine';
import { CLASH_MAP } from '../constants';
import type { BaziChart } from './bazi_engine';
import { calculateBaziScoring } from './bazi_scoring';

export interface YaquanNanRule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

export interface YaquanNanResult {
  ruleBasis: string;
  genderScoped: boolean;
  rules: YaquanNvShaped[];
  coverageNote: string;
}

// 与 yaquan_nv 规则形状一致（id/hit/verdict/reason/citation）
interface YaquanNvShaped {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

const GAN_TO_ELEMENT: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

// 十二长生·绝位（日干→绝在支）；临官禄位
const JUE_WEI: Record<string, string> = {
  甲: '申', 乙: '酉', 丙: '亥', 丁: '子', 戊: '亥',
  己: '子', 庚: '寅', 辛: '卯', 壬: '巳', 癸: '午',
};
const LIN_GUAN: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
  己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};
// 墓库支及其藏干
const MU_CANG: Record<string, string[]> = {
  辰: ['乙', '癸', '戊'], 戌: ['辛', '丁', '戊'], 丑: ['癸', '辛', '己'], 未: ['丁', '乙', '己'],
};

export function assessYaquanNan(
  chart: BaziChart,
  gender: 'male' | 'female',
): YaquanNanResult {
  const dayGan = chart.day.gan;
  if (gender !== 'male') {
    return {
      ruleBasis: '神峰通考·崖泉男命赋',
      genderScoped: false,
      rules: [],
      coverageNote: '崖泉男命赋限域规则，仅男命生效；女命传参不评（诚实化）。',
    };
  }
  const gods = [chart.year.gan, chart.month.gan, chart.hour.gan].map((g) => getTenGod(dayGan, g));
  const hasOf = (names: string[]) => gods.some((g) => g && names.includes(g));
  const rules: YaquanNvShaped[] = [];

  // 1. 日主旺财官得地（身旺口径：scoring 旺衰 ≥ 中和）
  {
    let wang = false;
    try {
      const scoring = calculateBaziScoring(chart);
      wang = ['极旺', '偏旺', '中和'].includes(scoring.wangshuaiLevel);
    } catch { /* scoring 失败不评本条 */ }
    const caiGuan = hasOf(['正财', '偏财', '正官', '七杀']);
    const hit = wang && caiGuan;
    rules.push({
      id: '身旺财官得地',
      hit,
      verdict: hit ? '日主旺，财官得地，一生福禄优游（positive）' : '不构成',
      reason: hit
        ? '日主旺（旺衰中和以上）+天干财官现'
        : `身旺=${wang}（scoring 旺衰口径，两读登记）财官现=${caiGuan}`,
      citation: 'L1711',
    });
  }

  // 2. 财官入墓（墓库支藏干含财官）
  {
    const dayE = GAN_TO_ELEMENT[dayGan];
    const caiE = dayE === '木' ? '土' : dayE === '火' ? '金' : dayE === '土' ? '水' : dayE === '金' ? '木' : '火';
    const guanE = dayE === '木' ? '金' : dayE === '火' ? '水' : dayE === '土' ? '木' : dayE === '金' ? '火' : '土';
    const muZhi = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi].filter((z) => z in MU_CANG);
    const hit = muZhi.some((z) => MU_CANG[z].some((cg) => GAN_TO_ELEMENT[cg] === caiE || GAN_TO_ELEMENT[cg] === guanE));
    rules.push({
      id: '财官入墓损子妻',
      hit,
      verdict: hit ? '财官入墓，非损子即伤妻（negative）' : '不构成',
      reason: hit
        ? `墓库支${muZhi.join('')}藏干含财/官（${caiE}/${guanE}）`
        : '墓库支藏干无财官；「入墓」弱口径（财官坐墓绝）两读登记',
      citation: 'L1711',
    });
  }

  // 3. 月令财居绝地（月支=财星绝位）
  {
    const caiE = GAN_TO_ELEMENT[dayGan] === '木' ? '土' : GAN_TO_ELEMENT[dayGan] === '火' ? '金' : GAN_TO_ELEMENT[dayGan] === '土' ? '水' : GAN_TO_ELEMENT[dayGan] === '金' ? '木' : '火';
    const caiGan = Object.entries(GAN_TO_ELEMENT).find(([, e]) => e === caiE && getTenGod(dayGan, Object.keys(GAN_TO_ELEMENT).find((g) => GAN_TO_ELEMENT[g] === e)!) === '正财')?.[0]
      ?? (caiE === '土' ? '戊' : caiE === '金' ? '庚' : caiE === '木' ? '甲' : caiE === '火' ? '丙' : '壬');
    const jue = JUE_WEI[caiGan];
    const hit = chart.month.zhi === jue;
    rules.push({
      id: '月令财绝妻无助',
      hit,
      verdict: hit ? '月令财居绝地，妻无内助之贤（negative）' : '不构成',
      reason: hit
        ? `月支${chart.month.zhi}为财星${caiGan}绝位`
        : `月支${chart.month.zhi}≠财星绝位${jue}；财星取阳干代表（同五行正财）`,
      citation: 'L1711',
    });
  }

  // 4. 官星得禄日时（官星干之禄=日/时支）
  {
    const guanGan = [chart.year.gan, chart.month.gan, chart.hour.gan].find((g) => getTenGod(dayGan, g) === '正官');
    const lu = guanGan ? LIN_GUAN[guanGan] : null;
    const hit = !!lu && (chart.day.zhi === lu || chart.hour.zhi === lu);
    rules.push({
      id: '官星得禄生贤郎',
      hit,
      verdict: hit ? '官星得禄日时，定生折桂贤郎（positive）' : '不构成',
      reason: hit
        ? `官星${guanGan}禄在${lu}，坐${chart.day.zhi === lu ? '日' : '时'}支`
        : '天干无正官或官禄不坐日时',
      citation: 'L1711',
    });
  }

  return {
    ruleBasis: '神峰通考·崖泉男命赋',
    genderScoped: true,
    rules,
    coverageNote:
      '身强弱复合句（旺财官衰/财官旺身弱）需运级缠绕登记；「财星入库逢冲破富有千仓」冲库口径两读（CLASH_MAP 单源可用但断语复合）；「财官俱值空亡」男赋复合断语登记（B1658 女赋同式已实装）；「伤官羊刃日时庄子鼓盆」寿元边缘不实装；「丙辛遁入酉时」时干五合特例两读；「印旺财轻/财多印轻」学业域复合登记；运级句（行运火土乡等）整体登记待后续批。',
  };
}
