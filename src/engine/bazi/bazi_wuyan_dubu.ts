/**
 * B1668 五言独步首段（神峰通考 L1790-1802）六则命局级结构化
 *
 * 1. 建禄财官透（L1791）：月支=日干禄位（建禄）+干财或官≥1→positive「财官喜透天」。
 * 2. 甲乙生卯金多反吉（L1792）：甲乙日+支卯≥2+干庚辛恰1→positive「金多反吉祥」；
 *    干庚辛≥2→negative「不宜重见杀」双分支。
 * 3. 五行败地支忌（L1793-1794）：日干五行×特定支现→negative——火（丙丁）忌酉/木（甲乙）忌午/
 *    水（壬癸）忌卯/土（戊己）忌亥；金沉水乡两读登记。
 * 4. 乙木坐酉莫全巳丑（L1795）：乙日+日支酉+支巳丑不全→positive「富贵坎离宫」；
 *    巳丑全→negative「贫穷申酉守」双分支。
 * 5. 甲乙申杀印暗相生（L1798）：甲乙日+支申+干壬癸（印）现→positive「冠袍必挂身」。
 * 6. 八月官星甲逢秋（L1801）：甲日+月支酉+干戊己（财）现→positive「名利自然亨」；
 *    负向卯丁两读沿用 B1664 登记。
 *
 * 登记集：寅卯多金丑（贫富高低走两读）；南地申北方酉（运级）；土厚逢火/归金遇秋/冬水木泛
 * （复合笼统）；阴日朝阳格（bazi_patterns L1485 六阴朝阳已实现重叠）；离火重逢北方有功
 * （运级+提冲两读）；曲直庚辛破格（南离两读）；甲乙三月庚辛戌未（复合两读）；木茂金火/
 * 身衰鬼关（总纲）；时上胞胎格（两读）；有杀只论杀（用神总纲）。
 */
import { getTenGod } from './bazi_engine';
import type { BaziChart } from './bazi_engine';

export interface WuyanRule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

export interface WuyanDubuResult {
  ruleBasis: string;
  genderScoped: boolean;
  rules: WuyanRule[];
  coverageNote: string;
}

// 与 bazi_siyan_dubu2.ts LIN_GUAN 同源口径
const LIN_GUAN: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
  己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};

