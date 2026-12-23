/**
 * B1658 崖泉女命赋（神峰通考 L1722-1732）婚夫子域限域实装（仅女命生效）
 *
 * 命局级三实装 + 登记集：
 * 1. 财旺生官富贵真（L1724）：女命+官不透+天干财≥1 → positive 夫贵（与 B1650 捷歌「财旺自生官」同域异句：
 *    捷歌要求财≥2+官现；崖泉口径=无官看财，互补不冲突）。
 * 2. 食神禄旺财星现（L1725）：女命+天干食神+地支食神禄（食神长生于日干食局？——按「禄旺」取月时支临官帝旺两读；
 *    本实装取强口径：天干食神现+天干财星现 → 子贵夫荣 positive；禄旺两读登记）。
 * 3. 官食落空亡（L1728）：女命+官/食神落空亡支（日/时柱坐空）→ negative 后嗣良人不利。
 * 4. 登记集：身弱两读（「凡观女命要身弱」旺衰口径两读）；「食神入墓子必损/官星入墓夫先亡」入墓定义两读；
 *    「子午卯酉号桃花/杀带桃花」与 B1640 桃花三态重叠；「枭食伤官」三凶重叠（nvming 伤官孤贫）；
 *    「日时辰戌两相冲」结构强但断语极端（偏房守空+不善终）登记不评；「癸日戊官嫁白头郎/亥酉好饮」
 *    日干特例+行为断语登记；「干支暗合贵人多」暗合两读。
 */
import { getTenGod } from './bazi_engine';
import { calculateKongwang } from './bazi_kongwang';
import type { BaziChart } from './bazi_engine';

export interface YaquanNvRule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

export interface YaquanNvResult {
  ruleBasis: string;
  genderScoped: boolean;
  rules: YaquanNvRule[];
  coverageNote: string;
}

const TING_GODS = (chart: BaziChart, dayGan: string): { gan: string; god: string; idx: number }[] =>
  [chart.year.gan, chart.month.gan, chart.hour.gan].map((g, i) => ({ gan: g, god: getTenGod(dayGan, g), idx: i }));

const GODS_OF = (gods: { god: string }[], names: string[]) => gods.filter((x) => names.includes(x.god));

export function assessYaquanNv(chart: BaziChart, gender: 'male' | 'female'): YaquanNvResult {
  const dayGan = chart.day.gan;
  if (gender !== 'female') {
    return {
      ruleBasis: '神峰通考·崖泉女命赋',
      genderScoped: false,
      rules: [],
      coverageNote: '崖泉女命赋限域规则，仅女命生效；男命传参不评（诚实化）。',
    };
  }
  const gods = TING_GODS(chart, dayGan);
  const rules: YaquanNvRule[] = [];

  // 1. 财旺生官富贵真（L1724）：官不透+天干财≥1
  {
    const guanSha = GODS_OF(gods, ['正官', '七杀']);
    const cai = GODS_OF(gods, ['正财', '偏财']);
    const hit = guanSha.length === 0 && cai.length >= 1;
    rules.push({
      id: '无官看财富贵真',
      hit,
      verdict: hit ? '无官便要看财星，财旺生官富贵真（positive）' : '不构成',
      reason: hit
        ? `天干无官杀、财×${cai.length}，财旺自生官`
        : `官杀×${guanSha.length}（需0）财×${cai.length}（需≥1）；「食神入墓/官星入墓」入墓两读登记`,
      citation: 'L1724',
    });
  }

  // 2. 食神禄旺财星现（L1725）：天干食神+天干财 → 子贵夫荣
  {
    const shi = GODS_OF(gods, ['食神']);
    const cai = GODS_OF(gods, ['正财', '偏财']);
    const hit = shi.length >= 1 && cai.length >= 1;
    rules.push({
      id: '食禄财现子贵夫荣',
      hit,
      verdict: hit ? '食神禄旺有财星，子贵夫荣理最明（positive）' : '不构成',
      reason: hit
        ? `天干食神×${shi.length}+财×${cai.length}`
        : `食神×${shi.length}（需≥1）财×${cai.length}（需≥1）；「禄旺」取临官帝旺两读登记（本实装强口径：干食+干财）；「食神禄旺财官衰→子贵夫愚」反向句待财官衰判据后续批`,
      citation: 'L1725',
    });
  }

  // 3. 官食落空亡（L1728）：日/时柱坐空亡+天干官或食神
  {
    const kw = calculateKongwang(chart);
    const guan = GODS_OF(gods, ['正官']);
    const shi = GODS_OF(gods, ['食神']);
    const dayKw = kw.pillarKongwang.day;
    const hourKw = kw.pillarKongwang.hour;
    const hit = (guan.length > 0 || shi.length > 0) && (dayKw || hourKw);
    rules.push({
      id: '官食空亡嗣不利',
      hit,
      verdict: hit ? '干支官食落空亡，后嗣良人命不长（negative）' : '不构成',
      reason: hit
        ? `天干官/食现而${dayKw ? '日' : '时'}柱坐空亡`
        : `官×${guan.length}食×${shi.length}，日空=${dayKw}时空=${hourKw}；「子丧妻伤奔走仕途」极端断语仅登记（男赋同句式）`,
      citation: 'L1728',
    });
  }

  return {
    ruleBasis: '神峰通考·崖泉女命赋',
    genderScoped: true,
    rules,
    coverageNote:
      '「凡观女命要身弱」身弱口径两读登记；「食神入墓子必损/官星入墓夫先亡」入墓定义两读；「子午卯酉号桃花/杀带桃花」与 B1640 桃花三态重叠不重复；「日时辰戌两相冲→偏房守空不善终」结构强但断语极端登记不评；「癸日戊官/亥酉好饮/干支暗合」日干特例+行为断语+暗合两读登记；崖泉男命赋（L1711-1712）复合断语句域整体登记待后续批。',
  };
}
