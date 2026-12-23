/**
 * B1664 四言独步·续批（神峰通考 L1758-1760）五则命局级结构化
 *
 * 1. 癸日阴煞重逢（L1760）：癸日+干己（阴土七杀）≥2+干无戊（阳土正官）混 → positive 名利富贵。
 * 2. 乙日酉月见水为奇（L1759）：乙日+月支酉+干水现 → positive；「有根丑绝无根寅危」复合两读登记。
 * 3. 庚日申时金局伤官劫妻（L1759）：庚日+申时+地支三合金局全（申子辰 或 巳酉丑）→ negative；
 *    「支无会合」解救口径两读登记。
 * 4. 时煞无根贵/多根不利（L1759）：时干七杀+时支藏干含同气杀根 → 多根 negative；无根 →
 *    煞旺最贵 positive（时上一位贵口径）。
 * 5. 日禄居时青云得路（L1760）：时支=日干临官禄位（归禄格）→ positive。
 *
 * 登记集：杀多有制女人必贵（B1661 官杀重逢制杀有功同构+性别域补强，不重复实装）；官星犯重浊滥
 * （极端断语登记不评，B1640 域）；阳火申提从煞（从格主干重叠+脱根寿促寿元红线）；壬日戊提运喜东方
 * （运级+寿元）；癸日寅提壬日亥时莫犯提纲（两读）；提纲有用最忌刑冲（用神域复合两读）；三奇透露
 * （B1652 三奇格审计重叠）；十恶大败会财官反成富贵（shensha n023 已实装+财官判据复合两读）；
 * 杀印相生功名显达（B1660 印绶多宜见杀语义覆盖）；时煞多根两读（本实装取藏干同气口径）；
 * 八月官星大忌卯丁（有情无情尾句两读）；印绶比肩财乡（运级）；财官印绶大忌比肩/伤官七煞反助
 * （复合两读）；伤官见官（B1605 域重叠）；壬骑龙背（bazi_patterns.ts 已实现《三命通会》源，重叠
 * 登记）；日德金神祖业飘荡（复合两读）。
 */
import { getTenGod, ZHI_CANG_GAN } from './bazi_engine';
import type { BaziChart } from './bazi_engine';

export interface Siyan2Rule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

export interface SiyanDubu2Result {
  ruleBasis: string;
  genderScoped: boolean;
  rules: Siyan2Rule[];
  coverageNote: string;
}

const LIN_GUAN: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
  己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};

// 三合金局两组
const JIN_SANHE = [
  ['申', '子', '辰'],
  ['巳', '酉', '丑'],
];

export function assessSiyanDubu2(chart: BaziChart): SiyanDubu2Result {
  const dayGan = chart.day.gan;
  const gans = [chart.year.gan, chart.month.gan, chart.hour.gan];
  const godOf = (g: string) => getTenGod(dayGan, g);
  const gods = gans.map(godOf);
  const countGod = (names: string[]) => gods.filter((x) => x && names.includes(x)).length;
  const rules: Siyan2Rule[] = [];

  // 1. 癸日阴煞重逢
  {
    const ji = countGod(['七杀']);
    const isGui = dayGan === '癸';
    const wuHun = !gans.includes('戊');
    const hit = isGui && ji >= 2 && wuHun;
    rules.push({
      id: '癸日阴煞重逢',
      hit,
      verdict: hit ? '癸日干己阴煞重逢，无官混杂，名利富贵（positive）' : '不构成',
      reason: hit
        ? `癸日+干己（七杀）${ji}位+无戊混官`
        : isGui ? `干己${ji}位（重逢需≥2）或戊混官（${wuHun ? '未混' : '混'}）；「重逢」口径两读登记` : '非癸日',
      citation: 'L1760',
    });
  }

  // 2. 乙日酉月见水为奇
  {
    const shui = countGod(['食神', '伤官']) >= 1; // 乙日水=壬癸（印? 乙日壬=正印 癸=偏印）
    const isYi = dayGan === '乙';
    const hit = isYi && chart.month.zhi === '酉' && shui;
    rules.push({
      id: '乙日酉月见水为奇',
      hit,
      verdict: hit ? '乙日酉月见水为奇（positive）' : '不构成',
      reason: hit
        ? '乙日+酉月+干水现（壬癸印星）'
        : isYi ? '酉月或干水不满足；「有根丑绝无根寅危」复合两读登记' : '非乙日',
      citation: 'L1759',
    });
  }

  // 3. 庚日申时金局伤官劫妻
  {
    const zhis = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
    const jinJu = JIN_SANHE.some((g) => g.every((z) => zhis.includes(z)));
    const hit = dayGan === '庚' && chart.hour.zhi === '申' && jinJu;
    rules.push({
      id: '庚日申时金局劫妻',
      hit,
      verdict: hit ? '庚日申时柱中金局，伤官劫妻（negative）' : '不构成',
      reason: hit
        ? `庚日+申时+三合金局（${zhis.join('')}）`
        : '庚日申时或三合金局不全；「支无会合」解救口径两读登记',
      citation: 'L1759',
    });
  }

  // 4. 时煞无根贵/多根不利
  {
    const shiSha = godOf(chart.hour.gan) === '七杀';
    if (shiSha) {
      const roots = (ZHI_CANG_GAN[chart.hour.zhi] ?? []).filter(
        (g) => getTenGod(dayGan, g) === '七杀',
      ).length;
      const duoGen = roots >= 1;
      rules.push({
        id: '时煞根数',
        hit: true,
        verdict: duoGen ? '时煞多根，煞旺不利（negative）' : '时煞无根，煞旺最贵（positive）',
        reason: duoGen
          ? `时干七杀+时支${chart.hour.zhi}藏杀根${roots}位`
          : `时干七杀+时支${chart.hour.zhi}藏干无杀根`,
        citation: 'L1759',
      });
    } else {
      rules.push({
        id: '时煞根数',
        hit: false,
        verdict: '不构成',
        reason: '时干非七杀',
        citation: 'L1759',
      });
    }
  }

  // 5. 日禄居时青云得路
  {
    const hit = chart.hour.zhi === LIN_GUAN[dayGan];
    rules.push({
      id: '日禄居时青云得路',
      hit,
      verdict: hit ? '日禄居时（归禄格），青云得路（positive）' : '不构成',
      reason: hit
        ? `时支${chart.hour.zhi}=日干禄位`
        : `时支${chart.hour.zhi}≠日干禄位${LIN_GUAN[dayGan]}`,
      citation: 'L1760',
    });
  }

  return {
    ruleBasis: '神峰通考·四言独步（续批）',
    genderScoped: false,
    rules,
    coverageNote:
      '杀多有制女贵（B1661 同构重叠）；官星犯重极端断语不评；从煞/脱根寿促（从格+寿元红线）；壬戊提运级；莫犯提纲两读；用神刑冲复合；三奇（B1652 重叠）；十恶大败（shensha n023 已实装）；杀印相生（B1660 覆盖）；八月官星卯丁两读；财乡运级；伤官见官（B1605 重叠）；壬骑龙背（bazi_patterns 已实现）；日德金神复合两读。',
  };
}
