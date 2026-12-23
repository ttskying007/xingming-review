/**
 * B3215 命海全编卷六「五行所属疾病」域——命局疾病倾向注记（命局级限域实装，非诊断）
 *
 * 语源：docs/gj/txt/minghai_quanbian_juan6.txt @5993 段（「甲肝乙瞻，丙小腸…木命見金，及申酉旺鄉，
 * 有主肝膽病…」）。与 B1624 神峰通考·病源赋同模式不同书（bazi_bingyuan_fu：干组冲克+计数偏重），
 * 触发判据互异，两域并存不去重。
 *
 * 装机 4 判据（命=日主五行）：
 * 1. 木命见金及申酉旺乡 → 肝胆病倾向（经云「筋疼骨痛，盖因木被金伤」）
 * 2. 火命见水及亥子旺地 → 小肠心疾之患
 * 3. 金命见火及巳午旺处 → 大肠肺经受病（语料「及巳年旺處」疑脱「午」，按对仗结构 申酉/亥子/巳午
 *    推定，标注推定属性）
 * 4. 水命见土 → 下元冷疾（经云「下元冷疾，只缘水直土伤」半句；本段余文 OCR 残缺登记）
 *
 * 机判口径：「見X」=四柱天干或支藏干含克我五行；「旺乡」=地支见该五行旺支（金→申酉/水→亥子/
 * 火→巳午）；条文4 无旺乡限定（半句），判据=水命+土见干支。「X命」两读（日主/纳音年命）登记，
 * 机判从日主。
 *
 * 登记不装：①土命见木段——语料全缺 ②水段余文「文人主胎崩漏白，男人主寒面赤黎黑」OCR 讹乱
 * 不可正字 ③干支所属疾病表（甲头乙项…子疝气…亥头肝）作为 GAN_ORGAN_MAP/ZHI_AILMENT_MAP
 * 数据在册（本批仅随命中注记引用，独立断语域不扩）。
 * 寿元红线不触：本域为疾病倾向注记（非诊断、非死亡时序），条文内无寿元判词。
 */
import type { BaziChart } from './bazi_engine';
import { ZHI_CANG_GAN } from './bazi_engine';

export interface Juan6JibingRule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  quote: string;
  citation: string;
}

export interface Juan6JibingResult {
  rules: Juan6JibingRule[];
  ruleBasis: '命海全编卷六·五行所属疾病';
  coverageNote: string;
}

/** 天干五行 */
const GAN_WX: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

/** 命海干支所属脏腑/体位/疾病映射（@5993 段数据在册，随命中注记引用） */
export const GAN_ORGAN_MAP: Record<string, string> = {
  甲: '肝', 乙: '胆', 丙: '小肠', 丁: '心', 戊: '胃',
  己: '脾', 庚: '大肠', 辛: '肺', 壬: '膀胱', 癸: '肾',
};
export const GAN_BODY_MAP: Record<string, string> = {
  甲: '头', 乙: '项', 丙: '肩', 丁: '心', 戊: '胁',
  己: '腰腹', 庚: '脐', 辛: '股', 壬: '胫', 癸: '足',
};
export const ZHI_AILMENT_MAP: Record<string, string> = {
  子: '疝气', 丑: '腹肚', 寅: '背肢', 卯: '目手', 辰: '背胸', 巳: '面',
  午: '心腹', 未: '脾胸', 申: '咳疾', 酉: '肝肺', 戌: '肺胸', 亥: '头肝',
};

interface JibingDef {
  id: string;
  dayWx: string;
  attackWx: string;
  wangZhis: string[];
  verdict: string;
  quote: string;
  ocrNote?: string;
}

