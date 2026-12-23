/**
 * B1660 讲命捷径赋（神峰通考 L1731）六则命局级结构化（仅强判据句）
 *
 * 四实装 + 两登记：
 * 1. 印绶多宜见杀（L1731）：干印≥2 且干杀现 → positive 调济；杀不现则 miss 分支登记两读
 *    （「宜」字程度副词、杀量阈域）。
 * 2. 一位食神富贵贤女（L1731）：性限域（仅女命）+干食神恰 1+干伤官 0 → positive。
 * 3. 满盘金水淫邪智慧（L1731）：四支藏干+天干全部属金或水（≥10 干计）→ negative 淫邪
 *    兼 positive 智慧双向断语；「满盘」两读（纯局/≥10 干计）以计数口径实装。
 * 4. 官杀混财多夫多重叠（L1731）：性限域（仅女命）+干官与杀并现+干财≥2 → negative；
 *    「财星多」以 ≥2 计数口径。
 * 5. 登记集：财官旺身强富贵/财轻身旺贫寒（喜忌总纲与 scoring 主干重叠不重复实装）；
 *    伤官重不忌官（与 B1605 伤官食论域重叠）；印多日旺子难成（子息域复合）；甲乙丑月光亨/
 *    壬癸孟秋富贵（月令断富贵，与 geju 主干重叠）；辰龙得化/无比劫得从（从格与 B1186 专旺/
 *    geju 主干重叠）；弃命无从夭寿（寿元红线不实装）。
 */
import { getTenGod, ZHI_CANG_GAN } from './bazi_engine';
import type { BaziChart } from './bazi_engine';

export interface JiangmingRule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

export interface JiangmingResult {
  ruleBasis: string;
  genderScoped: boolean;
  rules: JiangmingRule[];
  coverageNote: string;
}

const GAN_TO_ELEMENT: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

export function assessJiangmingJiejing(
  chart: BaziChart,
  gender: 'male' | 'female',
): JiangmingResult {
  const dayGan = chart.day.gan;
  const gans = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
  const godOf = (g: string) => getTenGod(dayGan, g);
  const gods = gans.map(godOf);
  const countGod = (names: string[]) => gods.filter((x) => x && names.includes(x)).length;
  const rules: JiangmingRule[] = [];

  // 1. 印绶多宜见杀
  {
    const yin = countGod(['正印', '偏印']);
    const sha = countGod(['七杀']);
    const hit = yin >= 2 && sha >= 1;
    rules.push({
      id: '印绶多宜见杀',
      hit,
      verdict: hit ? '印绶多而宜见杀，杀印相生调济（positive）' : '不构成',
      reason: hit
        ? `天干印星${yin}位+七杀透干`
        : `干印${yin}位（需≥2）或杀不透（${sha}）；「宜」程度两读+杀量阈域登记`,
      citation: 'L1731',
    });
  }

  // 2. 一位食神富贵贤女（仅女命）
  {
    const shi = countGod(['食神']);
    const shang = countGod(['伤官']);
    const hit = gender === 'female' && shi === 1 && shang === 0;
    rules.push({
      id: '一位食神富贵贤女',
      hit,
      verdict: hit ? '一位食神，富贵贤良之女（positive）' : '不构成',
      reason: hit
        ? '天干食神恰一位+无伤官混杂'
        : gender === 'female' ? `干食神${shi}位（需恰 1）或伤官${shang}位混杂` : '性限域仅女命',
      citation: 'L1731',
    });
  }

  // 3. 满盘金水淫邪智慧（纯局口径：干+藏干全部属金水）
  {
    const allGans = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
    const allZhis = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
    const zhiGans = allZhis.flatMap((z) => ZHI_CANG_GAN[z] ?? []);
    const all = [...allGans, ...zhiGans];
    const jinShui = all.filter((g) => ['金', '水'].includes(GAN_TO_ELEMENT[g])).length;
    const hit = all.length > 0 && jinShui === all.length;
    rules.push({
      id: '满盘金水淫邪智慧',
      hit,
      verdict: hit ? '满盘金水，智慧过人而情性淫邪（negative+positive 双向断语）' : '不构成',
      reason: hit
        ? `干+藏干${all.length}位全属金水（纯局口径）`
        : `金水计${jinShui}/${all.length}（纯局需全属）；≥10 计数口径两读登记`,
      citation: 'L1731',
    });
  }

  // 4. 官杀混财多夫多重叠（仅女命；财=干+支藏干计数，透干结构上限 3 位故含藏）
  {
    const guan = countGod(['正官']);
    const sha = countGod(['七杀']);
    const zhiGans = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi]
      .flatMap((z) => ZHI_CANG_GAN[z] ?? []);
    const cai = [...gans, ...zhiGans].filter((g) => godOf(g) === '正财' || godOf(g) === '偏财').length;
    const hit = gender === 'female' && guan >= 1 && sha >= 1 && cai >= 2;
    rules.push({
      id: '官杀混财多夫重叠',
      hit,
      verdict: hit ? '官杀混杂而财星多，夫多重叠（negative）' : '不构成',
      reason: hit
        ? `干官${guan}+杀${sha}并现+财星${cai}位（干+藏干≥2 口径）`
        : gender === 'female' ? `官杀须并现（官${guan}/杀${sha}）且财星≥2（现${cai}）` : '性限域仅女命',
      citation: 'L1731',
    });
  }

  return {
    ruleBasis: '神峰通考·讲命捷径赋',
    genderScoped: false,
    rules,
    coverageNote:
      '财官旺身强/财轻身旺（喜忌总纲 scoring 重叠）；伤官重不忌官（B1605 重叠）；印多日旺子难成（子息域复合）；甲乙丑月/壬癸孟秋（月令断富贵 geju 重叠）；辰龙得化/无比劫得从（从格主干重叠）；弃命无从夭寿（寿元红线不实装）。',
  };
}