export function assessWuyanDubu(chart: BaziChart): WuyanDubuResult {
  const dayGan = chart.day.gan;
  const gans = [chart.year.gan, chart.month.gan, chart.hour.gan];
  const godOf = (g: string) => getTenGod(dayGan, g);
  const gods = gans.map(godOf);
  const countGod = (names: string[]) => gods.filter((x) => x && names.includes(x)).length;
  const zhis = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
  const rules: WuyanRule[] = [];

  // 1. 建禄财官透
  {
    const jianLu = LIN_GUAN[dayGan] === chart.month.zhi;
    const caiGuan = countGod(['正财', '偏财', '正官', '七杀']) >= 1;
    const hit = jianLu && caiGuan;
    rules.push({
      id: '建禄财官透',
      hit,
      verdict: hit ? '建禄生提月财官喜透天（positive）' : '不构成',
      reason: hit
        ? `月支${chart.month.zhi}建禄+干财官${countGod(['正财', '偏财', '正官', '七杀'])}位`
        : jianLu ? '建禄而干财官不透' : '月支非日干禄位',
      citation: 'L1791',
    });
  }

  // 2. 甲乙生卯金多反吉
  {
    if (dayGan === '甲' || dayGan === '乙') {
      const mao = zhis.filter((z) => z === '卯').length;
      const jin = countGod(['七杀', '正官']); // 甲乙日金=官杀
      if (mao >= 2 && jin === 1) {
        rules.push({
          id: '甲乙生卯金多反吉',
          hit: true,
          verdict: '甲乙生居卯金多反吉祥（positive）',
          reason: `支卯${mao}见+干官杀恰1`,
          citation: 'L1792',
        });
      } else if (mao >= 2 && jin >= 2) {
        rules.push({
          id: '甲乙生卯金多反吉',
          hit: true,
          verdict: '甲乙生居卯不宜重见杀（negative）',
          reason: `支卯${mao}见+干官杀${jin}位重见`,
          citation: 'L1792',
        });
      } else {
        rules.push({
          id: '甲乙生卯金多反吉',
          hit: false,
          verdict: '不构成',
          reason: `支卯${mao}见（<2）或干官杀${jin}位`,
          citation: 'L1792',
        });
      }
    } else {
      rules.push({
        id: '甲乙生卯金多反吉',
        hit: false,
        verdict: '不构成',
        reason: '非甲乙日',
        citation: 'L1792',
      });
    }
  }

  // 3. 五行败地支忌
  {
    const BAI: Record<string, string[]> = {
      丙: ['酉'], 丁: ['酉'], 甲: ['午'], 乙: ['午'],
      壬: ['卯'], 癸: ['卯'], 戊: ['亥'], 己: ['亥'],
    };
    const bad = BAI[dayGan] ?? [];
    const hitZhi = zhis.filter((z) => bad.includes(z));
    if (bad.length === 0) {
      rules.push({
        id: '五行败地支忌',
        hit: false,
        verdict: '不构成',
        reason: '庚辛日金沉水乡两读登记（水乡需多见口径未定）',
        citation: 'L1793',
      });
    } else {
      rules.push({
        id: '五行败地支忌',
        hit: hitZhi.length > 0,
        verdict: hitZhi.length > 0
          ? `${dayGan}日${hitZhi.join('')}败地现（negative）`
          : '不构成',
        reason: hitZhi.length > 0
          ? `日干${dayGan}五行忌${bad.join('/')}，支${hitZhi.join('')}现`
          : `日干${dayGan}五行忌${bad.join('/')}，支未见`,
        citation: 'L1793-1794',
      });
    }
  }

  // 4. 乙木坐酉莫全巳丑
  {
    if (dayGan === '乙' && chart.day.zhi === '酉') {
      const quan = ['巳', '丑'].every((z) => zhis.includes(z));
      rules.push({
        id: '乙木坐酉莫全巳丑',
        hit: true,
        verdict: quan
          ? '乙木坐酉巳丑全，贫穷申酉守（negative）'
          : '乙木生居酉莫逢全巳丑，富贵坎离宫（positive；坎离运级倾向）',
        reason: quan ? '支巳丑俱全（金局会齐）' : `支巳丑不全（${zhis.join('')}）`,
        citation: 'L1795',
      });
    } else {
      rules.push({
        id: '乙木坐酉莫全巳丑',
        hit: false,
        verdict: '不构成',
        reason: '非乙日或日支非酉',
        citation: 'L1795',
      });
    }
  }

  // 5. 甲乙申杀印暗相生
  {
    if (dayGan === '甲' || dayGan === '乙') {
      const yin = countGod(['正印', '偏印']) >= 1;
      const hit = zhis.includes('申') && yin;
      rules.push({
        id: '甲乙申杀印暗相生',
        hit,
        verdict: hit ? '甲乙逢申杀印暗相生，冠袍必挂身（positive）' : '不构成',
        reason: hit
          ? `支申+干${gans.filter((g) => ['正印', '偏印'].includes(godOf(g))).join('')}印透`
          : '支无申或干印不透',
        citation: 'L1798',
      });
    } else {
      rules.push({
        id: '甲乙申杀印暗相生',
        hit: false,
        verdict: '不构成',
        reason: '非甲乙日',
        citation: 'L1798',
      });
    }
  }

  // 6. 八月官星甲逢秋
  {
    if (dayGan === '甲' && chart.month.zhi === '酉') {
      const cai = countGod(['正财', '偏财']) >= 1;
      rules.push({
        id: '八月官星甲逢秋',
        hit: true,
        verdict: cai
          ? '八月官星旺甲逢秋，财神兼助名利自然亨（positive）'
          : '甲逢秋气深而财不助（中性，负向卯丁两读沿用 B1664 登记）',
        reason: cai ? `酉月官旺+干财${countGod(['正财', '偏财'])}位` : '酉月官旺干财不透',
        citation: 'L1801',
      });
    } else {
      rules.push({
        id: '八月官星甲逢秋',
        hit: false,
        verdict: '不构成',
        reason: '非甲日或月支非酉',
        citation: 'L1801',
      });
    }
  }

  return {
    ruleBasis: '神峰通考·五言独步（首段）',
    genderScoped: false,
    rules,
    coverageNote:
      '寅卯多金丑（两读）；南地申北方酉（运级）；土厚逢火/归金遇秋/冬水木泛（复合笼统）；阴日朝阳格（bazi_patterns L1485 重叠）；离火北方（运级+提冲两读）；曲直庚辛（两读）；甲乙三月（复合两读）；木茂金火（总纲）；时上胞胎格（两读）；有杀只论杀（用神总纲）。',
  };
}