const DEFS: JibingDef[] = [
  {
    id: '木命见金',
    dayWx: '木', attackWx: '金', wangZhis: ['申', '酉'],
    verdict: '主肝胆病倾向：内则惊悸虚怯、痨瘵咯血、头眩目暝、痰喘头风脚气、左瘫右痪、口眼歪斜、风疾筋骨疼痛；外则皮肤干燥、眼目之疾、发鬓疏少、颠扑手足损伤；女主堕胎血气不调，小儿急慢惊风夜啼咳嗽（倾向注记·非诊断）',
    quote: '木命見金，及申酉旺鄉，有主肝膽病……經云：筋疼骨痛。蓋因木被金傷',
  },
  {
    id: '火命见水',
    dayWx: '火', attackWx: '水', wangZhis: ['亥', '子'],
    verdict: '主小肠心疾之患：内则颠狂、口咽疼痛、急缓惊风、秃舌口喑哑、潮热发狂；外则眼暗失明、小肠㿉气、疮毒脓血，小儿痘疹癣疮，妇女乾血淋漓（倾向注记·非诊断）',
    quote: '火命見水，及亥子旺地，主小腸心顛之患',
  },
  {
    id: '金命见火',
    dayWx: '金', attackWx: '火', wangZhis: ['巳', '午'],
    verdict: '主大肠肺经受病倾向：咳嗽喘、吐血、肠风痔漏、失魂劳怯之症、伤脾胃；外则牙痛疝气、偏坠腰疼、肾气淋沥吐泻痛冷之病（倾向注记·非诊断）',
    quote: '金命見火及巳年旺處，主大腸肺經受病',
    ocrNote: '语料「及巳年旺處」疑脱「午」，按对仗结构（申酉/亥子/巳午）推定，标注推定属性',
  },
  {
    id: '水命见土',
    dayWx: '水', attackWx: '土', wangZhis: [],
    verdict: '主下元冷疾倾向（倾向注记·非诊断）',
    quote: '經云：下元冷疾，只緣水直土傷',
    ocrNote: '本段余文 OCR 残缺（「文人主胎崩漏白，男人主寒面赤黎黑」讹乱不可正字），仅装半句；土命见木段语料全缺登记',
  },
];

export function assessJuan6Jibing(chart: BaziChart): Juan6JibingResult {
  const dayGan = chart.day?.gan ?? '';
  const dayWx = GAN_WX[dayGan] ?? '';
  const gans = [chart.year?.gan, chart.month?.gan, chart.day?.gan, chart.hour?.gan]
    .filter(Boolean) as string[];
  const zhis = [chart.year?.zhi, chart.month?.zhi, chart.day?.zhi, chart.hour?.zhi]
    .filter(Boolean) as string[];

  const ganHasWx = (wx: string) => gans.some((g) => GAN_WX[g] === wx);
  const zhiHiddenHasWx = (wx: string) => {
    for (const z of zhis) for (const cg of ZHI_CANG_GAN[z] ?? []) if (GAN_WX[cg] === wx) return true;
    return false;
  };
  const zhiHasAny = (list: string[]) => zhis.some((z) => list.includes(z));

  const rules: Juan6JibingRule[] = DEFS.map((d) => {
    const isDay = dayWx === d.dayWx;
    const seesAttack = isDay && (ganHasWx(d.attackWx) || zhiHiddenHasWx(d.attackWx));
    const inWangxiang = d.wangZhis.length === 0 ? seesAttack : seesAttack && zhiHasAny(d.wangZhis);
    const hit = inWangxiang;
    const parts: string[] = [];
    if (!isDay) parts.push(`日主${dayGan}（${dayWx || '?'}命）非${d.dayWx}命`);
    else if (!seesAttack) parts.push(`四柱不见${d.attackWx}（天干/支藏干）`);
    else if (d.wangZhis.length > 0 && !zhiHasAny(d.wangZhis)) parts.push(`地支不见${d.attackWx}旺乡（${d.wangZhis.join('')}）`);
    return {
      id: d.id,
      hit,
      verdict: hit ? d.verdict : '不构成',
      reason: hit
        ? `${dayGan}日${d.dayWx}命，${d.attackWx}现${d.wangZhis.length ? `且地支见旺乡（${zhis.filter((z) => d.wangZhis.includes(z)).join('')}）` : ''}；脏腑应「${GAN_ORGAN_MAP[gans.find((g) => GAN_WX[g] === d.attackWx) ?? ''] ?? d.dayWx}」`
        : parts.join('；') || '不构成',
      quote: d.quote,
      citation: '命海全编卷六·五行所属疾病',
    };
  });

  const notes: string[] = [
    '「X命」两读（日主/纳音年命）登记，机判从日主；土命见木段语料全缺、水段余文 OCR 残缺均登记不装',
  ];
  const gold = DEFS.find((d) => d.ocrNote);
  if (gold) notes.push(gold.ocrNote!);

  return {
    rules,
    ruleBasis: '命海全编卷六·五行所属疾病',
    coverageNote: notes.join('；'),
  };
}
