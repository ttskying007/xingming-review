/**
 * B1640 神峰通考·女命歌（L1606-1609）婚域限域实装（仅女命生效）
 *
 * 四条实装 + 两登记：
 * 1. 财官印旺夫（L1606）：女命+天干透财/官/印≥2 且官杀不混 → 旺夫 positive；
 *    「身强制伏有称呼」身强两读登记。
 * 2. 伤官孤贫（L1607）：女命+伤官透干+天干无财无印 → 孤贫 negative；
 *    「带财带印福方坚」反向口径并入 reason。
 * 3. 桃花三态（L1609）：官带桃花福寿昌 positive / 桃花带杀少祯祥 negative / 劫比桃花大不良 negative。
 *    桃花单源三合表桃花（年/日支双查）；落日/时支为「坐桃花」。
 * 4. 登记（L1608）：「有夫带合还正/有合无夫定是偏」合与夫星两读多不实装；
 *    「破了伤官损寿元」寿元红线。
 */
import { getTenGod } from './bazi_engine';
import { SANHE_TABLE } from './shensha_calc';
import type { BaziChart } from './bazi_engine';

export interface NvmingRule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

export interface NvmingResult {
  ruleBasis: string;
  genderScoped: boolean;
  rules: NvmingRule[];
  coverageNote: string;
  /** B2499：女命八法·正四法（纯/和/清/贵，三命通会论女命章+渊海同源）；负四法（浊乱娼淫）诚实不装 */
  bafaNotes?: import('./bazi_nvming_bafa.ts').NvBafaNote[];
}

const TING_GODS = (chart: BaziChart, dayGan: string): { gan: string; god: string; idx: number }[] =>
  [chart.year.gan, chart.month.gan, chart.hour.gan]
    .map((g, i) => ({ gan: g, god: getTenGod(dayGan, g), idx: i }))
    .filter((x) => x.god && x.god !== '日主' && x.god !== '比肩' && x.god !== '劫财');

export function assessNvmingGe(chart: BaziChart, gender: 'male' | 'female'): NvmingResult {
  const dayGan = chart.day.gan;
  if (gender !== 'female') {
    return {
      ruleBasis: '神峰通考·女命歌',
      genderScoped: false,
      rules: [],
      coverageNote: '女命歌限域规则，仅女命生效；男命传参不评（诚实化）。',
    };
  }
  const gods = TING_GODS(chart, dayGan);
  const godsOf = (names: string[]) => gods.filter((x) => names.includes(x.god));
  const rules: NvmingRule[] = [];

  // 1. 财官印旺夫（L1606）
  {
    const good = godsOf(['正财', '偏财', '正官', '正印', '偏印']);
    const guan = godsOf(['正官']).length;
    const sha = godsOf(['七杀']).length;
    const notMixed = !(guan > 0 && sha > 0);
    const hit = good.length >= 2 && notMixed;
    rules.push({
      id: '财官印旺夫',
      hit,
      verdict: hit ? '必旺夫（贵格倾向）' : '不构成',
      reason: hit
        ? `天干透${good.map((x) => x.god).join('、')}且官杀不混——财官印三般物齐`
        : `透${good.map((x) => x.god).join('、') || '无'}（需≥2）；官杀混杂=${notMixed ? '否' : '是'}；「身强制伏」身强两读登记`,
      citation: 'L1606',
    });
  }

  // 2. 伤官孤贫（L1607）
  {
    const shang = godsOf(['伤官']);
    const cai = godsOf(['正财', '偏财']);
    const yin = godsOf(['正印', '偏印']);
    const hit = shang.length > 0 && cai.length === 0 && yin.length === 0;
    rules.push({
      id: '伤官孤贫',
      hit,
      verdict: hit ? '无财无印受孤贫，堂前使唤人（倾向提示）' : '不构成',
      reason: hit
        ? '伤官透干而天干无财无印——伤官无制化'
        : `伤官透=${shang.length > 0 ? '是' : '否'}；带财=${cai.length > 0}带印=${yin.length > 0}（带财带印福方坚）`,
      citation: 'L1607',
    });
  }

  // 3. 桃花三态（L1609）
  {
    const taohuaZhis = new Set(
      [chart.year.zhi, chart.day.zhi].map((z) => (SANHE_TABLE.taohua as Record<string, string>)[z]).filter(Boolean),
    );
    const thHit = [chart.day.zhi, chart.hour.zhi].filter((z) => taohuaZhis.has(z));
    const guan = godsOf(['正官']);
    const sha = godsOf(['七杀']);
    const jiebi = gods.filter((x) => ['比肩', '劫财'].includes(x.god));
    const base = thHit.length > 0 ? `桃花${thHit.join('、')}（坐日/时）` : `支无坐桃花（桃位${[...taohuaZhis].join('、') || '无'}）`;
    rules.push({
      id: '官带桃花',
      hit: guan.length > 0 && thHit.length > 0,
      verdict: guan.length > 0 && thHit.length > 0 ? '福寿昌（positive）' : '不构成',
      reason: base + `；官星透=${guan.length > 0 ? '是' : '否'}`,
      citation: 'L1609',
    });
    rules.push({
      id: '桃花带杀',
      hit: sha.length > 0 && thHit.length > 0,
      verdict: sha.length > 0 && thHit.length > 0 ? '少祯祥（negative·倾向提示）' : '不构成',
      reason: base + `；七杀透=${sha.length > 0 ? '是' : '否'}`,
      citation: 'L1609',
    });
    rules.push({
      id: '劫比桃花',
      hit: jiebi.length > 0 && thHit.length > 0,
      verdict: jiebi.length > 0 && thHit.length > 0 ? '大不良（negative·倾向提示）' : '不构成',
      reason: base + `；比劫透=${jiebi.length > 0 ? '是' : '否'}`,
      citation: 'L1609',
    });
  }

  // 6. 财旺生官夫荣子贵（看命捷歌 L1670，女命夫子域）
  {
    const cai = godsOf(['正财', '偏财']).length;
    const guan = godsOf(['正官']).length;
    const hit = cai >= 2 && guan > 0;
    rules.push({
      id: '财旺生官夫荣子贵',
      hit,
      verdict: hit ? '财旺自生官，夫荣并子贵（positive）' : '不构成',
      reason: hit
        ? `天干财星×${cai}生官×${guan}`
        : `财×${cai}（需≥2）官×${guan}（需≥1）；「子亡夫死下贱孤贫」「食神多者非尼即妓」极端断语登记不评（诚实化）`,
      citation: 'L1670',
    });
  }

  return {
    ruleBasis: '神峰通考·女命歌',
    genderScoped: true,
    rules,
    coverageNote:
      '「有夫带合还正/有合无夫定是偏」（L1608）合与夫星两读多不实装；「破了伤官损寿元」寿元红线不实装；「身强制伏有称呼」身强两读登记；桃花判定单源三合表桃花（年/日支双查）。',
  };
}
